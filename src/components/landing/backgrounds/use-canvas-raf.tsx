"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { kickRafHub, registerRafTask } from "@/lib/raf-hub";

interface MotionControlContextValue {
  paused: boolean;
  togglePaused: () => void;
  pausedRef: RefObject<boolean>;
}

const MotionControlContext = createContext<MotionControlContextValue | null>(
  null
);

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

export function MotionControlProvider({ children }: { children: ReactNode }) {
  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [manualPaused, setManualPaused] = useState<boolean | null>(null);
  const paused = manualPaused ?? prefersReduced;
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const togglePaused = useCallback(() => {
    setManualPaused((prev) => {
      const current = prev ?? prefersReduced;
      const next = !current;
      pausedRef.current = next;
      if (!next) {
        kickRafHub();
      }
      return next;
    });
  }, [prefersReduced]);

  return (
    <MotionControlContext.Provider
      value={{ paused, togglePaused, pausedRef }}
    >
      {children}
    </MotionControlContext.Provider>
  );
}

export function useMotionControl() {
  const ctx = useContext(MotionControlContext);
  if (!ctx) {
    throw new Error(
      "useMotionControl must be used inside MotionControlProvider"
    );
  }
  return ctx;
}

/**
 * Registers a canvas with the shared single rAF hub, ResizeObserver (DPR capped at 2),
 * and IntersectionObserver. Never calls setState from inside draw().
 */
export function useCanvasRaf(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  drawFrame: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    elapsedMs: number
  ) => void
) {
  const { paused, pausedRef } = useMotionControl();
  const drawRef = useRef(drawFrame);

  useEffect(() => {
    drawRef.current = drawFrame;
  }, [drawFrame]);

  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const visibleRef = useRef(true);
  const lastNowRef = useRef(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (!paused) {
      lastNowRef.current = 0;
      kickRafHub();
    }
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const renderCurrent = (elapsedMs: number) => {
      const { width, height, dpr } = sizeRef.current;
      if (width <= 0 || height <= 0) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current(ctx, width, height, elapsedMs);
    };

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const width = Math.max(0, Math.floor(rect.width));
      const height = Math.max(0, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      sizeRef.current = { width, height, dpr };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      renderCurrent(elapsedRef.current);
    };

    const ro = new ResizeObserver(() => {
      syncSize();
    });
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const io = new IntersectionObserver(
      (entries) => {
        const isVis = entries[0]?.isIntersecting ?? true;
        visibleRef.current = isVis;
        if (isVis && !pausedRef.current) {
          lastNowRef.current = 0;
          kickRafHub();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(canvas);

    const unregister = registerRafTask(
      (now) => {
        if (lastNowRef.current === 0) {
          lastNowRef.current = now;
        }
        const dt = Math.min(64, Math.max(0, now - lastNowRef.current));
        lastNowRef.current = now;
        elapsedRef.current += dt;
        renderCurrent(elapsedRef.current);
      },
      () => visibleRef.current && !pausedRef.current
    );

    syncSize();

    return () => {
      unregister();
      ro.disconnect();
      io.disconnect();
    };
  }, [canvasRef, pausedRef]);
}
