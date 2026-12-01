import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Blocks } from "@/components/docs/Blocks";
import { Toc } from "@/components/docs/Toc";
import { getLegal } from "@/content/legal";

/** Terms and Privacy: the docs look (backdrop, header, type, footer) with a single article. */
export function LegalPage({ slug }: { slug: "terms" | "privacy" }) {
  const page = getLegal(slug);

  useEffect(() => {
    document.title = page ? `${page.title} | Memes Pool` : "Memes Pool";
    return () => {
      document.title = "Memes Pool";
    };
  }, [page]);

  if (!page) return <Navigate to="/" replace />;

  return (
    <div className="relative min-h-svh">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="bg-field">
          <div className="tone tone-coral left-[-12%] top-[38%] h-[60vw] w-[48vw] min-h-[320px]" />
          <div className="tone tone-cobalt right-[-10%] top-[34%] h-[55vw] w-[50vw] min-h-[300px]" />
          <div className="tone tone-rust left-[38%] top-[-18%] h-[34vw] w-[40vw] min-h-[200px]" />
        </div>
        <div className="grain" />
      </div>
      <Header />
      <div className="mx-auto grid max-w-[88rem] gap-6 px-3 pb-20 pt-24 md:px-[5vw] md:pt-32 xl:grid-cols-[minmax(0,1fr)_13rem] xl:gap-10">
        <main id="main" className="min-w-0">
          <article className="max-w-[68ch]">
            <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-coral">Legal</p>
            <h1 className="mb-3 mt-3 font-display text-[clamp(2.4rem,6vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.045em]">{page.title}</h1>
            <p className="m-0 text-[1.02rem] leading-[1.7] text-bone/65">{page.summary}</p>
            <p className="mb-0 mt-4 font-mono text-[0.78rem] text-bone/50">Last updated: {page.updated}</p>
            <hr className="my-8 border-0 border-t border-white/12" />
            {page.sections.map((s) => (
              <section key={s.id} className="mb-12">
                <h2 id={s.id} className="scroll-mt-28 font-display text-[1.65rem] font-semibold leading-tight tracking-[-0.03em]">
                  {s.title}
                </h2>
                <Blocks blocks={s.blocks} />
              </section>
            ))}
          </article>
        </main>
        <Toc sections={page.sections} />
      </div>
      <Footer />
    </div>
  );
}
