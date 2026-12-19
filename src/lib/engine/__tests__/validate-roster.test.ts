import { describe, expect, it } from "vitest";
import {
  computeCoverage,
  generateRoster,
  getMonthDates,
  summarizeConflicts,
  validateDelta,
  validateRoster,
  type Conflict,
  type EngineData,
  type EngineEmployee,
  type EngineProcess,
  type Roster,
  type RosterCellStatus,
} from "@/lib/engine";

function emp(
  id: string,
  overrides: Partial<EngineEmployee> = {}
): EngineEmployee {
  return {
    id,
    name: `Emp ${id}`,
    podId: "pod-1",
    isPodLead: false,
    preferredOffDays: [0],
    maxConsecutiveWorkDays: 6,
    active: true,
    ...overrides,
  };
}

function proc(
  id: string,
  overrides: Partial<EngineProcess> = {}
): EngineProcess {
  return {
    id,
    brandId: "brand-1",
    type: "CS",
    name: null,
    calendarType: "ALL_365",
    minCoverage: 1,
    dayOverrides: [],
    ...overrides,
  };
}

function buildWorkRoster(month: string, empIds: string[]): Roster {
  const dates = getMonthDates(month);
  const roster: Roster = {};
  for (const eid of empIds) {
    roster[eid] = {};
    for (const d of dates) {
      roster[eid][d] = {
        employeeId: eid,
        date: d,
        status: "WORK",
        locked: false,
        source: "AUTO",
      };
    }
  }
  return roster;
}

function setStatus(
  roster: Roster,
  empId: string,
  date: string,
  status: RosterCellStatus
) {
  roster[empId][date] = {
    employeeId: empId,
    date,
    status,
    locked: false,
    source: "MANUAL",
  };
}

function diffFull(
  month: string,
  before: Roster,
  after: Roster,
  data: EngineData
) {
  const b = validateRoster(month, before, data);
  const a = validateRoster(month, after, data);
  const bMap = new Map(b.map((c) => [c.id, c]));
  const aMap = new Map(a.map((c) => [c.id, c]));
  const added = a.filter((c) => !bMap.has(c.id));
  const resolved = b.filter((c) => !aMap.has(c.id));
  const unchanged = b.filter((c) => aMap.has(c.id)).length;
  return { added, resolved, unchanged };
}

describe("validateRoster - 11 checks (positive & negative)", () => {
  it("1. NO_AVAILABLE_ASSIGNEE: positive (SOLE_OWNER_OFF & SOLE_OWNER_LEAVE) and negative", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1")],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    setStatus(roster, "e1", "2026-12-06", "WEEKLY_OFF");
    setStatus(roster, "e1", "2026-12-10", "LEAVE");

    const conflicts = validateRoster("2026-12", roster, data);
    const dec6 = conflicts.find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE" && c.date === "2026-12-06"
    );
    const dec10 = conflicts.find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE" && c.date === "2026-12-10"
    );
    const dec7 = conflicts.find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE" && c.date === "2026-12-07"
    );

    expect(dec6?.cause).toBe("SOLE_OWNER_OFF");
    expect(dec10?.cause).toBe("SOLE_OWNER_LEAVE");
    expect(dec7).toBeUndefined();
  });

  it("2. COVERAGE_BELOW_MIN: positive (PARTIAL_TEAM_OFF) and negative", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1", { minCoverage: 2 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1", "e2"]);
    setStatus(roster, "e2", "2026-12-13", "WEEKLY_OFF");

    const conflicts = validateRoster("2026-12", roster, data);
    const dec13 = conflicts.find(
      (c) => c.type === "COVERAGE_BELOW_MIN" && c.date === "2026-12-13"
    );
    const dec14 = conflicts.find(
      (c) => c.type === "COVERAGE_BELOW_MIN" && c.date === "2026-12-14"
    );

    expect(dec13?.cause).toBe("PARTIAL_TEAM_OFF");
    expect(dec14).toBeUndefined();
  });

  it("3. INSUFFICIENT_STAFFING: positive and negative (plus dedupe of COVERAGE_BELOW_MIN)", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [
        proc("p1", {
          minCoverage: 1,
          dayOverrides: [{ date: "2026-12-26", minCoverage: 2 }],
        }),
      ],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);

    const conflicts = validateRoster("2026-12", roster, data);
    const dec26Staff = conflicts.filter(
      (c) => c.type === "INSUFFICIENT_STAFFING" && c.date === "2026-12-26"
    );
    const dec26Below = conflicts.filter(
      (c) => c.type === "COVERAGE_BELOW_MIN" && c.date === "2026-12-26"
    );
    const dec27Staff = conflicts.filter(
      (c) => c.type === "INSUFFICIENT_STAFFING" && c.date === "2026-12-27"
    );

    expect(dec26Staff).toHaveLength(1);
    expect(dec26Staff[0].cause).toBe("STRUCTURAL_UNDERSTAFFED");
    expect(dec26Below).toHaveLength(0);
    expect(dec27Staff).toHaveLength(0);
  });

  it("4. NO_WEEKLY_OFF: positive (one per offending 7-day window, stable start-date id) and negative", () => {
    const data: EngineData = {
      employees: [emp("e1", { maxConsecutiveWorkDays: 31 })],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };

    const allWork = buildWorkRoster("2026-12", ["e1"]);
    const pos = validateRoster("2026-12", allWork, data).filter(
      (c) => c.type === "NO_WEEKLY_OFF"
    );
    expect(pos.length).toBe(25);
    expect(pos[0].date).toBe("2026-12-01");
    expect(pos[0].id).toBe("NO_WEEKLY_OFF:2026-12-01::e1");

    const { roster: valid } = generateRoster("2026-12", {
      ...data,
      employees: [emp("e1", { maxConsecutiveWorkDays: 6 })],
    });
    const neg = validateRoster("2026-12", valid, {
      ...data,
      employees: [emp("e1", { maxConsecutiveWorkDays: 6 })],
    }).filter((c) => c.type === "NO_WEEKLY_OFF");
    expect(neg).toHaveLength(0);
  });

  it("5. MAX_CONSECUTIVE_EXCEEDED: positive (one per violating run) and negative", () => {
    const data: EngineData = {
      employees: [emp("e1", { maxConsecutiveWorkDays: 5 })],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    for (const d of ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]) {
      setStatus(roster, "e1", d, "WEEKLY_OFF");
    }

    const pos = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "MAX_CONSECUTIVE_EXCEEDED"
    );
    expect(pos.length).toBeGreaterThan(0);
    expect(pos[0].date).toBe("2026-12-07");
    expect(pos[0].id).toBe("MAX_CONSECUTIVE_EXCEEDED:2026-12-07::e1");

    for (const d of ["2026-12-10", "2026-12-17", "2026-12-24", "2026-12-30"]) {
      setStatus(roster, "e1", d, "WEEKLY_OFF");
    }
    const neg = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "MAX_CONSECUTIVE_EXCEEDED"
    );
    expect(neg).toHaveLength(0);
  });

  it("6. WORK_ON_LEAVE: positive (on leave and all-closed holiday) and negative", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1", { calendarType: "EXCEPT_HOLIDAYS" })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };

    const roster = buildWorkRoster("2026-12", ["e1"]);
    const pos = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "WORK_ON_LEAVE"
    );
    expect(pos.map((c) => c.date)).toEqual(["2026-12-10", "2026-12-25"]);

    setStatus(roster, "e1", "2026-12-10", "LEAVE");
    setStatus(roster, "e1", "2026-12-25", "HOLIDAY");
    const neg = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "WORK_ON_LEAVE"
    );
    expect(neg).toHaveLength(0);
  });

  it("7. DOUBLE_BOOKED: positive when incompatible processes are both open and WORK, negative when one is closed", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [
        proc("p1", { calendarType: "ALL_365" }),
        proc("p2", { calendarType: "EXCEPT_SUN_AND_HOLIDAYS" }),
      ],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e1", processId: "p2", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
      incompatibleProcessPairs: [["p1", "p2"]],
    };

    const roster = buildWorkRoster("2026-12", ["e1"]);
    const conflicts = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "DOUBLE_BOOKED"
    );

    expect(conflicts.some((c) => c.date === "2026-12-21")).toBe(true);
    expect(conflicts.some((c) => c.date === "2026-12-20")).toBe(false);
  });

  it("8. MISSING_CELL: positive and negative", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    delete roster.e1["2026-12-15"];

    const pos = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "MISSING_CELL"
    );
    expect(pos).toHaveLength(1);
    expect(pos[0].date).toBe("2026-12-15");

    setStatus(roster, "e1", "2026-12-15", "WORK");
    const neg = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "MISSING_CELL"
    );
    expect(neg).toHaveLength(0);
  });

  it("9. CROSS_BRAND_GAP: positive when absence causes gaps in 2+ brands, negative for 1 brand", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [
        proc("p1", { brandId: "brand-a" }),
        proc("p2", { brandId: "brand-b" }),
      ],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e1", processId: "p2", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    setStatus(roster, "e1", "2026-12-06", "WEEKLY_OFF");

    const pos = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "CROSS_BRAND_GAP"
    );
    expect(pos).toHaveLength(1);
    expect(pos[0].date).toBe("2026-12-06");

    const singleBrandData: EngineData = {
      ...data,
      processes: [proc("p1", { brandId: "brand-a" })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
    };
    const neg = validateRoster("2026-12", roster, singleBrandData).filter(
      (c) => c.type === "CROSS_BRAND_GAP"
    );
    expect(neg).toHaveLength(0);
  });

  it("10. OFF_ON_NON_PREFERRED_DAY: positive and negative", () => {
    const data: EngineData = {
      employees: [emp("e1", { preferredOffDays: [0] })],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    setStatus(roster, "e1", "2026-12-07", "WEEKLY_OFF");

    const pos = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "OFF_ON_NON_PREFERRED_DAY"
    );
    expect(pos).toHaveLength(1);
    expect(pos[0].severity).toBe("PREFERENCE");

    setStatus(roster, "e1", "2026-12-07", "WORK");
    setStatus(roster, "e1", "2026-12-06", "WEEKLY_OFF");
    const neg = validateRoster("2026-12", roster, data).filter(
      (c) => c.type === "OFF_ON_NON_PREFERRED_DAY"
    );
    expect(neg).toHaveLength(0);
  });

  it("11. UNFAIR_SUNDAY_DISTRIBUTION: positive (spread >= 2) and negative (spread <= 1)", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0] }),
        emp("e2", { preferredOffDays: [0] }),
      ],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };

    const unfair = buildWorkRoster("2026-12", ["e1", "e2"]);
    for (const sun of ["2026-12-06", "2026-12-13", "2026-12-20"]) {
      setStatus(unfair, "e1", sun, "WEEKLY_OFF");
    }
    const pos = validateRoster("2026-12", unfair, data).filter(
      (c) => c.type === "UNFAIR_SUNDAY_DISTRIBUTION"
    );
    expect(pos).toHaveLength(1);
    expect(pos[0].severity).toBe("PREFERENCE");

    setStatus(unfair, "e1", "2026-12-20", "WORK");
    setStatus(unfair, "e2", "2026-12-20", "WEEKLY_OFF");
    const neg = validateRoster("2026-12", unfair, data).filter(
      (c) => c.type === "UNFAIR_SUNDAY_DISTRIBUTION"
    );
    expect(neg).toHaveLength(0);
  });
});

describe("validateRoster - Seeded scenarios, determinism, summarize, delta & perf", () => {
  it("validates seeded scenarios (a), (b), (c) and RoastCraft Dec 26", () => {
    const scenA: EngineData = {
      employees: [emp("aarav", { preferredOffDays: [0] })],
      processes: [proc("glowveda-cs", { brandId: "glowveda" })],
      assignments: [
        { employeeId: "aarav", processId: "glowveda-cs", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };
    const { roster: rA } = generateRoster("2026-12", scenA);
    const cA = validateRoster("2026-12", rA, scenA).filter(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE"
    );
    expect(cA.length).toBeGreaterThan(0);
    expect(cA[0].cause).toBe("SOLE_OWNER_OFF");

    const scenB: EngineData = {
      employees: [
        emp("deepak", { preferredOffDays: [0] }),
        emp("nandini", { preferredOffDays: [3] }),
      ],
      processes: [
        proc("velvetpaws-cs", {
          brandId: "velvetpaws",
          calendarType: "EXCEPT_HOLIDAYS",
          minCoverage: 1,
        }),
      ],
      assignments: [
        { employeeId: "deepak", processId: "velvetpaws-cs", role: "PRIMARY" },
        { employeeId: "nandini", processId: "velvetpaws-cs", role: "BACKUP" },
      ],
      leaves: [{ employeeId: "deepak", date: "2027-01-19", type: "PLANNED" }],
      holidays: new Set(["2027-01-01", "2027-01-14", "2027-01-26"]),
    };
    const { roster: rB } = generateRoster("2027-01", scenB);
    const cB = validateRoster("2027-01", rB, scenB).filter(
      (c) => c.severity === "MANDATORY" && c.date === "2027-01-19"
    );
    expect(cB).toHaveLength(0);
    const covB = computeCoverage(rB, scenB, "2027-01").find(
      (c) => c.date === "2027-01-19"
    )!;
    expect(covB.status).toBe("COVERED_TIGHT");
    expect(covB.reliesOnBackup).toBe(true);

    const scenC: EngineData = {
      employees: [
        emp("nikhil", { preferredOffDays: [0] }),
        emp("tanvi", { preferredOffDays: [0, 6], maxConsecutiveWorkDays: 5 }),
      ],
      processes: [
        proc("ketokraft-cs", {
          brandId: "ketokraft",
          calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
          minCoverage: 2,
          dayOverrides: [{ weekday: 1, minCoverage: 2 }],
        }),
      ],
      assignments: [
        { employeeId: "nikhil", processId: "ketokraft-cs", role: "PRIMARY" },
        { employeeId: "tanvi", processId: "ketokraft-cs", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "tanvi", date: "2026-12-21", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };
    const { roster: rC } = generateRoster("2026-12", scenC);
    const cC = validateRoster("2026-12", rC, scenC).find(
      (c) => c.processId === "ketokraft-cs" && c.date === "2026-12-21"
    );
    expect(cC?.type).toBe("COVERAGE_BELOW_MIN");
    expect(cC?.cause).toBe("PARTIAL_TEAM_OFF");
  });

  it("validateDelta matches full validateRoster diff across 5 fixed edits including month boundary", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0] }),
        emp("e2", { preferredOffDays: [0] }),
      ],
      processes: [
        proc("p1", { brandId: "b1", minCoverage: 1 }),
        proc("p2", { brandId: "b2", minCoverage: 1 }),
      ],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e1", processId: "p2", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "BACKUP" },
      ],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };

    const { roster: base } = generateRoster("2026-12", data);

    const edits: Array<
      Array<{ empId: string; date: string; status: RosterCellStatus }>
    > = [
      [{ empId: "e1", date: "2026-12-01", status: "WEEKLY_OFF" }],
      [{ empId: "e2", date: "2026-12-31", status: "WEEKLY_OFF" }],
      [{ empId: "e1", date: "2026-12-10", status: "WORK" }],
      [
        { empId: "e1", date: "2026-12-06", status: "WORK" },
        { empId: "e2", date: "2026-12-06", status: "WEEKLY_OFF" },
      ],
      [
        { empId: "e1", date: "2026-12-15", status: "WEEKLY_OFF" },
        { empId: "e2", date: "2026-12-16", status: "WEEKLY_OFF" },
      ],
    ];

    for (const editGroup of edits) {
      const after: Roster = structuredClone(base);
      for (const e of editGroup) {
        setStatus(after, e.empId, e.date, e.status);
      }

      const delta = validateDelta("2026-12", base, after, data);
      const full = diffFull("2026-12", base, after, data);

      expect(delta.added.map((c) => c.id).sort()).toEqual(
        full.added.map((c) => c.id).sort()
      );
      expect(delta.resolved.map((c) => c.id).sort()).toEqual(
        full.resolved.map((c) => c.id).sort()
      );
      expect(delta.unchanged).toBe(full.unchanged);
    }
  });

  it("validateDelta handles an edit that resolves one conflict and creates another on the same date", () => {
    const data: EngineData = {
      employees: [emp("e1", { preferredOffDays: [0] })],
      processes: [proc("p1", { calendarType: "ALL_365", minCoverage: 1 })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(),
    };

    const before = buildWorkRoster("2026-12", ["e1"]);
    for (const d of ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]) {
      setStatus(before, "e1", d, "WEEKLY_OFF");
    }

    const after: Roster = structuredClone(before);
    setStatus(after, "e1", "2026-12-10", "LEAVE");

    const delta = validateDelta("2026-12", before, after, data);
    const full = diffFull("2026-12", before, after, data);

    expect(delta.resolved.map((c) => c.type)).toContain("WORK_ON_LEAVE");
    expect(delta.added.map((c) => c.type)).toContain("NO_AVAILABLE_ASSIGNEE");
    expect(delta.unchanged).toBe(full.unchanged);
  });

  it("summarizeConflicts separates CROSS_BRAND_GAP and does not count it as a process gap", () => {
    const sample: Conflict[] = [
      {
        id: "1",
        type: "NO_AVAILABLE_ASSIGNEE",
        severity: "MANDATORY",
        date: "2026-12-06",
        processId: "p1",
        brandId: "b1",
        employeeIds: ["e1"],
        cause: "SOLE_OWNER_OFF",
        message: "Gap 1",
      },
      {
        id: "2",
        type: "CROSS_BRAND_GAP",
        severity: "MANDATORY",
        date: "2026-12-06",
        employeeIds: ["e1"],
        message: "Cross brand",
      },
      {
        id: "3",
        type: "OFF_ON_NON_PREFERRED_DAY",
        severity: "PREFERENCE",
        date: "2026-12-07",
        employeeIds: ["e1"],
        message: "Pref",
      },
    ];

    const summary = summarizeConflicts(sample);
    expect(summary.bySeverity).toEqual({ MANDATORY: 2, PREFERENCE: 1 });
    expect(summary.byType).toEqual({
      NO_AVAILABLE_ASSIGNEE: 1,
      CROSS_BRAND_GAP: 1,
      OFF_ON_NON_PREFERRED_DAY: 1,
    });
    expect(summary.byProcess).toHaveLength(1);
    expect(summary.byProcess[0].processId).toBe("p1");
    expect(summary.crossBrandGaps).toHaveLength(1);
  });

  it("produces stable IDs and deterministic sort order across repeated runs", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1")],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const { roster } = generateRoster("2026-12", data);
    const r1 = validateRoster("2026-12", roster, data);
    const r2 = validateRoster("2026-12", roster, data);

    expect(r1.map((c) => c.id)).toEqual(r2.map((c) => c.id));
    for (let i = 1; i < r1.length; i++) {
      if (r1[i - 1].severity === r1[i].severity) {
        expect(r1[i - 1].date <= r1[i].date).toBe(true);
      }
    }
  });

  it("validates 100 employees x 31 days in under 1 second", () => {
    const employees = Array.from({ length: 100 }, (_, i) =>
      emp(`e-${String(i).padStart(3, "0")}`, { preferredOffDays: [i % 7] })
    );
    const processes = Array.from({ length: 20 }, (_, i) =>
      proc(`p-${i}`, { minCoverage: 2 })
    );
    const assignments = employees.map((e, i) => ({
      employeeId: e.id,
      processId: processes[i % processes.length].id,
      role: "PRIMARY" as const,
    }));
    const data: EngineData = {
      employees,
      processes,
      assignments,
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };
    const { roster } = generateRoster("2026-12", data);

    const start = performance.now();
    validateRoster("2026-12", roster, data);
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(1000);
  });
});

