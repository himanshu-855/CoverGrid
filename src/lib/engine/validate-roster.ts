import { weekdayOf } from "@/lib/dates";
import { computeCoverage } from "./compute-coverage";
import { getFixedUnavailability } from "./get-fixed-unavailability";
import { isProcessOpen } from "./is-process-open";
import { getMonthDates } from "./month-dates";
import type {
  Conflict,
  ConflictCause,
  EngineAssignment,
  EngineData,
  EngineEmployee,
  EngineProcess,
  Roster,
  RosterCellStatus,
  ValidateRosterOptions,
} from "./types";

function isOffStatus(status: RosterCellStatus | undefined): boolean {
  return (
    status === "WEEKLY_OFF" ||
    status === "LEAVE" ||
    status === "COMP_OFF" ||
    status === "HOLIDAY"
  );
}

export function makeConflictId(
  type: string,
  date: string,
  processId: string | undefined,
  employeeIds: string[]
): string {
  const emps = [...employeeIds].sort().join(",");
  return `${type}:${date}:${processId ?? ""}:${emps}`;
}

function sortConflicts(conflicts: Conflict[]): Conflict[] {
  return [...conflicts].sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === "MANDATORY" ? -1 : 1;
    }
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const pA = a.processId ?? "";
    const pB = b.processId ?? "";
    if (pA !== pB) return pA.localeCompare(pB);
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return a.id.localeCompare(b.id);
  });
}

/**
 * Validate a monthly roster against all mandatory and preference rules.
 * Pure, deterministic function: returns `Conflict[]` sorted by `(severity, date, processId, type, id)`.
 *
 * @example
 * const conflicts = validateRoster("2026-12", roster, engineData);
 */
export function validateRoster(
  month: string,
  roster: Roster,
  data: EngineData,
  options: ValidateRosterOptions = {}
): Conflict[] {
  const monthDates = getMonthDates(month);
  const dateFilter = options.dates ? new Set(options.dates) : null;
  const empFilter = options.employeeIds ?? null;

  const activeEmployees = data.employees.filter((e) => e.active);
  const activeEmpIds = new Set(activeEmployees.map((e) => e.id));
  const procById = new Map(data.processes.map((p) => [p.id, p]));

  const assigneesByProc = new Map<string, EngineAssignment[]>();
  const procsByEmp = new Map<string, EngineProcess[]>();
  for (const emp of activeEmployees) {
    procsByEmp.set(emp.id, []);
  }
  for (const assign of data.assignments) {
    if (!activeEmpIds.has(assign.employeeId)) continue;
    const proc = procById.get(assign.processId);
    if (!proc) continue;

    const list = assigneesByProc.get(proc.id) ?? [];
    list.push(assign);
    assigneesByProc.set(proc.id, list);
    procsByEmp.get(assign.employeeId)!.push(proc);
  }

  const tempByProcDate = new Map<string, string[]>();
  for (const tc of data.temporaryCover ?? []) {
    if (!activeEmpIds.has(tc.employeeId)) continue;
    const key = `${tc.processId}:${tc.date}`;
    const list = tempByProcDate.get(key) ?? [];
    if (!list.includes(tc.employeeId)) {
      list.push(tc.employeeId);
      tempByProcDate.set(key, list);
    }
  }

  const conflicts: Conflict[] = [];

  // 1, 2, 3: Coverage checks via computeCoverage
  const coverage = computeCoverage(roster, data, month);
  const gapProcIdsByDate = new Map<string, Set<string>>();

  for (const cov of coverage) {
    if (cov.status === "GAP") {
      const set = gapProcIdsByDate.get(cov.date) ?? new Set<string>();
      set.add(cov.processId);
      gapProcIdsByDate.set(cov.date, set);
    }

    if (dateFilter && !dateFilter.has(cov.date)) continue;
    if (cov.demand <= 0) continue;

    const proc = procById.get(cov.processId)!;
    const regularAssignees = assigneesByProc.get(proc.id) ?? [];
    const regularIds = new Set(regularAssignees.map((a) => a.employeeId));
    const tempIds = (tempByProcDate.get(`${proc.id}:${cov.date}`) ?? []).filter(
      (eid) => !regularIds.has(eid)
    );
    const assignees: EngineAssignment[] = [
      ...regularAssignees,
      ...tempIds.map((eid) => ({
        employeeId: eid,
        processId: proc.id,
        role: "BACKUP" as const,
      })),
    ];
    const procLabel = proc.name ? `${proc.type} (${proc.name})` : proc.type;

    // 3. INSUFFICIENT_STAFFING (structural): active assignees < demand
    if (assignees.length < cov.demand) {
      const empIds = assignees.map((a) => a.employeeId);
      conflicts.push({
        id: makeConflictId("INSUFFICIENT_STAFFING", cov.date, proc.id, empIds),
        type: "INSUFFICIENT_STAFFING",
        severity: "MANDATORY",
        date: cov.date,
        processId: proc.id,
        brandId: proc.brandId,
        employeeIds: empIds,
        cause: "STRUCTURAL_UNDERSTAFFED",
        message: `${procLabel} requires ${cov.demand} on ${cov.date} but only ${assignees.length} active assignee(s) exist.`,
        suggestion: "Add an assignee or lower the day override / minCoverage.",
      });
      // Dedupe: do not also emit COVERAGE_BELOW_MIN when INSUFFICIENT_STAFFING explains the gap
      continue;
    }

    if (cov.supply === 0) {
      // 1. NO_AVAILABLE_ASSIGNEE
      const empIds = assignees.map((a) => a.employeeId);
      let cause: ConflictCause = "OTHER";
      if (assignees.length === 1) {
        const soleStatus = roster[assignees[0].employeeId]?.[cov.date]?.status;
        if (soleStatus === "WEEKLY_OFF") cause = "SOLE_OWNER_OFF";
        else if (soleStatus === "LEAVE" || soleStatus === "COMP_OFF") {
          cause = "SOLE_OWNER_LEAVE";
        }
      }

      conflicts.push({
        id: makeConflictId("NO_AVAILABLE_ASSIGNEE", cov.date, proc.id, empIds),
        type: "NO_AVAILABLE_ASSIGNEE",
        severity: "MANDATORY",
        date: cov.date,
        processId: proc.id,
        brandId: proc.brandId,
        employeeIds: empIds,
        cause,
        message: `${procLabel} has no available assignee working on ${cov.date} (0/${cov.demand}).`,
        suggestion:
          assignees.length === 1
            ? "Assign a BACKUP or change the calendar."
            : "Adjust weekly offs or leaves so at least one assignee works.",
      });
    } else if (cov.supply < cov.demand) {
      // 2. COVERAGE_BELOW_MIN
      const offIds = assignees
        .map((a) => a.employeeId)
        .filter((eid) => roster[eid]?.[cov.date]?.status !== "WORK");
      const cause: ConflictCause =
        offIds.length > 0 ? "PARTIAL_TEAM_OFF" : "OTHER";

      conflicts.push({
        id: makeConflictId("COVERAGE_BELOW_MIN", cov.date, proc.id, offIds),
        type: "COVERAGE_BELOW_MIN",
        severity: "MANDATORY",
        date: cov.date,
        processId: proc.id,
        brandId: proc.brandId,
        employeeIds: offIds,
        cause,
        message: `${procLabel} is below minimum coverage on ${cov.date}: ${cov.supply}/${cov.demand} working.`,
        suggestion: "Reassign a teammate's weekly off or add backup coverage.",
      });
    }
  }

  // 9. CROSS_BRAND_GAP: one absent employee causes gaps in 2+ distinct brands on the same date
  for (const date of monthDates) {
    if (dateFilter && !dateFilter.has(date)) continue;
    const gapProcs = gapProcIdsByDate.get(date);
    if (!gapProcs || gapProcs.size < 2) continue;

    for (const emp of activeEmployees) {
      if (roster[emp.id]?.[date]?.status === "WORK") continue;
      const affectedBrandIds = new Set<string>();
      for (const proc of procsByEmp.get(emp.id) ?? []) {
        if (gapProcs.has(proc.id)) {
          affectedBrandIds.add(proc.brandId);
        }
      }
      if (affectedBrandIds.size >= 2) {
        const brandList = [...affectedBrandIds].sort().join(", ");
        conflicts.push({
          id: makeConflictId("CROSS_BRAND_GAP", date, undefined, [emp.id]),
          type: "CROSS_BRAND_GAP",
          severity: "MANDATORY",
          date,
          employeeIds: [emp.id],
          message: `${emp.name}'s absence on ${date} creates coverage gaps across ${affectedBrandIds.size} brands (${brandList}).`,
          suggestion: "Stagger offs or add cross-brand backup coverage.",
        });
      }
    }
  }

  // Incompatible process pairs lookup
  const incompatiblePairs = data.incompatibleProcessPairs ?? [];

  // Employee-level checks (4, 5, 6, 7, 8, 10)
  for (const emp of activeEmployees) {
    if (empFilter && !empFilter.has(emp.id)) continue;

    const fixed = getFixedUnavailability(
      emp,
      data.assignments,
      data.processes,
      data.leaves,
      data.holidays,
      month
    );
    const empProcIds = new Set((procsByEmp.get(emp.id) ?? []).map((p) => p.id));

    // 4. NO_WEEKLY_OFF: one conflict per violating 7-day window (id uses window start date)
    if (monthDates.length >= 7) {
      for (let i = 0; i <= monthDates.length - 7; i++) {
        const windowDates = monthDates.slice(i, i + 7);
        if (dateFilter && !windowDates.some((d) => dateFilter.has(d))) {
          continue;
        }
        const hasOff = windowDates.some((d) =>
          isOffStatus(roster[emp.id]?.[d]?.status)
        );
        if (!hasOff) {
          const startDate = windowDates[0];
          const endDate = windowDates[6];
          conflicts.push({
            id: makeConflictId("NO_WEEKLY_OFF", startDate, undefined, [emp.id]),
            type: "NO_WEEKLY_OFF",
            severity: "MANDATORY",
            date: startDate,
            employeeIds: [emp.id],
            message: `${emp.name} has no off day in the 7-day window ${startDate} to ${endDate}.`,
            suggestion: "Schedule at least one WEEKLY_OFF in this 7-day window.",
          });
        }
      }
    }

    // 5. MAX_CONSECUTIVE_EXCEEDED: one conflict per violating WORK run (id uses run start date)
    let workRun: string[] = [];
    const flushWorkRun = () => {
      if (workRun.length > emp.maxConsecutiveWorkDays) {
        if (!dateFilter || workRun.some((d) => dateFilter.has(d))) {
          const runStart = workRun[0];
          conflicts.push({
            id: makeConflictId("MAX_CONSECUTIVE_EXCEEDED", runStart, undefined, [
              emp.id,
            ]),
            type: "MAX_CONSECUTIVE_EXCEEDED",
            severity: "MANDATORY",
            date: runStart,
            employeeIds: [emp.id],
            message: `${emp.name} works ${workRun.length} consecutive days starting ${runStart} (max ${emp.maxConsecutiveWorkDays}).`,
            suggestion: "Insert a WEEKLY_OFF to break the streak.",
          });
        }
      }
      workRun = [];
    };

    for (const date of monthDates) {
      const cell = roster[emp.id]?.[date];
      if (cell?.status === "WORK") {
        workRun.push(date);
      } else {
        flushWorkRun();
      }

      if (dateFilter && !dateFilter.has(date)) continue;

      // 8. MISSING_CELL
      if (!cell) {
        conflicts.push({
          id: makeConflictId("MISSING_CELL", date, undefined, [emp.id]),
          type: "MISSING_CELL",
          severity: "MANDATORY",
          date,
          employeeIds: [emp.id],
          message: `${emp.name} has no roster cell on ${date}.`,
          suggestion: "Assign WORK or an off status for this date.",
        });
        continue;
      }

      // 6. WORK_ON_LEAVE
      const fixedReason = fixed[date];
      if (cell.status === "WORK" && fixedReason) {
        conflicts.push({
          id: makeConflictId("WORK_ON_LEAVE", date, undefined, [emp.id]),
          type: "WORK_ON_LEAVE",
          severity: "MANDATORY",
          date,
          employeeIds: [emp.id],
          message: `${emp.name} is scheduled WORK on ${date}, which is a fixed ${fixedReason}.`,
          suggestion: `Change cell to ${fixedReason}.`,
        });
      }

      // 7. DOUBLE_BOOKED
      if (cell.status === "WORK" && incompatiblePairs.length > 0) {
        const pairHits: string[] = [];
        for (const [pA, pB] of incompatiblePairs) {
          if (!empProcIds.has(pA) || !empProcIds.has(pB)) continue;
          const procA = procById.get(pA);
          const procB = procById.get(pB);
          if (
            procA &&
            procB &&
            isProcessOpen(procA, date, data.holidays) &&
            isProcessOpen(procB, date, data.holidays)
          ) {
            pairHits.push(`${procA.type}/${procB.type}`);
          }
        }
        if (pairHits.length > 0) {
          conflicts.push({
            id: makeConflictId("DOUBLE_BOOKED", date, undefined, [emp.id]),
            type: "DOUBLE_BOOKED",
            severity: "MANDATORY",
            date,
            employeeIds: [emp.id],
            message: `${emp.name} is scheduled WORK on ${date} across incompatible open processes (${pairHits.join(", ")}).`,
            suggestion: "Reassign one of the conflicting processes.",
          });
        }
      }

      // 10. OFF_ON_NON_PREFERRED_DAY (PREFERENCE)
      if (
        cell.status === "WEEKLY_OFF" &&
        emp.preferredOffDays.length > 0 &&
        !emp.preferredOffDays.includes(weekdayOf(date))
      ) {
        conflicts.push({
          id: makeConflictId("OFF_ON_NON_PREFERRED_DAY", date, undefined, [
            emp.id,
          ]),
          type: "OFF_ON_NON_PREFERRED_DAY",
          severity: "PREFERENCE",
          date,
          employeeIds: [emp.id],
          message: `${emp.name} has a WEEKLY_OFF on ${date} (outside preferred off days).`,
        });
      }
    }
    flushWorkRun();
  }

  // 11. UNFAIR_SUNDAY_DISTRIBUTION (PREFERENCE)
  const sundayEligible = activeEmployees.filter(
    (e) => e.preferredOffDays.length === 0 || e.preferredOffDays.includes(0)
  );
  if (sundayEligible.length >= 2 && monthDates.length > 0) {
    const sundayCounts = sundayEligible.map((e) => {
      let count = 0;
      for (const date of monthDates) {
        if (
          weekdayOf(date) === 0 &&
          roster[e.id]?.[date]?.status === "WEEKLY_OFF"
        ) {
          count += 1;
        }
      }
      return { emp: e, count };
    });

    const maxCount = Math.max(...sundayCounts.map((s) => s.count));
    const minCount = Math.min(...sundayCounts.map((s) => s.count));

    if (maxCount - minCount >= 2) {
      const involved = sundayCounts
        .filter((s) => s.count === maxCount || s.count === minCount)
        .map((s) => s.emp.id);
      const anchorDate = monthDates[monthDates.length - 1];
      if (!dateFilter || monthDates.some((d) => dateFilter.has(d) && weekdayOf(d) === 0)) {
        conflicts.push({
          id: makeConflictId(
            "UNFAIR_SUNDAY_DISTRIBUTION",
            anchorDate,
            undefined,
            involved
          ),
          type: "UNFAIR_SUNDAY_DISTRIBUTION",
          severity: "PREFERENCE",
          date: anchorDate,
          employeeIds: involved,
          message: `Sunday weekly-off spread is uneven (${minCount} to ${maxCount} Sundays off among eligible employees).`,
          suggestion: "Rotate Sunday offs more evenly across eligible employees.",
        });
      }
    }
  }

  return sortConflicts(conflicts);
}

