"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { EngineEmployee } from "@/lib/engine";
import {
  addLeaveAndSuggestAction,
  type GapWithSuggestions,
} from "./actions";

export function AddLeaveDialog({
  month,
  open,
  employees,
  onOpenChange,
  onCreated,
}: {
  month: string;
  open: boolean;
  employees: EngineEmployee[];
  onOpenChange: (open: boolean) => void;
  onCreated: (result: {
    employeeName: string;
    addedDates: string[];
    newGaps: GapWithSuggestions[];
  }) => void;
}) {
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? "");
  const [startDate, setStartDate] = useState(`${month}-01`);
  const [endDate, setEndDate] = useState(`${month}-01`);
  const [type, setType] = useState<"PLANNED" | "COMP_OFF">("PLANNED");
  const [saving, setSaving] = useState(false);

  const selectedEmp = employees.find((e) => e.id === employeeId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await addLeaveAndSuggestAction(month, {
      employeeId,
      startDate,
      endDate,
      type,
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }

    toast.success(
      `Added ${res.data.addedDates.length} APPROVED leave day(s) for ${
        selectedEmp?.name ?? "employee"
      }. ${res.data.newGaps.length} new coverage gap(s) detected.`
    );
    onOpenChange(false);
    onCreated({
      employeeName: selectedEmp?.name ?? "Employee",
      addedDates: res.data.addedDates,
      newGaps: res.data.newGaps,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Leave After Generation</DialogTitle>
          <DialogDescription>
            Creates APPROVED Leave record(s), marks the roster cells as MANUAL
            unlocked, and finds ranked resolutions for any new gaps.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Employee</Label>
            <Select
              value={employeeId}
              onValueChange={(v) => v && setEmployeeId(v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {selectedEmp?.name ?? "Select employee"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-leave-start">Start Date</Label>
              <DatePicker
                id="add-leave-start"
                className="w-full"
                value={startDate}
                onChange={(val) => {
                  setStartDate(val);
                  if (val > endDate) setEndDate(val);
                }}
                aria-label="Leave start date"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-leave-end">End Date</Label>
              <DatePicker
                id="add-leave-end"
                className="w-full"
                value={endDate}
                min={startDate}
                onChange={setEndDate}
                aria-label="Leave end date"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Leave Type</Label>
            <Select
              value={type}
              onValueChange={(v) => v && setType(v as "PLANNED" | "COMP_OFF")}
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !employeeId}>
              {saving ? "Adding..." : "Add Leave & Check Impact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
