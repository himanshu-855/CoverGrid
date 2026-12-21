"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQ_ITEMS = [
  {
    q: "What does it solve?",
    a: "D2C operations teams manage multiple brands and process calendars (24/7 CS vs weekday-only accounting) with shared or sole-owner staff. CoverGrid generates monthly rosters that enforce rolling 7-day rest rules and immediately surface any day a process drops below minimum coverage.",
  },
  {
    q: "What happens when one person owns a whole brand?",
    a: "If a single-employee process runs 365 days a year with no backup, every weekly off or approved leave creates an unavoidable gap. CoverGrid still schedules their rest day, flags the exact dates as SOLE_OWNER_OFF or SOLE_OWNER_LEAVE, and offers temporary backup cover suggestions from teammates with slack.",
  },
  {
    q: "Are mandatory and preference rules different?",
    a: "Yes. Mandatory checks (coverage gaps, missing weekly offs, max consecutive work days, work on approved leave) block clean publishing unless explicitly acknowledged. Preference checks (non-preferred off days, Sunday spread) are advisory warnings and never block publishing.",
  },
  {
    q: "Can I edit a roster by hand?",
    a: "Yes. Click or keyboard-activate any cell in the roster grid to preview the exact validateDelta conflict impact before saving. Manual cells can be locked so Regenerate preserves them, and every manual edit or applied suggestion can be undone.",
  },
  {
    q: "Does it need AI to work?",
    a: "No. Scheduling, validation, delta previews, ranked suggestions, and plain-language conflict explanations are all deterministic TypeScript functions verified by automated tests — the same inputs always produce the same roster.",
  },
  {
    q: "Is there sample data?",
    a: "Yes. The repository includes a deterministic seed script with pods, employees, D2C brands, Indian holidays, leaves, and documented conflict scenarios so you can explore every workflow out of the box.",
  },
] as const;

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) {
    const total = FAQ_ITEMS.length;
    let targetIdx: number | null = null;

    if (e.key === "ArrowDown") {
      targetIdx = (idx + 1) % total;
    } else if (e.key === "ArrowUp") {
      targetIdx = (idx - 1 + total) % total;
    } else if (e.key === "Home") {
      targetIdx = 0;
    } else if (e.key === "End") {
      targetIdx = total - 1;
    }

    if (targetIdx !== null) {
      e.preventDefault();
      buttonRefs.current[targetIdx]?.focus();
    }
  }

  return (
    <div className="divide-y divide-border border-t border-b border-border">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        const panelId = `faq-panel-${idx}`;
        const btnId = `faq-btn-${idx}`;

        return (
          <div key={item.q}>
            <h3>
              <button
                ref={(el) => {
                  buttonRefs.current[idx] = el;
                }}
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className="group flex min-h-[64px] w-full items-center justify-between gap-4 py-4 text-left text-[17px] font-medium text-foreground/85 transition-colors hover:bg-[rgba(15,0,3,0.03)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                <span>{item.q}</span>
                <Plus
                  className={cn(
                    "h-5 w-5 shrink-0 text-foreground transition-transform duration-200 motion-reduce:transition-none",
                    isOpen && "rotate-45"
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              aria-hidden={!isOpen}
              inert={!isOpen}
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none",
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <p className="max-w-[62ch] pb-6 text-[15px] leading-[1.7] text-muted-foreground">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
