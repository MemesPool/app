const MARK =
  "M50 411V365C50 240.7 150.7 140 275 140C353.8 140 423.1 180.5 463.3 241.8C471.5 253.3 484.9 260.8 500 260.8C515.1 260.8 528.5 253.3 536.7 241.8C576.9 180.5 646.2 140 725 140C849.3 140 950 240.7 950 365V411H950C949.5 659.1 748.2 860 500 860C251.8 860 50.5 659.1 50 411H50ZM785 455C843 455 890 408 890 350C890 292 843 245 785 245C727 245 680 292 680 350C680 408 727 455 785 455ZM440 350C440 292 393 245 335 245C277 245 230 292 230 350C230 408 277 455 335 455C393 455 440 408 440 350Z";

/** Pond Peek mark only. Inherits color via fill="currentColor". */
export function PondPeekMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="50 140 900 720" className={className} fill="currentColor" aria-hidden="true">
      <path d={MARK} />
    </svg>
  );
}

/** Mark inside an orange disc, matching the X avatar. */
export function PondPeekBadge({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span className={`pond-badge inline-flex flex-none items-center justify-center rounded-full ${className}`} aria-hidden="true">
      <PondPeekMark className="w-[64%] translate-y-[6%] text-[#111214]" />
    </span>
  );
}
