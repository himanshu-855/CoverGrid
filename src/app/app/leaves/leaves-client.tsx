"use client";

import { useMemo, useState } from "react";
import { PlaneTakeoff, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { DatePicker } from "@/components/date-picker";
import { MonthPicker } from "@/components/month-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createLeaveAction,
  deleteLeaveAction,
  updateLeaveAction,
  updateLeaveStatusAction,
} from "./actions";

type LeaveType = "PLANNED" | "COMP_OFF";
type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";

interface EmployeeOption {
  id: string;
  name: string;
  podName: string;
}

interface LeaveItem {
  id: string;
  employeeId: string;
  employeeName: string;
  podName: string;
  date: string;
  type: LeaveType;
  status: LeaveStatus;
  note: string | null;
}

export function LeavesClient({
  employees,
  leaves,
}: {
  employees: EmployeeOption[];
  leaves: LeaveItem[];
}) {
  const [employeeFilter, setEmployeeFilter] = useState("__all__");
  const [monthFilter, setMonthFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("__all__");
  const [saving, setSaving] = useState(false);

  // Add / Edit dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveItem | null>(null);
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [type, setType] = useState<LeaveType>("PLANNED");
  const [status, setStatus] = useState<LeaveStatus>("APPROVED");
  const [note, setNote] = useState("");

  const [deleting, setDeleting] = useState<LeaveItem | null>(null);

  const filtered = useMemo(() => {
    return leaves.filter((l) => {
      if (employeeFilter !== "__all__" && l.employeeId !== employeeFilter) {
        return false;
      }
      if (monthFilter && !l.date.startsWith(monthFilter)) {
        return false;
      }
      if (typeFilter !== "__all__" && l.type !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [leaves, employeeFilter, monthFilter, typeFilter]);

  function openAdd() {
    setEditing(null);
    setEmployeeId(employees[0]?.id ?? "");
    setDate("");
    setType("PLANNED");
    setStatus("APPROVED");
    setNote("");
    setDialogOpen(true);
  }

  function openEdit(l: LeaveItem) {
    setEditing(l);
    setEmployeeId(l.employeeId);
    setDate(l.date);
    setType(l.type);
    setStatus(l.status);
    setNote(l.note ?? "");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      employeeId,
      date,
      type,
      status,
      note: note.trim() || null,
    };
    const res = editing
      ? await updateLeaveAction(editing.id, payload)
      : await createLeaveAction(payload);
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Leave on ${date} ${editing ? "updated" : "recorded"}.`);
    setDialogOpen(false);
  }

  async function handleStatusChange(id: string, nextStatus: LeaveStatus) {
    setSaving(true);
    const res = await updateLeaveStatusAction(id, nextStatus);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Leave status updated to ${nextStatus}.`);
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    const res = await deleteLeaveAction(deleting.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeleting(null);
      return;
    }
    toast.success(
      `Leave for ${deleting.employeeName} (${deleting.date}) deleted.`
    );
    setDeleting(null);
  }

  const empFilterLabel =
    employeeFilter === "__all__"
      ? "All Employees"
      : employees.find((e) => e.id === employeeFilter)?.name ?? "All Employees";

  const formEmpLabel =
    employees.find((e) => e.id === employeeId)?.name ?? "Select employee";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Leaves"
        description="Manage planned leaves and comp-offs. Only APPROVED leaves affect the roster; PENDING and REJECTED do not."
        action={
          <Button onClick={openAdd} disabled={employees.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Leave
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-56">
          <Select
            value={employeeFilter}
            onValueChange={(val) => setEmployeeFilter(val ?? "__all__")}
          >
            <SelectTrigger className="w-full bg-card">
              <SelectValue>{empFilterLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Employees</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <MonthPicker
          aria-label="Filter by month"
          className="w-48"
          allowClear
          placeholder="All months"
          value={monthFilter}
          onChange={setMonthFilter}
        />

        <div className="w-44">
          <Select
            value={typeFilter}
            onValueChange={(val) => setTypeFilter(val ?? "__all__")}
          >
            <SelectTrigger className="w-full bg-card">
              <SelectValue>
                {typeFilter === "__all__" ? "All Types" : typeFilter}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Types</SelectItem>
              <SelectItem value="PLANNED">PLANNED</SelectItem>
              <SelectItem value="COMP_OFF">COMP_OFF</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(employeeFilter !== "__all__" ||
          monthFilter !== "" ||
          typeFilter !== "__all__") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEmployeeFilter("__all__");
              setMonthFilter("");
              setTypeFilter("__all__");
            }}
          >
            Reset filters
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={PlaneTakeoff}
          message={
            leaves.length === 0
              ? "No leave records yet."
              : "No leaves match the current filters."
          }
          action={
            leaves.length === 0 ? (
              <Button onClick={openAdd} disabled={employees.length === 0}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add Leave
              </Button>
            ) : undefined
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
                  Employee
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Pod
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Type
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Status
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Note
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((leave) => (
                <TableRow key={leave.id}>
                  <TableCell className="font-mono text-sm">
                    {leave.date}
                  </TableCell>
                  <TableCell className="font-medium">
                    {leave.employeeName}
                  </TableCell>
                  <TableCell>{leave.podName}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{leave.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={leave.status}
                      disabled={saving}
                      onValueChange={(val) =>
                        val && handleStatusChange(leave.id, val as LeaveStatus)
                      }
                    >
                      <SelectTrigger className="h-7 w-32 text-xs">
                        <SelectValue>{leave.status}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="APPROVED">APPROVED</SelectItem>
                        <SelectItem value="PENDING">PENDING</SelectItem>
                        <SelectItem value="REJECTED">REJECTED</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm text-muted-foreground">
                    {leave.note ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(leave)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleting(leave)}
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

      {/* Add / Edit Leave Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Leave" : "Add Leave"}</DialogTitle>
            <DialogDescription>
              Each employee can have at most one leave record per date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label>Employee</Label>
              <Select
                value={employeeId}
                onValueChange={(val) => val && setEmployeeId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{formEmpLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.name} ({emp.podName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="leave-date">Date</Label>
              <DatePicker
                id="leave-date"
                className="w-full"
                value={date}
                onChange={setDate}
                aria-label="Leave date"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={type}
                  onValueChange={(val) => val && setType(val as LeaveType)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{type}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLANNED">PLANNED</SelectItem>
                    <SelectItem value="COMP_OFF">COMP_OFF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={status}
                  onValueChange={(val) => val && setStatus(val as LeaveStatus)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{status}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="APPROVED">APPROVED</SelectItem>
                    <SelectItem value="PENDING">PENDING</SelectItem>
                    <SelectItem value="REJECTED">REJECTED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="leave-note">Note (optional)</Label>
              <Input
                id="leave-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Reason or context"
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
                    : "Create Leave"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Leave Dialog */}
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Leave</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the leave for{" "}
              {deleting?.employeeName} on {deleting?.date}?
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
              {saving ? "Deleting..." : "Delete Leave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
