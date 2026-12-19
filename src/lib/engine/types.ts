export type ProcessType = "CS" | "ACC" | "RETENTION" | "NDR" | "OTHER";

export type CalendarType =
  | "ALL_365"
  | "EXCEPT_HOLIDAYS"
  | "EXCEPT_SUN_AND_HOLIDAYS";

export type AssignmentRole = "PRIMARY" | "BACKUP";

export type RosterCellStatus =
  | "WORK"
  | "WEEKLY_OFF"
  | "HOLIDAY"
  | "LEAVE"
  | "COMP_OFF";

export type EntrySource = "AUTO" | "MANUAL";

export type ConflictSeverity = "MANDATORY" | "PREFERENCE";

export type ConflictCause =
  | "SOLE_OWNER_OFF"
  | "SOLE_OWNER_LEAVE"
  | "PARTIAL_TEAM_OFF"
  | "STRUCTURAL_UNDERSTAFFED"
  | "OTHER";

export type CoverageStatus =
  | "CLOSED"
  | "COVERED_SAFE"
  | "COVERED_TIGHT"
  | "GAP";

export type UnavailabilityReason = "LEAVE" | "COMP_OFF" | "HOLIDAY";

/**
 * Per-day demand override for a process.
 * `weekday` uses 0 = Sunday ... 6 = Saturday.
 * `date` uses UTC "YYYY-MM-DD" format.
 */
export interface DayOverride {
  weekday?: number;
  date?: string;
  minCoverage: number;
}

export interface EngineEmployee {
  id: string;
  name: string;
  podId: string;
  isPodLead: boolean;
  /** Weekdays 0 = Sunday ... 6 = Saturday */
  preferredOffDays: number[];
  maxConsecutiveWorkDays: number;
  active: boolean;
}

export interface EngineProcess {
  id: string;
  brandId: string;
  type: ProcessType;
  name: string | null;
  calendarType: CalendarType;
  minCoverage: number;
  dayOverrides: DayOverride[];
}

export interface EngineAssignment {
  employeeId: string;
  processId: string;
  role: AssignmentRole;
}

/**
 * Only APPROVED leaves should be passed into the scheduling engine.
 */
export interface EngineLeave {
  employeeId: string;
  /** UTC "YYYY-MM-DD" */
  date: string;
  type: "PLANNED" | "COMP_OFF";
}

/** Set of UTC "YYYY-MM-DD" holiday date strings. */
export type EngineHolidays = Set<string>;

export interface RosterCell {
  employeeId: string;
  /** UTC "YYYY-MM-DD" */
  date: string;
  status: RosterCellStatus;
  locked: boolean;
  source: EntrySource;
}

/** Roster map keyed by `employeeId`, then by UTC `"YYYY-MM-DD"` date. */
export type Roster = Record<string, Record<string, RosterCell>>;

export interface Conflict {
  id: string;
  type: string;
  severity: ConflictSeverity;
  date: string;
  processId?: string;
  brandId?: string;
  employeeIds: string[];
  message: string;
  suggestion?: string;
  cause?: ConflictCause;
}

export interface ProcessCoverage {
  date: string;
  processId: string;
  demand: number;
  supply: number;
  /** Employee IDs working this process on `date`. */
  assigned: string[];
  status: CoverageStatus;
  /** True when working BACKUP assignees are needed to reach `demand` (or used when PRIMARY < demand). */
  reliesOnBackup: boolean;
}

export interface EngineData {
  employees: EngineEmployee[];
  processes: EngineProcess[];
  assignments: EngineAssignment[];
  leaves: EngineLeave[];
  holidays: EngineHolidays;
  /** Optional list of process ID pairs [procA, procB] that cannot be worked simultaneously by one employee. */
  incompatibleProcessPairs?: Array<[string, string]>;
}

export interface ValidateRosterOptions {
  /** Optional subset of dates to evaluate (used internally by delta validation). */
  dates?: string[];
  /** Optional subset of employee IDs for employee-scoped checks. */
  employeeIds?: Set<string>;
}

export interface ValidateDeltaResult {
  added: Conflict[];
  resolved: Conflict[];
  unchanged: number;
}

export interface ProcessConflictGroup {
  processId: string;
  brandId?: string;
  gapDates: string[];
  cause?: ConflictCause;
}

export interface ConflictSummary {
  bySeverity: Record<ConflictSeverity, number>;
  byType: Record<string, number>;
  byProcess: ProcessConflictGroup[];
  crossBrandGaps: Conflict[];
}

export interface GenerateRosterOptions {
  /** Existing locked cells to preserve; locked cells win over everything. */
  lockedCells?: RosterCell[];
  /** Deterministic rotation offset for tie-breaking / fairness. */
  seedOffset?: number;
}

export interface RosterStats {
  employeeCount: number;
  workDays: number;
  weeklyOffDays: number;
  gapsRemaining: number;
  swapsMade: number;
  sundayOffsByEmployee: Record<string, number>;
}

export interface GenerateRosterResult {
  roster: Roster;
  unresolved: Conflict[];
  stats: RosterStats;
}
