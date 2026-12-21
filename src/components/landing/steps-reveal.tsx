"use client";

import { useEffect, useRef, useState } from "react";
import { ContourLines } from "@/components/landing/backgrounds/contour-lines";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StepsReveal() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [generated, setGenerated] = useState(true);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={sectionRef}
      className={cn(
        "grid gap-4 md:grid-cols-3 transition-opacity duration-500",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      {/* Step 01: Generate */}
      <div className="relative overflow-hidden rounded-[4px] border border-border bg-card p-3">
        <ContourLines seed={0.4} />
        <div className="relative z-10 flex h-full flex-col justify-between rounded-[4px] border border-border bg-card p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#b90830]">
                01 / Generate
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Sample data
              </span>
            </div>
            <h3 className="mt-2 text-lg font-bold tracking-tight">
              Place weekly offs by risk
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Most-constrained employees are scheduled first, balancing coverage
              slack, preferred off days, and Sunday fairness.
            </p>
          </div>
          <div className="mt-4 space-y-2 rounded-[4px] border border-border bg-background p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Dec 2026 Draft</span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setGenerated((g) => !g)}
              >
                {generated ? "Reset preview" : "Generate"}
              </Button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px]">
              {(generated
                ? ["W", "W", "W", "W", "W", "W", "O"]
                : ["-", "-", "-", "-", "-", "-", "-"]
              ).map((c, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "rounded-[2px] border border-border py-1",
                    c === "O"
                      ? "bg-[#e5e7eb] text-[#374151]"
                      : "bg-card text-foreground"
                  )}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Step 02: Validate */}
      <div className="relative overflow-hidden rounded-[4px] border border-border bg-card p-3">
        <ContourLines seed={2.1} />
        <div className="relative z-10 flex h-full flex-col justify-between rounded-[4px] border border-border bg-card p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#b90830]">
                02 / Validate
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Sample data
              </span>
            </div>
            <h3 className="mt-2 text-lg font-bold tracking-tight">
              Group every gap by process
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Every saved or edited cell runs against 11 validator checks with
              explicit root causes and expandable dates.
            </p>
          </div>
          <div className="mt-4 space-y-1.5 rounded-[4px] border border-border bg-background p-3 text-xs">
            <div className="flex items-center justify-between rounded-[2px] border border-border bg-card px-2 py-1.5">
              <span className="font-semibold">GlowVeda — CS</span>
              <span className="rounded-[2px] border border-[#c1121f]/30 bg-[#c1121f]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#c1121f]">
                SOLE_OWNER_OFF
              </span>
            </div>
            <div className="flex items-center justify-between rounded-[2px] border border-border bg-card px-2 py-1.5">
              <span className="font-semibold">KetoKraft — CS</span>
              <span className="rounded-[2px] border border-[#c1121f]/30 bg-[#c1121f]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#c1121f]">
                PARTIAL_TEAM_OFF
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step 03: Fix */}
      <div className="relative overflow-hidden rounded-[4px] border border-border bg-card p-3">
        <ContourLines seed={4.3} />
        <div className="relative z-10 flex h-full flex-col justify-between rounded-[4px] border border-border bg-card p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#b90830]">
                03 / Fix
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Sample data
              </span>
            </div>
            <h3 className="mt-2 text-lg font-bold tracking-tight">
              Apply ranked resolutions
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Compare temporary backup cover, weekly-off swaps, or comp-off
              shifts scored by real delta impact before applying.
            </p>
          </div>
          <div className="mt-4 rounded-[4px] border border-border bg-background p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold">Backup cover</span>
              <span className="rounded-[2px] border border-[#14532d]/20 bg-[#85fc83] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#14532d]">
                -1 gap / +0 new
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Assign Sneha Iyer as temporary cover on Dec 28. Undo anytime from
              Change history.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
