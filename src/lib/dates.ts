const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Convert a Date (such as a Prisma `@db.Date` value) to a UTC `"YYYY-MM-DD"` string.
 */
export function toDateStr(date: Date): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error(`Invalid Date passed to toDateStr: ${String(date)}`);
  }
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  return `${String(y).padStart(4, "0")}-${pad2(m)}-${pad2(d)}`;
}

/**
 * Parse a `"YYYY-MM-DD"` string into a Date at UTC midnight (`00:00:00.000Z`).
 * Throws if the format or calendar date is invalid.
 */
export function fromDateStr(dateStr: string): Date {
  const match = DATE_RE.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: "${dateStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: "${dateStr}"`);
  }
  return dt;
}

/**
 * Return all `"YYYY-MM-DD"` strings in a `"YYYY-MM"` month in ascending order (UTC).
 */
export function daysInMonth(monthStr: string): string[] {
  const match = MONTH_RE.exec(monthStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM month string: "${monthStr}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error(`Invalid month number in "${monthStr}"`);
  }

  // Day 0 of the following month in UTC gives the last day of `month`.
  const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const result: string[] = [];
  for (let day = 1; day <= totalDays; day++) {
    result.push(`${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`);
  }
  return result;
}

/**
 * Return the UTC day of week (`0` = Sunday ... `6` = Saturday) for a `"YYYY-MM-DD"` string.
 */
export function weekdayOf(dateStr: string): number {
  return fromDateStr(dateStr).getUTCDay();
}
