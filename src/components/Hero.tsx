import { HeroAmbient } from "./HeroAmbient";
import { FloatingTokens } from "./FloatingTokens";
import { InfoBoxes } from "./InfoBoxes";
import { Wordmark } from "./Wordmark";

export function Hero() {
  return (
      <section className="relative isolate flex min-h-svh flex-col overflow-hidden">
        <div className="bg-field" aria-hidden="true">
          <div className="tone tone-coral left-[-12%] top-[38%] h-[60vw] w-[48vw] min-h-[320px]" />
          <div className="tone tone-cobalt right-[-10%] top-[34%] h-[55vw] w-[50vw] min-h-[300px]" />
          <div className="tone tone-rust left-[38%] top-[-18%] h-[34vw] w-[40vw] min-h-[200px]" />
        </div>
        <HeroAmbient />
        <div className="grain" aria-hidden="true" />
        <div className="relative z-10 px-5 pt-[8.5rem] md:px-[5vw] md:pt-[11rem]">
          <Wordmark />
          <p className="mt-5 font-mono text-[0.95rem] tracking-[0.02em] text-bone/70 md:mt-8 md:text-[1.1rem]">
            Memes, pooled.
          </p>
          <p className="mt-2 max-w-[34rem] font-mono text-[0.82rem] leading-relaxed tracking-[0.02em] text-bone/55 md:text-[0.92rem]">
            Open a trading-fee pool for any migrated meme, set the fee from 0.3% to 3%, and earn on every trade.
          </p>
        </div>
        <FloatingTokens />
        <InfoBoxes />
      </section>
  );
}
