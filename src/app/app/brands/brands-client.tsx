"use client";

import { useState } from "react";
import { Building2, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { DatePicker } from "@/components/date-picker";
import { cn } from "@/lib/utils";
import {
  calendarTypeBadgeClass,
  calendarTypeShortLabel,
} from "@/lib/ui-badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import type { DayOverrideInput } from "@/lib/schemas";
import {
  createBrandAction,
  createProcessAction,
  deleteBrandAction,
  deleteProcessAction,
  updateBrandAction,
  updateProcessAction,
} from "./actions";

const PROCESS_TYPES = ["CS", "ACC", "RETENTION", "NDR", "OTHER"] as const;
const CALENDAR_TYPES = [
  { value: "ALL_365", label: "ALL_365 (365 days)" },
  { value: "EXCEPT_HOLIDAYS", label: "EXCEPT_HOLIDAYS" },
  { value: "EXCEPT_SUN_AND_HOLIDAYS", label: "EXCEPT_SUN_AND_HOLIDAYS" },
] as const;

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type ProcessType = (typeof PROCESS_TYPES)[number];
type CalendarType = (typeof CALENDAR_TYPES)[number]["value"];

interface ProcessItem {
  id: string;
  brandId: string;
  type: ProcessType;
  name: string | null;
  calendarType: CalendarType;
  minCoverage: number;
  dayOverrides: DayOverrideInput[];
  assignmentCount: number;
  assignees: Array<{ employeeId: string; employeeName: string; role: string }>;
}

interface BrandItem {
  id: string;
  name: string;
  podId: string;
  active: boolean;
  distinctEmployeeCount: number;
  processes: ProcessItem[];
}

interface PodGroup {
  id: string;
  name: string;
  brands: BrandItem[];
}

interface OverrideDraft {
  mode: "weekday" | "date";
  weekday: number;
  date: string;
  minCoverage: number;
}

export function BrandsClient({ pods }: { pods: PodGroup[] }) {
  const [expandedBrands, setExpandedBrands] = useState<Record<string, boolean>>(
    {}
  );
  const [saving, setSaving] = useState(false);

  // Brand dialog
  const [brandDialogOpen, setBrandDialogOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<BrandItem | null>(null);
  const [brandName, setBrandName] = useState("");
  const [brandPodId, setBrandPodId] = useState(pods[0]?.id ?? "");
  const [brandActive, setBrandActive] = useState(true);
  const [deletingBrand, setDeletingBrand] = useState<BrandItem | null>(null);

  // Process dialog
  const [processDialogOpen, setProcessDialogOpen] = useState(false);
  const [processBrandId, setProcessBrandId] = useState("");
  const [processBrandName, setProcessBrandName] = useState("");
  const [editingProcess, setEditingProcess] = useState<ProcessItem | null>(
    null
  );
  const [procType, setProcType] = useState<ProcessType>("CS");
  const [procName, setProcName] = useState("");
  const [procCalendar, setProcCalendar] = useState<CalendarType>("ALL_365");
  const [procMinCoverage, setProcMinCoverage] = useState(1);
  const [overrides, setOverrides] = useState<OverrideDraft[]>([]);
  const [deletingProcess, setDeletingProcess] = useState<{
    brandName: string;
    process: ProcessItem;
  } | null>(null);

  function toggleExpand(brandId: string) {
    setExpandedBrands((prev) => ({ ...prev, [brandId]: !prev[brandId] }));
  }

  function openAddBrand(defaultPodId?: string) {
    setEditingBrand(null);
    setBrandName("");
    setBrandPodId(defaultPodId ?? pods[0]?.id ?? "");
    setBrandActive(true);
    setBrandDialogOpen(true);
  }

  function openEditBrand(brand: BrandItem) {
    setEditingBrand(brand);
    setBrandName(brand.name);
    setBrandPodId(brand.podId);
    setBrandActive(brand.active);
    setBrandDialogOpen(true);
  }

  async function handleSaveBrand(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: brandName,
      podId: brandPodId,
      active: brandActive,
    };
    const res = editingBrand
      ? await updateBrandAction(editingBrand.id, payload)
      : await createBrandAction(payload);
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Brand "${brandName.trim()}" ${editingBrand ? "updated" : "created"}.`
    );
    setBrandDialogOpen(false);
  }

  async function handleDeleteBrand() {
    if (!deletingBrand) return;
    setSaving(true);
    const res = await deleteBrandAction(deletingBrand.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeletingBrand(null);
      return;
    }
    toast.success(`Brand "${deletingBrand.name}" deleted.`);
    setDeletingBrand(null);
  }

  function openAddProcess(brand: BrandItem) {
    setEditingProcess(null);
    setProcessBrandId(brand.id);
    setProcessBrandName(brand.name);
    setProcType("CS");
    setProcName("");
    setProcCalendar("ALL_365");
    setProcMinCoverage(1);
    setOverrides([]);
    setProcessDialogOpen(true);
  }

  function openEditProcess(brand: BrandItem, proc: ProcessItem) {
    setEditingProcess(proc);
    setProcessBrandId(brand.id);
    setProcessBrandName(brand.name);
    setProcType(proc.type);
    setProcName(proc.name ?? "");
    setProcCalendar(proc.calendarType);
    setProcMinCoverage(proc.minCoverage);
    setOverrides(
      proc.dayOverrides.map((ov) =>
        ov.date
          ? {
              mode: "date",
              weekday: 1,
              date: ov.date,
              minCoverage: ov.minCoverage,
            }
          : {
              mode: "weekday",
              weekday: ov.weekday ?? 1,
              date: "",
              minCoverage: ov.minCoverage,
            }
      )
    );
    setProcessDialogOpen(true);
  }

  function addOverrideRow() {
    setOverrides((prev) => [
      ...prev,
      { mode: "weekday", weekday: 1, date: "", minCoverage: 2 },
    ]);
  }

  function updateOverrideRow(index: number, patch: Partial<OverrideDraft>) {
    setOverrides((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  }

  function removeOverrideRow(index: number) {
    setOverrides((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSaveProcess(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const dayOverrides: DayOverrideInput[] = overrides.map((ov) =>
      ov.mode === "date"
        ? { date: ov.date.trim(), minCoverage: Number(ov.minCoverage) }
        : { weekday: Number(ov.weekday), minCoverage: Number(ov.minCoverage) }
    );

    const payload = {
      brandId: processBrandId,
      type: procType,
      name: procName.trim() || null,
      calendarType: procCalendar,
      minCoverage: Number(procMinCoverage),
      dayOverrides,
    };

    const res = editingProcess
      ? await updateProcessAction(editingProcess.id, payload)
      : await createProcessAction(payload);
    setSaving(false);

    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Process ${procType} ${editingProcess ? "updated" : "added"} for ${processBrandName}.`
    );
    setExpandedBrands((prev) => ({ ...prev, [processBrandId]: true }));
    setProcessDialogOpen(false);
  }

  async function handleDeleteProcess() {
    if (!deletingProcess) return;
    setSaving(true);
    const res = await deleteProcessAction(deletingProcess.process.id);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      setDeletingProcess(null);
      return;
    }
    toast.success(
      `Process ${deletingProcess.process.type} deleted from ${deletingProcess.brandName}.`
    );
    setDeletingProcess(null);
  }

  const brandPodLabel =
    pods.find((p) => p.id === brandPodId)?.name ?? "Select pod";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Brands & Processes"
        description="Configure D2C brands by pod, their operating processes, calendars, and day overrides."
        action={
          <Button onClick={() => openAddBrand()} disabled={pods.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Brand
          </Button>
        }
      />

      {pods.length === 0 ? (
        <EmptyState
          icon={Building2}
          message="Create a pod first before adding brands."
        />
      ) : (
        <div className="space-y-6">
          {pods.map((pod) => (
            <Card
              key={pod.id}
              className="rounded-[4px] border border-border bg-card shadow-none"
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <CardTitle className="text-lg font-bold tracking-tight">
                    {pod.name}
                  </CardTitle>
                  <span className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                    {pod.brands.length} brands
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openAddBrand(pod.id)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Brand
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                {pod.brands.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No brands in this pod yet.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {pod.brands.map((brand) => {
                      const isExpanded = Boolean(expandedBrands[brand.id]);
                      const resourceLabel =
                        brand.distinctEmployeeCount === 0
                          ? "unassigned"
                          : brand.distinctEmployeeCount === 1
                            ? "single-resource"
                            : "multi-resource";
                      const resourceClass =
                        brand.distinctEmployeeCount === 0
                          ? "border-[#c1121f]/30 bg-[#c1121f]/10 text-[#c1121f]"
                          : brand.distinctEmployeeCount === 1
                            ? "border-[#f59e0b]/40 bg-[#f59e0b]/15 text-[#92400e]"
                            : "border-[#14532d]/20 bg-[#85fc83]/45 text-[#14532d]";

                      return (
                        <div
                          key={brand.id}
                          className={cn(
                            "rounded-[4px] border border-border bg-background/50",
                            isExpanded && "md:col-span-2"
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => toggleExpand(brand.id)}
                                aria-label={
                                  isExpanded
                                    ? `Collapse ${brand.name}`
                                    : `Expand ${brand.name}`
                                }
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </Button>
                              <button
                                type="button"
                                onClick={() => toggleExpand(brand.id)}
                                className="text-left text-base font-bold tracking-tight hover:underline"
                              >
                                {brand.name}
                              </button>
                              <Badge variant="outline" className={resourceClass}>
                                {resourceLabel}
                              </Badge>
                              {!brand.active && (
                                <Badge variant="outline">Inactive</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openAddProcess(brand)}
                              >
                                Add Process
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openEditBrand(brand)}
                              >
                                Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setDeletingBrand(brand)}
                              >
                                Delete
                              </Button>
                            </div>
                          </div>

                          {/* Coverage requirement chips */}
                          <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 bg-card px-4 py-2">
                            {brand.processes.length === 0 ? (
                              <span className="text-xs text-muted-foreground">
                                No processes configured
                              </span>
                            ) : (
                              brand.processes.map((proc) => (
                                <span
                                  key={proc.id}
                                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-background px-2 py-0.5 text-xs"
                                >
                                  <span className="font-semibold">
                                    {proc.type}
                                  </span>
                                  <span
                                    className={`rounded-[2px] border px-1 py-0 text-[10px] font-medium ${calendarTypeBadgeClass(proc.calendarType)}`}
                                  >
                                    {calendarTypeShortLabel(proc.calendarType)}
                                  </span>
                                  <span className="font-mono text-[11px] text-muted-foreground">
                                    min {proc.minCoverage}
                                    {proc.dayOverrides.length > 0
                                      ? ` (+${proc.dayOverrides.length})`
                                      : ""}
                                  </span>
                                </span>
                              ))
                            )}
                          </div>

                          {isExpanded && (
                            <div
                              data-lenis-prevent
                              className="overflow-auto border-t border-border bg-card p-3"
                            >
                              {brand.processes.length === 0 ? (
                                <p className="py-2 text-sm text-muted-foreground">
                                  No processes configured for this brand.
                                </p>
                              ) : (
                                <Table>
                                  <TableHeader className="bg-muted">
                                    <TableRow className="hover:bg-muted">
                                      <TableHead>Process</TableHead>
                                      <TableHead>Calendar</TableHead>
                                      <TableHead className="text-right">
                                        Min Coverage
                                      </TableHead>
                                      <TableHead>Day Overrides</TableHead>
                                      <TableHead>Assignees</TableHead>
                                      <TableHead className="text-right">
                                        Actions
                                      </TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {brand.processes.map((proc) => (
                                      <TableRow key={proc.id}>
                                        <TableCell className="font-medium">
                                          {proc.type}
                                          {proc.name ? ` (${proc.name})` : ""}
                                        </TableCell>
                                        <TableCell className="text-xs font-mono">
                                          <Badge
                                            variant="outline"
                                            className={calendarTypeBadgeClass(
                                              proc.calendarType
                                            )}
                                          >
                                            {proc.calendarType}
                                          </Badge>
                                        </TableCell>
                                        <TableCell className="text-right font-mono tabular-nums">
                                          {proc.minCoverage}
                                        </TableCell>
                                        <TableCell className="text-xs">
                                          {proc.dayOverrides.length === 0 ? (
                                            <span className="text-muted-foreground">
                                              None
                                            </span>
                                          ) : (
                                            proc.dayOverrides
                                              .map((ov) =>
                                                ov.date
                                                ? `${ov.date}: ${ov.minCoverage}`
                                                : `${
                                                    WEEKDAY_NAMES[
                                                      ov.weekday ?? 0
                                                    ]
                                                  }: ${ov.minCoverage}`
                                            )
                                            .join(", ")
                                        )}
                                      </TableCell>
                                      <TableCell className="text-xs">
                                        {proc.assignees.length === 0 ? (
                                          <span className="text-red-600 font-medium">
                                            Unassigned
                                          </span>
                                        ) : (
                                          proc.assignees
                                            .map(
                                              (a) =>
                                                `${a.employeeName} (${a.role})`
                                            )
                                            .join(", ")
                                        )}
                                      </TableCell>
                                      <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                              openEditProcess(brand, proc)
                                            }
                                          >
                                            Edit
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="destructive"
                                            onClick={() =>
                                              setDeletingProcess({
                                                brandName: brand.name,
                                                process: proc,
                                              })
                                            }
                                          >
                                            Delete
                                          </Button>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Brand Dialog */}
      <Dialog open={brandDialogOpen} onOpenChange={setBrandDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingBrand ? "Edit Brand" : "Add Brand"}
            </DialogTitle>
            <DialogDescription>
              Brands belong to a pod and contain one or more operational processes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveBrand} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="brand-name">Brand Name</Label>
              <Input
                id="brand-name"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Pod</Label>
              <Select
                value={brandPodId}
                onValueChange={(val) => val && setBrandPodId(val)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{brandPodLabel}</SelectValue>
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
            <div className="flex items-center gap-2">
              <input
                id="brand-active"
                type="checkbox"
                checked={brandActive}
                onChange={(e) => setBrandActive(e.target.checked)}
                className="h-4 w-4 rounded border"
              />
              <Label htmlFor="brand-active">Active</Label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBrandDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingBrand
                    ? "Save Changes"
                    : "Create Brand"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Brand Dialog */}
      <Dialog
        open={Boolean(deletingBrand)}
        onOpenChange={(open) => !open && setDeletingBrand(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Brand</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deletingBrand?.name}
              &rdquo;? Brands with processes cannot be deleted until their
              processes are removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingBrand(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleDeleteBrand}
            >
              {saving ? "Deleting..." : "Delete Brand"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Process Dialog */}
      <Dialog open={processDialogOpen} onOpenChange={setProcessDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingProcess ? "Edit Process" : "Add Process"} —{" "}
              {processBrandName}
            </DialogTitle>
            <DialogDescription>
              Configure process type, operating calendar, minimum coverage, and
              per-day overrides.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProcess} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Process Type</Label>
                <Select
                  value={procType}
                  onValueChange={(val) => val && setProcType(val as ProcessType)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{procType}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PROCESS_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="proc-name">Optional Label</Label>
                <Input
                  id="proc-name"
                  value={procName}
                  onChange={(e) => setProcName(e.target.value)}
                  placeholder="e.g. Evening Shift"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Calendar Type</Label>
                <Select
                  value={procCalendar}
                  onValueChange={(val) =>
                    val && setProcCalendar(val as CalendarType)
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{procCalendar}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {CALENDAR_TYPES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="proc-min-cov">Min Coverage</Label>
                <Input
                  id="proc-min-cov"
                  type="number"
                  min={1}
                  value={procMinCoverage}
                  onChange={(e) => setProcMinCoverage(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Day Overrides</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addOverrideRow}
                >
                  Add Override
                </Button>
              </div>
              {overrides.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No overrides. Base min coverage applies on all open days.
                </p>
              ) : (
                <div className="space-y-2">
                  {overrides.map((ov, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center gap-2 rounded-md border p-2"
                    >
                      <Select
                        value={ov.mode}
                        onValueChange={(val) =>
                          val &&
                          updateOverrideRow(idx, {
                            mode: val as "weekday" | "date",
                          })
                        }
                      >
                        <SelectTrigger className="w-28">
                          <SelectValue>
                            {ov.mode === "weekday" ? "Weekday" : "Date"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weekday">Weekday</SelectItem>
                          <SelectItem value="date">Date</SelectItem>
                        </SelectContent>
                      </Select>

                      {ov.mode === "weekday" ? (
                        <Select
                          value={String(ov.weekday)}
                          onValueChange={(val) =>
                            val !== null &&
                            updateOverrideRow(idx, { weekday: Number(val) })
                          }
                        >
                          <SelectTrigger className="w-28">
                            <SelectValue>
                              {WEEKDAY_NAMES[ov.weekday] ?? "Sun"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {WEEKDAY_NAMES.map((w, wIdx) => (
                              <SelectItem key={w} value={String(wIdx)}>
                                {w} ({wIdx})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <DatePicker
                          className="w-40"
                          value={ov.date}
                          onChange={(val) =>
                            updateOverrideRow(idx, { date: val })
                          }
                          aria-label="Override date"
                        />
                      )}

                      <Input
                        type="number"
                        min={1}
                        className="w-20"
                        aria-label="Override min coverage"
                        value={ov.minCoverage}
                        onChange={(e) =>
                          updateOverrideRow(idx, {
                            minCoverage: Number(e.target.value),
                          })
                        }
                        required
                      />

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeOverrideRow(idx)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProcessDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingProcess
                    ? "Save Changes"
                    : "Create Process"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Process Dialog */}
      <Dialog
        open={Boolean(deletingProcess)}
        onOpenChange={(open) => !open && setDeletingProcess(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Process</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              {deletingProcess?.brandName} {deletingProcess?.process.type}?
              Processes with assigned employees cannot be deleted until
              unassigned.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingProcess(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleDeleteProcess}
            >
              {saving ? "Deleting..." : "Delete Process"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
