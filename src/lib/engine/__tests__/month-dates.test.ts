import { describe, expect, it } from "vitest";
import { weekdayOf } from "@/lib/dates";
import { getMonthDates } from "@/lib/engine";

describe("getMonthDates & weekday convention", () => {
  it("lists all dates in a 31-day month", () => {
    const dates = getMonthDates("2026-12");
    expect(dates).toHaveLength(31);
    expect(dates[0]).toBe("2026-12-01");
    expect(dates[30]).toBe("2026-12-31");
  });

  it("handles leap-year February (2024-02) vs non-leap February (2025-02)", () => {
    const leap = getMonthDates("2024-02");
    expect(leap).toHaveLength(29);
    expect(leap[28]).toBe("2024-02-29");

    const nonLeap = getMonthDates("2025-02");
    expect(nonLeap).toHaveLength(28);
    expect(nonLeap[27]).toBe("2025-02-28");
  });

  it("matches weekday convention 0 = Sunday ... 6 = Saturday across a full week", () => {
    // 2026-12-20 is Sunday (0) through 2026-12-26 Saturday (6)
    const week = [
      { date: "2026-12-20", expected: 0 }, // Sunday
      { date: "2026-12-21", expected: 1 }, // Monday
      { date: "2026-12-22", expected: 2 }, // Tuesday
      { date: "2026-12-23", expected: 3 }, // Wednesday
      { date: "2026-12-24", expected: 4 }, // Thursday
      { date: "2026-12-25", expected: 5 }, // Friday
      { date: "2026-12-26", expected: 6 }, // Saturday
    ];

    for (const day of week) {
      expect(weekdayOf(day.date)).toBe(day.expected);
    }

    // Consistent with preferredOffDays = [0, 6] (weekend)
    const preferredOffDays = [0, 6];
    expect(preferredOffDays.includes(weekdayOf("2026-12-20"))).toBe(true);
    expect(preferredOffDays.includes(weekdayOf("2026-12-26"))).toBe(true);
    expect(preferredOffDays.includes(weekdayOf("2026-12-21"))).toBe(false);
  });
});
