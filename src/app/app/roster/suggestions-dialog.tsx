"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Conflict, Suggestion } from "@/lib/engine";
import { applySuggestionAction, type GapWithSuggestions } from "./actions";

export function SuggestionCards({
  month,
  conflict,
  suggestions,
  employeeNameById,
  processLabelById,
  onApplied,
}: {
  month: string;
  conflict: Conflict;
  suggestions: Suggestion[];
  employeeNameById: Map<string, string>;
  processLabelById: Map<string, string>;
  onApplied: () => void;
}) {
  const [applyingId, setApplyingId] = useState<string | null>(null);

  async function handleApply(s: Suggestion) {
    setApplyingId(s.id);
    const res = await applySuggestionAction(month, conflict, s.id);
    setApplyingId(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      res.data.revertedToDraft
        ? `Applied: ${res.data.title} (roster reverted to DRAFT).`
        : `Applied: ${res.data.title}.`
    );
    onApplied();
  }

  return (
    <div className="space-y-2">
      {suggestions.map((s) => (
        <div key={s.id} className="rounded-md border p-3 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline">#{s.rank}</Badge>
              <Badge variant={s.applicable ? "secondary" : "outline"}>
                {s.kind}
              </Badge>
              <span className="font-semibold">{s.title}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                -{s.impact.resolved} resolved / +{s.impact.added} added
              </Badge>
              {s.applicable && (
                <Button
                  size="sm"
                  disabled={Boolean(applyingId)}
                  onClick={() => handleApply(s)}
                >
                  {applyingId === s.id ? "Applying..." : "Apply"}
                </Button>
              )}
            </div>
          </div>

          <p className="text-muted-foreground">{s.explanation}</p>

          {(s.changes.length > 0 || s.temporaryAssignment) && (
            <div className="rounded bg-muted/40 p-2 text-[11px] space-y-0.5">
              {s.changes.map((ch, idx) => (
                <div key={idx}>
                  Cell:{" "}
                  <span className="font-medium">
                    {employeeNameById.get(ch.employeeId) ?? ch.employeeId}
                  </span>{" "}
                  on <span className="font-mono">{ch.date}</span>:{" "}
                  {ch.from ?? "MISSING"} &rarr;{" "}
                  <span className="font-semibold">{ch.to}</span> (MANUAL)
                </div>
              ))}
              {s.temporaryAssignment && (
                <div>
                  TemporaryCover:{" "}
                  <span className="font-medium">
                    {employeeNameById.get(s.temporaryAssignment.employeeId) ??
                      s.temporaryAssignment.employeeId}
                  </span>{" "}
                  &rarr;{" "}
                  {processLabelById.get(s.temporaryAssignment.processId) ??
                    s.temporaryAssignment.processId}{" "}
                  on{" "}
                  <span className="font-mono">
                    {s.temporaryAssignment.date}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function SuggestionsDialog({
  month,
  title,
  subtitle,
  gaps,
  employeeNameById,
  processLabelById,
  onClose,
  onApplied,
}: {
  month: string;
  title: string;
  subtitle?: string;
  gaps: GapWithSuggestions[] | null;
  employeeNameById: Map<string, string>;
  processLabelById: Map<string, string>;
  onClose: () => void;
  onApplied: () => void;
}) {
  return (
    <Dialog open={Boolean(gaps)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {subtitle && <DialogDescription>{subtitle}</DialogDescription>}
        </DialogHeader>

        {gaps && gaps.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No new coverage gaps were created.
          </p>
        ) : (
          <div className="space-y-5">
            {gaps?.map((item) => (
              <div
                key={item.conflict.id}
                className="space-y-2 rounded-md border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    {item.conflict.processId
                      ? processLabelById.get(item.conflict.processId) ??
                        item.conflict.type
                      : item.conflict.type}{" "}
                    — <span className="font-mono">{item.conflict.date}</span>
                  </div>
                  <Badge variant="destructive">{item.conflict.type}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.conflict.message}
                </p>

                <SuggestionCards
                  month={month}
                  conflict={item.conflict}
                  suggestions={item.suggestions}
                  employeeNameById={employeeNameById}
                  processLabelById={processLabelById}
                  onApplied={() => {
                    onClose();
                    onApplied();
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
