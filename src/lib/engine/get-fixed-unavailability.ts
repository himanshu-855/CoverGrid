import { isProcessOpen } from "./is-process-open";
import { getMonthDates } from "./month-dates";
import type {
  EngineAssignment,
  EngineEmployee,
  EngineHolidays,
  EngineLeave,
  EngineProcess,
  UnavailabilityReason,
} from "./types";

/**
 * Compute fixed unavailability (`LEAVE`, `COMP_OFF`, or `HOLIDAY`) for an employee
 * across all dates in a `"YYYY-MM"` month.
 * - Leaves outside `month` are ignored.
 * - Approved `PLANNED` leaves map to `"LEAVE"`; `COMP_OFF` leaves map to `"COMP_OFF"`.
 * - Leaves take precedence over `"HOLIDAY"` if both fall on the same date.
 * - `"HOLIDAY"` applies on a holiday only when every process the employee is assigned to
 *   is closed on that day (or if the employee has no process assignments).
 *
 * @example
 * getFixedUnavailability(
 *   emp,
 *   [{ employeeId: emp.id, processId: "p1", role: "PRIMARY" }],
 *   [closedHolidayProcess],
 *   [{ employeeId: emp.id, date: "2026-12-21", type: "PLANNED" }],
 *   new Set(["2026-12-25"]),
 *   "2026-12"
 * ); // { "2026-12-21": "LEAVE", "2026-12-25": "HOLIDAY" }
 */
export function getFixedUnavailability(
  employee: EngineEmployee,
  assignments: EngineAssignment[],
  processes: EngineProcess[],
  leaves: EngineLeave[],
  holidays: EngineHolidays,
  month: string
): Record<string, UnavailabilityReason> {
  const monthDates = getMonthDates(month);
  const monthDateSet = new Set(monthDates);

  const leaveByDate = new Map<string, "LEAVE" | "COMP_OFF">();
  for (const leave of leaves) {
    if (leave.employeeId !== employee.id) continue;
    if (!monthDateSet.has(leave.date)) continue;
    leaveByDate.set(
      leave.date,
      leave.type === "COMP_OFF" ? "COMP_OFF" : "LEAVE"
    );
  }

  const processById = new Map(processes.map((p) => [p.id, p]));
  const assignedProcesses = assignments
    .filter((a) => a.employeeId === employee.id)
    .map((a) => processById.get(a.processId))
    .filter((p): p is EngineProcess => p !== undefined);

  const result: Record<string, UnavailabilityReason> = {};

  for (const date of monthDates) {
    const leaveReason = leaveByDate.get(date);
    if (leaveReason) {
      result[date] = leaveReason;
      continue;
    }

    if (holidays.has(date)) {
      // An employee with no assignments is off on holidays; otherwise off only if all assigned processes are closed.
      const allAssignedClosed =
        assignedProcesses.length === 0 ||
        assignedProcesses.every((proc) => !isProcessOpen(proc, date, holidays));

      if (allAssignedClosed) {
        result[date] = "HOLIDAY";
      }
    }
  }

  return result;
}
