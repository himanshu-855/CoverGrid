import type { Roster } from "./types";

/**
 * Return `true` iff the employee's roster cell on `date` exists and has `status === "WORK"`.
 *
 * @example
 * isEmployeeWorkingOnDay(
 *   { e1: { "2026-12-21": { employeeId: "e1", date: "2026-12-21", status: "WORK", locked: false, source: "AUTO" } } },
 *   "e1",
 *   "2026-12-21"
 * ); // true
 */
export function isEmployeeWorkingOnDay(
  roster: Roster,
  employeeId: string,
  date: string
): boolean {
  return roster[employeeId]?.[date]?.status === "WORK";
}
