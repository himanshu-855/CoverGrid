import { fromDateStr, weekdayOf } from "@/lib/dates";
import type { Conflict } from "@/lib/engine";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTH_SHORT_NAMES = [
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

export interface ExplainConflictContext {
  brandNameById: Map<string, string>;
  processLabelById: Map<string, string>;
  employeeNameById: Map<string, string>;
}

/**
 * Format a UTC `"YYYY-MM-DD"` date string as `"Sunday 6 Dec"` without local-timezone math.
 */
export function formatPlainUtcDate(dateStr: string): string {
  try {
    const dt = fromDateStr(dateStr);
    const wd = WEEKDAY_NAMES[weekdayOf(dateStr)];
    const day = dt.getUTCDate();
    const month = MONTH_SHORT_NAMES[dt.getUTCMonth()];
    return `${wd} ${day} ${month}`;
  } catch {
    return dateStr;
  }
}

function formatPeople(
  employeeIds: string[],
  employeeNameById: Map<string, string>
): string {
  if (employeeIds.length === 0) return "unassigned staff";
  const names = employeeIds.map(
    (id) => employeeNameById.get(id) ?? `Employee ${id}`
  );
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/**
 * Convert any `Conflict` into 1–2 plain-English sentences mentioning brand, process, date, and person(s).
 * Pure, deterministic, never throws even when lookup names are missing.
 */
export function explainConflict(
  conflict: Conflict,
  ctx: ExplainConflictContext
): string {
  const dateLabel = formatPlainUtcDate(conflict.date);
  const brandName = conflict.brandId
    ? ctx.brandNameById.get(conflict.brandId) ?? "Unknown Brand"
    : undefined;
  const procLabel = conflict.processId
    ? ctx.processLabelById.get(conflict.processId) ??
      (brandName ? `${brandName} process` : "Process")
    : brandName ?? "Schedule";
  const people = formatPeople(conflict.employeeIds, ctx.employeeNameById);
  const suggestion = conflict.suggestion
    ? ` ${conflict.suggestion.replace(/\.$/, "")}.`
    : "";

  switch (conflict.type) {
    case "NO_AVAILABLE_ASSIGNEE": {
      if (conflict.cause === "SOLE_OWNER_OFF") {
        return `${procLabel} has no cover on ${dateLabel}: ${people}, its only assignee, is on a weekly off.${suggestion}`;
      }
      if (conflict.cause === "SOLE_OWNER_LEAVE") {
        return `${procLabel} has no cover on ${dateLabel}: ${people}, its only assignee, is on leave.${suggestion}`;
      }
      return `${procLabel} has no cover on ${dateLabel}: ${people} are unavailable.${suggestion}`;
    }

    case "COVERAGE_BELOW_MIN":
      return `${procLabel} is below minimum coverage on ${dateLabel} because ${people} ${
        conflict.employeeIds.length === 1 ? "is" : "are"
      } off.${suggestion}`;

    case "INSUFFICIENT_STAFFING":
      return `${procLabel} requires more staff on ${dateLabel} than are currently assigned (${people}).${suggestion}`;

    case "CROSS_BRAND_GAP":
      return `${people}'s absence on ${dateLabel} creates coverage gaps across multiple brands.${suggestion}`;

    case "NO_WEEKLY_OFF":
      return `${people} has no off day in the 7-day window starting ${dateLabel}.${suggestion}`;

    case "MAX_CONSECUTIVE_EXCEEDED":
      return `${people} exceeds their maximum consecutive work-day limit starting ${dateLabel}.${suggestion}`;

    case "WORK_ON_LEAVE":
      return `${people} is scheduled to work on ${dateLabel} despite a fixed leave or closed holiday.${suggestion}`;

    case "DOUBLE_BOOKED":
      return `${people} is scheduled across incompatible open processes on ${dateLabel}.${suggestion}`;

    case "MISSING_CELL":
      return `${people} is missing a roster entry on ${dateLabel}.${suggestion}`;

    case "OFF_ON_NON_PREFERRED_DAY":
      return `${people} has a weekly off on ${dateLabel}, which is outside their preferred off days.`;

    case "UNFAIR_SUNDAY_DISTRIBUTION":
      return `Sunday weekly offs are unevenly distributed across ${people} as of ${dateLabel}.${suggestion}`;

    default:
      return `${procLabel} on ${dateLabel} (${people}): ${conflict.message}`;
  }
}
