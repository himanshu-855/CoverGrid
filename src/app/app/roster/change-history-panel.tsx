"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ChangeLogItem {
  id: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export function ChangeHistoryPanel({
  logs,
  canUndo,
  undoing,
  onUndo,
  onClose,
}: {
  logs: ChangeLogItem[];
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
                {typeof log.details.title === "string"
                  ? log.details.title
                  : typeof log.details.employeeName === "string"
                    ? `${log.details.employeeName} (${
                        Array.isArray(log.details.dates)
                          ? log.details.dates.join(", ")
                          : ""
                      })`
                    : typeof log.details.date === "string"
                      ? `Date ${log.details.date}`
                      : `Month ${String(log.details.month ?? "")}`}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
