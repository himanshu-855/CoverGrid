"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEP_DURATION_MS = 2200;

const STEPS = [
  {
    id: 0,
    label: "1. Sole owner goes on leave",
    description:
      "Aarav Sharma (GlowVeda CS sole owner) takes planned leave on Dec 28.",
    badgeText: "Leave recorded",
    badgeClass: "border-border bg-muted text-foreground",
  },
  {
    id: 1,
    label: "2. Matching day flags No cover",
    description:
      "Validator flags Dec 28 on GlowVeda CS: 0 assignees working, 1 mandatory gap.",
    badgeText: "No cover",
    badgeClass: "border-[#c1121f]/40 bg-[#c1121f]/12 text-[#c1121f]",
  },
  {
    id: 2,
    label: "3. Ranked backup suggestion appears",
    description:
      "Engine proposes Sneha Iyer as temporary backup cover with zero impact on her own brands.",
    badgeText: "1 suggestion ready",
    badgeClass: "border-[#92400e]/30 bg-[#f59e0b]/20 text-[#92400e]",
  },
  {
    id: 3,
    label: "4. Apply — gap resolved",
    description:
      "Temporary cover applied on Dec 28. GlowVeda CS is covered and the chip turns green.",
    badgeText: "Covered",
    badgeClass: "border-[#14532d]/30 bg-[#85fc83] text-[#14532d]",
  },
] as const;

const DAYS = [
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
  "29",
  "30",
  "31",
  "01",
  "02",
  "03",
];

// Index 7 is Dec 28 (the leave day) — always visible in both 7-day mobile slice (indices 4..10) and 14-day desktop
const ROWS: Array<{ name: string; role: string; base: string[] }> = [
  {
    name: "Aarav S.",
    role: "GlowVeda CS",
    base: ["W", "W", "W", "W", "H", "W", "O", "L", "W", "W", "W", "H", "W", "O"],
  },
  {
    name: "Priya N.",
    role: "KhaadiCraft",
    base: ["W", "W", "W", "O", "H", "W", "W", "W", "L", "W", "W", "H", "O", "W"],
  },
  {
    name: "Sneha I.",
    role: "UrbanThread",
    base: ["W", "O", "W", "W", "W", "W", "W", "O", "W", "W", "O", "W", "W", "W"],
  },
  {
    name: "Nikhil A.",
    role: "KetoKraft CS",
    base: ["W", "W", "W", "W", "H", "O", "H", "W", "W", "W", "W", "H", "O", "W"],
  },
  {
    name: "Tanvi K.",
    role: "KetoKraft CS",
    base: ["L", "W", "W", "W", "H", "W", "H", "W", "W", "O", "W", "H", "W", "W"],
  },
];

function cellClass(code: string, isGapCell: boolean, isRecoveredCell: boolean) {
  if (isGapCell) {
    return "bg-[#c1121f]/15 text-[#c1121f] ring-2 ring-inset ring-[#c1121f]";
  }
  if (isRecoveredCell) {
    return "bg-[#85fc83] text-[#14532d] ring-2 ring-inset ring-[#14532d]";
  }
  switch (code) {
    case "O":
      return "bg-[#e5e7eb] text-[#374151]";
    case "L":
      return "bg-[#dbeafe] text-[#1e3a8a]";
    case "H":
      return "bg-[#ede9fe] text-[#5b21b6]";
    default:
      return "bg-card text-foreground";
  }
}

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

export function HeroStory() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );
  const [manualStep, setManualStep] = useState<number | null>(null);
  const [inView, setInView] = useState<boolean>(true);

  const step = manualStep ?? (reducedMotion ? 3 : 0);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || reducedMotion) return;
    const id = window.setInterval(() => {
      setManualStep((s) => ((s ?? 0) + 1) % STEPS.length);
    }, STEP_DURATION_MS);
    return () => window.clearInterval(id);
  }, [inView, reducedMotion]);

  const current = STEPS[step];

  return (
    <div
      ref={containerRef}
      className="rounded-[4px] border border-border bg-card p-4"
      aria-label="Interactive sample roster conflict resolution story"
    >
      {/* Top Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <span className="rounded-[4px] border border-border bg-background px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Sample data
          </span>
          <span
            className={cn(
              "rounded-[4px] border px-2 py-0.5 text-xs font-semibold",
              current.badgeClass
            )}
          >
            {current.badgeText}
          </span>
        </div>

        <div className="flex items-center gap-1" role="tablist" aria-label="Story steps">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={step === s.id}
              aria-label={s.label}
              onClick={() => setManualStep(s.id)}
              className={cn(
                "h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1",
                step === s.id
                  ? "w-6 bg-primary"
                  : "w-2.5 bg-border hover:bg-foreground/40"
              )}
            />
          ))}
        </div>
      </div>

      {/* Mini Roster Grid (7 days below sm, 14 days sm+) */}
      <div className="overflow-hidden rounded-[4px] border border-border">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-muted text-muted-foreground">
              <th className="border-r border-b border-border px-2 py-1.5 text-left font-semibold">
                Team
              </th>
              {DAYS.map((d, idx) => {
                const mobileVisible = idx >= 4 && idx <= 10; // 7 days on mobile
                return (
                  <th
                    key={`${d}-${idx}`}
                    className={cn(
                      "border-r border-b border-border px-1 py-1.5 text-center font-mono font-semibold last:border-r-0",
                      !mobileVisible && "hidden sm:table-cell",
                      idx === 7 && "bg-background text-foreground"
                    )}
                  >
                    {d}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, rowIdx) => (
              <tr key={row.name} className="border-b border-border last:border-b-0">
                <td className="border-r border-border bg-card px-2 py-1.5">
                  <div className="font-semibold text-foreground">{row.name}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {row.role}
                  </div>
                </td>
                {row.base.map((code, colIdx) => {
                  const mobileVisible = colIdx >= 4 && colIdx <= 10;
                  const isTargetAaravLeave = rowIdx === 0 && colIdx === 7;
                  const isSnehaCover = rowIdx === 2 && colIdx === 7;
                  const displayCode =
                    isSnehaCover && step === 3 ? "W" : code;
                  const isGapCell = isTargetAaravLeave && (step === 1 || step === 2);
                  const isRecoveredCell =
                    (isTargetAaravLeave || isSnehaCover) && step === 3;

                  return (
                    <td
                      key={colIdx}
                      className={cn(
                        "border-r border-border py-1.5 text-center font-mono font-semibold last:border-r-0",
                        !mobileVisible && "hidden sm:table-cell",
                        cellClass(displayCode, isGapCell, isRecoveredCell)
                      )}
                    >
                      {displayCode}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Suggestion Preview Strip (Steps 2 & 3) */}
      <div className="mt-3 rounded-[4px] border border-border bg-background p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-foreground">
              {step >= 2
                ? "Backup cover • Sneha Iyer → GlowVeda CS (Dec 28)"
                : current.label}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground" aria-live="polite">
              {current.description}
            </p>
          </div>
          {step === 2 && (
            <Button
              type="button"
              size="sm"
              onClick={() => setManualStep(3)}
            >
              Apply
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
