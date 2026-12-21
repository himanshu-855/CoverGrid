"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, Lock } from "lucide-react";
import { toast } from "sonner";
import { MonthPicker } from "@/components/month-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import { weekdayOf } from "@/lib/dates";
import type {
  Conflict,
  ConflictSummary,
  EngineAssignment,
  EngineEmployee,
  EngineProcess,
  ProcessCoverage,
  Roster,
  RosterCell,
  TemporaryCoverEntry,
} from "@/lib/engine";
import {
  generateRosterAction,
  getSuggestionsForConflictAction,
  publishRosterAction,
  runDemoScenarioAction,
  undoLastEditAction,
  type GapWithSuggestions,
} from "./actions";
import { AddLeaveDialog } from "./add-leave-dialog";
import {
  CellEditDialog,
  type EditingCellTarget,
} from "./cell-edit-popover";
import {
  ChangeHistoryPanel,
  type ChangeLogItem,
} from "./change-history-panel";
import { ConflictsPanel } from "./conflicts-panel";
import { RosterGrid, type HighlightTarget } from "./roster-grid";
import { SuggestionsDialog } from "./suggestions-dialog";

interface PodInfo {
  id: string;
  name: string;
  leadId: string | null;
}

interface BrandInfo {
  id: string;
  name: string;
  podId: string;
}

interface HolidayInfo {
  date: string;
  name: string;
}

interface RosterRecordInfo {
  id: string;
  month: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
}

export interface RosterPageProps {
  month: string;
  dates: string[];
  pods: PodInfo[];
  brands: BrandInfo[];
  employees: EngineEmployee[];
  processes: EngineProcess[];
  assignments: EngineAssignment[];
  holidays: HolidayInfo[];
  temporaryCovers: TemporaryCoverEntry[];
  changeLogs: ChangeLogItem[];
  approvedLeaveKeys: string[];
  canUndo: boolean;
  rosterRecord: RosterRecordInfo | null;
  roster: Roster;
  coverage: ProcessCoverage[];
  conflicts: Conflict[];
  summary: ConflictSummary;
}

export function RosterClient({
  month,
  dates,
  pods,
  brands,
  employees,
  processes,
  assignments,
  holidays,
  temporaryCovers,
  changeLogs,
  approvedLeaveKeys,
  canUndo,
  rosterRecord,
  roster,
  coverage,
  conflicts,
  summary,
}: RosterPageProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("company");
  const [companyPodFilter, setCompanyPodFilter] = useState("__all__");
  const [selectedPodId, setSelectedPodId] = useState(pods[0]?.id ?? "");
  const [selectedBrandId, setSelectedBrandId] = useState(brands[0]?.id ?? "");
  const [selectedProcessId, setSelectedProcessId] = useState(
    processes[0]?.id ?? ""
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(
    employees.find((e) => e.active)?.id ?? employees[0]?.id ?? ""
  );

  const [showConflicts, setShowConflicts] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [addLeaveOpen, setAddLeaveOpen] = useState(false);
  const [suggestionsModal, setSuggestionsModal] = useState<{
    title: string;
    subtitle?: string;
    gaps: GapWithSuggestions[];
  } | null>(null);
  const [runningDemo, setRunningDemo] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<HighlightTarget | null>(null);
  const [generating, setGenerating] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [ackDialogOpen, setAckDialogOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<EditingCellTarget | null>(
    null
  );

  const employeeNameById = useMemo(
    () => new Map(employees.map((e) => [e.id, e.name])),
    [employees]
  );

  const brandNameById = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  );

  const approvedLeaveKeySet = useMemo(
    () => new Set(approvedLeaveKeys),
    [approvedLeaveKeys]
  );

  const processLabelById = useMemo(() => {
    const map = new Map<string, string>();
    const bMap = new Map(brands.map((b) => [b.id, b.name]));
    for (const p of processes) {
      const bName = bMap.get(p.brandId) ?? "Unknown";
      map.set(p.id, `${bName} ${p.type}${p.name ? ` (${p.name})` : ""}`);
    }
    return map;
  }, [brands, processes]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.active),
    [employees]
  );

  const podNameById = useMemo(
    () => new Map(pods.map((p) => [p.id, p.name])),
    [pods]
  );
  const podLeadIds = useMemo(
    () =>
      new Set(
        pods.map((p) => p.leadId).filter((id): id is string => Boolean(id))
      ),
    [pods]
  );
  const brandById = useMemo(
    () => new Map(brands.map((b) => [b.id, b])),
    [brands]
  );
  const holidaysByDate = useMemo(
    () => new Map(holidays.map((h) => [h.date, h.name])),
    [holidays]
  );
  const processMetaById = useMemo(() => {
    const map = new Map<
      string,
      { id: string; brandName: string; type: string; name: string | null }
    >();
    for (const p of processes) {
      map.set(p.id, {
        id: p.id,
        brandName: brandById.get(p.brandId)?.name ?? "Unknown",
        type: p.type,
        name: p.name,
      });
    }
    return map;
  }, [processes, brandById]);

  // Outlines & corner dots strictly from validateRoster & computeCoverage results.
  // Amber dot only applies to COVERED_TIGHT or backup-reliant processes with 2+ assignees.
  const { redCellKeys, amberCellKeys } = useMemo(() => {
    const red = new Set<string>();
    const amber = new Set<string>();

    const assigneesByProcess = new Map<string, Set<string>>();
    for (const a of assignments) {
      let set = assigneesByProcess.get(a.processId);
      if (!set) {
        set = new Set<string>();
        assigneesByProcess.set(a.processId, set);
      }
      set.add(a.employeeId);
    }

    for (const c of conflicts) {
      if (c.severity !== "MANDATORY") continue;
      for (const eid of c.employeeIds) {
        red.add(`${eid}:${c.date}`);
      }
    }

    for (const cov of coverage) {
      const assigneeCount = assigneesByProcess.get(cov.processId)?.size ?? 0;
      if (
        assigneeCount >= 2 &&
        (cov.status === "COVERED_TIGHT" || cov.reliesOnBackup)
      ) {
        for (const eid of cov.assigned) {
          amber.add(`${eid}:${cov.date}`);
        }
      }
    }

    return { redCellKeys: red, amberCellKeys: amber };
  }, [conflicts, coverage, assignments]);

  const coveragePct = useMemo(() => {
    const open = coverage.filter((c) => c.demand > 0);
    if (open.length === 0) return 100;
    const covered = open.filter((c) => c.status !== "GAP").length;
    return Math.round((covered / open.length) * 100);
  }, [coverage]);

  const coverageByProcDate = useMemo(() => {
    const map = new Map<string, ProcessCoverage>();
    for (const cov of coverage) {
      map.set(`${cov.processId}:${cov.date}`, cov);
    }
    return map;
  }, [coverage]);

  const mandatoryCount = summary.bySeverity.MANDATORY;
  const preferenceCount = summary.bySeverity.PREFERENCE;

  async function handleGenerate() {
    setGenerating(true);
    const res = await generateRosterAction(month);
    setGenerating(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Generated ${month} roster: ${res.data.workDays} work days, ${res.data.weeklyOffDays} weekly offs, ${res.data.gapsRemaining} gap(s) remaining.`
    );
    router.refresh();
  }

  async function handleUndo() {
    setUndoing(true);
    const res = await undoLastEditAction(month);
    setUndoing(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    const deltaMsg = `+${res.data.added.length} / -${res.data.resolved.length} conflicts`;
    toast.success(`Undid edit on ${res.data.date} (${deltaMsg}).`);
    router.refresh();
  }

  async function handleOpenConflictSuggestions(conflict: Conflict) {
    const res = await getSuggestionsForConflictAction(month, conflict);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setSuggestionsModal({
      title: `Suggestions — ${
        conflict.processId
          ? processLabelById.get(conflict.processId) ?? conflict.type
          : conflict.type
      }`,
      subtitle: `Impact computed via validateDelta for ${conflict.date}.`,
      gaps: [{ conflict, suggestions: res.data }],
    });
  }

  async function handleRunDemo(scenario: "sole_owner" | "three_person") {
    setRunningDemo(scenario);
    const res = await runDemoScenarioAction(month, scenario);
    setRunningDemo(null);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `Demo: ${res.data.employeeName} marked on leave on ${res.data.date} (${res.data.newGaps.length} new gap(s)).`
    );
    setSuggestionsModal({
      title: `Demo Impact — ${res.data.employeeName} (${res.data.date})`,
      subtitle: "Showing only NEW coverage gaps and ranked resolutions.",
      gaps: res.data.newGaps,
    });
    router.refresh();
  }

  function handleOpenCellEdit(
    emp: EngineEmployee,
    date: string,
    cell: RosterCell | null
  ) {
    setEditingTarget({
      employeeId: emp.id,
      employeeName: emp.name,
      date,
      currentCell: cell,
    });
  }

  async function handlePublish(acknowledge: boolean) {
    setPublishing(true);
    const res = await publishRosterAction(month, acknowledge);
    setPublishing(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setAckDialogOpen(false);
    toast.success(
      acknowledge
        ? `Roster for ${month} published with ${res.data.mandatoryCount} acknowledged mandatory conflict(s).`
        : `Roster for ${month} published.`
    );
    router.refresh();
  }

  function handleSelectConflict(target: HighlightTarget) {
    if (activeTab !== "company") {
      setActiveTab("company");
    }
    if (companyPodFilter !== "__all__" && target.employeeIds.length > 0) {
      const anyVisible = activeEmployees.some(
        (e) =>
          e.podId === companyPodFilter && target.employeeIds.includes(e.id)
      );
      if (!anyVisible) {
        setCompanyPodFilter("__all__");
      }
    }
    setHighlight({ ...target });
  }

  const companyEmployees = useMemo(() => {
    if (companyPodFilter === "__all__") return activeEmployees;
    return activeEmployees.filter((e) => e.podId === companyPodFilter);
  }, [activeEmployees, companyPodFilter]);

  const podEmployees = useMemo(
    () => activeEmployees.filter((e) => e.podId === selectedPodId),
    [activeEmployees, selectedPodId]
  );

  const brandProcesses = useMemo(
    () => processes.filter((p) => p.brandId === selectedBrandId),
    [processes, selectedBrandId]
  );

  const selectedProcess = processes.find((p) => p.id === selectedProcessId);
  const processAssignees = useMemo(() => {
    const empMap = new Map(activeEmployees.map((e) => [e.id, e]));
    return assignments
      .filter((a) => a.processId === selectedProcessId)
      .map((a) => ({
        role: a.role,
        employee: empMap.get(a.employeeId),
      }))
      .filter(
        (x): x is { role: "PRIMARY" | "BACKUP"; employee: EngineEmployee } =>
          Boolean(x.employee)
      );
  }, [assignments, selectedProcessId, activeEmployees]);

  const selectedEmployee = activeEmployees.find(
    (e) => e.id === selectedEmployeeId
  );
  const employeeConflicts = useMemo(
    () =>
      conflicts.filter((c) => c.employeeIds.includes(selectedEmployeeId)),
    [conflicts, selectedEmployeeId]
  );
  const employeeCounts = useMemo(() => {
    let work = 0;
    let offs = 0;
    const empCells = roster[selectedEmployeeId] ?? {};
    for (const d of dates) {
      const st = empCells[d]?.status;
      if (st === "WORK") work += 1;
      else if (st) offs += 1;
    }
    return { work, offs };
  }, [roster, selectedEmployeeId, dates]);

  return (
    <div className="space-y-4">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Roster</h1>
          <MonthPicker
            aria-label="Roster month"
            className="w-48"
            value={month}
            onChange={(nextMonth) => {
              if (nextMonth) {
                router.push(`/app/roster?month=${nextMonth}`);
              }
            }}
          />
          {rosterRecord ? (
            <Badge
              variant="outline"
              className={
                rosterRecord.status === "PUBLISHED"
                  ? "border-[#14532d]/20 bg-[#85fc83]/50 text-[#14532d]"
                  : "border-border bg-card text-foreground"
              }
            >
              {rosterRecord.status}
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-card">
              Not Generated
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleGenerate} disabled={generating}>
            {generating
              ? "Generating..."
              : rosterRecord
                ? "Regenerate (keep locked)"
                : "Generate roster"}
          </Button>
          {rosterRecord && (
            <>
              <Button
                variant="outline"
                onClick={() => setShowConflicts((v) => !v)}
              >
                {showConflicts ? "Hide Conflicts" : "Conflicts"} (
                {mandatoryCount})
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline">
                      <Download className="mr-1.5 h-4 w-4" />
                      Export
                      <ChevronDown className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = `/api/roster/export?month=${encodeURIComponent(month)}&format=csv`;
                      a.download = "";
                      a.click();
                    }}
                  >
                    Export CSV (Grid only)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = `/api/roster/export?month=${encodeURIComponent(month)}&format=xlsx`;
                      a.download = "";
                      a.click();
                    }}
                  >
                    Export Excel (.xlsx)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline">
                      Actions
                      <ChevronDown className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={() => setAddLeaveOpen(true)}>
                    Add leave after generation
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={undoing || !canUndo}
                    onClick={handleUndo}
                  >
                    {undoing ? "Undoing..." : "Undo last edit"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setShowHistory((v) => !v)}>
                    {showHistory ? "Hide change history" : "Change history"} (
                    {changeLogs.length})
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={Boolean(runningDemo)}
                    onClick={() => handleRunDemo("sole_owner")}
                  >
                    {runningDemo === "sole_owner"
                      ? "Running demo..."
                      : "Demo: sole owner on leave"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={Boolean(runningDemo)}
                    onClick={() => handleRunDemo("three_person")}
                  >
                    {runningDemo === "three_person"
                      ? "Running demo..."
                      : "Demo: one of three unavailable"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                variant="default"
                disabled={publishing}
                onClick={() => {
                  if (mandatoryCount > 0) {
                    setAckDialogOpen(true);
                  } else {
                    void handlePublish(false);
                  }
                }}
              >
                {publishing ? "Publishing..." : "Publish"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Summary Chips & Legend */}
      {rosterRecord && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge
              variant="outline"
              className={
                mandatoryCount > 0
                  ? "border-[#c1121f]/40 bg-[#c1121f]/12 text-[#c1121f]"
                  : "border-[#14532d]/20 bg-[#85fc83]/50 text-[#14532d]"
              }
            >
              Mandatory: {mandatoryCount}
            </Badge>
            <Badge
              variant="outline"
              className="border-border bg-card text-foreground"
            >
              Preference: {preferenceCount}
            </Badge>
            <div className="inline-flex items-center gap-2 rounded-[4px] border border-border bg-card px-2.5 py-1 font-medium text-foreground">
              <span>Coverage: {coveragePct}%</span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full bg-[#14532d]"
                  style={{ width: `${coveragePct}%` }}
                />
              </span>
            </div>
            <Badge variant="outline" className="bg-card">
              Employees: {activeEmployees.length}
            </Badge>
            <Badge variant="outline" className="bg-card">
              Processes: {processes.length}
            </Badge>
            {temporaryCovers.length > 0 && (
              <Badge
                variant="outline"
                className="border-[#0f0003]/20 bg-[#46fbce]/50 text-foreground"
              >
                Temporary covers: {temporaryCovers.length}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            <span className="font-semibold uppercase tracking-[0.08em]">
              Legend:
            </span>
            <span>
              <strong className="font-mono text-foreground">W</strong> work
            </span>
            <span>
              <strong className="font-mono text-foreground">O</strong> weekly off
            </span>
            <span>
              <strong className="font-mono text-foreground">L</strong> leave
            </span>
            <span>
              <strong className="font-mono text-foreground">C</strong> comp-off
            </span>
            <span>
              <strong className="font-mono text-foreground">H</strong> holiday
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 border-2 border-[#c1121f]" />
              causes a gap
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-full bg-[#d97706] ring-1 ring-[#92400e]" />
              tight coverage
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3 text-foreground" />
              locked
            </span>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!rosterRecord ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No roster for this month, click Generate.
            </p>
            <Button onClick={handleGenerate} disabled={generating}>
              {generating ? "Generating..." : "Generate roster"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="company">Company</TabsTrigger>
                <TabsTrigger value="pod">Pod</TabsTrigger>
                <TabsTrigger value="brand">Brand</TabsTrigger>
                <TabsTrigger value="process">Process</TabsTrigger>
                <TabsTrigger value="employee">Employee</TabsTrigger>
              </TabsList>

              {/* 1. Company View */}
              <TabsContent value="company" className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  <div className="w-52">
                    <Select
                      value={companyPodFilter}
                      onValueChange={(v) => setCompanyPodFilter(v ?? "__all__")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {companyPodFilter === "__all__"
                            ? "All Pods"
                            : podNameById.get(companyPodFilter) ?? "All Pods"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">All Pods</SelectItem>
                        {pods.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <RosterGrid
                  employees={companyEmployees}
                  podNameById={podNameById}
                  podLeadIds={podLeadIds}
                  dates={dates}
                  holidaysByDate={holidaysByDate}
                  roster={roster}
                  redCellKeys={redCellKeys}
                  amberCellKeys={amberCellKeys}
                  approvedLeaveKeySet={approvedLeaveKeySet}
                  highlight={highlight}
                  onCellClick={handleOpenCellEdit}
                />
              </TabsContent>

              {/* 2. Pod View */}
              <TabsContent value="pod" className="space-y-3 pt-2">
                <div className="w-56">
                  <Select
                    value={selectedPodId}
                    onValueChange={(v) => v && setSelectedPodId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {podNameById.get(selectedPodId) ?? "Select pod"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {pods.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <RosterGrid
                  employees={podEmployees}
                  podNameById={podNameById}
                  podLeadIds={podLeadIds}
                  dates={dates}
                  holidaysByDate={holidaysByDate}
                  roster={roster}
                  redCellKeys={redCellKeys}
                  amberCellKeys={amberCellKeys}
                  approvedLeaveKeySet={approvedLeaveKeySet}
                  highlight={highlight}
                  onCellClick={handleOpenCellEdit}
                />
              </TabsContent>

              {/* 3. Brand View */}
              <TabsContent value="brand" className="space-y-4 pt-2">
                <div className="w-64">
                  <Select
                    value={selectedBrandId}
                    onValueChange={(v) => v && setSelectedBrandId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {brandById.get(selectedBrandId)?.name ?? "Select brand"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {brands.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {brandProcesses.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No processes for this brand.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {brandProcesses.map((proc) => {
                      const assignedEmps = assignments
                        .filter((a) => a.processId === proc.id)
                        .map((a) => {
                          const e = activeEmployees.find(
                            (emp) => emp.id === a.employeeId
                          );
                          return e ? `${e.name} (${a.role})` : null;
                        })
                        .filter(Boolean);

                      return (
                        <Card key={proc.id}>
                          <CardHeader className="pb-2">
                            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span>
                                {proc.type}
                                {proc.name ? ` (${proc.name})` : ""} —{" "}
                                <span className="font-mono text-xs text-muted-foreground">
                                  {proc.calendarType}
                                </span>
                              </span>
                              <span className="text-xs font-normal text-muted-foreground">
                                {assignedEmps.length > 0
                                  ? assignedEmps.join(", ")
                                  : "Unassigned"}
                              </span>
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="overflow-x-auto">
                            <div className="flex w-max gap-1">
                              {dates.map((d) => {
                                const cov = coverageByProcDate.get(
                                  `${proc.id}:${d}`
                                );
                                const status = cov?.status ?? "CLOSED";
                                return (
                                  <div
                                    key={d}
                                    title={`${d} • ${status} • ${
                                      cov?.supply ?? 0
                                    }/${cov?.demand ?? 0}${
                                      cov?.reliesOnBackup
                                        ? " • Relies on BACKUP"
                                        : ""
                                    }`}
                                    className={cn(
                                      "flex w-10 flex-col items-center rounded border px-1 py-1 text-[10px]",
                                      status === "COVERED_SAFE" &&
                                        "border-green-300 bg-green-500/15 text-green-800",
                                      status === "COVERED_TIGHT" &&
                                        "border-amber-300 bg-amber-500/15 text-amber-800",
                                      status === "GAP" &&
                                        "border-red-300 bg-red-500/15 text-red-800",
                                      status === "CLOSED" &&
                                        "border-border bg-muted text-muted-foreground"
                                    )}
                                  >
                                    <span className="font-mono">
                                      {d.slice(8)}
                                    </span>
                                    <span className="font-semibold">
                                      {cov
                                        ? `${cov.supply}/${cov.demand}`
                                        : "0/0"}
                                    </span>
                                    {cov?.reliesOnBackup && (
                                      <span className="text-[9px] font-bold">
                                        B
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* 4. Process View */}
              <TabsContent value="process" className="space-y-4 pt-2">
                <div className="w-72">
                  <Select
                    value={selectedProcessId}
                    onValueChange={(v) => v && setSelectedProcessId(v)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {processMetaById.get(selectedProcessId)
                          ? `${processMetaById.get(selectedProcessId)!.brandName} — ${processMetaById.get(selectedProcessId)!.type}`
                          : "Select process"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {processes.map((p) => {
                        const meta = processMetaById.get(p.id);
                        return (
                          <SelectItem key={p.id} value={p.id}>
                            {meta?.brandName} — {p.type}
                            {p.name ? ` (${p.name})` : ""}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>

                {selectedProcess && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2 text-xs">
                      <Badge variant="outline">
                        Calendar: {selectedProcess.calendarType}
                      </Badge>
                      <Badge variant="outline">
                        Base Min Coverage: {selectedProcess.minCoverage}
                      </Badge>
                      <Badge variant="secondary">
                        Assigned: {processAssignees.length}
                      </Badge>
                    </div>

                    <RosterGrid
                      employees={processAssignees.map((a) => a.employee)}
                      podNameById={podNameById}
                      podLeadIds={podLeadIds}
                      dates={dates}
                      holidaysByDate={holidaysByDate}
                      roster={roster}
                      redCellKeys={redCellKeys}
                      amberCellKeys={amberCellKeys}
                      approvedLeaveKeySet={approvedLeaveKeySet}
                      highlight={highlight}
                    />
                  </div>
                )}
              </TabsContent>

              {/* 5. Employee View */}
              <TabsContent value="employee" className="space-y-4 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-64">
                    <Select
                      value={selectedEmployeeId}
                      onValueChange={(v) => v && setSelectedEmployeeId(v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {selectedEmployee?.name ?? "Select employee"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeEmployees.map((e) => (
                          <SelectItem key={e.id} value={e.id}>
                            {e.name} ({podNameById.get(e.podId)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Badge variant="secondary">
                    Work days: {employeeCounts.work}
                  </Badge>
                  <Badge variant="outline">
                    Offs / Leaves / Holidays: {employeeCounts.offs}
                  </Badge>
                </div>

                {selectedEmployee && (
                  <div className="grid grid-cols-7 gap-1.5 rounded-md border p-3 text-xs">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                      (day) => (
                        <div
                          key={day}
                          className="pb-1 text-center font-semibold text-muted-foreground"
                        >
                          {day}
                        </div>
                      )
                    )}
                    {dates.length > 0 &&
                      Array.from({ length: weekdayOf(dates[0]) }).map(
                        (_, i) => <div key={`pad-${i}`} />
                      )}
                    {dates.map((d) => {
                      const cell = roster[selectedEmployee.id]?.[d];
                      const holidayName = holidaysByDate.get(d);
                      const status = cell?.status;
                      const key = `${selectedEmployee.id}:${d}`;
                      const missingLeave =
                        (status === "LEAVE" || status === "COMP_OFF") &&
                        !approvedLeaveKeySet.has(key);
                      const tip = [
                        d,
                        status ?? "MISSING",
                        holidayName,
                        cell?.locked ? "Locked" : undefined,
                        missingLeave ? "no leave record" : undefined,
                      ]
                        .filter(Boolean)
                        .join(" • ");

                      return (
                        <button
                          key={d}
                          type="button"
                          title={tip}
                          onClick={() =>
                            handleOpenCellEdit(
                              selectedEmployee,
                              d,
                              cell ?? null
                            )
                          }
                          className={cn(
                            "rounded border p-2 text-left hover:brightness-95",
                            status === "WEEKLY_OFF" && "bg-zinc-100",
                            status === "LEAVE" && "bg-blue-50",
                            status === "COMP_OFF" && "bg-teal-50",
                            status === "HOLIDAY" && "bg-purple-50"
                          )}
                        >
                          <div className="flex justify-between font-mono text-[11px]">
                            <span>{d.slice(8)}</span>
                            <span>
                              {status ?? "?"}
                              {cell?.locked ? " 🔒" : ""}
                            </span>
                          </div>
                          {holidayName && (
                            <div className="truncate text-[10px] text-purple-800">
                              {holidayName}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">
                    Conflicts Affecting {selectedEmployee?.name} (
                    {employeeConflicts.length})
                  </h3>
                  {employeeConflicts.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No conflicts for this employee.
                    </p>
                  ) : (
                    <div className="space-y-1 text-xs">
                      {employeeConflicts.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded border p-2"
                        >
                          <span>
                            <span className="font-mono font-semibold">
                              {c.date}
                            </span>{" "}
                            — {c.message}
                          </span>
                          <Badge
                            variant={
                              c.severity === "MANDATORY"
                                ? "destructive"
                                : "outline"
                            }
                          >
                            {c.severity}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {showConflicts && (
            <ConflictsPanel
              conflicts={conflicts}
              summary={summary}
              processMetaById={processMetaById}
              explainContext={{
                brandNameById,
                processLabelById,
                employeeNameById,
              }}
              onSelectTarget={handleSelectConflict}
              onOpenSuggestions={handleOpenConflictSuggestions}
              onClose={() => setShowConflicts(false)}
            />
          )}

          {showHistory && (
            <ChangeHistoryPanel
              logs={changeLogs}
              employeeNameById={employeeNameById}
              canUndo={canUndo}
              undoing={undoing}
              onUndo={handleUndo}
              onClose={() => setShowHistory(false)}
            />
          )}
        </div>
      )}

      <CellEditDialog
        month={month}
        target={editingTarget}
        isHoliday={
          editingTarget ? holidaysByDate.has(editingTarget.date) : false
        }
        holidayName={
          editingTarget
            ? holidaysByDate.get(editingTarget.date)
            : undefined
        }
        processLabelById={processLabelById}
        onClose={() => setEditingTarget(null)}
        onSaved={() => router.refresh()}
      />

      <AddLeaveDialog
        month={month}
        open={addLeaveOpen}
        employees={activeEmployees}
        onOpenChange={setAddLeaveOpen}
        onCreated={(res) => {
          setSuggestionsModal({
            title: `Impact of Leave — ${res.employeeName}`,
            subtitle: `Dates: ${res.addedDates.join(", ")}. Showing only NEW coverage gaps.`,
            gaps: res.newGaps,
          });
          router.refresh();
        }}
      />

      <SuggestionsDialog
        month={month}
        title={suggestionsModal?.title ?? "Suggestions"}
        subtitle={suggestionsModal?.subtitle}
        gaps={suggestionsModal?.gaps ?? null}
        employeeNameById={employeeNameById}
        processLabelById={processLabelById}
        onClose={() => setSuggestionsModal(null)}
        onApplied={() => router.refresh()}
      />

      {/* Publish with acknowledged conflicts dialog */}
      <Dialog open={ackDialogOpen} onOpenChange={setAckDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Roster with Unresolved Conflicts?</DialogTitle>
            <DialogDescription>
              This roster for {month} currently has {mandatoryCount} mandatory
              conflict(s) and {preferenceCount} preference warning(s).
              Publishing will record an acknowledgement entry in the ChangeLog.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAckDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={publishing}
              onClick={() => handlePublish(true)}
            >
              {publishing
                ? "Publishing..."
                : "Publish with acknowledged conflicts"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
