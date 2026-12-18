import { weekdayOf } from "@/lib/dates";
import type { EngineHolidays, EngineProcess } from "./types";

/**
 * Determine whether a process operates on a given UTC `"YYYY-MM-DD"` date.
 * - `ALL_365`: always open.
 * - `EXCEPT_HOLIDAYS`: closed on public holidays.
 * - `EXCEPT_SUN_AND_HOLIDAYS`: closed on Sundays (weekday 0) and public holidays.
 *
 * @example
 * isProcessOpen(
 *   { id: "p1", brandId: "b1", type: "CS", name: null, calendarType: "EXCEPT_SUN_AND_HOLIDAYS", minCoverage: 1, dayOverrides: [] },
 *   "2026-12-27", // Sunday
 *   new Set(["2026-12-25"])
 * ); // false
 */
export function isProcessOpen(
  process: EngineProcess,
  date: string,
  holidays: EngineHolidays
): boolean {
  if (process.calendarType === "ALL_365") {
    return true;
  }
  if (process.calendarType === "EXCEPT_HOLIDAYS") {
    return !holidays.has(date);
  }
  // EXCEPT_SUN_AND_HOLIDAYS: 0 = Sunday
  return weekdayOf(date) !== 0 && !holidays.has(date);
}
