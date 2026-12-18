import { daysInMonth } from "@/lib/dates";

/**
 * List all UTC `"YYYY-MM-DD"` dates in a `"YYYY-MM"` month in ascending order.
 *
 * @example
 * getMonthDates("2024-02");
 * // ["2024-02-01", "2024-02-02", ..., "2024-02-29"]
 */
export function getMonthDates(month: string): string[] {
  return daysInMonth(month);
}
