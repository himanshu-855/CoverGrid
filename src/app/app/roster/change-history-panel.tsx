"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ChangeLogItem {
  id: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

function formatChangeLogMessage(
  log: ChangeLogItem,
  employeeNameById: Map<string, string>
): string {
  const d = log.details;
  switch (log.action) {
    case "ROSTER_GENERATED":
      return `Generated ${String(d.month ?? "")}: ${String(
        d.workDays ?? 0
      )} work days, ${String(d.weeklyOffDays ?? 0)} weekly offs, ${String(
        d.gapsRemaining ?? 0
      )} gap(s)${
        Number(d.droppedTemporaryCovers ?? 0) > 0
          ? `, dropped ${String(d.droppedTemporaryCovers)} orphan temporary cover(s)`
          : ""
      }.`;

    case "ROSTER_PUBLISHED":
      return `Published ${String(d.month ?? "")} roster (${String(
        d.preferenceCount ?? 0
      )} preference warnings).`;

    case "ROSTER_PUBLISHED_WITH_CONFLICTS":
      return `Published ${String(d.month ?? "")} with ${String(
        d.mandatoryCount ?? 0
      )} acknowledged mandatory conflict(s).`;

    case "CELL_UPDATED": {
      const empName =
        employeeNameById.get(String(d.employeeId ?? "")) ??
        String(d.employeeId ?? "Employee");
      const before = (d.before as { status?: string } | null)?.status ?? "NONE";
      const after = (d.after as { status?: string } | null)?.status ?? "NONE";
      return `${empName} on ${String(d.date ?? "")}: ${before} → ${after} (+${String(
        d.addedCount ?? 0
      )} / -${String(d.resolvedCount ?? 0)} conflicts)${
        d.revertedToDraft ? " [reverted to DRAFT]" : ""
      }.`;
    }

    case "CELL_UNDONE": {
      const empName =
        employeeNameById.get(String(d.employeeId ?? "")) ??
        String(d.employeeId ?? "Employee");
      return `Undid edit for ${empName} on ${String(d.date ?? "")}${
        d.removedTemporaryCover ? " (removed temporary cover)" : ""
      }.`;
    }

    case "LEAVE_ADDED_AFTER_GEN": {
      const dates = Array.isArray(d.dates) ? d.dates.join(", ") : "";
      return `Added ${String(d.type ?? "PLANNED")} leave for ${String(
        d.employeeName ?? "employee"
      )} (${dates}); ${String(d.newGapCount ?? 0)} new gap(s).`;
    }

    case "SUGGESTION_APPLIED":
      return `Applied ${String(d.kind ?? "suggestion")}: ${String(
        d.title ?? ""
      )}${d.revertedToDraft ? " [reverted to DRAFT]" : ""}.`;

    default:
      return `${log.action} (${String(d.month ?? "")})`;
  }
}

export function ChangeHistoryPanel({
  logs,
  employeeNameById,
  canUndo,
  undoing,
  onUndo,
  onClose,
}: {
  logs: ChangeLogItem[];
  employeeNameById: Map<string, string>;
  canUndo: boolean;
  undoing: boolean;
  onUndo: () => void;
  onClose: () => void;
}) {
  return (
    <aside className="flex w-full shrink-0 flex-col rounded-md border bg-background lg:w-96">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Change History</h2>
          <p className="text-xs text-muted-foreground">
            Recent roster edits, suggestions, and generations
          </p>
        </div>
        <div className="flex items-center gap-1">
          {canUndo && (
            <Button
              size="sm"
              variant="outline"
              disabled={undoing}
              onClick={onUndo}
            >
              {undoing ? "Undoing..." : "Undo last"}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      <div className="max-h-[calc(100vh-20rem)] space-y-2 overflow-y-auto p-3 text-xs">
        {logs.length === 0 ? (
          <p className="text-muted-foreground">No changes recorded yet.</p>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="rounded border p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="text-[10px]">
                  {log.action}
                </Badge>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {log.createdAt.slice(0, 19).replace("T", " ")}Z
                </span>
              </div>
              <div className="text-muted-foreground break-words">
                {formatChangeLogMessage(log, employeeNameById)}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
