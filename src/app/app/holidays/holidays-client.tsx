"use client";

import { useState } from "react";
import { CalendarOff, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createHolidayAction,
  deleteHolidayAction,
  updateHolidayAction,
} from "./actions";

interface HolidayItem {
  id: string;
  date: string;
  name: string;
}

export function HolidaysClient({ holidays }: { holidays: HolidayItem[] }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<HolidayItem | null>(null);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<HolidayItem | null>(null);

  function openAdd() {
    setEditing(null);
    setDate("");
    setName("");
    setDialogOpen(true);
  }

  function openEdit(h: HolidayItem) {
    setEditing(h);
    setDate(h.date);
    setName(h.name);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = editing
      ? await updateHolidayAction(editing.id, { date, name })
      : await createHolidayAction({ date, name });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Holiday "${name.trim()}" (${date}) ${editing ? "updated" : "added"}.`
    );
    setDialogOpen(false);
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    const res = await deleteHolidayAction(deleting.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeleting(null);
      return;
    }
    toast.success(`Holiday "${deleting.name}" deleted.`);
    setDeleting(null);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Holidays"
        description="Public holidays used by EXCEPT_HOLIDAYS and EXCEPT_SUN_AND_HOLIDAYS process calendars."
        action={
          <Button onClick={openAdd}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Holiday
          </Button>
        }
      />

      {holidays.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          message="No holidays configured yet."
          action={
            <Button onClick={openAdd}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Holiday
            </Button>
          }
        />
      ) : (
        <div
          data-lenis-prevent
          className="max-h-[70vh] overflow-auto rounded-[4px] border border-border bg-card"
        >
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted">
              <TableRow className="hover:bg-muted">
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Date
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Name
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {holidays.map((h) => (
                <TableRow key={h.id} className="hover:bg-background/80">
                  <TableCell className="py-2 font-mono text-sm">
                    {h.date}
                  </TableCell>
                  <TableCell className="py-2 font-medium">{h.name}</TableCell>
                  <TableCell className="py-2 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(h)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleting(h)}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit Holiday Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Holiday" : "Add Holiday"}
            </DialogTitle>
            <DialogDescription>
              Specify the holiday date (UTC YYYY-MM-DD) and name.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="holiday-date">Date</Label>
              <DatePicker
                id="holiday-date"
                className="w-full"
                value={date}
                onChange={setDate}
                aria-label="Holiday date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-name">Holiday Name</Label>
              <Input
                id="holiday-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Republic Day"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save Changes"
                    : "Create Holiday"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Holiday Dialog */}
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Holiday</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleting?.name}&rdquo; (
              {deleting?.date})?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleDelete}
            >
              {saving ? "Deleting..." : "Delete Holiday"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
