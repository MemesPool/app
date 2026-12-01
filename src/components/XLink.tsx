export const X_URL = "https://x.com/memespoolHQ";

const X_PATH =
  "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z";

export function XIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d={X_PATH} />
    </svg>
  );
}

export function XLink({ className = "", ...rest }: { className?: string } & React.HTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="Memes Pool on X" className={`x-link ${className}`} {...rest}>
      <XIcon />
    </a>
  );
}
