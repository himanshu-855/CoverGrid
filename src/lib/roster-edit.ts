import { validateDelta } from "@/lib/engine";
import type {
  EngineData,
  Roster,
  RosterCell,
  RosterCellStatus,
  ValidateDeltaResult,
} from "@/lib/engine";

export interface CellSnapshot {
  status: RosterCellStatus;
  locked: boolean;
  source: "AUTO" | "MANUAL";
}

export interface CellEditPreview extends ValidateDeltaResult {
  newMandatoryCount: number;
}

/**
 * Return a shallow-cloned `Roster` with `(employeeId, date)` updated to `status` and `locked` (`source: "MANUAL"`).
 */
export function buildEditedRoster(
  before: Roster,
  employeeId: string,
  date: string,
  status: RosterCellStatus,
  locked: boolean
): Roster {
  const after: Roster = { ...before };
  after[employeeId] = {
    ...(before[employeeId] ?? {}),
    [date]: {
      employeeId,
      date,
      status,
      locked,
      source: "MANUAL",
    },
  };
  return after;
}

/**
 * Compute the exact `validateDelta` preview for a single cell edit.
 */
export function previewCellEdit(
  month: string,
  before: Roster,
  data: EngineData,
  employeeId: string,
  date: string,
  status: RosterCellStatus,
  locked: boolean
): CellEditPreview {
  const after = buildEditedRoster(before, employeeId, date, status, locked);
  const delta = validateDelta(month, before, after, data);
  const newMandatoryCount = delta.added.filter(
    (c) => c.severity === "MANDATORY"
  ).length;
  return {
    ...delta,
    newMandatoryCount,
  };
}

export function cellsMatch(
  a: CellSnapshot | RosterCell | null | undefined,
  b: CellSnapshot | RosterCell | null | undefined
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.status === b.status && a.locked === b.locked && a.source === b.source
  );
}
