"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Conflict, ConflictSummary } from "@/lib/engine";
import {
  explainConflict,
  type ExplainConflictContext,
} from "@/lib/explain-conflict";
import type { HighlightTarget } from "./roster-grid";

interface ProcessMeta {
  id: string;
  brandName: string;
  type: string;
  name: string | null;
}

export function ConflictsPanel({
  conflicts,
  summary,
  processMetaById,
  explainContext,
  onSelectTarget,
  onOpenSuggestions,
  onClose,
}: {
  conflicts: Conflict[];
  summary: ConflictSummary;
  processMetaById: Map<string, ProcessMeta>;
  explainContext: ExplainConflictContext;
  onSelectTarget: (target: HighlightTarget) => void;
  onOpenSuggestions: (conflict: Conflict) => void;
  onClose: () => void;
}) {
  const [expandedProc, setExpandedProc] = useState<Record<string, boolean>>({});
  const [gapsSectionOpen, setGapsSectionOpen] = useState(true);

  const mandatoryNonProcess = conflicts.filter(
    (c) =>
      c.severity === "MANDATORY" &&
      c.type !== "CROSS_BRAND_GAP" &&
      !c.processId
  );
  const preferenceConflicts = conflicts.filter(
    (c) => c.severity === "PREFERENCE"
  );

  // Map processId + date -> conflict so clicking a gap date highlights involved employeeIds
  const conflictByProcDate = new Map<string, Conflict>();
  for (const c of conflicts) {
    if (c.processId) {
      conflictByProcDate.set(`${c.processId}:${c.date}`, c);
    }
  }

  return (
    <aside className="flex w-full shrink-0 flex-col rounded-[4px] border border-border bg-card lg:w-96">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-4 py-3">
        <div>
          <h2 className="text-sm font-bold tracking-tight">Conflicts</h2>
          <p className="text-xs text-muted-foreground">
            {summary.bySeverity.MANDATORY} mandatory,{" "}
            {summary.bySeverity.PREFERENCE} preference
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>

      <div
        data-lenis-prevent
        className="max-h-[calc(100vh-20rem)] space-y-4 overflow-y-auto p-3 text-xs"
      >
        {/* Mandatory: Grouped by Process */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setGapsSectionOpen((v) => !v)}
            className="flex w-full items-center justify-between text-left font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            <span className="flex items-center gap-1">
              {gapsSectionOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Process Gaps
            </span>
            <Badge
              variant="outline"
              className={
                summary.byProcess.length > 0
                  ? "border-[#c1121f]/30 bg-[#c1121f]/10 text-[#c1121f]"
                  : "border-border bg-muted text-muted-foreground"
              }
            >
              {summary.byProcess.length}
            </Badge>
          </button>
          {gapsSectionOpen && (
            <>
              {summary.byProcess.length === 0 ? (
                <p className="text-muted-foreground">No process coverage gaps.</p>
              ) : (
            <div className="space-y-1.5">
              {summary.byProcess.map((group) => {
                const meta = processMetaById.get(group.processId);
                const label = meta
                  ? `${meta.brandName} — ${meta.type}${
                      meta.name ? ` (${meta.name})` : ""
                    }`
                  : group.processId;
                const isOpen = Boolean(expandedProc[group.processId]);

                return (
                  <div key={group.processId} className="rounded border p-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProc((prev) => ({
                          ...prev,
                          [group.processId]: !prev[group.processId],
                        }))
                      }
                      className="flex w-full items-center justify-between gap-2 text-left"
                    >
                      <span className="flex items-center gap-1 font-medium">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                        )}
                        {label}
                      </span>
                      <span className="flex items-center gap-1">
                        {group.cause && (
                          <Badge variant="outline" className="text-[10px]">
                            {group.cause}
                          </Badge>
                        )}
                        <Badge variant="destructive" className="text-[10px]">
                          {group.gapDates.length}
                        </Badge>
                      </span>
                    </button>

                    {isOpen && (
                      <div className="mt-2 space-y-1.5 pl-4">
                        {group.gapDates.map((d) => {
                          const c = conflictByProcDate.get(
                            `${group.processId}:${d}`
                          );
                          return (
                            <div
                              key={d}
                              className="flex items-center justify-between gap-1"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectTarget({
                                    employeeIds: c?.employeeIds ?? [],
                                    date: d,
                                  })
                                }
                                title={
                                  c
                                    ? explainConflict(c, explainContext)
                                    : undefined
                                }
                                className="rounded border bg-red-50 px-1.5 py-0.5 font-mono text-[11px] text-red-700 hover:bg-red-100"
                              >
                                {d}
                              </button>
                              {c && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => onOpenSuggestions(c)}
                                >
                                  Suggestions
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
            </>
          )}
        </div>

        {/* Cross-Brand Gaps */}
        {summary.crossBrandGaps.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-muted-foreground">
              Cross-Brand Gaps ({summary.crossBrandGaps.length})
            </div>
            <div className="space-y-1.5">
              {summary.crossBrandGaps.map((c) => (
                <div
                  key={c.id}
                  className="rounded border p-2 space-y-1.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTarget({
                        employeeIds: c.employeeIds,
                        date: c.date,
                      })
                    }
                    className="block w-full text-left hover:underline"
                  >
                    <div className="font-medium text-red-700">{c.date}</div>
                    <div className="text-muted-foreground">
                      {explainConflict(c, explainContext)}
                    </div>
                  </button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onOpenSuggestions(c)}
                  >
                    Suggestions
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Other Mandatory Employee Checks */}
        {mandatoryNonProcess.length > 0 && (
          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-muted-foreground">
              Schedule Violations ({mandatoryNonProcess.length})
            </div>
            <div className="space-y-1.5">
              {mandatoryNonProcess.map((c) => (
                <div key={c.id} className="rounded border p-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTarget({
                        employeeIds: c.employeeIds,
                        date: c.date,
                      })
                    }
                    className="block w-full text-left hover:underline"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-red-700">{c.type}</span>
                      <span className="font-mono text-muted-foreground">
                        {c.date}
                      </span>
                    </div>
                    <div className="text-muted-foreground">
                      {explainConflict(c, explainContext)}
                    </div>
                  </button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => onOpenSuggestions(c)}
                  >
                    Suggestions
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Preferences (collapsed) */}
        <details className="rounded border p-2">
          <summary className="cursor-pointer font-semibold text-muted-foreground">
            Preferences (do not block publishing) ({preferenceConflicts.length})
          </summary>
          <div className="mt-2 space-y-1.5">
            {preferenceConflicts.length === 0 ? (
              <p className="text-muted-foreground">No preference warnings.</p>
            ) : (
              preferenceConflicts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    onSelectTarget({
                      employeeIds: c.employeeIds,
                      date: c.date,
                    })
                  }
                  className="block w-full rounded border p-2 text-left hover:bg-muted/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{c.type}</span>
                    <span className="font-mono text-muted-foreground">
                      {c.date}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    {explainConflict(c, explainContext)}
                  </div>
                </button>
              ))
            )}
          </div>
        </details>
      </div>
    </aside>
  );
}
