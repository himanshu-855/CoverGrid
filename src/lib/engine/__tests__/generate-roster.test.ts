import { describe, expect, it } from "vitest";
import {
  generateRoster,
  getMonthDates,
  type EngineData,
  type EngineEmployee,
  type EngineProcess,
  type RosterCell,
} from "@/lib/engine";

function emp(
  id: string,
  overrides: Partial<EngineEmployee> = {}
): EngineEmployee {
  return {
    id,
    name: `Employee ${id}`,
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

function isOff(status: string | undefined): boolean {
  return (
    status === "WEEKLY_OFF" ||
    status === "LEAVE" ||
    status === "COMP_OFF" ||
    status === "HOLIDAY"
  );
}

describe("generateRoster", () => {
  it("produces byte-identical output for the same input (determinism)", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1")],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };

    const run1 = generateRoster("2026-12", data, { seedOffset: 2 });
    const run2 = generateRoster("2026-12", data, { seedOffset: 2 });

    expect(JSON.stringify(run1)).toBe(JSON.stringify(run2));
  });

  it("ensures every active employee has at least one off in every rolling 7-day window across week boundaries", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [1] }), // prefers Monday
        emp("e2", { preferredOffDays: [5] }), // prefers Friday
      ],
      processes: [proc("p1")],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };

    const { roster } = generateRoster("2026-12", data);
    const dates = getMonthDates("2026-12");

    for (const e of data.employees) {
      for (let i = 0; i <= dates.length - 7; i++) {
        const windowDates = dates.slice(i, i + 7);
        const offCount = windowDates.filter((d) =>
          isOff(roster[e.id][d]?.status)
        ).length;
        expect(offCount).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("preserves fixed leaves, holidays, and locked cells without overwriting them", () => {
    const lockedCells: RosterCell[] = [
      {
        employeeId: "e1",
        date: "2026-12-20",
        status: "WORK",
        locked: true,
        source: "MANUAL",
      },
      {
        employeeId: "e1",
        date: "2026-12-25", // normally holiday on closed process, locked to WORK
        status: "WORK",
        locked: true,
        source: "MANUAL",
      },
    ];

    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1", { calendarType: "EXCEPT_HOLIDAYS" })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [{ employeeId: "e1", date: "2026-12-15", type: "PLANNED" }],
      holidays: new Set(["2026-12-25", "2026-12-31"]),
    };

    const { roster } = generateRoster("2026-12", data, { lockedCells });

    expect(roster.e1["2026-12-15"].status).toBe("LEAVE");
    expect(roster.e1["2026-12-31"].status).toBe("HOLIDAY");
    expect(roster.e1["2026-12-20"]).toMatchObject({
      status: "WORK",
      locked: true,
      source: "MANUAL",
    });
    expect(roster.e1["2026-12-25"]).toMatchObject({
      status: "WORK",
      locked: true,
      source: "MANUAL",
    });
  });

  it("counts leave days as offs for the 7-day rule without adding extra weekly offs during a long leave", () => {
    const leaves = [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ].map((date) => ({
      employeeId: "e1",
      date,
      type: "PLANNED" as const,
    }));

    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1")],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves,
      holidays: new Set(),
    };

    const { roster } = generateRoster("2026-12", data);

    // Every day in Dec 7-13 must remain LEAVE, not overwritten with WEEKLY_OFF
    for (const l of leaves) {
      expect(roster.e1[l.date].status).toBe("LEAVE");
    }
  });

  it("produces zero gaps for a 3-employee brand with split processes when offs can be staggered", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0] }),
        emp("e2", { preferredOffDays: [0] }),
        emp("e3", { preferredOffDays: [0] }),
      ],
      processes: [
        proc("p-cs", { type: "CS", calendarType: "ALL_365", minCoverage: 1 }),
        proc("p-acc", {
          type: "ACC",
          calendarType: "EXCEPT_HOLIDAYS",
          minCoverage: 1,
        }),
        proc("p-ndr", {
          type: "NDR",
          calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
          minCoverage: 1,
        }),
      ],
      // Each process has 2 assignees across 3 employees so offs can stagger with 0 gaps
      assignments: [
        { employeeId: "e1", processId: "p-cs", role: "PRIMARY" },
        { employeeId: "e2", processId: "p-cs", role: "BACKUP" },
        { employeeId: "e2", processId: "p-acc", role: "PRIMARY" },
        { employeeId: "e3", processId: "p-acc", role: "BACKUP" },
        { employeeId: "e3", processId: "p-ndr", role: "PRIMARY" },
        { employeeId: "e1", processId: "p-ndr", role: "BACKUP" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };

    const { unresolved, stats } = generateRoster("2026-12", data);
    expect(stats.gapsRemaining).toBe(0);
    expect(unresolved).toHaveLength(0);
  });

  it("staggers weekly offs for a 2-employee shared process with minCoverage 1 (never same day)", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0] }),
        emp("e2", { preferredOffDays: [0] }),
      ],
      processes: [proc("p1", { calendarType: "ALL_365", minCoverage: 1 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };

    const { roster, stats } = generateRoster("2026-12", data);
    const dates = getMonthDates("2026-12");

    expect(stats.gapsRemaining).toBe(0);
    for (const d of dates) {
      const bothOff =
        isOff(roster.e1[d]?.status) && isOff(roster.e2[d]?.status);
      expect(bothOff).toBe(false);
    }
  });

  it("does not apply a repair swap if it would increase total GAP count", () => {
    // Sole owner on p1 (ALL_365): swapping their weekly off to another day in the same week
    // would just move the gap, not reduce total gaps -> swapsMade stays 0.
    const data: EngineData = {
      employees: [emp("e1", { preferredOffDays: [0] })],
      processes: [proc("p1", { calendarType: "ALL_365", minCoverage: 1 })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };

    const { stats } = generateRoster("2026-12", data);
    expect(stats.swapsMade).toBe(0);
  });

  it("flags sole-owner ALL_365 process (Scenario a) with COVERAGE_GAP and backup suggestion", () => {
    const data: EngineData = {
      employees: [emp("aarav", { name: "Aarav Sharma", preferredOffDays: [0] })],
      processes: [
        proc("glowveda-cs", {
          brandId: "glowveda",
          type: "CS",
          calendarType: "ALL_365",
          minCoverage: 1,
        }),
      ],
      assignments: [
        { employeeId: "aarav", processId: "glowveda-cs", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "aarav", date: "2026-12-28", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };

    const { unresolved, stats } = generateRoster("2026-12", data);
    const gaps = unresolved.filter((c) => c.type === "COVERAGE_GAP");

    expect(gaps.length).toBe(stats.gapsRemaining);
    expect(gaps.length).toBeGreaterThan(0);
    for (const g of gaps) {
      expect(g.severity).toBe("MANDATORY");
      expect(g.processId).toBe("glowveda-cs");
      expect(g.brandId).toBe("glowveda");
      expect(g.suggestion).toBe("assign a BACKUP or accept a coverage gap");
    }
    // Exactly one conflict on 2026-12-28
    expect(gaps.filter((g) => g.date === "2026-12-28")).toHaveLength(1);
  });

  it("reports seeded Scenario (c): KetoKraft CS on 2026-12-21 as an unresolved COVERAGE_GAP", () => {
    const data: EngineData = {
      employees: [
        emp("nikhil", { name: "Nikhil Agarwal", preferredOffDays: [0] }),
        emp("tanvi", {
          name: "Tanvi Kapoor",
          preferredOffDays: [0, 6],
          maxConsecutiveWorkDays: 5,
        }),
      ],
      processes: [
        proc("ketokraft-cs", {
          brandId: "ketokraft",
          type: "CS",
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

    const { unresolved } = generateRoster("2026-12", data);
    const dec21Gap = unresolved.find(
      (c) =>
        c.type === "COVERAGE_GAP" &&
        c.processId === "ketokraft-cs" &&
        c.date === "2026-12-21"
    );

    expect(dec21Gap).toBeDefined();
    expect(dec21Gap?.severity).toBe("MANDATORY");
    expect(dec21Gap?.employeeIds).toContain("tanvi");
  });

  it("spreads Sunday offs across eligible employees instead of giving all Sundays to one", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0] }),
        emp("e2", { preferredOffDays: [0] }),
      ],
      processes: [proc("p1", { calendarType: "ALL_365", minCoverage: 1 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };

    const { stats } = generateRoster("2026-12", data);
    // Dec 2026 has 4 Sundays (6, 13, 20, 27); with minCoverage 1, neither employee gets all 4
    expect(stats.sundayOffsByEmployee.e1).toBeLessThan(4);
    expect(stats.sundayOffsByEmployee.e2).toBeLessThan(4);
    expect(
      stats.sundayOffsByEmployee.e1 + stats.sundayOffsByEmployee.e2
    ).toBeGreaterThanOrEqual(2);
  });

  it("handles month edge weeks straddling Dec 2026 -> Jan 2027 without double offs or missing offs", () => {
    const data: EngineData = {
      employees: [emp("e1", { preferredOffDays: [0] })],
      processes: [
        proc("p1", { calendarType: "EXCEPT_SUN_AND_HOLIDAYS", minCoverage: 1 }),
      ],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(["2026-12-25", "2027-01-01"]),
    };

    const dec = generateRoster("2026-12", data);
    const jan = generateRoster("2027-01", data);

    // Dec 28-31 (4 days) should not add a redundant WEEKLY_OFF when Dec 27 (Sun) was off
    const dec28to31Offs = [
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ].filter((d) => isOff(dec.roster.e1[d]?.status));
    expect(dec28to31Offs.length).toBe(0);

    // Jan 1 is HOLIDAY, Jan 2-3 should not get an extra WEEKLY_OFF
    expect(jan.roster.e1["2027-01-01"].status).toBe("HOLIDAY");
    expect(jan.roster.e1["2027-01-02"].status).toBe("WORK");

    // And every 7-day rolling window in Jan 2027 still has >= 1 off
    const janDates = getMonthDates("2027-01");
    for (let i = 0; i <= janDates.length - 7; i++) {
      const hasOff = janDates
        .slice(i, i + 7)
        .some((d) => isOff(jan.roster.e1[d]?.status));
      expect(hasOff).toBe(true);
    }
  });

  it("excludes inactive employees from roster cells and stats", () => {
    const data: EngineData = {
      employees: [
        emp("active-1", { active: true }),
        emp("inactive-1", { active: false }),
      ],
      processes: [proc("p1")],
      assignments: [
        { employeeId: "active-1", processId: "p1", role: "PRIMARY" },
        { employeeId: "inactive-1", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };

    const { roster, stats } = generateRoster("2026-12", data);
    expect(roster["active-1"]).toBeDefined();
    expect(roster["inactive-1"]).toBeUndefined();
    expect(stats.employeeCount).toBe(1);
  });

  it("returns a valid empty roster for empty data or no active employees", () => {
    const empty: EngineData = {
      employees: [],
      processes: [],
      assignments: [],
      leaves: [],
      holidays: new Set(),
    };

    const res = generateRoster("2026-12", empty);
    expect(res.roster).toEqual({});
    expect(res.unresolved).toEqual([]);
    expect(res.stats).toEqual({
      employeeCount: 0,
      workDays: 0,
      weeklyOffDays: 0,
      gapsRemaining: 0,
      swapsMade: 0,
      sundayOffsByEmployee: {},
    });
  });

  it("generates a 100 employees x 31 days roster in under 2 seconds", () => {
    const employees: EngineEmployee[] = Array.from({ length: 100 }, (_, i) =>
      emp(`emp-${String(i).padStart(3, "0")}`, {
        preferredOffDays: [i % 7],
      })
    );
    const processes: EngineProcess[] = Array.from({ length: 20 }, (_, i) =>
      proc(`proc-${i}`, {
        calendarType: i % 2 === 0 ? "ALL_365" : "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 2,
      })
    );
    const assignments = employees.map((e, i) => ({
      employeeId: e.id,
      processId: processes[i % processes.length].id,
      role: "PRIMARY" as const,
    }));

    const start = performance.now();
    const res = generateRoster("2026-12", {
      employees,
      processes,
      assignments,
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    });
    const elapsedMs = performance.now() - start;

    expect(res.stats.employeeCount).toBe(100);
    expect(elapsedMs).toBeLessThan(2000);
  });

  it("never places more than 2 consecutive WEEKLY_OFF days when no fixed leaves are adjacent", () => {
    // Reproduces the Dec 2026 sole-owner ALL_365 case (PawPure / SpiceBox) that previously cascaded 5 consecutive WEEKLY_OFFs
    const data: EngineData = {
      employees: [
        emp("ananya", { preferredOffDays: [0], maxConsecutiveWorkDays: 6 }),
        emp("arjun", { preferredOffDays: [], maxConsecutiveWorkDays: 6 }),
      ],
      processes: [
        proc("pawpure-cs", { calendarType: "ALL_365", minCoverage: 1 }),
        proc("pawpure-ndr", { calendarType: "EXCEPT_HOLIDAYS", minCoverage: 1 }),
        proc("spicebox-cs", { calendarType: "ALL_365", minCoverage: 1 }),
      ],
      assignments: [
        { employeeId: "ananya", processId: "pawpure-cs", role: "PRIMARY" },
        { employeeId: "ananya", processId: "pawpure-ndr", role: "PRIMARY" },
        { employeeId: "arjun", processId: "spicebox-cs", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };

    const { roster } = generateRoster("2026-12", data);
    const dates = getMonthDates("2026-12");

    for (const e of data.employees) {
      let consecWeeklyOffs = 0;
      let weeklyOffTotal = 0;
      for (const d of dates) {
        if (roster[e.id][d]?.status === "WEEKLY_OFF") {
          consecWeeklyOffs += 1;
          weeklyOffTotal += 1;
          expect(consecWeeklyOffs).toBeLessThanOrEqual(2);
        } else {
          consecWeeklyOffs = 0;
        }
      }
      expect(weeklyOffTotal).toBeGreaterThanOrEqual(4);
      expect(weeklyOffTotal).toBeLessThanOrEqual(6);
    }
  });

  it("never places 3 or more WEEKLY_OFF cells in any rolling 7-day window", () => {
    const data: EngineData = {
      employees: [
        emp("e1", { preferredOffDays: [0], maxConsecutiveWorkDays: 6 }),
        emp("e2", { preferredOffDays: [], maxConsecutiveWorkDays: 5 }),
      ],
      processes: [proc("p1", { calendarType: "ALL_365", minCoverage: 1 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };

    const { roster } = generateRoster("2026-12", data);
    const dates = getMonthDates("2026-12");

    for (const e of data.employees) {
      for (let i = 0; i <= dates.length - 7; i++) {
        const weeklyOffsInWindow = dates
          .slice(i, i + 7)
          .filter((d) => roster[e.id][d]?.status === "WEEKLY_OFF").length;
        expect(weeklyOffsInWindow).toBeLessThan(3);
      }
    }
  });

  it("is idempotent when re-run with all cells from a valid roster locked", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1")],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };

    const first = generateRoster("2026-12", data);
    const lockedCells = Object.values(first.roster).flatMap((byDate) =>
      Object.values(byDate).map((c) => ({ ...c, locked: true }))
    );

    const second = generateRoster("2026-12", data, { lockedCells });
    expect(second.stats.weeklyOffDays).toBe(first.stats.weeklyOffDays);
    expect(second.stats.workDays).toBe(first.stats.workDays);
    expect(second.stats.swapsMade).toBe(0);
  });
});
