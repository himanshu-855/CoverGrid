import { prisma } from "@/lib/prisma";
import { toDateStr } from "@/lib/dates";
import { toEngineData } from "@/lib/engine-adapter";
import { cellsMatch, type CellSnapshot } from "@/lib/roster-edit";
import {
  computeCoverage,
  getMonthDates,
  summarizeConflicts,
  validateRoster,
  type Roster,
} from "@/lib/engine";
import type { DayOverrideInput } from "@/lib/schemas";

export async function getPodsWithStats() {
  const pods = await prisma.pod.findMany({
    orderBy: { name: "asc" },
    include: {
      lead: { select: { id: true, name: true } },
      employees: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, active: true },
      },
      _count: {
        select: { employees: true, brands: true },
      },
    },
  });

  return pods.map((pod) => ({
    id: pod.id,
    name: pod.name,
    leadId: pod.leadId,
    leadName: pod.lead?.name ?? null,
    employeeCount: pod._count.employees,
    brandCount: pod._count.brands,
    employees: pod.employees,
  }));
}

export async function getEmployeesWithDetails() {
  const [pods, employees] = await Promise.all([
    prisma.pod.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.employee.findMany({
      orderBy: [{ pod: { name: "asc" } }, { name: "asc" }],
      include: {
        pod: { select: { id: true, name: true } },
        assignments: {
          include: {
            process: {
              include: {
                brand: { select: { id: true, name: true } },
              },
            },
          },
        },
        _count: {
          select: { leaves: true },
        },
      },
    }),
  ]);

  return {
    pods,
    employees: employees.map((emp) => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      podId: emp.podId,
      podName: emp.pod.name,
      isPodLead: emp.isPodLead,
      preferredOffDays: emp.preferredOffDays,
      maxConsecutiveWorkDays: emp.maxConsecutiveWorkDays,
      active: emp.active,
      assignmentCount: emp.assignments.length,
      leaveCount: emp._count.leaves,
      assignedProcesses: emp.assignments.map((a) => ({
        processId: a.processId,
        brandName: a.process.brand.name,
        processType: a.process.type,
        processName: a.process.name,
        role: a.role,
      })),
    })),
  };
}

export async function getBrandsAndProcessesByPod() {
  const pods = await prisma.pod.findMany({
    orderBy: { name: "asc" },
    include: {
      brands: {
        orderBy: { name: "asc" },
        include: {
          processes: {
            orderBy: [{ type: "asc" }, { name: "asc" }],
            include: {
              assignments: {
                include: {
                  employee: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return pods.map((pod) => ({
    id: pod.id,
    name: pod.name,
    brands: pod.brands.map((brand) => {
      const distinctEmployees = new Set(
        brand.processes.flatMap((p) => p.assignments.map((a) => a.employeeId))
      );
      return {
        id: brand.id,
        name: brand.name,
        podId: brand.podId,
        active: brand.active,
        distinctEmployeeCount: distinctEmployees.size,
        processes: brand.processes.map((proc) => ({
          id: proc.id,
          brandId: proc.brandId,
          type: proc.type,
          name: proc.name,
          calendarType: proc.calendarType,
          minCoverage: proc.minCoverage,
          dayOverrides: (Array.isArray(proc.dayOverrides)
            ? proc.dayOverrides
            : []) as DayOverrideInput[],
          assignmentCount: proc.assignments.length,
          assignees: proc.assignments.map((a) => ({
            employeeId: a.employeeId,
            employeeName: a.employee.name,
            role: a.role,
          })),
        })),
      };
    }),
  }));
}

export async function getAssignmentsMatrixData() {
  const [pods, employees, brands] = await Promise.all([
    prisma.pod.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.employee.findMany({
      where: { active: true },
      orderBy: [{ pod: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        podId: true,
        pod: { select: { name: true } },
      },
    }),
    prisma.brand.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: {
        processes: {
          orderBy: [{ type: "asc" }, { name: "asc" }],
          include: {
            assignments: {
              select: {
                employeeId: true,
                role: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    pods,
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      podId: e.podId,
      podName: e.pod.name,
    })),
    brands: brands.map((b) => ({
      id: b.id,
      name: b.name,
      podId: b.podId,
      processes: b.processes.map((p) => ({
        id: p.id,
        brandId: p.brandId,
        type: p.type,
        name: p.name,
        minCoverage: p.minCoverage,
        assignments: p.assignments,
      })),
    })),
  };
}

export async function getHolidaysList() {
  const holidays = await prisma.holiday.findMany({
    orderBy: { date: "asc" },
  });
  return holidays.map((h) => ({
    id: h.id,
    date: toDateStr(h.date),
    name: h.name,
  }));
}

export async function getLeavesData() {
  const [employees, leaves] = await Promise.all([
    prisma.employee.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, pod: { select: { name: true } } },
    }),
    prisma.leave.findMany({
      orderBy: [{ date: "desc" }, { employee: { name: "asc" } }],
      include: {
        employee: {
          select: { id: true, name: true, pod: { select: { name: true } } },
        },
      },
    }),
  ]);

  return {
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      podName: e.pod.name,
    })),
    leaves: leaves.map((l) => ({
      id: l.id,
      employeeId: l.employeeId,
      employeeName: l.employee.name,
      podName: l.employee.pod.name,
      date: toDateStr(l.date),
      type: l.type,
      status: l.status,
      note: l.note,
    })),
  };
}

export async function loadRosterEngineContext(rosterId?: string) {
  const [
    pods,
    brands,
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    temporaryCovers,
  ] = await Promise.all([
    prisma.pod.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, leadId: true },
    }),
    prisma.brand.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, podId: true },
    }),
    prisma.employee.findMany({
      orderBy: [{ pod: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.process.findMany({
      orderBy: [{ brand: { name: "asc" } }, { type: "asc" }],
    }),
    prisma.assignment.findMany(),
    prisma.leave.findMany(),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }),
    rosterId
      ? prisma.temporaryCover.findMany({ where: { rosterId } })
      : Promise.resolve([]),
  ]);

  const engineData = toEngineData({
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    temporaryCovers,
  });

  return {
    pods,
    brands,
    employees,
    processes,
    assignments,
    holidays,
    temporaryCovers,
    engineData,
  };
}

export async function getRosterPageData(month: string) {
  const [
    pods,
    brands,
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    rosterRow,
  ] = await Promise.all([
    prisma.pod.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, leadId: true },
    }),
    prisma.brand.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, podId: true },
    }),
    prisma.employee.findMany({
      orderBy: [{ pod: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.process.findMany({
      orderBy: [{ brand: { name: "asc" } }, { type: "asc" }],
    }),
    prisma.assignment.findMany(),
    prisma.leave.findMany(),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }),
    prisma.roster.findUnique({
      where: { month },
      include: {
        entries: true,
        temporaryCovers: true,
        changeLogs: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    }),
  ]);

  const engineData = toEngineData({
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    temporaryCovers: rosterRow?.temporaryCovers ?? [],
  });
  const ctx = {
    pods,
    brands,
    holidays,
    engineData,
  };

  const dates = getMonthDates(month);
  const roster: Roster = {};

  if (rosterRow) {
    for (const entry of rosterRow.entries) {
      const dateStr = toDateStr(entry.date);
      if (!roster[entry.employeeId]) {
        roster[entry.employeeId] = {};
      }
      roster[entry.employeeId][dateStr] = {
        employeeId: entry.employeeId,
        date: dateStr,
        status: entry.status,
        locked: entry.locked,
        source: entry.source,
      };
    }
  }

  const hasRoster = Boolean(rosterRow);
  const conflicts = hasRoster
    ? validateRoster(month, roster, ctx.engineData)
    : [];
  const coverage = hasRoster
    ? computeCoverage(roster, ctx.engineData, month)
    : [];
  const summary = summarizeConflicts(conflicts);

  const approvedLeaveKeys = ctx.engineData.leaves.map(
    (l) => `${l.employeeId}:${l.date}`
  );

  let canUndo = false;
  if (rosterRow) {
    const undoneIds = new Set<string>();
    for (const log of rosterRow.changeLogs) {
      const details = log.details as Record<string, unknown>;
      if (log.action === "CELL_UNDONE" && typeof details.undoneLogId === "string") {
        undoneIds.add(details.undoneLogId);
      } else if (log.action === "CELL_UPDATED" && !undoneIds.has(log.id)) {
        const empId = details.employeeId as string | undefined;
        const dt = details.date as string | undefined;
        const afterSnap = details.after as CellSnapshot | undefined;
        if (empId && dt && afterSnap) {
          canUndo = cellsMatch(roster[empId]?.[dt], afterSnap);
        }
        break;
      } else if (log.action === "SUGGESTION_APPLIED" && !undoneIds.has(log.id)) {
        const changeList = Array.isArray(details.changes)
          ? (details.changes as Array<{
              employeeId: string;
              date: string;
              after: CellSnapshot;
            }>)
          : [];
        canUndo = changeList.every((ch) =>
          cellsMatch(roster[ch.employeeId]?.[ch.date], ch.after)
        );
        break;
      }
    }
  }

  return {
    month,
    dates,
    pods: ctx.pods,
    brands: ctx.brands,
    employees: ctx.engineData.employees,
    processes: ctx.engineData.processes,
    assignments: ctx.engineData.assignments,
    holidays: ctx.holidays.map((h) => ({
      date: toDateStr(h.date),
      name: h.name,
    })),
    temporaryCovers: ctx.engineData.temporaryCover ?? [],
    changeLogs: (rosterRow?.changeLogs ?? []).map((log) => ({
      id: log.id,
      action: log.action,
      details: log.details as Record<string, unknown>,
      createdAt: log.createdAt.toISOString(),
    })),
    approvedLeaveKeys,
    canUndo,
    rosterRecord: rosterRow
      ? {
          id: rosterRow.id,
          month: rosterRow.month,
          status: rosterRow.status,
          publishedAt: rosterRow.publishedAt
            ? rosterRow.publishedAt.toISOString()
            : null,
        }
      : null,
    roster,
    coverage,
    conflicts,
    summary,
  };
}

export interface DashboardData {
  hasRoster: boolean;
  latestMonth: string | null;
  latestStatus: "DRAFT" | "PUBLISHED" | null;
  stats: {
    activeEmployees: number;
    brands: number;
    singleResourceBrands: number;
    processes: number;
    mandatoryConflicts: number;
    coveragePct: number;
  };
  needsAttention: Array<{
    processId: string;
    brandName: string;
    processType: string;
    processName: string | null;
    gapCount: number;
    cause: string | null;
  }>;
  podOverview: Array<{
    id: string;
    name: string;
    leadName: string | null;
    headcount: number;
    brandCount: number;
    gapCount: number;
  }>;
  calendarBreakdown: {
    ALL_365: number;
    EXCEPT_HOLIDAYS: number;
    EXCEPT_SUN_AND_HOLIDAYS: number;
    total: number;
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  const [
    pods,
    brands,
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    latestRoster,
  ] = await Promise.all([
    prisma.pod.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        leadId: true,
        lead: { select: { name: true } },
      },
    }),
    prisma.brand.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, podId: true },
    }),
    prisma.employee.findMany({
      orderBy: [{ pod: { name: "asc" } }, { name: "asc" }],
    }),
    prisma.process.findMany({
      orderBy: [{ brand: { name: "asc" } }, { type: "asc" }],
    }),
    prisma.assignment.findMany(),
    prisma.leave.findMany(),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }),
    prisma.roster.findFirst({
      orderBy: { month: "desc" },
      include: {
        entries: true,
        temporaryCovers: true,
      },
    }),
  ]);

  if (!latestRoster) {
    return {
      hasRoster: false,
      latestMonth: null,
      latestStatus: null,
      stats: {
        activeEmployees: 0,
        brands: 0,
        singleResourceBrands: 0,
        processes: 0,
        mandatoryConflicts: 0,
        coveragePct: 0,
      },
      needsAttention: [],
      podOverview: [],
      calendarBreakdown: {
        ALL_365: 0,
        EXCEPT_HOLIDAYS: 0,
        EXCEPT_SUN_AND_HOLIDAYS: 0,
        total: 0,
      },
    };
  }

  const engineData = toEngineData({
    employees,
    processes,
    assignments,
    leaves,
    holidays,
    temporaryCovers: latestRoster.temporaryCovers,
  });

  const roster: Roster = {};
  for (const entry of latestRoster.entries) {
    const dateStr = toDateStr(entry.date);
    if (!roster[entry.employeeId]) {
      roster[entry.employeeId] = {};
    }
    roster[entry.employeeId][dateStr] = {
      employeeId: entry.employeeId,
      date: dateStr,
      status: entry.status,
      locked: entry.locked,
      source: entry.source,
    };
  }

  // Run validateRoster & computeCoverage once for the latest roster
  const conflicts = validateRoster(latestRoster.month, roster, engineData);
  const coverage = computeCoverage(roster, engineData, latestRoster.month);
  const summary = summarizeConflicts(conflicts);

  const openCoverage = coverage.filter((c) => c.demand > 0);
  const coveredCount = openCoverage.filter((c) => c.status !== "GAP").length;
  const coveragePct =
    openCoverage.length === 0
      ? 100
      : Math.round((coveredCount / openCoverage.length) * 100);

  const brandById = new Map(brands.map((b) => [b.id, b]));
  const processById = new Map(processes.map((p) => [p.id, p]));
  const activeEmpIds = new Set(
    employees.filter((e) => e.active).map((e) => e.id)
  );

  // Single-resource brand share
  const employeesByBrand = new Map<string, Set<string>>();
  for (const a of assignments) {
    if (!activeEmpIds.has(a.employeeId)) continue;
    const proc = processById.get(a.processId);
    if (!proc) continue;
    let set = employeesByBrand.get(proc.brandId);
    if (!set) {
      set = new Set<string>();
      employeesByBrand.set(proc.brandId, set);
    }
    set.add(a.employeeId);
  }
  const singleResourceBrands = brands.filter(
    (b) => (employeesByBrand.get(b.id)?.size ?? 0) === 1
  ).length;

  // Top 5 processes by gap count
  const needsAttention = [...summary.byProcess]
    .sort((a, b) => b.gapDates.length - a.gapDates.length)
    .slice(0, 5)
    .map((g) => {
      const proc = processById.get(g.processId);
      const brand = proc ? brandById.get(proc.brandId) : undefined;
      return {
        processId: g.processId,
        brandName: brand?.name ?? "Unknown",
        processType: proc?.type ?? "OTHER",
        processName: proc?.name ?? null,
        gapCount: g.gapDates.length,
        cause: g.cause ?? null,
      };
    });

  // Gap count per pod
  const gapsByPod = new Map<string, number>();
  for (const g of summary.byProcess) {
    const proc = processById.get(g.processId);
    const brand = proc ? brandById.get(proc.brandId) : undefined;
    if (!brand) continue;
    gapsByPod.set(
      brand.podId,
      (gapsByPod.get(brand.podId) ?? 0) + g.gapDates.length
    );
  }

  const podOverview = pods.map((pod) => ({
    id: pod.id,
    name: pod.name,
    leadName: pod.lead?.name ?? null,
    headcount: employees.filter((e) => e.active && e.podId === pod.id).length,
    brandCount: brands.filter((b) => b.podId === pod.id).length,
    gapCount: gapsByPod.get(pod.id) ?? 0,
  }));

  let all365 = 0;
  let exceptHolidays = 0;
  let exceptSunAndHolidays = 0;
  for (const p of processes) {
    if (p.calendarType === "ALL_365") all365 += 1;
    else if (p.calendarType === "EXCEPT_HOLIDAYS") exceptHolidays += 1;
    else exceptSunAndHolidays += 1;
  }

  return {
    hasRoster: true,
    latestMonth: latestRoster.month,
    latestStatus: latestRoster.status,
    stats: {
      activeEmployees: activeEmpIds.size,
      brands: brands.length,
      singleResourceBrands,
      processes: processes.length,
      mandatoryConflicts: summary.bySeverity.MANDATORY,
      coveragePct,
    },
    needsAttention,
    podOverview,
    calendarBreakdown: {
      ALL_365: all365,
      EXCEPT_HOLIDAYS: exceptHolidays,
      EXCEPT_SUN_AND_HOLIDAYS: exceptSunAndHolidays,
      total: processes.length,
    },
  };
}
