import { useCallback, useRef, useState } from "react";
import type { Hex } from "viem";
import { decodeTxError } from "@/lib/txError";
import { waitForSuccess, type PlannedStep } from "@/lib/txSteps";

export type StepStatus = "todo" | "wallet" | "pending" | "done" | "error";

export interface FlowStep {
  id: string;
  label: string;
  status: StepStatus;
  hash: Hex | null;
}

export interface TxFlow {
  steps: FlowStep[];
  running: boolean;
  error: string | null;
  done: boolean;
  lastHash: Hex | null;
  run: (plan: () => Promise<PlannedStep[]>, onDone?: () => void) => Promise<void>;
  reset: () => void;
}

/** Runs planned wallet steps one by one and exposes per-step state for the UI. */
export function useTxFlow(): TxFlow {
  const [steps, setSteps] = useState<FlowStep[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const busy = useRef(false);

  const patch = (id: string, p: Partial<FlowStep>) => setSteps((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)));

  const run = useCallback(async (plan: () => Promise<PlannedStep[]>, onDone?: () => void) => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    setError(null);
    setDone(false);
    let current: string | null = null;
    try {
      const planned = await plan();
      setSteps(planned.map((s) => ({ id: s.id, label: s.label, status: "todo", hash: null })));
      for (const s of planned) {
        current = s.id;
        patch(s.id, { status: "wallet" });
        const hash = await s.send();
        patch(s.id, { status: "pending", hash });
        await waitForSuccess(hash);
        patch(s.id, { status: "done" });
      }
      current = null;
      setDone(true);
      onDone?.();
    } catch (err) {
      if (current) patch(current, { status: "error" });
      setError(decodeTxError(err));
    } finally {
      busy.current = false;
      setRunning(false);
    }
  }, []);

  const reset = useCallback(() => {
    if (busy.current) return;
    setSteps([]);
    setError(null);
    setDone(false);
  }, []);

  const lastHash = [...steps].reverse().find((s) => s.hash)?.hash ?? null;
  return { steps, running, error, done, lastHash, run, reset };
}
