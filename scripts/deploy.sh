#!/usr/bin/env bash
# Safe deploy: scan, build locally, scan the build output, then upload ONLY the prebuilt output.
#   bash scripts/deploy.sh           scan, build, scan output, deploy to production
#   bash scripts/deploy.sh --check   scan, build, scan output (no deploy)
# Needs VERCEL_SCOPE (your Vercel team or account slug) and a linked project (npx vercel link).
# Never prints secret values, only file paths and the pattern name.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
SCOPE="${VERCEL_SCOPE:?set VERCEL_SCOPE to your Vercel team or account slug}"
ALLOW="$ROOT/scripts/secret-allow.txt"
CHECK_ONLY=0
[[ "${1:-}" == "--check" ]] && CHECK_ONLY=1

# Content patterns: name|extended regex
PATTERNS=(
  "0x+64hex|0x[0-9a-fA-F]{64}"
  "PRIVATE_KEY|PRIVATE_KEY"
  "ghp_|ghp_"
  "github_pat_|github_pat_"
)

fail() { echo "ABORT: $*" >&2; exit 1; }

# scan_tree <dir> <label> [prune-args...]: prints "path: reason" lines to stderr, returns 1 on a hit.
scan_tree() {
  local dir="$1" label="$2"; shift 2
  local hits=0 file name f base
  local -a find_args=("$dir" "$@" -type f -print0)
  echo "scan[$label]: $dir"
  while IFS= read -r -d '' file; do
    base="$(basename "$file")"
    case "$base" in
      .env|.env.*|*.key|WALLETS*) echo "HIT  ${file#"$ROOT"/}: filename ($base pattern)" >&2; hits=1 ;;
    esac
    case "/$file/" in
      */.secrets/*) echo "HIT  ${file#"$ROOT"/}: filename (.secrets/ directory)" >&2; hits=1 ;;
    esac
    for p in "${PATTERNS[@]}"; do
      name="${p%%|*}"; local re="${p#*|}"
      # -o prints only the match, so we can drop allowlisted public ids without ever echoing it.
      if [[ "$name" == "0x+64hex" ]]; then
        if grep -aoE "$re" "$file" 2>/dev/null | tr 'A-F' 'a-f' | grep -qvxFf <(grep -E '^0x' "$ALLOW" 2>/dev/null || true); then
          echo "HIT  ${file#"$ROOT"/}: pattern $name" >&2; hits=1
        fi
      elif grep -aqE "$re" "$file" 2>/dev/null; then
        echo "HIT  ${file#"$ROOT"/}: pattern $name" >&2; hits=1
      fi
    done
  done < <(find "${find_args[@]}")
  return $hits
}

REQUIRED=(".env*" "*.key" "WALLETS*" ".secrets" "contracts" "brand" "sessions" "docs" "scripts")
if [[ -f .vercelignore ]]; then
  ign=()
  while IFS= read -r line; do
    line="${line%%#*}"; line="${line//[[:space:]]/}"
    [[ -z "$line" ]] && continue
    ign+=("$line")
  done < .vercelignore
  for r in "${REQUIRED[@]}"; do
    ok=0; for l in "${ign[@]}"; do [[ "${l#/}" == "$r" ]] && ok=1; done
    [[ $ok -eq 1 ]] || fail ".vercelignore is missing '$r'"
  done
else
  fail ".vercelignore not found"
fi

echo "== a) secret scan of source (files not excluded by .vercelignore)"
# Sensitive names are never skipped by name; only the listed directories are skipped, because they never upload.
SKIP_DIRS=(contracts brand sessions docs scripts .secrets)
prune=( \( -name node_modules -o -name .git -o -name dist -o -name .vercel )
for d in "${SKIP_DIRS[@]}"; do prune+=( -o -path "$ROOT/$d" ); done
prune+=( \) -prune -o )
if ! scan_tree "$ROOT" source "${prune[@]}"; then fail "secret-like content or filename in uploadable source. Fix it, then rerun."; fi
echo "ok: source clean"

echo "== b) vercel build --prod"
npx vercel build --prod --scope "$SCOPE" --yes

echo "== c) secret scan of .vercel/output"
[[ -d .vercel/output ]] || fail ".vercel/output missing after build"
if ! scan_tree "$ROOT/.vercel/output" output; then fail "secret-like content in the build output."; fi
echo "ok: output clean"
echo "functions in output:"
find .vercel/output/functions -maxdepth 2 -name '*.func' 2>/dev/null | sed 's|^|  |' || true

if [[ $CHECK_ONLY -eq 1 ]]; then
  echo "check passed (no deploy)"
  exit 0
fi

echo "== d) vercel deploy --prebuilt --prod"
npx vercel deploy --prebuilt --prod --yes --scope "$SCOPE"
