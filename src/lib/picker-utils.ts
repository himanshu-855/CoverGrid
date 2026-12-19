import { daysInMonth, weekdayOf } from "@/lib/dates";

export const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const MONTH_NAMES_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const WEEKDAY_HEADERS_MON_FIRST = [
  "Mo",
  "Tu",
  "We",
  "Th",
  "Fr",
  "Sa",
  "Su",
] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseMonthStr(
  monthStr: string
): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function toMonthStr(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function formatMonthLabel(monthStr: string): string {
  const parsed = parseMonthStr(monthStr);
  if (!parsed) return "";
  return `${MONTH_NAMES_LONG[parsed.month - 1]} ${parsed.year}`;
}

export function shiftMonthStr(monthStr: string, deltaMonths: number): string {
  const parsed = parseMonthStr(monthStr);
  if (!parsed) return monthStr;
  const total = parsed.year * 12 + (parsed.month - 1) + deltaMonths;
  const year = Math.floor(total / 12);
  const month = (((total % 12) + 12) % 12) + 1;
  return toMonthStr(year, month);
}

export function isMonthOutOfRange(
  year: number,
  month: number,
  min?: string,
  max?: string
): boolean {
  const candidate = toMonthStr(year, month);
  if (min && candidate < min) return true;
  if (max && candidate > max) return true;
  return false;
}

export function isValidDateStr(dateStr: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonth(toMonthStr(year, month)).length;
  return day >= 1 && day <= maxDay;
}

export function isDateOutOfRange(
  dateStr: string,
  min?: string,
  max?: string
): boolean {
  if (min && dateStr < min) return true;
  if (max && dateStr > max) return true;
  return false;
}

export interface CalendarGridCell {
  date: string | null;
  day: number | null;
}

/**
 * Builds a Monday-first 7-column calendar grid for a given UTC year and month (1-12).
 * Only valid dates in that month are populated; leading/trailing cells are null.
 */
export function buildCalendarMonthGrid(
  year: number,
  month: number
): CalendarGridCell[] {
  const monthDates = daysInMonth(toMonthStr(year, month));
  const firstDate = monthDates[0];
  // weekdayOf returns 0 = Sun ... 6 = Sat; convert to Monday-first 0 = Mon ... 6 = Sun
  const leadingBlanks = (weekdayOf(firstDate) + 6) % 7;

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ date: null, day: null });
  }
  monthDates.forEach((date, idx) => {
    cells.push({
      date,
      day: idx + 1,
    });
  });
  while (cells.length % 7 !== 0) {
    cells.push({ date: null, day: null });
  }
  return cells;
}

export function getUtcTodayStr(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(
    now.getUTCDate()
  )}`;
}

export function getUtcCurrentMonthStr(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}`;
}
