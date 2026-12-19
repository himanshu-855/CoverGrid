"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/** Routes where Lenis smooth scrolling is disabled so native/sticky grid scroll stays exact. */
const LENIS_DISABLED_ROUTES = ["/app/roster"] as const;

export function LenisProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isDisabledRoute = LENIS_DISABLED_ROUTES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  useEffect(() => {
    if (isDisabledRoute) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.0,
      smoothWheel: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [isDisabledRoute]);

  return <>{children}</>;
}
