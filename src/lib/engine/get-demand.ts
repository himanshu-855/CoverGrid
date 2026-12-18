import { weekdayOf } from "@/lib/dates";
import { isProcessOpen } from "./is-process-open";
import type { EngineHolidays, EngineProcess } from "./types";

/**
 * Compute required coverage (headcount) for a process on a UTC `"YYYY-MM-DD"` date.
 * Returns `0` if the process is closed (even if a dayOverride matches that date).
 * Otherwise precedence is: exact `date` override > `weekday` (0..6) override > base `minCoverage`.
 *
 * @example
 * getDemand(
 *   { id: "p1", brandId: "b1", type: "CS", name: null, calendarType: "ALL_365", minCoverage: 1, dayOverrides: [{ weekday: 1, minCoverage: 2 }, { date: "2026-12-28", minCoverage: 3 }] },
 *   "2026-12-28", // Monday
 *   new Set()
 * ); // 3 (date override beats weekday override)
 */
export function getDemand(
  process: EngineProcess,
  date: string,
  holidays: EngineHolidays
): number {
  if (!isProcessOpen(process, date, holidays)) {
    return 0;
  }

  const exactMatch = process.dayOverrides.find((ov) => ov.date === date);
  if (exactMatch !== undefined) {
    return exactMatch.minCoverage;
  }

  const wd = weekdayOf(date);
  const weekdayMatch = process.dayOverrides.find((ov) => ov.weekday === wd);
  if (weekdayMatch !== undefined) {
    return weekdayMatch.minCoverage;
  }

  return process.minCoverage;
}
