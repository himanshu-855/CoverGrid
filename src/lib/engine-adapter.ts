import type {
  Assignment,
  Employee,
  Holiday,
  Leave,
  Process,
  TemporaryCover,
} from "@prisma/client";
import { toDateStr } from "@/lib/dates";
import type {
  DayOverride,
  EngineAssignment,
  EngineData,
  EngineEmployee,
  EngineLeave,
  EngineProcess,
  TemporaryCoverEntry,
} from "@/lib/engine/types";

export function toEngineEmployee(emp: Employee): EngineEmployee {
  return {
    id: emp.id,
    name: emp.name,
    podId: emp.podId,
    isPodLead: emp.isPodLead,
    preferredOffDays: [...emp.preferredOffDays],
    maxConsecutiveWorkDays: emp.maxConsecutiveWorkDays,
    active: emp.active,
  };
}

export function toEngineProcess(proc: Process): EngineProcess {
  const rawOverrides = Array.isArray(proc.dayOverrides)
    ? (proc.dayOverrides as unknown as DayOverride[])
    : [];
  return {
    id: proc.id,
    brandId: proc.brandId,
    type: proc.type,
    name: proc.name,
    calendarType: proc.calendarType,
    minCoverage: proc.minCoverage,
    dayOverrides: rawOverrides.map((o) => ({
      ...(o.weekday !== undefined ? { weekday: o.weekday } : {}),
      ...(o.date !== undefined ? { date: o.date } : {}),
      minCoverage: o.minCoverage,
    })),
  };
}

export function toEngineAssignment(assign: Assignment): EngineAssignment {
  return {
    employeeId: assign.employeeId,
    processId: assign.processId,
    role: assign.role,
  };
}

/**
 * Convert Prisma rows into pure `EngineData`.
 * Filters `leaves` to `APPROVED` only, and converts all `@db.Date` values to UTC `"YYYY-MM-DD"`.
 */
export function toEngineData(input: {
  employees: Employee[];
  processes: Process[];
  assignments: Assignment[];
  leaves: Leave[];
  holidays: Holiday[];
  temporaryCovers?: TemporaryCover[];
}): EngineData {
  const approvedLeaves: EngineLeave[] = input.leaves
    .filter((l) => l.status === "APPROVED")
    .map((l) => ({
      employeeId: l.employeeId,
      date: toDateStr(l.date),
      type: l.type,
    }));

  const temporaryCover: TemporaryCoverEntry[] = (
    input.temporaryCovers ?? []
  ).map((tc) => ({
    employeeId: tc.employeeId,
    processId: tc.processId,
    date: toDateStr(tc.date),
  }));

  return {
    employees: input.employees.map(toEngineEmployee),
    processes: input.processes.map(toEngineProcess),
    assignments: input.assignments.map(toEngineAssignment),
    leaves: approvedLeaves,
    holidays: new Set(input.holidays.map((h) => toDateStr(h.date))),
    temporaryCover,
  };
}
