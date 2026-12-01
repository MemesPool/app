import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Blocks } from "@/components/docs/Blocks";
import { MobilePicker, Sidebar } from "@/components/docs/Sidebar";
import { Toc } from "@/components/docs/Toc";
import { DOC_PAGES, getPage } from "@/content/docs";

export function DocsPage() {
  const { slug = "" } = useParams();
  const page = getPage(slug);

  useEffect(() => {
    document.title = page ? `${page.title} | Memes Pool Docs` : "Memes Pool";
    return () => {
      document.title = "Memes Pool";
    };
  }, [page]);

  if (!page) return <Navigate to={`/docs/${DOC_PAGES[0].slug}`} replace />;

  const idx = DOC_PAGES.indexOf(page);
  const prev = DOC_PAGES[idx - 1];
  const next = DOC_PAGES[idx + 1];

  return (
    <div className="relative min-h-svh">
      {/* Fixed backdrop: same field, tones and grain as the landing. */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="bg-field">
          <div className="tone tone-coral left-[-12%] top-[38%] h-[60vw] w-[48vw] min-h-[320px]" />
          <div className="tone tone-cobalt right-[-10%] top-[34%] h-[55vw] w-[50vw] min-h-[300px]" />
          <div className="tone tone-rust left-[38%] top-[-18%] h-[34vw] w-[40vw] min-h-[200px]" />
        </div>
        <div className="grain" />
      </div>
      <Header />
      <div className="mx-auto grid max-w-[88rem] gap-6 px-3 pb-20 pt-24 md:px-[5vw] md:pt-32 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[15rem_minmax(0,1fr)_13rem]">
        <MobilePicker page={page} />
        <Sidebar page={page} />
        <main id="main" className="min-w-0">
          <article className="max-w-[68ch]">
            <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-coral">{page.group}</p>
            <h1 className="mb-3 mt-3 font-display text-[clamp(2.4rem,6vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.045em]">{page.title}</h1>
            <p className="m-0 text-[1.02rem] leading-[1.7] text-bone/65">{page.summary}</p>
            <hr className="my-8 border-0 border-t border-white/12" />
            {page.sections.map((s) => (
              <section key={s.id} className="mb-12">
                <h2 id={s.id} className="group scroll-mt-28 font-display text-[1.65rem] font-semibold leading-tight tracking-[-0.03em]">
                  {s.title}
                  <a href={`#${s.id}`} aria-label={`Link to ${s.title}`} className="ml-2 font-mono text-[1rem] text-coral/0 transition-colors focus-visible:text-coral group-hover:text-coral/80">
                    #
                  </a>
                </h2>
                <Blocks blocks={s.blocks} />
              </section>
            ))}
            <nav aria-label="Pagination" className="mt-14 grid gap-3 sm:grid-cols-2">
              {prev ? (
                <Link to={`/docs/${prev.slug}`} className="glass box !rounded-2xl px-5 py-4">
                  <span className="font-mono text-[0.66rem] uppercase tracking-[0.16em] text-bone/55">Previous</span>
                  <span className="mt-1.5 block font-display text-[1.15rem] font-semibold tracking-[-0.02em]">{prev.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link to={`/docs/${next.slug}`} className="glass box !rounded-2xl px-5 py-4 text-right sm:col-start-2">
                  <span className="font-mono text-[0.66rem] uppercase tracking-[0.16em] text-bone/55">Next</span>
                  <span className="mt-1.5 block font-display text-[1.15rem] font-semibold tracking-[-0.02em]">{next.title}</span>
                </Link>
              )}
            </nav>
          </article>
        </main>
        <Toc sections={page.sections} />
      </div>
      <Footer />
    </div>
  );
}
