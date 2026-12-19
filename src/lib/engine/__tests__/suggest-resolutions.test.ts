import { describe, expect, it } from "vitest";
import {
  computeCoverage,
  generateRoster,
  getMonthDates,
  suggestResolutions,
  validateDelta,
  validateRoster,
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

describe("TemporaryCover engine support", () => {
  it("produces identical generateRoster, validateRoster, and computeCoverage with empty vs omitted temporaryCover", () => {
    const baseData: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1")],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [{ employeeId: "e1", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(["2026-12-25"]),
    };
    const withEmptyTemp: EngineData = { ...baseData, temporaryCover: [] };

    const g1 = generateRoster("2026-12", baseData);
    const g2 = generateRoster("2026-12", withEmptyTemp);
    expect(g2).toEqual(g1);

    const v1 = validateRoster("2026-12", g1.roster, baseData);
    const v2 = validateRoster("2026-12", g2.roster, withEmptyTemp);
    expect(v2).toEqual(v1);

    const c1 = computeCoverage(g1.roster, baseData, "2026-12");
    const c2 = computeCoverage(g2.roster, withEmptyTemp, "2026-12");
    expect(c2).toEqual(c1);
  });

  it("counts a cover employee already assigned to the process only once", () => {
    const data: EngineData = {
      employees: [emp("e1")],
      processes: [proc("p1", { minCoverage: 2 })],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
      temporaryCover: [
        { employeeId: "e1", processId: "p1", date: "2026-12-10" },
      ],
    };
    const roster = buildWorkRoster("2026-12", ["e1"]);
    const cov = computeCoverage(roster, data, "2026-12").find(
      (c) => c.date === "2026-12-10"
    )!;
    expect(cov.supply).toBe(1);
    expect(cov.assigned).toEqual(["e1"]);
  });

  it("resolves a gap on the target date without changing other process results", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [
        proc("p1", { brandId: "b1" }),
        proc("p2", { brandId: "b2" }),
      ],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1", "e2"]);
    setStatus(roster, "e1", "2026-12-06", "WEEKLY_OFF");

    const beforeP2 = computeCoverage(roster, data, "2026-12").filter(
      (c) => c.processId === "p2"
    );

    const withTemp: EngineData = {
      ...data,
      temporaryCover: [
        { employeeId: "e2", processId: "p1", date: "2026-12-06" },
      ],
    };
    const afterCov = computeCoverage(roster, withTemp, "2026-12");
    const p1Dec6 = afterCov.find(
      (c) => c.processId === "p1" && c.date === "2026-12-06"
    )!;
    const afterP2 = afterCov.filter((c) => c.processId === "p2");

    expect(p1Dec6.status).toBe("COVERED_TIGHT");
    expect(p1Dec6.reliesOnBackup).toBe(true);
    expect(afterP2).toEqual(beforeP2);
  });
});

describe("suggestResolutions", () => {
  it("BACKUP_COVER: resolves sole-owner gap (resolved >= 1) and prefers same pod / lowest load", () => {
    const data: EngineData = {
      employees: [
        emp("owner", { podId: "pod-1" }),
        emp("cross-pod", { podId: "pod-2" }),
        emp("same-pod", { podId: "pod-1" }),
      ],
      processes: [proc("p1", { brandId: "b1" })],
      assignments: [{ employeeId: "owner", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", [
      "owner",
      "cross-pod",
      "same-pod",
    ]);
    setStatus(roster, "owner", "2026-12-06", "WEEKLY_OFF");

    const conflicts = validateRoster("2026-12", roster, data);
    const gap = conflicts.find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE" && c.date === "2026-12-06"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, data, gap);
    expect(suggestions[0].kind).toBe("BACKUP_COVER");
    expect(suggestions[0].temporaryAssignment?.employeeId).toBe("same-pod");
    expect(suggestions[0].impact.resolved).toBeGreaterThanOrEqual(1);
    expect(suggestions[0].impact.newMandatory).toBe(0);
  });

  it("BACKUP_COVER: rejects candidates who are on leave or whose own process is tight", () => {
    const data: EngineData = {
      employees: [
        emp("owner"),
        emp("on-leave"),
        emp("tight-emp"),
        emp("free-emp"),
      ],
      processes: [
        proc("p1", { brandId: "b1" }),
        proc("p2", { brandId: "b2", minCoverage: 1 }),
      ],
      assignments: [
        { employeeId: "owner", processId: "p1", role: "PRIMARY" },
        { employeeId: "tight-emp", processId: "p2", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "on-leave", date: "2026-12-10", type: "PLANNED" }],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", [
      "owner",
      "on-leave",
      "tight-emp",
      "free-emp",
    ]);
    setStatus(roster, "owner", "2026-12-10", "WEEKLY_OFF");
    setStatus(roster, "on-leave", "2026-12-10", "LEAVE");

    const gap = validateRoster("2026-12", roster, data).find(
      (c) => c.processId === "p1" && c.date === "2026-12-10"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, data, gap);
    const backupIds = suggestions
      .filter((s) => s.kind === "BACKUP_COVER")
      .map((s) => s.temporaryAssignment?.employeeId);

    expect(backupIds).not.toContain("owner"); // already assigned
    expect(backupIds).not.toContain("on-leave"); // on leave
    expect(backupIds).not.toContain("tight-emp"); // would create gap on own process
    expect(backupIds).toContain("free-emp");
  });

  it("SWAP_WEEKLY_OFF: positive when teammate off can move within same week, impact equals validateDelta", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1", { minCoverage: 2 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "e1", date: "2026-12-08", type: "PLANNED" }],
      holidays: new Set(),
    };
    const swapData: EngineData = {
      ...data,
      processes: [proc("p1", { minCoverage: 1 })],
    };
    const roster = buildWorkRoster("2026-12", ["e1", "e2"]);
    for (const d of ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]) {
      setStatus(roster, "e1", d, "WEEKLY_OFF");
    }
    for (const d of ["2026-12-02", "2026-12-08", "2026-12-14", "2026-12-21", "2026-12-28"]) {
      setStatus(roster, "e2", d, "WEEKLY_OFF");
    }
    setStatus(roster, "e1", "2026-12-08", "LEAVE");

    const gap = validateRoster("2026-12", roster, swapData).find(
      (c) => c.processId === "p1" && c.date === "2026-12-08"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, swapData, gap);
    const swap = suggestions.find((s) => s.kind === "SWAP_WEEKLY_OFF")!;
    expect(swap).toBeDefined();

    // Verify impact matches validateDelta of applying swap.changes
    const nextRoster: Roster = structuredClone(roster);
    for (const ch of swap.changes) {
      setStatus(nextRoster, ch.employeeId, ch.date, ch.to);
    }
    const delta = validateDelta("2026-12", roster, nextRoster, swapData);
    expect(swap.impact.resolved).toBe(delta.resolved.length);
    expect(swap.impact.added).toBe(delta.added.length);
  });

  it("COMP_OFF_SHIFT: positive when assignee off on target date can take COMP_OFF within 7 days", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2")],
      processes: [proc("p1", { minCoverage: 1 })],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [{ employeeId: "e1", date: "2026-12-08", type: "PLANNED" }],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1", "e2"]);
    for (const d of ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]) {
      setStatus(roster, "e1", d, "WEEKLY_OFF");
    }
    for (const d of ["2026-12-02", "2026-12-08", "2026-12-14", "2026-12-21", "2026-12-28"]) {
      setStatus(roster, "e2", d, "WEEKLY_OFF");
    }
    setStatus(roster, "e1", "2026-12-08", "LEAVE");

    const gap = validateRoster("2026-12", roster, data).find(
      (c) => c.processId === "p1" && c.date === "2026-12-08"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, data, gap);
    expect(suggestions.some((s) => s.kind === "COMP_OFF_SHIFT")).toBe(true);
  });

  it("ADJUST_REQUIREMENT & INSUFFICIENT_STAFFING: offers both BACKUP_COVER and ADJUST_REQUIREMENT together", () => {
    const data: EngineData = {
      employees: [emp("owner"), emp("free-emp")],
      processes: [
        proc("p1", {
          minCoverage: 1,
          dayOverrides: [{ date: "2026-12-26", minCoverage: 2 }],
        }),
      ],
      assignments: [{ employeeId: "owner", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["owner", "free-emp"]);

    const gap = validateRoster("2026-12", roster, data).find(
      (c) => c.type === "INSUFFICIENT_STAFFING" && c.date === "2026-12-26"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, data, gap);
    const kinds = suggestions.map((s) => s.kind);
    expect(kinds).toContain("BACKUP_COVER");
    expect(kinds).toContain("ADJUST_REQUIREMENT");
  });

  it("UNRESOLVABLE: sole owner ALL_365 with no free employees returns UNRESOLVABLE; returns BACKUP_COVER when free employee exists", () => {
    const soleOnly: EngineData = {
      employees: [emp("owner")],
      processes: [proc("p1", { calendarType: "ALL_365" })],
      assignments: [{ employeeId: "owner", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster1 = buildWorkRoster("2026-12", ["owner"]);
    setStatus(roster1, "owner", "2026-12-06", "WEEKLY_OFF");
    const gap1 = validateRoster("2026-12", roster1, soleOnly).find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE"
    )!;

    const res1 = suggestResolutions("2026-12", roster1, soleOnly, gap1);
    expect(res1).toHaveLength(1);
    expect(res1[0].kind).toBe("UNRESOLVABLE");
    expect(res1[0].applicable).toBe(false);
    expect(res1[0].explanation).toContain("Assign a backup or accept the gap");

    // Now add a free employee
    const withFree: EngineData = {
      ...soleOnly,
      employees: [emp("owner"), emp("free")],
    };
    const roster2 = buildWorkRoster("2026-12", ["owner", "free"]);
    setStatus(roster2, "owner", "2026-12-06", "WEEKLY_OFF");
    const gap2 = validateRoster("2026-12", roster2, withFree).find(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE"
    )!;

    const res2 = suggestResolutions("2026-12", roster2, withFree, gap2);
    expect(res2.some((s) => s.kind === "BACKUP_COVER")).toBe(true);
    expect(res2.some((s) => s.kind === "UNRESOLVABLE")).toBe(false);
  });

  it("3-person brand case: remaining teammates can cover when free or cannot when also off", () => {
    const data: EngineData = {
      employees: [
        emp("deepak"),
        emp("nandini"),
        emp("manish"),
      ],
      processes: [proc("vp-cs", { minCoverage: 1 })],
      assignments: [
        { employeeId: "deepak", processId: "vp-cs", role: "PRIMARY" },
        { employeeId: "nandini", processId: "vp-cs", role: "BACKUP" },
      ],
      leaves: [{ employeeId: "deepak", date: "2026-12-15", type: "PLANNED" }],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["deepak", "nandini", "manish"]);
    for (const d of ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]) {
      setStatus(roster, "deepak", d, "WEEKLY_OFF");
      setStatus(roster, "manish", d, "WEEKLY_OFF");
    }
    for (const d of ["2026-12-03", "2026-12-09", "2026-12-15", "2026-12-21", "2026-12-27"]) {
      setStatus(roster, "nandini", d, "WEEKLY_OFF");
    }
    setStatus(roster, "deepak", "2026-12-15", "LEAVE");

    const gap = validateRoster("2026-12", roster, data).find(
      (c) => c.processId === "vp-cs" && c.date === "2026-12-15"
    )!;

    const suggestions = suggestResolutions("2026-12", roster, data, gap);
    expect(
      suggestions.some(
        (s) =>
          s.kind === "BACKUP_COVER" &&
          s.temporaryAssignment?.employeeId === "manish"
      )
    ).toBe(true);
    expect(suggestions.some((s) => s.kind === "SWAP_WEEKLY_OFF")).toBe(true);
  });

  it("is deterministic across repeated calls", () => {
    const data: EngineData = {
      employees: [emp("e1"), emp("e2"), emp("e3")],
      processes: [proc("p1")],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };
    const roster = buildWorkRoster("2026-12", ["e1", "e2", "e3"]);
    setStatus(roster, "e1", "2026-12-06", "WEEKLY_OFF");
    const gap = validateRoster("2026-12", roster, data).find(
      (c) => c.processId === "p1" && c.date === "2026-12-06"
    )!;

    const s1 = suggestResolutions("2026-12", roster, data, gap);
    const s2 = suggestResolutions("2026-12", roster, data, gap);
    expect(JSON.stringify(s1)).toBe(JSON.stringify(s2));
  });
});
