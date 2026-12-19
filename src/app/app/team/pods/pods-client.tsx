"use client";

import { useState } from "react";
import { Network, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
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
  createPodAction,
  deletePodAction,
  updatePodAction,
} from "./actions";

interface PodItem {
  id: string;
  name: string;
  leadId: string | null;
  leadName: string | null;
  employeeCount: number;
  brandCount: number;
  employees: Array<{ id: string; name: string; active: boolean }>;
}

export function PodsClient({ pods }: { pods: PodItem[] }) {
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingPod, setEditingPod] = useState<PodItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editLeadId, setEditLeadId] = useState<string>("__none__");

  const [deletingPod, setDeletingPod] = useState<PodItem | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createPodAction({ name: newName });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Pod "${newName.trim()}" created.`);
    setNewName("");
    setAddOpen(false);
  }

  function openEdit(pod: PodItem) {
    setEditingPod(pod);
    setEditName(pod.name);
    setEditLeadId(pod.leadId ?? "__none__");
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPod) return;
    setSaving(true);
    const res = await updatePodAction(editingPod.id, {
      name: editName,
      leadId: editLeadId === "__none__" ? null : editLeadId,
    });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Pod "${editName.trim()}" updated.`);
    setEditingPod(null);
  }

  async function handleDelete() {
    if (!deletingPod) return;
    setSaving(true);
    const res = await deletePodAction(deletingPod.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeletingPod(null);
      return;
    }
    toast.success(`Pod "${deletingPod.name}" deleted.`);
    setDeletingPod(null);
  }

  const selectedLeadLabel =
    editLeadId === "__none__"
      ? "No pod lead"
      : editingPod?.employees.find((e) => e.id === editLeadId)?.name ??
        "Select pod lead";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Team"
        title="Pods"
        description="Group employees and brands into pods, and assign each pod's lead."
        action={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Pod
          </Button>
        }
      />

      {pods.length === 0 ? (
        <EmptyState
          icon={Network}
          message="No pods yet. Add a pod to group employees and brands."
          action={
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Pod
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
                  Pod Name
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Pod Lead
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Employees
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Brands
                </TableHead>
                <TableHead className="text-right text-[11px] font-semibold uppercase tracking-[0.08em]">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pods.map((pod) => (
                <TableRow key={pod.id} className="hover:bg-background/80">
                  <TableCell className="py-2 font-semibold">{pod.name}</TableCell>
                  <TableCell className="py-2">
                    {pod.leadName ? (
                      <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/10 text-foreground"
                      >
                        {pod.leadName}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        Unassigned
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="py-2 text-right font-mono tabular-nums">
                    {pod.employeeCount}
                  </TableCell>
                  <TableCell className="py-2 text-right font-mono tabular-nums">
                    {pod.brandCount}
                  </TableCell>
                  <TableCell className="py-2 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(pod)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeletingPod(pod)}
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

      {/* Add Pod Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Pod</DialogTitle>
            <DialogDescription>
              Create a new pod. You can assign a pod lead after adding employees to it.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pod-new-name">Pod Name</Label>
              <Input
                id="pod-new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Alpha Pod"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Create Pod"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Pod Dialog */}
      <Dialog
        open={Boolean(editingPod)}
        onOpenChange={(open) => !open && setEditingPod(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Pod</DialogTitle>
            <DialogDescription>
              Rename the pod or select its lead from employees in this pod.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="pod-edit-name">Pod Name</Label>
              <Input
                id="pod-edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Pod Lead</Label>
              <Select
                value={editLeadId}
                onValueChange={(val) => setEditLeadId(val ?? "__none__")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{selectedLeadLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No pod lead</SelectItem>
                  {editingPod?.employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.name}
                      {!emp.active ? " (Inactive)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editingPod && editingPod.employees.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No employees belong to this pod yet.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPod(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Pod Dialog */}
      <Dialog
        open={Boolean(deletingPod)}
        onOpenChange={(open) => !open && setDeletingPod(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Pod</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deletingPod?.name}&rdquo;?
              Pods with assigned employees or brands cannot be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingPod(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleDelete}
            >
              {saving ? "Deleting..." : "Delete Pod"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
