"use client";

interface RafSubscriber {
  fn: (now: number) => void;
  isActive: () => boolean;
}

const subscribers = new Map<symbol, RafSubscriber>();
let rafId: number | null = null;
let visibilityBound = false;

function handleVisibilityChange() {
  if (document.hidden) {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  } else {
    kickRafHub();
  }
}

function step(now: number) {
  rafId = null;
  if (typeof document !== "undefined" && document.hidden) return;

  let anyActive = false;
  for (const sub of subscribers.values()) {
    if (sub.isActive()) {
      anyActive = true;
      sub.fn(now);
    }
  }

  if (anyActive) {
    rafId = window.requestAnimationFrame(step);
  }
}

export function kickRafHub() {
  if (typeof window === "undefined") return;
  if (typeof document !== "undefined" && document.hidden) return;
  if (rafId !== null) return;

  for (const sub of subscribers.values()) {
    if (sub.isActive()) {
      rafId = window.requestAnimationFrame(step);
      break;
    }
  }
}

export function registerRafTask(
  fn: (now: number) => void,
  isActive: () => boolean
): () => void {
  const id = Symbol("raf-task");

  if (!visibilityBound && typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    visibilityBound = true;
  }

  subscribers.set(id, { fn, isActive });
  if (isActive()) {
    kickRafHub();
  }

  return () => {
    subscribers.delete(id);
    if (subscribers.size === 0) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (visibilityBound && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        visibilityBound = false;
      }
    }
  };
}
