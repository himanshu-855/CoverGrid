import { getDemand } from "./get-demand";
import { isEmployeeWorkingOnDay } from "./is-employee-working";
import { getMonthDates } from "./month-dates";
import type {
  CoverageStatus,
  EngineAssignment,
  EngineData,
  ProcessCoverage,
  Roster,
} from "./types";

/**
 * Compute daily coverage for every process across all dates in `month` (`"YYYY-MM"`).
 * - Inactive employees are ignored.
 * - Both `PRIMARY` and `BACKUP` active working assignees count toward `supply`.
 * - `reliesOnBackup` is `true` when `demand > 0`, `PRIMARY` working count `< demand`,
 *   and at least one `BACKUP` assignee is working.
 * - `status`: `CLOSED` (`demand === 0`), `GAP` (`supply < demand`),
 *   `COVERED_TIGHT` (`supply === demand`), `COVERED_SAFE` (`supply > demand`).
 *
 * @example
 * const coverage = computeCoverage(roster, engineData, "2026-12");
 */
export function computeCoverage(
  roster: Roster,
  data: EngineData,
  month: string
): ProcessCoverage[] {
  const monthDates = getMonthDates(month);
  const activeEmployeeIds = new Set(
    data.employees.filter((e) => e.active).map((e) => e.id)
  );

  const assignmentsByProcess = new Map<string, EngineAssignment[]>();
  for (const assign of data.assignments) {
    if (!activeEmployeeIds.has(assign.employeeId)) continue;
    const list = assignmentsByProcess.get(assign.processId) ?? [];
    list.push(assign);
    assignmentsByProcess.set(assign.processId, list);
  }

  const results: ProcessCoverage[] = [];

  for (const process of data.processes) {
    const procAssignments = assignmentsByProcess.get(process.id) ?? [];

    for (const date of monthDates) {
      const demand = getDemand(process, date, data.holidays);
      const working = procAssignments.filter((a) =>
        isEmployeeWorkingOnDay(roster, a.employeeId, date)
      );

      const assigned = working.map((a) => a.employeeId);
      const supply = assigned.length;

      let primaryWorking = 0;
      let backupWorking = 0;
      for (const a of working) {
        if (a.role === "PRIMARY") primaryWorking += 1;
        else backupWorking += 1;
      }

      const reliesOnBackup =
        demand > 0 && primaryWorking < demand && backupWorking > 0;

      let status: CoverageStatus;
      if (demand === 0) {
        status = "CLOSED";
      } else if (supply < demand) {
        status = "GAP";
      } else if (supply === demand) {
        status = "COVERED_TIGHT";
      } else {
        status = "COVERED_SAFE";
      }

      results.push({
        date,
        processId: process.id,
        demand,
        supply,
        assigned,
        status,
        reliesOnBackup,
      });
    }
  }

  return results;
}
