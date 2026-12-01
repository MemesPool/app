import { useEffect, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { DocsPage } from "./pages/DocsPage";
import { PositionsPage } from "./pages/PositionsPage";
import { LegalPage } from "./pages/LegalPage";
import { DOC_PAGES } from "./content/docs";
import { HowSection } from "./components/HowSection";
import { AppSection } from "./components/app/AppSection";
import { useSectionSnap } from "./hooks/useSectionSnap";
import { requestCreate } from "./lib/appBus";
import { appOffset, howOffset, jumpTo } from "./lib/snap";

function Landing() {
  const { hash } = useLocation();
  useSectionSnap(true);

  // Arriving from another page via /#app or /#create lands directly on the app section.
  useLayoutEffect(() => {
    if (hash === "#create") requestCreate();
    if (hash === "#app" || hash === "#create") jumpTo(appOffset());
    if (hash === "#how") jumpTo(howOffset());
  }, [hash]);

  return (
    <>
      <Header />
      <main>
        <Hero />
        <AppSection />
        <HowSection />
      </main>
    </>
  );
}

/** Scroll to top on page change, or to the anchor when the URL has a hash. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (pathname === "/" && (hash === "#app" || hash === "#create" || hash === "#how")) return;
    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/docs" element={<Navigate to={`/docs/${DOC_PAGES[0].slug}`} replace />} />
        <Route path="/docs/:slug" element={<DocsPage />} />
        <Route path="/terms" element={<LegalPage slug="terms" />} />
        <Route path="/privacy" element={<LegalPage slug="privacy" />} />
        <Route path="/positions" element={<PositionsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
