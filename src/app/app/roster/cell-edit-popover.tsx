"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Conflict, RosterCell, RosterCellStatus } from "@/lib/engine";
import type { CellSnapshot } from "@/lib/roster-edit";
import { previewCellAction, updateCellAction } from "./actions";

export interface EditingCellTarget {
  employeeId: string;
  employeeName: string;
  date: string;
  currentCell: RosterCell | null;
}

interface PreviewState {
  added: Conflict[];
  resolved: Conflict[];
  unchanged: number;
  newMandatoryCount: number;
  isWorkOnApprovedLeave: boolean;
}

export function CellEditDialog(props: {
  month: string;
  target: EditingCellTarget | null;
  isHoliday: boolean;
  holidayName?: string;
  processLabelById: Map<string, string>;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!props.target) return null;
  return (
    <CellEditDialogInner
      key={`${props.target.employeeId}:${props.target.date}`}
      {...props}
      target={props.target}
    />
  );
}

function CellEditDialogInner({
  month,
  target,
  isHoliday,
  holidayName,
  processLabelById,
  onClose,
  onSaved,
}: {
  month: string;
  target: EditingCellTarget;
  isHoliday: boolean;
  holidayName?: string;
  processLabelById: Map<string, string>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<RosterCellStatus>(
    target.currentCell?.status ?? "WORK"
  );
  const [locked, setLocked] = useState<boolean>(
    target.currentCell?.locked ?? true
  );
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    previewCellAction(month, target.employeeId, target.date, status, locked).then(
      (res) => {
        if (cancelled) return;
        setPreviewLoading(false);
        if (!res.ok) {
          setPreviewError(res.error);
          setPreview(null);
          return;
        }
        setPreview(res.data);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [month, target.employeeId, target.date, status, locked]);

  const expectedBefore: CellSnapshot | null = target.currentCell
    ? {
        status: target.currentCell.status,
        locked: target.currentCell.locked,
        source: target.currentCell.source,
      }
    : null;

  async function handleApply() {
    if (!target) return;
    setSaving(true);
    const res = await updateCellAction(
      month,
      target.employeeId,
      target.date,
      status,
      locked,
      expectedBefore
    );
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    const deltaMsg = `+${res.data.added.length} / -${res.data.resolved.length} conflicts`;
    toast.success(
      res.data.revertedToDraft
        ? `Updated cell (${deltaMsg}). Roster reverted to DRAFT.`
        : `Updated cell (${deltaMsg}).`
    );
    onClose();
    onSaved();
  }

  const hasNewConflicts = (preview?.added.length ?? 0) > 0;

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Edit Cell — {target.employeeName} ({target.date})
          </DialogTitle>
          <DialogDescription>
            {holidayName ? `Public Holiday: ${holidayName}. ` : ""}
            Current:{" "}
            {target.currentCell
              ? `${target.currentCell.status} (${target.currentCell.source}${
                  target.currentCell.locked ? ", locked" : ""
                })`
              : "Missing"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={status}
              onValueChange={(v) => {
                if (!v) return;
                setPreviewLoading(true);
                setPreviewError(null);
                setStatus(v as RosterCellStatus);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{status}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="WORK">WORK</SelectItem>
                <SelectItem value="WEEKLY_OFF">WEEKLY_OFF</SelectItem>
                <SelectItem value="LEAVE">LEAVE</SelectItem>
                <SelectItem value="COMP_OFF">COMP_OFF</SelectItem>
                {isHoliday && <SelectItem value="HOLIDAY">HOLIDAY</SelectItem>}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <input
                id="cell-lock-toggle"
                type="checkbox"
                checked={locked}
                onChange={(e) => {
                  setPreviewLoading(true);
                  setPreviewError(null);
                  setLocked(e.target.checked);
                }}
                className="h-4 w-4 rounded border"
              />
              <Label htmlFor="cell-lock-toggle">Lock cell</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Locked and manual cells stay fixed through Regenerate. Unlocking
              an AUTO cell lets the generator move it.
            </p>
          </div>

          {(status === "LEAVE" || status === "COMP_OFF") && (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
              Editing a leave/comp-off cell here changes the roster only — it
              does not create a Leave record. Lock this cell to keep it through
              Regenerate.{" "}
              <Link href="/app/leaves" className="font-medium underline">
                Go to Leaves
              </Link>
            </div>
          )}

          {preview?.isWorkOnApprovedLeave && (
            <div className="rounded-md border border-red-300 bg-red-50 p-2.5 text-xs text-red-800">
              Warning: This employee has an approved leave on {target.date}.
              Setting WORK will create a <strong>WORK_ON_LEAVE</strong>{" "}
              conflict.
            </div>
          )}

          {/* Delta Preview */}
          <div className="rounded-md border bg-muted/30 p-3 text-xs">
            {previewLoading ? (
              <p className="text-muted-foreground">Calculating impact...</p>
            ) : previewError ? (
              <p className="text-red-600">{previewError}</p>
            ) : preview ? (
              <div className="space-y-2">
                <div className="font-medium">
                  This will create {preview.added.length} new conflict(s) and
                  resolve {preview.resolved.length}.
                </div>

                {preview.added.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-semibold text-red-700">
                      Added ({preview.added.length}):
                    </div>
                    <ul className="max-h-28 space-y-1 overflow-y-auto">
                      {preview.added.map((c) => (
                        <li key={c.id} className="rounded bg-red-50 p-1.5">
                          <div className="flex items-center justify-between gap-1 font-medium text-red-800">
                            <span>
                              {c.processId
                                ? processLabelById.get(c.processId) ?? c.type
                                : c.type}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {c.date}
                            </Badge>
                          </div>
                          <div className="text-red-700">{c.message}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {preview.resolved.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-semibold text-green-700">
                      Resolved ({preview.resolved.length}):
                    </div>
                    <ul className="max-h-24 space-y-1 overflow-y-auto">
                      {preview.resolved.map((c) => (
                        <li key={c.id} className="rounded bg-green-50 p-1.5">
                          <div className="flex items-center justify-between gap-1 font-medium text-green-800">
                            <span>
                              {c.processId
                                ? processLabelById.get(c.processId) ?? c.type
                                : c.type}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {c.date}
                            </Badge>
                          </div>
                          <div className="text-green-700">{c.message}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={hasNewConflicts ? "destructive" : "default"}
            disabled={saving || previewLoading || Boolean(previewError)}
            onClick={handleApply}
          >
            {saving
              ? "Saving..."
              : hasNewConflicts
                ? "Apply anyway"
                : "Apply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
