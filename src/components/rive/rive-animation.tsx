"use client";

import { useEffect, useState, type ReactNode } from "react";
import type RiveComponentType from "@rive-app/react-canvas";

/**
 * Reusable Rive animation wrapper.
 *
 * Where to put `.riv` files:
 * Place compiled Rive files under `public/rive/` (for example `public/rive/empty-state.riv`)
 * and pass `src="/rive/empty-state.riv"`. If the file is missing, fails to load, or the user
 * prefers reduced motion, this component renders `fallback` without logging console errors.
 */
interface RiveAnimationProps {
  src: string;
  width: number;
  height: number;
  fallback: ReactNode;
  className?: string;
}

export function RiveAnimation({
  src,
  width,
  height,
  fallback,
  className,
}: RiveAnimationProps) {
  const [RiveCanvas, setRiveCanvas] = useState<typeof RiveComponentType | null>(
    null
  );

  useEffect(() => {
    let cancelled = false;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    async function load() {
      try {
        const res = await fetch(src, { method: "HEAD" });
        if (!res.ok || cancelled) return;
        const mod = await import("@rive-app/react-canvas");
        if (!cancelled) {
          setRiveCanvas(() => mod.default);
        }
      } catch {
        // Missing asset or network error: quietly keep static fallback.
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!RiveCanvas) {
    return (
      <div
        className={className}
        style={{ width, height }}
        aria-hidden="true"
      >
        {fallback}
      </div>
    );
  }

  return (
    <div className={className} style={{ width, height }}>
      <RiveCanvas src={src} style={{ width, height }} />
    </div>
  );
}
