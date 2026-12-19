import { describe, expect, it } from "vitest";
import {
  buildCalendarMonthGrid,
  formatMonthLabel,
  isDateOutOfRange,
  isMonthOutOfRange,
  isValidDateStr,
  shiftMonthStr,
} from "../picker-utils";

describe("picker-utils (UTC-safe date & month grid helpers)", () => {
  it("formats and shifts YYYY-MM strings across year boundaries", () => {
    expect(formatMonthLabel("2026-12")).toBe("December 2026");
    expect(shiftMonthStr("2026-12", 1)).toBe("2027-01");
    expect(shiftMonthStr("2027-01", -1)).toBe("2026-12");
  });

  it("handles 31 Jan to Feb view change without producing invalid Feb dates", () => {
    // Shifting view month from 2026-01 to 2026-02 produces 28 days only
    const feb2026 = shiftMonthStr("2026-01", 1);
    expect(feb2026).toBe("2026-02");
    const grid = buildCalendarMonthGrid(2026, 2);
    const validDays = grid.filter((c) => c.date !== null).map((c) => c.date);
    expect(validDays).toHaveLength(28);
    expect(validDays[0]).toBe("2026-02-01");
    expect(validDays[validDays.length - 1]).toBe("2026-02-28");
    expect(isValidDateStr("2026-02-29")).toBe(false);
    expect(isValidDateStr("2026-02-31")).toBe(false);
  });

  it("builds leap-year February (2024-02) with 29 days and Monday-first alignment", () => {
    const grid = buildCalendarMonthGrid(2024, 2);
    expect(grid.length % 7).toBe(0);
    // 2024-02-01 is a Thursday -> 3 leading blanks (Mo, Tu, We)
    expect(grid[0].date).toBeNull();
    expect(grid[1].date).toBeNull();
    expect(grid[2].date).toBeNull();
    expect(grid[3].date).toBe("2024-02-01");
    const validDays = grid.filter((c) => c.date !== null).map((c) => c.date);
    expect(validDays).toHaveLength(29);
    expect(validDays[28]).toBe("2024-02-29");
    expect(isValidDateStr("2024-02-29")).toBe(true);
  });

  it("enforces min/max bounds on months and dates", () => {
    expect(isMonthOutOfRange(2026, 11, "2026-12", "2027-01")).toBe(true);
    expect(isMonthOutOfRange(2026, 12, "2026-12", "2027-01")).toBe(false);
    expect(isMonthOutOfRange(2027, 2, "2026-12", "2027-01")).toBe(true);

    expect(isDateOutOfRange("2026-12-01", "2026-12-05", "2026-12-20")).toBe(
      true
    );
    expect(isDateOutOfRange("2026-12-10", "2026-12-05", "2026-12-20")).toBe(
      false
    );
  });
});
