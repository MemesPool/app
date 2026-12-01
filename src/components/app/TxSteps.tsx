import { cn } from "@/lib/cn";
import { txUrl } from "@/lib/chain";
import type { TxFlow, StepStatus } from "@/hooks/useTxFlow";

const STATUS_TEXT: Record<StepStatus, string> = {
  todo: "Waiting",
  wallet: "Confirm in wallet",
  pending: "Pending",
  done: "Done",
  error: "Failed",
};

function Dot({ status }: { status: StepStatus }) {
  if (status === "done") {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-[#9fd6ab]" aria-hidden="true">
        <path d="M2.5 7.5l3 3 6-7" />
      </svg>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block h-2.5 w-2.5 rounded-full border",
        status === "todo" && "border-white/30",
        (status === "wallet" || status === "pending") && "animate-pulse border-coral bg-coral",
        status === "error" && "border-coral bg-transparent",
      )}
    />
  );
}

interface TxStepsProps {
  flow: TxFlow;
  successText: string;
  className?: string;
}

/** Step list with live states, explorer links and a readable error. */
export function TxSteps({ flow, successText, className }: TxStepsProps) {
  if (flow.steps.length === 0 && !flow.error) return null;
  return (
    <div className={cn("rounded-[14px] border border-white/10 bg-black/25 p-3 font-mono text-[0.74rem]", className)} aria-live="polite">
      {flow.steps.length > 0 && (
        <ol className="m-0 grid list-none gap-2 p-0">
          {flow.steps.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2.5">
              <span className="w-4 text-bone/40">{i + 1}</span>
              <span className="grid w-4 place-items-center"><Dot status={s.status} /></span>
              <span className="min-w-0 flex-1 truncate text-bone/85">{s.label}</span>
              {s.hash ? (
                <a href={txUrl(s.hash)} target="_blank" rel="noreferrer" className="shrink-0 text-bone/55 underline decoration-white/25 underline-offset-2 hover:text-bone">
                  {STATUS_TEXT[s.status]} ↗
                </a>
              ) : (
                <span className={cn("shrink-0", s.status === "error" ? "text-coral" : "text-bone/50")}>{STATUS_TEXT[s.status]}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {flow.done && (
        <p role="status" className="m-0 mt-2.5 border-t border-white/10 pt-2.5 text-[#9fd6ab]">
          {successText}
          {flow.lastHash && (
            <>
              {" "}
              <a href={txUrl(flow.lastHash)} target="_blank" rel="noreferrer" className="text-bone underline decoration-white/30 underline-offset-2">View transaction ↗</a>
            </>
          )}
        </p>
      )}
      {flow.error && <p role="alert" className={cn("m-0 text-coral", flow.steps.length > 0 && "mt-2.5 border-t border-white/10 pt-2.5")}>{flow.error}</p>}
    </div>
  );
}
