import { describe, expect, it } from "vitest";
import { daysInMonth, fromDateStr, toDateStr, weekdayOf } from "@/lib/dates";

describe("dates (UTC-only helpers)", () => {
  describe("toDateStr & fromDateStr", () => {
    it("roundtrips UTC midnight dates accurately", () => {
      const d = fromDateStr("2026-03-01");
      expect(d.toISOString()).toBe("2026-03-01T00:00:00.000Z");
      expect(toDateStr(d)).toBe("2026-03-01");
    });

    it("uses UTC components even when time is near day boundary", () => {
      const lateUtc = new Date("2026-12-31T23:59:59.999Z");
      expect(toDateStr(lateUtc)).toBe("2026-12-31");

      const earlyUtc = new Date("2027-01-01T00:00:00.000Z");
      expect(toDateStr(earlyUtc)).toBe("2027-01-01");
    });

    it("rejects invalid date strings and impossible calendar dates", () => {
      expect(() => fromDateStr("2026-2-1")).toThrow();
      expect(() => fromDateStr("2025-02-29")).toThrow();
      expect(() => fromDateStr("2026-04-31")).toThrow();
      expect(() => fromDateStr("2026-13-01")).toThrow();
      expect(() => toDateStr(new Date("invalid"))).toThrow();
    });
  });

  describe("daysInMonth", () => {
    it("handles 28-day non-leap February and 29-day leap February", () => {
      const feb2025 = daysInMonth("2025-02");
      expect(feb2025).toHaveLength(28);
      expect(feb2025[0]).toBe("2025-02-01");
      expect(feb2025[27]).toBe("2025-02-28");

      const feb2024 = daysInMonth("2024-02");
      expect(feb2024).toHaveLength(29);
      expect(feb2024[0]).toBe("2024-02-01");
      expect(feb2024[28]).toBe("2024-02-29");
    });

    it("handles century leap year rules (1900 non-leap, 2000 leap)", () => {
      expect(daysInMonth("1900-02")).toHaveLength(28);
      expect(daysInMonth("2000-02")).toHaveLength(29);
    });

    it("handles 30-day and 31-day month boundaries and year rollover", () => {
      const jan = daysInMonth("2026-01");
      expect(jan).toHaveLength(31);
      expect(jan[0]).toBe("2026-01-01");
      expect(jan[30]).toBe("2026-01-31");

      const apr = daysInMonth("2026-04");
      expect(apr).toHaveLength(30);
      expect(apr[29]).toBe("2026-04-30");

      const dec = daysInMonth("2026-12");
      expect(dec).toHaveLength(31);
      expect(dec[30]).toBe("2026-12-31");
    });

    it("rejects invalid month strings", () => {
      expect(() => daysInMonth("2026-00")).toThrow();
      expect(() => daysInMonth("2026-13")).toThrow();
      expect(() => daysInMonth("2026-1")).toThrow();
    });
  });

  describe("weekdayOf", () => {
    it("returns 0 (Sunday) through 6 (Saturday) in UTC", () => {
      // 2024-02-29 was a Thursday (4)
      expect(weekdayOf("2024-02-29")).toBe(4);
      // 2026-03-01 is a Sunday (0)
      expect(weekdayOf("2026-03-01")).toBe(0);
      // 2026-02-28 is a Saturday (6)
      expect(weekdayOf("2026-02-28")).toBe(6);
      // 2026-12-31 is a Thursday (4) and 2027-01-01 is a Friday (5)
      expect(weekdayOf("2026-12-31")).toBe(4);
      expect(weekdayOf("2027-01-01")).toBe(5);
    });
  });
});
