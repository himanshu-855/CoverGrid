"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useLenisScroll } from "@/components/lenis-provider";

/**
 * Scroll-animated MacBook display frame that smoothly tilts flat and scales to 1
 * as the user scrolls down into it. Reads Lenis scroll events via refs (zero setState).
 */
export function MacScreenReveal({ children }: { children: ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const { subscribeScroll } = useLenisScroll();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let rafPending = false;

    const apply = () => {
      rafPending = false;
      const outer = outerRef.current;
      const frame = frameRef.current;
      if (!outer || !frame) return;

      const rect = outer.getBoundingClientRect();
      const vh = Math.max(1, window.innerHeight);

      const start = vh * 0.92;
      const end = vh * 0.28;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const p = Math.min(1, Math.max(0, raw));
      const eased = 1 - Math.pow(1 - p, 3);

      const rotateX = (1 - eased) * 9;
      const scale = 0.94 + eased * 0.06;
      const translateY = (1 - eased) * 32;

      frame.style.transform = `perspective(1200px) translate3d(0, ${translateY.toFixed(1)}px, 0) rotateX(${rotateX.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    };

    const unsub = subscribeScroll(() => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(apply);
      }
    });

    apply();

    return () => {
      unsub();
    };
  }, [subscribeScroll]);

  return (
    <div ref={outerRef} className="mx-auto w-full max-w-5xl">
      <div
        ref={frameRef}
        className="will-change-transform"
        style={{
          transformOrigin: "center top",
        }}
      >
        {/* Mac Screen Bezel */}
        <div className="rounded-t-[16px] border-2 border-[#0f0003] bg-[#0f0003] p-2.5 sm:p-3.5">
          {/* Camera Notch */}
          <div className="mb-2 flex items-center justify-center">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[#fff0f4]/20"
            />
          </div>

          {/* Screen Viewport */}
          <div className="overflow-hidden rounded-[6px] border border-[#fff0f4]/15 bg-background">
            {/* macOS Window Bar */}
            <div className="flex items-center justify-between border-b border-border bg-card px-3.5 py-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#fa0f42]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#85fc83]" />
              </div>
              <div className="rounded-[4px] border border-border bg-background px-3 py-0.5 font-mono text-[11px] text-muted-foreground">
                covergrid.app/roster
              </div>
              <div className="w-10" aria-hidden="true" />
            </div>

            {/* Interactive Live Demo Content */}
            <div className="p-3 sm:p-5">{children}</div>
          </div>
        </div>

        {/* MacBook Base Lip */}
        <div
          aria-hidden="true"
          className="mx-auto h-3 w-[104%] -ml-[2%] rounded-b-[10px] border-x border-b border-[#0f0003]/40 bg-[#1f1215]"
        >
          <div className="mx-auto h-1.5 w-24 rounded-b-[4px] bg-[#fff0f4]/15" />
        </div>
      </div>
    </div>
  );
}
