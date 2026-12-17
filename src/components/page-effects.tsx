"use client";

import { useEffect, useRef } from "react";

// Observe the page without intercepting wheel, touch, hash or keyboard scrolling.
export default function PageEffects({ findHref, findLabel = "Find a Slot" }: { findHref?: string; findLabel?: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const shortcut = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const main = marker.current?.closest("main");
    if (!main || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        if (!motion.matches) entry.target.classList.add("section-in");
      }
    });
    if (!motion.matches) {
      main.querySelectorAll("section, [data-reveal]").forEach(node => reveal.observe(node));
    }
    const action = main.querySelector("[data-find]");
    const link = shortcut.current;
    function updateShortcut() {
      if (!action || !link) return;
      const hidden = action.getBoundingClientRect().bottom > 0;
      if (link.hidden !== hidden) link.hidden = hidden;
    }
    const sticky = new IntersectionObserver(updateShortcut);
    if (action && link) {
      updateShortcut();
      sticky.observe(action);
      // An End or Home key jump can skip the observer's entire visible range.
      window.addEventListener("scroll", updateShortcut, { passive: true });
      window.addEventListener("resize", updateShortcut);
    }
    return () => {
      window.removeEventListener("scroll", updateShortcut);
      window.removeEventListener("resize", updateShortcut);
      sticky.disconnect();
      reveal.disconnect();
    };
  }, [findHref]);

  return (
    <>
      <span ref={marker} hidden />
      {findHref && <a ref={shortcut} hidden href={findHref}
        className="quick-find rounded-full border border-navy/10 bg-lime px-5 py-3 text-sm font-bold text-navy shadow-lg hover:bg-[#a9d943]">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
          <circle cx="10" cy="10" r="7" /><path d="m16 16 5 5" />
        </svg>
        {findLabel}
      </a>}
    </>
  );
}
