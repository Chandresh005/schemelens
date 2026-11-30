import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "@/context/LanguageContext";
import { JourneyProvider } from "@/context/JourneyContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { AccessibilityMenu } from "@/components/shared/AccessibilityMenu";
import { SchemeComparisonTrayAndModal } from "@/components/shared/SchemeComparisonTrayAndModal";
import { UserAccountAndDpdpModal } from "@/components/shared/UserAccountAndDpdpModal";
import { HomePage } from "@/pages/HomePage";
import { FindWizardPage } from "@/pages/FindWizardPage";
import { ResultsPage } from "@/pages/ResultsPage";
import { SchemeDetailPage } from "@/pages/SchemeDetailPage";
import { HeroDemo } from "@/components/ui/demo";

const AffordabilityPage = lazy(() =>
  import("@/pages/AffordabilityPage").then((m) => ({ default: m.AffordabilityPage }))
);
const ReadinessPage = lazy(() =>
  import("@/pages/ReadinessPage").then((m) => ({ default: m.ReadinessPage }))
);
const PartnersPage = lazy(() =>
  import("@/pages/PartnersPage").then((m) => ({ default: m.PartnersPage }))
);
const PrivacyPage = lazy(() =>
  import("@/pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage }))
);
const P1DemoPortalsPage = lazy(() =>
  import("@/pages/P1DemoPortalsPage").then((m) => ({ default: m.P1DemoPortalsPage }))
);

export function App() {
  return (
    <LanguageProvider>
      <JourneyProvider>
        <BrowserRouter>
          <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] selection:bg-[#FFCD75] selection:text-zinc-950">
            <Navbar />
            <main id="main-content" className="flex-1">
              <Suspense
                fallback={
                  <div className="mx-auto max-w-7xl px-4 py-12 text-center text-xs text-zinc-400">
                    Loading Gate module...
                  </div>
                }
              >
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/find" element={<FindWizardPage />} />
                  <Route path="/results" element={<ResultsPage />} />
                  <Route path="/schemes/:slug" element={<SchemeDetailPage />} />
                  <Route path="/affordability" element={<AffordabilityPage />} />
                  <Route path="/readiness" element={<ReadinessPage />} />
                  <Route path="/partners" element={<PartnersPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/track" element={<P1DemoPortalsPage />} />
                  <Route path="/officer" element={<P1DemoPortalsPage />} />
                  <Route path="/admin" element={<P1DemoPortalsPage />} />
                  <Route path="/demo" element={<HeroDemo />} />
                </Routes>
              </Suspense>
            </main>
            <SchemeComparisonTrayAndModal />
            <UserAccountAndDpdpModal />
            <AccessibilityMenu />
            <Footer />
          </div>
        </BrowserRouter>
      </JourneyProvider>
    </LanguageProvider>
  );
}

export default App;
