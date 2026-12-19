import { weekdayOf } from "@/lib/dates";
import { getMonthDates } from "./month-dates";
import type { Conflict, EngineData, Roster, ValidateDeltaResult } from "./types";
import { validateRoster } from "./validate-roster";

/**
 * Incrementally validate changes between `before` and `after` rosters.
 * Re-evaluates only the dates/windows/employees touched by changed cells
 * (including +/- 6 days for rolling 7-day windows and consecutive work runs,
 * plus cross-brand and Sunday fairness effects).
 *
 * @example
 * const delta = validateDelta("2026-12", beforeRoster, afterRoster, engineData);
 */
export function validateDelta(
  month: string,
  before: Roster,
  after: Roster,
  data: EngineData
): ValidateDeltaResult {
  const monthDates = getMonthDates(month);
  const dateIndexByStr = new Map(monthDates.map((d, i) => [d, i]));
  const activeEmployees = data.employees.filter((e) => e.active);

  const changedDates = new Set<string>();
  let sundayChanged = false;

  for (const emp of activeEmployees) {
    for (const date of monthDates) {
      const bCell = before[emp.id]?.[date];
      const aCell = after[emp.id]?.[date];
      const changed =
        (bCell?.status ?? null) !== (aCell?.status ?? null) ||
        Boolean(bCell) !== Boolean(aCell);
      if (changed) {
        changedDates.add(date);
        if (weekdayOf(date) === 0) {
          sundayChanged = true;
        }
      }
    }
  }

  if (changedDates.size === 0) {
    const existing = validateRoster(month, before, data);
    return { added: [], resolved: [], unchanged: existing.length };
  }

  // Expand +/- 6 days around every changed date for rolling 7-day windows & work runs
  const scopedDates = new Set<string>();
  for (const d of changedDates) {
    const idx = dateIndexByStr.get(d);
    if (idx === undefined) continue;
    const minIdx = Math.max(0, idx - 6);
    const maxIdx = Math.min(monthDates.length - 1, idx + 6);
    for (let i = minIdx; i <= maxIdx; i++) {
      scopedDates.add(monthDates[i]);
    }
  }
  if (sundayChanged) {
    for (const d of monthDates) {
      if (weekdayOf(d) === 0) scopedDates.add(d);
    }
  }

  const scopedDateList = [...scopedDates].sort();

  // Scoped evaluation for before and after
  const scopedBefore = validateRoster(month, before, data, {
    dates: scopedDateList,
  });
  const scopedAfter = validateRoster(month, after, data, {
    dates: scopedDateList,
  });

  const beforeMap = new Map(scopedBefore.map((c) => [c.id, c]));
  const afterMap = new Map(scopedAfter.map((c) => [c.id, c]));

  const added: Conflict[] = [];
  const resolved: Conflict[] = [];

  for (const [id, c] of afterMap) {
    if (!beforeMap.has(id)) {
      added.push(c);
    }
  }
  for (const [id, c] of beforeMap) {
    if (!afterMap.has(id)) {
      resolved.push(c);
    }
  }

  // Count untouched conflicts outside scopedDates to match full-month unchanged count
  const untouchedDates = monthDates.filter((d) => !scopedDates.has(d));
  const untouchedConflicts =
    untouchedDates.length > 0
      ? validateRoster(month, before, data, { dates: untouchedDates })
      : [];

  const allUnchanged = new Map<string, Conflict>();
  for (const c of untouchedConflicts) {
    if (!beforeMap.has(c.id)) {
      allUnchanged.set(c.id, c);
    }
  }
  for (const [id, c] of beforeMap) {
    if (afterMap.has(id)) {
      allUnchanged.set(id, c);
    }
  }

  return {
    added,
    resolved,
    unchanged: allUnchanged.size,
  };
}

