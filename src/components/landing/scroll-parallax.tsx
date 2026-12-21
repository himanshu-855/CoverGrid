"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useLenisScroll } from "@/components/lenis-provider";

/**
 * Hero parallax wrapper: moves background at 0.85x scroll speed (max 80px)
 * and gently fades the headline column over the first viewport.
 * Reads Lenis scroll events and writes transforms via refs (no setState per frame).
 */
export function HeroParallax({
  background,
  headline,
  media,
}: {
  background: ReactNode;
  headline: ReactNode;
  media: ReactNode;
}) {
  const bgRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);
  const { subscribeScroll } = useLenisScroll();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let rafPending = false;
    let latestScroll = 0;

    const apply = () => {
      rafPending = false;
      const vh = Math.max(1, window.innerHeight);
      const t = Math.min(1, Math.max(0, latestScroll / vh));
      // 0.85x speed = +0.15 * scroll shift down, capped at 80px
      const shift = Math.min(80, latestScroll * 0.15);
      const opacity = 1 - t * 0.35;

      if (bgRef.current) {
        bgRef.current.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      }
      if (headlineRef.current) {
        headlineRef.current.style.opacity = opacity.toFixed(3);
      }
    };

    const unsub = subscribeScroll((sample) => {
      latestScroll = sample.scroll;
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(apply);
      }
    });

    return () => {
      unsub();
    };
  }, [subscribeScroll]);

  return (
    <>
      <div
        ref={bgRef}
        className="pointer-events-none absolute inset-0 min-h-[420px]"
      >
        {background}
      </div>
      <div className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 sm:px-6 lg:space-y-24 lg:px-8">
        <div ref={headlineRef} className="mx-auto max-w-3xl text-center">
          {headline}
        </div>
        <div>{media}</div>
      </div>
    </>
  );
}

/**
 * Subtle vertical parallax (max +/-24px) for product screenshot frames.
 */
export function ScreenshotParallax({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { subscribeScroll } = useLenisScroll();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;

    let rafPending = false;

    const apply = () => {
      rafPending = false;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = Math.max(1, window.innerHeight);
      if (rect.bottom < 0 || rect.top > vh) return;

      const center = rect.top + rect.height * 0.5;
      const norm = (center / vh - 0.5) * 2; // [-1, 1]
      const shift = Math.max(-24, Math.min(24, norm * 24));
      el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    };

    const unsub = subscribeScroll(() => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(apply);
      }
    });

    return () => {
      unsub();
    };
  }, [subscribeScroll]);

  return <div ref={ref}>{children}</div>;
}
