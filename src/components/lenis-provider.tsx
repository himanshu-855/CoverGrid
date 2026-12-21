"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { registerRafTask } from "@/lib/raf-hub";

/** Set to false to disable Lenis smooth scrolling across the entire landing page. */
export const LANDING_SMOOTH_SCROLL = true;

/** Routes where Lenis smooth scrolling is disabled so native/sticky grid scroll stays exact. */
const LENIS_DISABLED_ROUTES = ["/app/roster"] as const;

const STICKY_NAV_OFFSET = -64;

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export interface ScrollSample {
  scroll: number;
  limit: number;
  progress: number;
}

type ScrollListener = (sample: ScrollSample) => void;

interface LenisContextValue {
  scrollToId: (id: string) => void;
  subscribeScroll: (listener: ScrollListener) => () => void;
}

const LenisContext = createContext<LenisContextValue>({
  scrollToId: (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView();
  },
  subscribeScroll: () => () => {},
});

export function useLenisScroll() {
  return useContext(LenisContext);
}

export function LenisProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const listenersRef = useRef<Set<ScrollListener>>(new Set());
  const prevPathnameRef = useRef<string>(pathname);
  const initialHashHandledRef = useRef(false);

  const isRouteDisabled = LENIS_DISABLED_ROUTES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isLandingDisabled = pathname === "/" && !LANDING_SMOOTH_SCROLL;

  useEffect(() => {
    if (isRouteDisabled || isLandingDisabled) {
      lenisRef.current = null;
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1,
      syncTouch: false,
      autoRaf: false,
    });
    lenisRef.current = lenis;

    const emitSample = () => {
      const limit = lenis.limit || 1;
      const sample: ScrollSample = {
        scroll: lenis.scroll,
        limit,
        progress: Math.min(1, Math.max(0, lenis.scroll / limit)),
      };
      for (const listener of listenersRef.current) {
        listener(sample);
      }
    };

    const unsubScroll = lenis.on("scroll", emitSample);
    const unregisterRaf = registerRafTask(
      (now) => lenis.raf(now),
      () => true
    );

    if (!initialHashHandledRef.current && window.location.hash) {
      initialHashHandledRef.current = true;
      const id = window.location.hash.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (target) {
        window.requestAnimationFrame(() => {
          lenis.scrollTo(target, {
            offset: STICKY_NAV_OFFSET,
            duration: 1.2,
            easing: easeOutExpo,
          });
        });
      }
    } else {
      initialHashHandledRef.current = true;
    }

    const onMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        unregisterRaf();
        unsubScroll();
        lenis.destroy();
        lenisRef.current = null;
      }
    };
    mq.addEventListener("change", onMotionChange);

    return () => {
      mq.removeEventListener("change", onMotionChange);
      unregisterRaf();
      unsubScroll();
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [isRouteDisabled, isLandingDisabled]);

  // Reset scroll to top on Next.js App Router route change
  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, {
        offset: STICKY_NAV_OFFSET,
        duration: 1.2,
        easing: easeOutExpo,
      });
      return;
    }
    el.scrollIntoView();
  }, []);

  const subscribeScroll = useCallback((listener: ScrollListener) => {
    listenersRef.current.add(listener);
    // Fallback native scroll listener when Lenis is disabled (e.g. reduced motion or LANDING_SMOOTH_SCROLL = false)
    const onNativeScroll = () => {
      if (lenisRef.current) return;
      const scroll = window.scrollY;
      const limit = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      listener({
        scroll,
        limit,
        progress: Math.min(1, Math.max(0, scroll / limit)),
      });
    };
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    return () => {
      listenersRef.current.delete(listener);
      window.removeEventListener("scroll", onNativeScroll);
    };
  }, []);

  return (
    <LenisContext.Provider value={{ scrollToId, subscribeScroll }}>
      {children}
    </LenisContext.Provider>
  );
}
