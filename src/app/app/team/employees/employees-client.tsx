"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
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
  createEmployeeAction,
  deleteEmployeeAction,
  toggleEmployeeActiveAction,
  updateEmployeeAction,
} from "./actions";

const WEEKDAYS = [
  { value: 0, short: "Sun" },
  { value: 1, short: "Mon" },
  { value: 2, short: "Tue" },
  { value: 3, short: "Wed" },
  { value: 4, short: "Thu" },
  { value: 5, short: "Fri" },
  { value: 6, short: "Sat" },
] as const;

interface EmployeeItem {
  id: string;
  name: string;
  email: string | null;
  podId: string;
  podName: string;
  isPodLead: boolean;
  preferredOffDays: number[];
  maxConsecutiveWorkDays: number;
  active: boolean;
  assignmentCount: number;
  leaveCount: number;
  assignedProcesses: Array<{
    processId: string;
    brandName: string;
    processType: string;
    processName: string | null;
    role: string;
  }>;
}

interface PodOption {
  id: string;
  name: string;
}

export function EmployeesClient({
  pods,
  employees,
}: {
  pods: PodOption[];
  employees: EmployeeItem[];
}) {
  const [podFilter, setPodFilter] = useState<string>("__all__");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  // Add / Edit dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeItem | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [podId, setPodId] = useState(pods[0]?.id ?? "");
  const [preferredOffDays, setPreferredOffDays] = useState<number[]>([0]);
  const [maxConsecutiveWorkDays, setMaxConsecutiveWorkDays] = useState(6);
  const [active, setActive] = useState(true);

  // Deactivate warning dialog
  const [deactivating, setDeactivating] = useState<EmployeeItem | null>(null);
  // Delete dialog
  const [deleting, setDeleting] = useState<EmployeeItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (podFilter !== "__all__" && emp.podId !== podFilter) return false;
      if (q && !emp.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [employees, podFilter, search]);

  function openAdd() {
    setEditing(null);
    setName("");
    setEmail("");
    setPodId(pods[0]?.id ?? "");
    setPreferredOffDays([0]);
    setMaxConsecutiveWorkDays(6);
    setActive(true);
    setDialogOpen(true);
  }

  function openEdit(emp: EmployeeItem) {
    setEditing(emp);
    setName(emp.name);
    setEmail(emp.email ?? "");
    setPodId(emp.podId);
    setPreferredOffDays([...emp.preferredOffDays]);
    setMaxConsecutiveWorkDays(emp.maxConsecutiveWorkDays);
    setActive(emp.active);
    setDialogOpen(true);
  }

  function toggleOffDay(day: number) {
    setPreferredOffDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b)
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name,
      email: email.trim() || null,
      podId,
      preferredOffDays,
      maxConsecutiveWorkDays: Number(maxConsecutiveWorkDays),
      active,
    };

    if (editing) {
      const res = await updateEmployeeAction(editing.id, payload);
      setSaving(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.data.clearedPodLead) {
        toast.success(
          `Updated "${name.trim()}". Previous pod lead link was cleared because pod changed.`
        );
      } else {
        toast.success(`Employee "${name.trim()}" updated.`);
      }
      setDialogOpen(false);
    } else {
      const res = await createEmployeeAction(payload);
      setSaving(false);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Employee "${name.trim()}" created.`);
      setDialogOpen(false);
    }
  }

  async function handleToggleActive(emp: EmployeeItem) {
    if (emp.active && emp.assignmentCount > 0) {
      setDeactivating(emp);
      return;
    }
    setSaving(true);
    const res = await toggleEmployeeActiveAction(emp.id, !emp.active);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${emp.name} marked as ${!emp.active ? "active" : "inactive"}.`
    );
  }

  async function confirmDeactivate() {
    if (!deactivating) return;
    setSaving(true);
    const res = await toggleEmployeeActiveAction(deactivating.id, false);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeactivating(null);
      return;
    }
    toast.warning(
      `${deactivating.name} deactivated. ${deactivating.assignmentCount} assigned process(es) lost coverage.`
    );
    setDeactivating(null);
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    const res = await deleteEmployeeAction(deleting.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeleting(null);
      return;
    }
    toast.success(`Employee "${deleting.name}" deleted.`);
    setDeleting(null);
  }

  const podFilterLabel =
    podFilter === "__all__"
      ? "All Pods"
      : pods.find((p) => p.id === podFilter)?.name ?? "All Pods";

  const formPodLabel =
    pods.find((p) => p.id === podId)?.name ?? "Select pod";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="text-sm text-muted-foreground">
            Manage team members, pod assignments, preferred off days, and work limits.
          </p>
        </div>
        <Button onClick={openAdd} disabled={pods.length === 0}>
          Add Employee
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-56">
          <Select
            value={podFilter}
            onValueChange={(val) => setPodFilter(val ?? "__all__")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{podFilterLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Pods</SelectItem>
              {pods.map((pod) => (
                <SelectItem key={pod.id} value={pod.id}>
                  {pod.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Input
          className="w-64"
          placeholder="Search by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="text-sm text-muted-foreground">
          Showing {filtered.length} of {employees.length}
        </span>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Pod</TableHead>
              <TableHead>Preferred Off Days</TableHead>
              <TableHead className="text-right">Max Consec. Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Assignments</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No employees match the current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((emp) => (
                <TableRow key={emp.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{emp.name}</span>
                      {emp.isPodLead && (
                        <Badge variant="secondary">Pod Lead</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{emp.podName}</TableCell>
                  <TableCell>
                    {emp.preferredOffDays.length === 0 ? (
                      <span className="text-sm text-muted-foreground">None</span>
                    ) : (
                      emp.preferredOffDays
                        .map(
                          (d) =>
                            WEEKDAYS.find((w) => w.value === d)?.short ?? d
                        )
                        .join(", ")
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {emp.maxConsecutiveWorkDays}
                  </TableCell>
                  <TableCell>
                    <Badge variant={emp.active ? "default" : "outline"}>
                      {emp.active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {emp.assignmentCount}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(emp)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={saving}
                        onClick={() => handleToggleActive(emp)}
                      >
                        {emp.active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeleting(emp)}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add / Edit Employee Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Employee" : "Add Employee"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Moving an employee to another pod clears their pod lead status if they led their previous pod."
                : "Create a new employee and assign them to a pod."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="emp-name">Name</Label>
              <Input
                id="emp-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-email">Email (optional)</Label>
              <Input
                id="emp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@covergrid.in"
              />
            </div>
            <div className="space-y-2">
              <Label>Pod</Label>
              <Select
                value={podId}
                onValueChange={(val) => val && setPodId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{formPodLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {pods.map((pod) => (
                    <SelectItem key={pod.id} value={pod.id}>
                      {pod.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Preferred Off Days</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((day) => {
                  const selected = preferredOffDays.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      onClick={() => toggleOffDay(day.value)}
                    >
                      {day.short}
                    </Button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-max-days">Max Consecutive Work Days</Label>
              <Input
                id="emp-max-days"
                type="number"
                min={1}
                max={31}
                value={maxConsecutiveWorkDays}
                onChange={(e) =>
                  setMaxConsecutiveWorkDays(Number(e.target.value))
                }
                required
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="emp-active"
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border"
              />
              <Label htmlFor="emp-active">Active</Label>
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
                    : "Create Employee"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Deactivate Warning Dialog */}
      <Dialog
        open={Boolean(deactivating)}
        onOpenChange={(open) => !open && setDeactivating(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate Employee with Assignments?</DialogTitle>
            <DialogDescription>
              &ldquo;{deactivating?.name}&rdquo; is currently assigned to{" "}
              {deactivating?.assignmentCount} process(es). Deactivating them
              is allowed, but these processes will lose coverage:
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm">
            {deactivating?.assignedProcesses.map((proc) => (
              <li key={proc.processId}>
                <span className="font-medium">{proc.brandName}</span> —{" "}
                {proc.processType}
                {proc.processName ? ` (${proc.processName})` : ""} [{proc.role}]
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeactivating(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={confirmDeactivate}
            >
              {saving ? "Deactivating..." : "Deactivate Anyway"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Employee Dialog */}
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Employee</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleting?.name}&rdquo;?
              Employees with assignments, leaves, roster entries, or pod lead
              status cannot be deleted.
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
              {saving ? "Deleting..." : "Delete Employee"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
