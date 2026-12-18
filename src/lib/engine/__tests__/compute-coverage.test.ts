import { describe, expect, it } from "vitest";
import {
  computeCoverage,
  isEmployeeWorkingOnDay,
  type EngineData,
  type Roster,
  type RosterCellStatus,
} from "@/lib/engine";

function cell(employeeId: string, date: string, status: RosterCellStatus) {
  return {
    employeeId,
    date,
    status,
    locked: false,
    source: "AUTO" as const,
  };
}

describe("isEmployeeWorkingOnDay", () => {
  it("returns true only when cell status is WORK", () => {
    const roster: Roster = {
      e1: {
        "2026-12-21": cell("e1", "2026-12-21", "WORK"),
        "2026-12-22": cell("e1", "2026-12-22", "WEEKLY_OFF"),
        "2026-12-23": cell("e1", "2026-12-23", "LEAVE"),
        "2026-12-24": cell("e1", "2026-12-24", "COMP_OFF"),
        "2026-12-25": cell("e1", "2026-12-25", "HOLIDAY"),
      },
    };

    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-21")).toBe(true);
    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-22")).toBe(false);
    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-23")).toBe(false);
    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-24")).toBe(false);
    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-25")).toBe(false);
    expect(isEmployeeWorkingOnDay(roster, "e1", "2026-12-26")).toBe(false);
    expect(isEmployeeWorkingOnDay(roster, "missing", "2026-12-21")).toBe(false);
  });
});

describe("computeCoverage", () => {
  const baseData: EngineData = {
    employees: [
      {
        id: "e1",
        name: "Primary One",
        podId: "pod-1",
        isPodLead: false,
        preferredOffDays: [0],
        maxConsecutiveWorkDays: 6,
        active: true,
      },
      {
        id: "e2",
        name: "Backup Two",
        podId: "pod-1",
        isPodLead: false,
        preferredOffDays: [3],
        maxConsecutiveWorkDays: 6,
        active: true,
      },
      {
        id: "e3",
        name: "Primary Three",
        podId: "pod-1",
        isPodLead: false,
        preferredOffDays: [6],
        maxConsecutiveWorkDays: 6,
        active: true,
      },
    ],
    processes: [
      {
        id: "p1",
        brandId: "b1",
        type: "CS",
        name: null,
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
      },
    ],
    assignments: [
      { employeeId: "e1", processId: "p1", role: "PRIMARY" },
      { employeeId: "e2", processId: "p1", role: "BACKUP" },
      { employeeId: "e3", processId: "p1", role: "PRIMARY" },
    ],
    leaves: [],
    holidays: new Set(["2026-12-25"]),
  };

  it("returns CLOSED when demand is 0 on a holiday", () => {
    const coverage = computeCoverage({}, baseData, "2026-12");
    const dec25 = coverage.find((c) => c.date === "2026-12-25")!;

    expect(dec25).toMatchObject({
      demand: 0,
      supply: 0,
      status: "CLOSED",
      reliesOnBackup: false,
    });
  });

  it("returns GAP when working supply is below demand", () => {
    const roster: Roster = {
      e1: { "2026-12-21": cell("e1", "2026-12-21", "LEAVE") },
      e2: { "2026-12-21": cell("e2", "2026-12-21", "WEEKLY_OFF") },
      e3: { "2026-12-21": cell("e3", "2026-12-21", "WEEKLY_OFF") },
    };
    const coverage = computeCoverage(roster, baseData, "2026-12");
    const dec21 = coverage.find((c) => c.date === "2026-12-21")!;

    expect(dec21).toMatchObject({
      demand: 1,
      supply: 0,
      assigned: [],
      status: "GAP",
      reliesOnBackup: false,
    });
  });

  it("returns COVERED_TIGHT when working supply equals demand", () => {
    const roster: Roster = {
      e1: { "2026-12-22": cell("e1", "2026-12-22", "WORK") },
      e2: { "2026-12-22": cell("e2", "2026-12-22", "WEEKLY_OFF") },
      e3: { "2026-12-22": cell("e3", "2026-12-22", "WEEKLY_OFF") },
    };
    const coverage = computeCoverage(roster, baseData, "2026-12");
    const dec22 = coverage.find((c) => c.date === "2026-12-22")!;

    expect(dec22).toMatchObject({
      demand: 1,
      supply: 1,
      assigned: ["e1"],
      status: "COVERED_TIGHT",
      reliesOnBackup: false,
    });
  });

  it("returns COVERED_SAFE when working supply exceeds demand", () => {
    const roster: Roster = {
      e1: { "2026-12-24": cell("e1", "2026-12-24", "WORK") },
      e2: { "2026-12-24": cell("e2", "2026-12-24", "WORK") },
      e3: { "2026-12-24": cell("e3", "2026-12-24", "WORK") },
    };
    const coverage = computeCoverage(roster, baseData, "2026-12");
    const dec24 = coverage.find((c) => c.date === "2026-12-24")!;

    expect(dec24).toMatchObject({
      demand: 1,
      supply: 3,
      assigned: ["e1", "e2", "e3"],
      status: "COVERED_SAFE",
      reliesOnBackup: false,
    });
  });

  it("counts BACKUP toward supply and sets reliesOnBackup when PRIMARY count is below demand", () => {
    const roster: Roster = {
      e1: { "2026-12-23": cell("e1", "2026-12-23", "WEEKLY_OFF") },
      e2: { "2026-12-23": cell("e2", "2026-12-23", "WORK") }, // BACKUP
      e3: { "2026-12-23": cell("e3", "2026-12-23", "WEEKLY_OFF") },
    };
    const coverage = computeCoverage(roster, baseData, "2026-12");
    const dec23 = coverage.find((c) => c.date === "2026-12-23")!;

    expect(dec23).toMatchObject({
      demand: 1,
      supply: 1,
      assigned: ["e2"],
      status: "COVERED_TIGHT",
      reliesOnBackup: true,
    });
  });

  it("ignores inactive employees even if they have WORK cells", () => {
    const dataWithInactive: EngineData = {
      ...baseData,
      employees: [
        { ...baseData.employees[0], active: false },
        baseData.employees[1],
        baseData.employees[2],
      ],
    };

    const roster: Roster = {
      e1: { "2026-12-21": cell("e1", "2026-12-21", "WORK") },
    };

    const coverage = computeCoverage(roster, dataWithInactive, "2026-12");
    const dec21 = coverage.find((c) => c.date === "2026-12-21")!;

    expect(dec21).toMatchObject({
      demand: 1,
      supply: 0,
      assigned: [],
      status: "GAP",
    });
  });

  it("yields supply 0 and GAP when a process has zero assignees and demand > 0", () => {
    const dataNoAssignees: EngineData = {
      ...baseData,
      assignments: [],
    };

    const coverage = computeCoverage({}, dataNoAssignees, "2026-12");
    const dec21 = coverage.find((c) => c.date === "2026-12-21")!;

    expect(dec21).toMatchObject({
      demand: 1,
      supply: 0,
      assigned: [],
      status: "GAP",
      reliesOnBackup: false,
    });
  });

  it("detects GAP for seeded Scenario (c): KetoKraft CS on 2026-12-21 requires 2 with 1 on leave", () => {
    const scenarioData: EngineData = {
      employees: [
        {
          id: "nikhil",
          name: "Nikhil Agarwal",
          podId: "delta",
          isPodLead: false,
          preferredOffDays: [0],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
        {
          id: "tanvi",
          name: "Tanvi Kapoor",
          podId: "delta",
          isPodLead: false,
          preferredOffDays: [0, 6],
          maxConsecutiveWorkDays: 5,
          active: true,
        },
      ],
      processes: [
        {
          id: "ketokraft-cs",
          brandId: "ketokraft",
          type: "CS",
          name: null,
          calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
          minCoverage: 2,
          dayOverrides: [{ weekday: 1, minCoverage: 2 }],
        },
      ],
      assignments: [
        { employeeId: "nikhil", processId: "ketokraft-cs", role: "PRIMARY" },
        { employeeId: "tanvi", processId: "ketokraft-cs", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "tanvi", date: "2026-12-21", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };

    const roster: Roster = {
      nikhil: { "2026-12-21": cell("nikhil", "2026-12-21", "WORK") },
      tanvi: { "2026-12-21": cell("tanvi", "2026-12-21", "LEAVE") },
    };

    const coverage = computeCoverage(roster, scenarioData, "2026-12");
    const dec21 = coverage.find((c) => c.date === "2026-12-21")!;

    expect(dec21).toMatchObject({
      demand: 2,
      supply: 1,
      assigned: ["nikhil"],
      status: "GAP",
      reliesOnBackup: false,
    });
  });
});
