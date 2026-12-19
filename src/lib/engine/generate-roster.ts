import { weekdayOf } from "@/lib/dates";
import { computeCoverage } from "./compute-coverage";
import { getDemand } from "./get-demand";
import { getFixedUnavailability } from "./get-fixed-unavailability";
import { getMonthDates } from "./month-dates";
import type {
  Conflict,
  EngineAssignment,
  EngineData,
  EngineEmployee,
  EngineProcess,
  GenerateRosterOptions,
  GenerateRosterResult,
  Roster,
  RosterCell,
  RosterCellStatus,
  RosterStats,
} from "./types";

function isOffStatus(status: RosterCellStatus | undefined): boolean {
  return (
    status === "WEEKLY_OFF" ||
    status === "LEAVE" ||
    status === "COMP_OFF" ||
    status === "HOLIDAY"
  );
}

/** Split ordered month dates into Monday-to-Sunday weeks (weekday 1 = Mon ... 0 = Sun). */
function splitIntoWeeks(dates: string[]): string[][] {
  const weeks: string[][] = [];
  let current: string[] = [];
  for (const date of dates) {
    if (current.length > 0 && weekdayOf(date) === 1) {
      weeks.push(current);
      current = [];
    }
    current.push(date);
  }
  if (current.length > 0) {
    weeks.push(current);
  }
  return weeks;
}

function getMondayWeekKey(date: string, weeks: string[][]): number {
  return weeks.findIndex((w) => w.includes(date));
}

/**
 * Generate a monthly roster for all active employees in `data` for `month` (`"YYYY-MM"`).
 * Pure, deterministic function: identical inputs always produce identical output.
 *
 * @example
 * const result = generateRoster("2026-12", engineData, { seedOffset: 0 });
 */
export function generateRoster(
  month: string,
  data: EngineData,
  options: GenerateRosterOptions = {}
): GenerateRosterResult {
  const dates = getMonthDates(month);
  const activeEmployees = data.employees.filter((e) => e.active);
  const seedOffset = options.seedOffset ?? 0;

  if (activeEmployees.length === 0 || dates.length === 0) {
    return {
      roster: {},
      unresolved: [],
      stats: {
        employeeCount: 0,
        workDays: 0,
        weeklyOffDays: 0,
        gapsRemaining: 0,
        swapsMade: 0,
        sundayOffsByEmployee: {},
      },
    };
  }

  const activeEmpIds = new Set(activeEmployees.map((e) => e.id));
  const dateSet = new Set(dates);
  const roster: Roster = {};
  const lockedKeys = new Set<string>();

  // 1. Initialise active employees and apply fixed unavailability (LEAVE, COMP_OFF, HOLIDAY)
  for (const emp of activeEmployees) {
    roster[emp.id] = {};
    const fixed = getFixedUnavailability(
      emp,
      data.assignments,
      data.processes,
      data.leaves,
      data.holidays,
      month
    );
    for (const [date, reason] of Object.entries(fixed)) {
      roster[emp.id][date] = {
        employeeId: emp.id,
        date,
        status: reason,
        locked: false,
        source: "AUTO",
      };
    }
  }

  // Apply locked cells (locked cells win over everything)
  for (const cell of options.lockedCells ?? []) {
    if (!activeEmpIds.has(cell.employeeId)) continue;
    if (!dateSet.has(cell.date)) continue;
    roster[cell.employeeId][cell.date] = {
      ...cell,
      locked: true,
    };
    lockedKeys.add(`${cell.employeeId}:${cell.date}`);
  }

  // 2. Precompute demand per process per date and lookup maps
  const demandByProcessDate = new Map<string, Map<string, number>>();
  const processById = new Map<string, EngineProcess>();
  for (const proc of data.processes) {
    processById.set(proc.id, proc);
    const dMap = new Map<string, number>();
    for (const date of dates) {
      dMap.set(date, getDemand(proc, date, data.holidays));
    }
    demandByProcessDate.set(proc.id, dMap);
  }

  const processesByEmployee = new Map<string, EngineProcess[]>();
  const assigneesByProcess = new Map<string, EngineAssignment[]>();
  for (const emp of activeEmployees) {
    processesByEmployee.set(emp.id, []);
  }
  for (const assign of data.assignments) {
    if (!activeEmpIds.has(assign.employeeId)) continue;
    const proc = processById.get(assign.processId);
    if (!proc) continue;

    processesByEmployee.get(assign.employeeId)!.push(proc);
    const list = assigneesByProcess.get(proc.id) ?? [];
    list.push(assign);
    assigneesByProcess.set(proc.id, list);
  }

  // 4. Order employees: most constrained first, deterministic tie-break
  const soleAll365Count = new Map<string, number>();
  for (const emp of activeEmployees) {
    let count = 0;
    for (const proc of processesByEmployee.get(emp.id) ?? []) {
      if (proc.calendarType !== "ALL_365") continue;
      const assignees = assigneesByProcess.get(proc.id) ?? [];
      if (assignees.length === 1 && assignees[0].employeeId === emp.id) {
        count += 1;
      }
    }
    soleAll365Count.set(emp.id, count);
  }

  const orderedEmployees = [...activeEmployees].sort((a, b) => {
    const soleDiff =
      (soleAll365Count.get(b.id) ?? 0) - (soleAll365Count.get(a.id) ?? 0);
    if (soleDiff !== 0) return soleDiff;
    const procDiff =
      (processesByEmployee.get(b.id)?.length ?? 0) -
      (processesByEmployee.get(a.id)?.length ?? 0);
    if (procDiff !== 0) return procDiff;
    return a.id.localeCompare(b.id);
  });

  // Apply deterministic seedOffset rotation within equal-constraint tiers if provided
  if (seedOffset !== 0 && orderedEmployees.length > 1) {
    const shift =
      ((seedOffset % orderedEmployees.length) + orderedEmployees.length) %
      orderedEmployees.length;
    if (shift > 0) {
      // Rotate only employees with 0 soleAll365 processes to preserve constraint priority
      const constrained = orderedEmployees.filter(
        (e) => (soleAll365Count.get(e.id) ?? 0) > 0
      );
      const rest = orderedEmployees.filter(
        (e) => (soleAll365Count.get(e.id) ?? 0) === 0
      );
      if (rest.length > 1) {
        const s = shift % rest.length;
        const rotated = [...rest.slice(s), ...rest.slice(0, s)];
        orderedEmployees.splice(0, orderedEmployees.length, ...constrained, ...rotated);
      }
    }
  }

  const sundayOffsCount = new Map<string, number>();
  for (const emp of activeEmployees) {
    let cnt = 0;
    for (const date of dates) {
      if (weekdayOf(date) === 0 && isOffStatus(roster[emp.id][date]?.status)) {
        cnt += 1;
      }
    }
    sundayOffsCount.set(emp.id, cnt);
  }

  const dateIndexByStr = new Map(dates.map((d, idx) => [d, idx]));

  function scoreCandidateOffDay(emp: EngineEmployee, date: string): number {
    const empProcs = processesByEmployee.get(emp.id) ?? [];
    let coverageRisk = 0;

    for (const proc of empProcs) {
      const demand = demandByProcessDate.get(proc.id)?.get(date) ?? 0;
      if (demand <= 0) continue;

      const assignees = assigneesByProcess.get(proc.id) ?? [];
      let otherAvailable = 0;
      for (const a of assignees) {
        if (a.employeeId === emp.id) continue;
        // Count teammates not already marked off on `date`
        if (!isOffStatus(roster[a.employeeId][date]?.status)) {
          otherAvailable += 1;
        }
      }

      const slack = otherAvailable - demand;
      if (slack < 0) coverageRisk += 1000;
      else if (slack === 0) coverageRisk += 100;
    }

    const wd = weekdayOf(date);
    const preferencePenalty = emp.preferredOffDays.includes(wd) ? 0 : 10;
    const fairnessPenalty =
      wd === 0 ? (sundayOffsCount.get(emp.id) ?? 0) * 5 : 0;

    // Avoid clustering consecutive off days unless coverage requires it
    const idx = dateIndexByStr.get(date) ?? -1;
    const prevOff =
      idx > 0 && isOffStatus(roster[emp.id][dates[idx - 1]]?.status);
    const nextOff =
      idx >= 0 &&
      idx + 1 < dates.length &&
      isOffStatus(roster[emp.id][dates[idx + 1]]?.status);
    const adjacencyPenalty = prevOff || nextOff ? 50 : 0;

    // Avoid placing 3+ WEEKLY_OFFs within any rolling 7-day window if an alternative exists
    let windowClusterPenalty = 0;
    if (idx >= 0) {
      const startMin = Math.max(0, idx - 6);
      const startMax = Math.min(dates.length - 7, idx);
      for (let s = startMin; s <= startMax; s++) {
        let weeklyOffs = 1; // counting candidate `date`
        for (let k = s; k < s + 7; k++) {
          if (k === idx) continue;
          if (roster[emp.id][dates[k]]?.status === "WEEKLY_OFF") {
            weeklyOffs += 1;
          }
        }
        if (weeklyOffs >= 3) {
          windowClusterPenalty = 200;
          break;
        }
      }
    }

    return (
      coverageRisk +
      preferencePenalty +
      fairnessPenalty +
      adjacencyPenalty +
      windowClusterPenalty
    );
  }

  function placeWeeklyOff(emp: EngineEmployee, date: string) {
    roster[emp.id][date] = {
      employeeId: emp.id,
      date,
      status: "WEEKLY_OFF",
      locked: false,
      source: "AUTO",
    };
    if (weekdayOf(date) === 0) {
      sundayOffsCount.set(emp.id, (sundayOffsCount.get(emp.id) ?? 0) + 1);
    }
  }

  function pickLowestCostUnlockedDay(
    emp: EngineEmployee,
    candidateDates: string[],
    preferLatestOnTie = false
  ): string | null {
    let bestDate: string | null = null;
    let bestCost = Infinity;

    for (const date of candidateDates) {
      if (lockedKeys.has(`${emp.id}:${date}`)) continue;
      if (isOffStatus(roster[emp.id][date]?.status)) continue;
      const cost = scoreCandidateOffDay(emp, date);
      if (cost < bestCost || (preferLatestOnTie && cost === bestCost)) {
        bestCost = cost;
        bestDate = date;
      }
    }
    return bestDate;
  }

  // 3. Weekly-off placement (Monday-to-Sunday weeks with >= 5 days)
  const weeks = splitIntoWeeks(dates);
  for (const emp of orderedEmployees) {
    for (const week of weeks) {
      if (week.length < 5) continue;
      const hasOff = week.some((d) => isOffStatus(roster[emp.id][d]?.status));
      if (hasOff) continue;

      const bestDate = pickLowestCostUnlockedDay(emp, week);
      if (bestDate) {
        placeWeeklyOff(emp, bestDate);
      }
    }
  }

  // Verify every rolling 7-day window has at least one off (leave/comp-off/holiday/weekly off).
  // Tie-break by latest date in the window so one placement covers subsequent overlapping windows.
  for (const emp of orderedEmployees) {
    if (dates.length < 7) break;
    for (let i = 0; i <= dates.length - 7; i++) {
      const windowDates = dates.slice(i, i + 7);
      const hasOff = windowDates.some((d) =>
        isOffStatus(roster[emp.id][d]?.status)
      );
      if (!hasOff) {
        const bestDate = pickLowestCostUnlockedDay(emp, windowDates, true);
        if (bestDate) {
          placeWeeklyOff(emp, bestDate);
        }
      }
    }
  }

  // 5. Max consecutive work days enforcement
  const extraConflicts: Conflict[] = [];
  for (const emp of orderedEmployees) {
    let run: string[] = [];
    for (const date of dates) {
      if (isOffStatus(roster[emp.id][date]?.status)) {
        run = [];
        continue;
      }
      run.push(date);
      if (run.length > emp.maxConsecutiveWorkDays) {
        const bestDate = pickLowestCostUnlockedDay(emp, run, true);
        if (bestDate) {
          placeWeeklyOff(emp, bestDate);
          const offIdx = run.indexOf(bestDate);
          run = run.slice(offIdx + 1);
        } else {
          extraConflicts.push({
            id: `max-consec:${emp.id}:${date}`,
            type: "MAX_CONSECUTIVE_EXCEEDED",
            severity: "MANDATORY",
            date,
            employeeIds: [emp.id],
            message: `${emp.name} exceeds ${emp.maxConsecutiveWorkDays} consecutive work days by ${date} due to locked cells.`,
            suggestion: "Unlock a cell in this streak to allow a weekly off.",
          });
          run = [];
        }
      }
    }
  }

  // 6. Fill all remaining cells with WORK
  for (const emp of activeEmployees) {
    for (const date of dates) {
      if (!roster[emp.id][date]) {
        roster[emp.id][date] = {
          employeeId: emp.id,
          date,
          status: "WORK",
          locked: false,
          source: "AUTO",
        };
      }
    }
  }

  // Helper: check if employee's maxConsecutiveWorkDays & 7-day rolling off still hold
  function isEmployeeScheduleValid(emp: EngineEmployee): boolean {
    let consec = 0;
    for (const date of dates) {
      if (isOffStatus(roster[emp.id][date]?.status)) {
        consec = 0;
      } else {
        consec += 1;
        if (consec > emp.maxConsecutiveWorkDays) return false;
      }
    }
    if (dates.length >= 7) {
      for (let i = 0; i <= dates.length - 7; i++) {
        const hasOff = dates
          .slice(i, i + 7)
          .some((d) => isOffStatus(roster[emp.id][d]?.status));
        if (!hasOff) return false;
      }
    }
    return true;
  }

  // 7. Repair pass (up to 3 passes)
  let swapsMade = 0;
  const empById = new Map(activeEmployees.map((e) => [e.id, e]));

  for (let pass = 0; pass < 3; pass++) {
    const coverage = computeCoverage(roster, data, month);
    const gaps = coverage.filter((c) => c.status === "GAP");
    if (gaps.length === 0) break;

    const supplyByProcDate = new Map<string, number>();
    for (const cov of coverage) {
      supplyByProcDate.set(`${cov.processId}:${cov.date}`, cov.supply);
    }

    let swappedThisPass = false;

    for (const gap of gaps) {
      const assignees = assigneesByProcess.get(gap.processId) ?? [];
      for (const assign of assignees) {
        const emp = empById.get(assign.employeeId);
        if (!emp) continue;
        const gapCell = roster[emp.id][gap.date];
        if (
          !gapCell ||
          gapCell.status !== "WEEKLY_OFF" ||
          lockedKeys.has(`${emp.id}:${gap.date}`)
        ) {
          continue;
        }

        const weekIdx = getMondayWeekKey(gap.date, weeks);
        if (weekIdx < 0) continue;
        const weekDates = weeks[weekIdx];

        const empProcs = processesByEmployee.get(emp.id) ?? [];

        // Count how many gaps turning emp WORK on gap.date resolves
        let resolvedGaps = 0;
        for (const p of empProcs) {
          const d = demandByProcessDate.get(p.id)?.get(gap.date) ?? 0;
          const s = supplyByProcDate.get(`${p.id}:${gap.date}`) ?? 0;
          if (d > 0 && s < d) resolvedGaps += 1;
        }
        if (resolvedGaps === 0) continue;

        let chosenSwapDate: string | null = null;
        for (const candDate of weekDates) {
          if (candDate === gap.date) continue;
          if (lockedKeys.has(`${emp.id}:${candDate}`)) continue;
          if (roster[emp.id][candDate]?.status !== "WORK") continue;

          // Only swap if total GAP count does not increase (and candDate has >= 0 slack)
          let newGapsOnCand = 0;
          for (const p of empProcs) {
            const d = demandByProcessDate.get(p.id)?.get(candDate) ?? 0;
            const s = supplyByProcDate.get(`${p.id}:${candDate}`) ?? 0;
            if (d > 0 && s - 1 < d) {
              newGapsOnCand += 1;
            }
          }

          if (newGapsOnCand > 0 || newGapsOnCand > resolvedGaps) continue;

          // Tentatively swap and verify consecutive/7-day constraints
          roster[emp.id][gap.date] = {
            ...gapCell,
            status: "WORK",
            source: "AUTO",
          };
          roster[emp.id][candDate] = {
            employeeId: emp.id,
            date: candDate,
            status: "WEEKLY_OFF",
            locked: false,
            source: "AUTO",
          };

          if (isEmployeeScheduleValid(emp)) {
            chosenSwapDate = candDate;
            // Update cached supply counts for remaining checks in this pass
            for (const p of empProcs) {
              const gKey = `${p.id}:${gap.date}`;
              const cKey = `${p.id}:${candDate}`;
              supplyByProcDate.set(gKey, (supplyByProcDate.get(gKey) ?? 0) + 1);
              supplyByProcDate.set(
                cKey,
                Math.max(0, (supplyByProcDate.get(cKey) ?? 0) - 1)
              );
            }
            swapsMade += 1;
            swappedThisPass = true;
            break;
          } else {
            // Revert tentative swap
            roster[emp.id][gap.date] = gapCell;
            roster[emp.id][candDate] = {
              employeeId: emp.id,
              date: candDate,
              status: "WORK",
              locked: false,
              source: "AUTO",
            };
          }
        }

        if (chosenSwapDate) break;
      }
    }

    if (!swappedThisPass) break;
  }

  // 8 & 9. Final coverage and unresolved Conflict emission (one COVERAGE_GAP per gap date & process)
  const finalCoverage = computeCoverage(roster, data, month);
  const unresolved: Conflict[] = [...extraConflicts];

  for (const cov of finalCoverage) {
    if (cov.status !== "GAP") continue;
    const proc = processById.get(cov.processId)!;
    const assignees = assigneesByProcess.get(proc.id) ?? [];
    const offEmployees = assignees
      .map((a) => empById.get(a.employeeId))
      .filter((e): e is EngineEmployee => Boolean(e))
      .filter((e) => isOffStatus(roster[e.id][cov.date]?.status));

    const isSoleAll365Owner =
      proc.calendarType === "ALL_365" && assignees.length === 1;

    const procLabel = proc.name ? `${proc.type} (${proc.name})` : proc.type;
    const offSummary =
      offEmployees.length > 0
        ? offEmployees
            .map((e) => `${e.name} (${roster[e.id][cov.date]?.status})`)
            .join(", ")
        : "no active assignees available";

    const message = isSoleAll365Owner
      ? `${procLabel} has no cover on ${cov.date}: its only assignee is off (${offSummary}).`
      : `${procLabel} has a coverage gap on ${cov.date}: ${cov.supply}/${cov.demand} working (${offSummary}).`;

    const suggestion = isSoleAll365Owner
      ? "assign a BACKUP or accept a coverage gap"
      : "Add a backup assignee or adjust leave/weekly-off.";

    unresolved.push({
      id: `gap:${cov.processId}:${cov.date}`,
      type: "COVERAGE_GAP",
      severity: "MANDATORY",
      date: cov.date,
      processId: proc.id,
      brandId: proc.brandId,
      employeeIds: offEmployees.map((e) => e.id),
      message,
      suggestion,
    });
  }

  // 10. Compute final stats (active employees only)
  let workDays = 0;
  let weeklyOffDays = 0;
  const finalSundayOffs: Record<string, number> = {};

  for (const emp of activeEmployees) {
    let sunCount = 0;
    for (const date of dates) {
      const status = roster[emp.id][date]?.status;
      if (status === "WORK") workDays += 1;
      if (status === "WEEKLY_OFF") {
        weeklyOffDays += 1;
        if (weekdayOf(date) === 0) sunCount += 1;
      }
    }
    finalSundayOffs[emp.id] = sunCount;
  }

  const stats: RosterStats = {
    employeeCount: activeEmployees.length,
    workDays,
    weeklyOffDays,
    gapsRemaining: finalCoverage.filter((c) => c.status === "GAP").length,
    swapsMade,
    sundayOffsByEmployee: finalSundayOffs,
  };

  return {
    roster,
    unresolved,
    stats,
  };
}
