import { describe, expect, it } from "vitest";
import {
  getFixedUnavailability,
  type EngineAssignment,
  type EngineEmployee,
  type EngineLeave,
  type EngineProcess,
} from "@/lib/engine";

const employee: EngineEmployee = {
  id: "emp-1",
  name: "Priya Nair",
  podId: "pod-1",
  isPodLead: false,
  preferredOffDays: [6],
  maxConsecutiveWorkDays: 6,
  active: true,
};

const procClosedOnHoliday: EngineProcess = {
  id: "p-closed",
  brandId: "b1",
  type: "ACC",
  name: null,
  calendarType: "EXCEPT_HOLIDAYS",
  minCoverage: 1,
  dayOverrides: [],
};

const procOpenOnHoliday: EngineProcess = {
  id: "p-open",
  brandId: "b1",
  type: "CS",
  name: null,
  calendarType: "ALL_365",
  minCoverage: 1,
  dayOverrides: [],
};

const holidays = new Set(["2026-12-25"]);

describe("getFixedUnavailability", () => {
  it("marks LEAVE and COMP_OFF for approved leaves in the month", () => {
    const assignments: EngineAssignment[] = [
      { employeeId: "emp-1", processId: "p-open", role: "PRIMARY" },
    ];
    const leaves: EngineLeave[] = [
      { employeeId: "emp-1", date: "2026-12-10", type: "PLANNED" },
      { employeeId: "emp-1", date: "2026-12-18", type: "COMP_OFF" },
    ];

    const result = getFixedUnavailability(
      employee,
      assignments,
      [procOpenOnHoliday],
      leaves,
      holidays,
      "2026-12"
    );

    expect(result).toEqual({
      "2026-12-10": "LEAVE",
      "2026-12-18": "COMP_OFF",
    });
  });

  it("marks HOLIDAY when every assigned process is closed on that holiday", () => {
    const assignments: EngineAssignment[] = [
      { employeeId: "emp-1", processId: "p-closed", role: "PRIMARY" },
    ];

    const result = getFixedUnavailability(
      employee,
      assignments,
      [procClosedOnHoliday],
      [],
      holidays,
      "2026-12"
    );

    expect(result).toEqual({ "2026-12-25": "HOLIDAY" });
  });

  it("treats an employee with zero assignments as off on holidays", () => {
    const result = getFixedUnavailability(
      employee,
      [],
      [procOpenOnHoliday, procClosedOnHoliday],
      [],
      holidays,
      "2026-12"
    );

    expect(result).toEqual({ "2026-12-25": "HOLIDAY" });
  });

  it("does NOT mark HOLIDAY when employee is on two processes and at least one is open on the holiday", () => {
    const assignments: EngineAssignment[] = [
      { employeeId: "emp-1", processId: "p-closed", role: "PRIMARY" },
      { employeeId: "emp-1", processId: "p-open", role: "PRIMARY" },
    ];

    const result = getFixedUnavailability(
      employee,
      assignments,
      [procClosedOnHoliday, procOpenOnHoliday],
      [],
      holidays,
      "2026-12"
    );

    expect(result).toEqual({});
  });

  it("gives LEAVE or COMP_OFF precedence over HOLIDAY when both fall on the same date", () => {
    const assignments: EngineAssignment[] = [
      { employeeId: "emp-1", processId: "p-closed", role: "PRIMARY" },
    ];
    const leaves: EngineLeave[] = [
      { employeeId: "emp-1", date: "2026-12-25", type: "PLANNED" },
    ];

    const result = getFixedUnavailability(
      employee,
      assignments,
      [procClosedOnHoliday],
      leaves,
      holidays,
      "2026-12"
    );

    expect(result).toEqual({ "2026-12-25": "LEAVE" });

    const compOffResult = getFixedUnavailability(
      employee,
      assignments,
      [procClosedOnHoliday],
      [{ employeeId: "emp-1", date: "2026-12-25", type: "COMP_OFF" }],
      holidays,
      "2026-12"
    );

    expect(compOffResult).toEqual({ "2026-12-25": "COMP_OFF" });
  });

  it("ignores leaves outside the requested month", () => {
    const leaves: EngineLeave[] = [
      { employeeId: "emp-1", date: "2026-11-30", type: "PLANNED" },
      { employeeId: "emp-1", date: "2027-01-02", type: "COMP_OFF" },
      { employeeId: "emp-1", date: "2026-12-15", type: "PLANNED" },
    ];

    const result = getFixedUnavailability(
      employee,
      [],
      [],
      leaves,
      new Set(),
      "2026-12"
    );

    expect(result).toEqual({ "2026-12-15": "LEAVE" });
  });
});
