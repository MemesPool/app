import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAddress } from "viem";
import { usePublicClient } from "wagmi";
import { elysium } from "@/lib/chain";
import { readPoolCounts } from "@/lib/pools";
import { APP_EVENT, SELECT_EVENT, consumeCreate, consumeSelect } from "@/lib/appBus";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTopTokens } from "@/hooks/useTopTokens";
import type { MontraToken } from "@/shared/types";
import { BottomSheet } from "./BottomSheet";
import { OpenPoolPanel } from "./OpenPoolPanel";
import { PositionsList } from "./PositionsList";

/** Second full-viewport page: the positions list on the left, the open-pool panel on the right. */
export function AppSection() {
  const { state, retry } = useTopTokens(24);
  const wide = useMediaQuery("(min-width: 1280px)");
  const [selectedAddr, setSelectedAddr] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [wantCreate, setWantCreate] = useState(false);
  const [wantSelect, setWantSelect] = useState<string | null>(null);
  const sheetTimer = useRef(0);
  const client = usePublicClient({ chainId: elysium.id });
  const addrs = useMemo(() => state.tokens.map((t) => getAddress(t.address)), [state.tokens]);
  // Pools already registered in our hook, per token (one multicall).
  const counts = useQuery({ queryKey: ["poolCounts", addrs], queryFn: () => readPoolCounts(client!, addrs), enabled: Boolean(client) && addrs.length > 0, refetchInterval: 60_000 });

  const selected: MontraToken | null = state.tokens.find((t) => t.address === selectedAddr) ?? null;

  // A create request (nav link, hero box) preselects the panel, even if it arrives before tokens load.
  useEffect(() => {
    const take = () => {
      if (consumeCreate()) setWantCreate(true);
    };
    take();
    window.addEventListener(APP_EVENT, take);
    return () => window.removeEventListener(APP_EVENT, take);
  }, []);

  // A hero token click preselects that token, even if it arrives before tokens load.
  useEffect(() => {
    const take = () => {
      const addr = consumeSelect();
      if (addr) setWantSelect(addr);
    };
    take();
    window.addEventListener(SELECT_EVENT, take);
    return () => window.removeEventListener(SELECT_EVENT, take);
  }, []);

  useEffect(() => {
    if (!wantSelect || state.tokens.length === 0) return;
    const found = state.tokens.some((t) => t.address === wantSelect);
    if (found) setSelectedAddr(wantSelect);
    setWantSelect(null);
    // On small screens the sheet opens once the slide to this section has landed.
    if (found && !wide) {
      window.clearTimeout(sheetTimer.current);
      sheetTimer.current = window.setTimeout(() => setSheetOpen(true), 850);
    }
  }, [wantSelect, state.tokens, wide]);

  useEffect(() => {
    if (!wantCreate || state.tokens.length === 0) return;
    if (!selected) setSelectedAddr(state.tokens[0].address);
    if (!wide) setSheetOpen(true);
    setWantCreate(false);
  }, [wantCreate, state.tokens, selected, wide]);

  // On wide screens the panel is always visible, so it starts on the top token.
  useEffect(() => {
    if (wide && !selectedAddr && state.tokens.length > 0) setSelectedAddr(state.tokens[0].address);
  }, [wide, selectedAddr, state.tokens]);

  useEffect(() => {
    if (wide) setSheetOpen(false);
  }, [wide]);

  useEffect(() => () => window.clearTimeout(sheetTimer.current), []);

  const pick = useCallback((token: MontraToken) => {
    setSelectedAddr(token.address);
    if (!wide) setSheetOpen(true);
  }, [wide]);

  const closeSheet = useCallback(() => setSheetOpen(false), []);

  return (
    <section id="app" aria-label="App" className="relative isolate h-svh overflow-hidden">
      <div className="bg-field" aria-hidden="true">
        <div className="tone tone-cobalt left-[-10%] top-[10%] h-[50vw] w-[44vw] min-h-[300px]" />
        <div className="tone tone-coral right-[-8%] top-[45%] h-[48vw] w-[42vw] min-h-[280px]" />
        <div className="tone tone-rust left-[40%] top-[-20%] h-[30vw] w-[36vw] min-h-[200px]" />
      </div>
      <div className="grain" aria-hidden="true" />

      <div className="relative z-10 h-full px-3 pb-3 pt-[5.25rem] md:px-[5vw] md:pb-5 md:pt-[6.25rem]">
        <div className="glass flex h-full min-h-0 overflow-hidden !rounded-[22px] md:!rounded-[28px]">
          <PositionsList state={state} selected={selectedAddr} onPick={pick} onRetry={retry} poolCounts={counts.data} />
          {wide && (
            <aside aria-label="Open a pool" className="scroll-thin w-[24rem] shrink-0 overflow-y-auto overscroll-contain border-l border-white/10 bg-black/[0.14]">
              <OpenPoolPanel key={selected?.address ?? "none"} token={selected} />
            </aside>
          )}
        </div>
      </div>

      {!wide && sheetOpen && selected && (
        <BottomSheet label="Open a pool" onClose={closeSheet}>
          <OpenPoolPanel key={selected.address} token={selected} />
        </BottomSheet>
      )}
    </section>
  );
}
