import { describe, expect, it } from "vitest";
import { getDemand, type EngineProcess } from "@/lib/engine";

describe("getDemand", () => {
  const holidays = new Set(["2026-12-25"]);

  it("returns base minCoverage on open days with no matching override", () => {
    const proc: EngineProcess = {
      id: "p1",
      brandId: "b1",
      type: "CS",
      name: null,
      calendarType: "ALL_365",
      minCoverage: 2,
      dayOverrides: [],
    };
    expect(getDemand(proc, "2026-12-22", holidays)).toBe(2);
  });

  it("gives precedence: exact date override > weekday override > base minCoverage", () => {
    const proc: EngineProcess = {
      id: "p1",
      brandId: "b1",
      type: "CS",
      name: null,
      calendarType: "ALL_365",
      minCoverage: 1,
      dayOverrides: [
        { weekday: 1, minCoverage: 2 }, // Monday
        { date: "2026-12-21", minCoverage: 4 }, // Specific Monday
      ],
    };

    // Tuesday 2026-12-22 -> base
    expect(getDemand(proc, "2026-12-22", holidays)).toBe(1);
    // Monday 2026-12-28 -> weekday override
    expect(getDemand(proc, "2026-12-28", holidays)).toBe(2);
    // Monday 2026-12-21 -> exact date override beats weekday override
    expect(getDemand(proc, "2026-12-21", holidays)).toBe(4);
  });

  it("returns 0 on closed days even if a date override or weekday override exists", () => {
    const proc: EngineProcess = {
      id: "p1",
      brandId: "b1",
      type: "CS",
      name: null,
      calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
      minCoverage: 1,
      dayOverrides: [
        { date: "2026-12-25", minCoverage: 3 }, // Holiday
        { weekday: 0, minCoverage: 2 }, // Sunday
      ],
    };

    expect(getDemand(proc, "2026-12-25", holidays)).toBe(0);
    expect(getDemand(proc, "2026-12-20", holidays)).toBe(0);
  });

  it("matches seeded Scenario (c): KetoKraft CS on 2026-12-21 requires 2", () => {
    const ketoKraftCs: EngineProcess = {
      id: "ketokraft-cs",
      brandId: "ketokraft",
      type: "CS",
      name: null,
      calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
      minCoverage: 2,
      dayOverrides: [{ weekday: 1, minCoverage: 2 }],
    };

    // 2026-12-21 is an open Monday (not a holiday, not a Sunday)
    expect(getDemand(ketoKraftCs, "2026-12-21", holidays)).toBe(2);
  });
});
