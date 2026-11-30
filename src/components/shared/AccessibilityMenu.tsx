import React, { useState, useEffect } from "react";
import { Eye, RotateCcw, X, Check } from "lucide-react";

/**
 * SchemeLens v3.2 Accessibility Menu (UIUX §9 + ENGORIO GIGW Suite)
 * Includes:
 * - Text size: 100% / 125% / 150%
 * - Theme: Dark Default (#09090B) / Light (#F7F7F5) / High Contrast (#000000 + #FACC15)
 * - Reduced Motion (data-motion="reduced")
 * - Reduced Glass Effects (data-effects="reduced" -> solid surface fallback)
 * - Readable Font (Atkinson Hyperlegible)
 * - Dyslexia Friendly, Highlight Links, Large Cursor
 */
export function AccessibilityMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [fontSize, setFontSize] = useState<number>(100);
  const [theme, setTheme] = useState<"dark" | "light" | "high-contrast">("dark");
  const [reducedEffects, setReducedEffects] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [readableFont, setReadableFont] = useState(false);
  const [highlightLinks, setHighlightLinks] = useState(false);
  const [largeCursor, setLargeCursor] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "F2") {
        e.preventDefault();
        setIsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSize}%`;
  }, [fontSize]);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", theme);
    }
  }, [theme]);

  useEffect(() => {
    if (reducedEffects) {
      document.documentElement.setAttribute("data-effects", "reduced");
    } else {
      document.documentElement.removeAttribute("data-effects");
    }
  }, [reducedEffects]);

  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.setAttribute("data-motion", "reduced");
    } else {
      document.documentElement.removeAttribute("data-motion");
    }
  }, [reducedMotion]);

  useEffect(() => {
    document.body.classList.toggle("readable-font", readableFont);
  }, [readableFont]);

  useEffect(() => {
    document.body.classList.toggle("highlight-links-active", highlightLinks);
  }, [highlightLinks]);

  useEffect(() => {
    document.body.classList.toggle("large-cursor-active", largeCursor);
  }, [largeCursor]);

  const resetAll = () => {
    setFontSize(100);
    setTheme("dark");
    setReducedEffects(false);
    setReducedMotion(false);
    setReadableFont(false);
    setHighlightLinks(false);
    setLargeCursor(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Accessibility options (Ctrl+F2)"
        title="Accessibility options (Ctrl+F2)"
        className="no-print fixed right-0 top-1/2 z-50 -translate-y-1/2 rounded-l-2xl border border-r-0 border-[#FFCD75]/40 bg-zinc-900/95 p-3 text-[#FFCD75] shadow-xl hover:bg-zinc-800 cursor-pointer"
      >
        <Eye className="h-5 w-5" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Accessibility settings"
          className="no-print fixed inset-0 z-50 flex items-center justify-end bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="surface-solid w-full max-w-md p-6 border border-white/20 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  Accessibility & Readability (WCAG 2.2 AA)
                </h2>
                <p className="text-xs text-zinc-400">Shortcut: Ctrl + F2</p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Text Size 100 / 125 / 150% */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                Text Scaling
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[100, 125, 150].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSize(sz)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                      fontSize === sz
                        ? "border-[#FFCD75] bg-[#FFCD75]/15 text-[#FFCD75]"
                        : "border-white/15 bg-white/5 text-zinc-300"
                    }`}
                  >
                    {sz}%
                  </button>
                ))}
              </div>
            </div>

            {/* Theme Mode */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                Color & Contrast Theme
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "dark", label: "Dark Glass" },
                  { id: "light", label: "Light Solid" },
                  { id: "high-contrast", label: "High Contrast" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id as any)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                      theme === t.id
                        ? "border-[#FFCD75] bg-[#FFCD75]/15 text-[#FFCD75]"
                        : "border-white/15 bg-white/5 text-zinc-300"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                {
                  label: "Reduced Glass Effects (Solid Fallback)",
                  active: reducedEffects,
                  toggle: () => setReducedEffects(!reducedEffects),
                },
                {
                  label: "Reduced Motion",
                  active: reducedMotion,
                  toggle: () => setReducedMotion(!reducedMotion),
                },
                {
                  label: "Atkinson Hyperlegible Font",
                  active: readableFont,
                  toggle: () => setReadableFont(!readableFont),
                },
                {
                  label: "Highlight All Links & Buttons",
                  active: highlightLinks,
                  toggle: () => setHighlightLinks(!highlightLinks),
                },
                {
                  label: "Large High-Contrast Cursor",
                  active: largeCursor,
                  toggle: () => setLargeCursor(!largeCursor),
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.toggle}
                  className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border p-3 text-left font-medium cursor-pointer ${
                    item.active
                      ? "border-[#FFCD75] bg-[#FFCD75]/15 text-[#FFCD75]"
                      : "border-white/15 bg-white/5 text-zinc-200"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.active && <Check className="h-4 w-4 shrink-0" />}
                </button>
              ))}
            </div>

            <div className="flex justify-between items-center border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All
              </button>
              <span className="text-[11px] text-zinc-400">SchemeLens v3.2 • WCAG 2.2 AA</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
