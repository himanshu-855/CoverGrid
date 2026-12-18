import { describe, expect, it } from "vitest";
import { isProcessOpen, type EngineProcess } from "@/lib/engine";

function makeProcess(
  calendarType: EngineProcess["calendarType"]
): EngineProcess {
  return {
    id: "proc-1",
    brandId: "brand-1",
    type: "CS",
    name: null,
    calendarType,
    minCoverage: 1,
    dayOverrides: [],
  };
}

// 2026-12-21 = Monday, 2026-12-25 = Friday (Holiday), 2026-12-27 = Sunday (also Holiday in test)
const holidays = new Set(["2026-12-25", "2026-12-27"]);

describe("isProcessOpen", () => {
  it("ALL_365 is open on normal weekdays, Sundays, holidays, and Sunday holidays", () => {
    const proc = makeProcess("ALL_365");
    expect(isProcessOpen(proc, "2026-12-21", holidays)).toBe(true);
    expect(isProcessOpen(proc, "2026-12-20", holidays)).toBe(true); // normal Sunday
    expect(isProcessOpen(proc, "2026-12-25", holidays)).toBe(true); // weekday holiday
    expect(isProcessOpen(proc, "2026-12-27", holidays)).toBe(true); // Sunday holiday
  });

  it("EXCEPT_HOLIDAYS is open on normal weekdays and Sundays, closed on holidays", () => {
    const proc = makeProcess("EXCEPT_HOLIDAYS");
    expect(isProcessOpen(proc, "2026-12-21", holidays)).toBe(true);
    expect(isProcessOpen(proc, "2026-12-20", holidays)).toBe(true); // normal Sunday
    expect(isProcessOpen(proc, "2026-12-25", holidays)).toBe(false); // weekday holiday
    expect(isProcessOpen(proc, "2026-12-27", holidays)).toBe(false); // Sunday holiday
  });

  it("EXCEPT_SUN_AND_HOLIDAYS is open on normal weekdays, closed on Sundays and holidays", () => {
    const proc = makeProcess("EXCEPT_SUN_AND_HOLIDAYS");
    expect(isProcessOpen(proc, "2026-12-21", holidays)).toBe(true);
    expect(isProcessOpen(proc, "2026-12-20", holidays)).toBe(false); // normal Sunday
    expect(isProcessOpen(proc, "2026-12-25", holidays)).toBe(false); // weekday holiday
    expect(isProcessOpen(proc, "2026-12-27", holidays)).toBe(false); // Sunday holiday
  });
});
