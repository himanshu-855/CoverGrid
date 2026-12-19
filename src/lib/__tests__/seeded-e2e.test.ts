import { describe, expect, it } from "vitest";
import { buildSeededEngineData } from "@/lib/seed-fixture";
import {
  generateRoster,
  summarizeConflicts,
  validateRoster,
} from "@/lib/engine";

/**
 * End-to-end validation test against the deterministic seed fixture in `src/lib/seed-fixture.ts`.
 * Assumptions:
 * - Uses the in-memory fixture directly (6 pods, 32 active employees, 24 brands, 43 processes,
 *   4 holidays, 8 approved leaves) with deterministic insertion-ordered IDs.
 * - Has zero dependency on mutable database state and never reads or writes PostgreSQL.
 */

describe("Seeded E2E Roster Generation & Validation (2026-12 & 2027-01)", () => {
  it("2026-12 produces 121 process gaps (112/5/3/1), 8 CROSS_BRAND_GAP, and zero schedule violations", () => {
    const { data } = buildSeededEngineData();
    const generated = generateRoster("2026-12", data);
    const conflicts = validateRoster("2026-12", generated.roster, data);
    const summary = summarizeConflicts(conflicts);

    const soleOff = conflicts.filter(
      (c) => c.type === "NO_AVAILABLE_ASSIGNEE" && c.cause === "SOLE_OWNER_OFF"
    );
    const soleLeave = conflicts.filter(
      (c) =>
        c.type === "NO_AVAILABLE_ASSIGNEE" && c.cause === "SOLE_OWNER_LEAVE"
    );
    const partialTeam = conflicts.filter(
      (c) => c.type === "COVERAGE_BELOW_MIN" && c.cause === "PARTIAL_TEAM_OFF"
    );
    const structural = conflicts.filter(
      (c) =>
        c.type === "INSUFFICIENT_STAFFING" &&
        c.cause === "STRUCTURAL_UNDERSTAFFED"
    );
    const crossBrand = conflicts.filter((c) => c.type === "CROSS_BRAND_GAP");

    expect(soleOff).toHaveLength(112);
    expect(soleLeave).toHaveLength(5);
    expect(partialTeam).toHaveLength(3);
    expect(structural).toHaveLength(1);
    expect(
      (summary.byType["NO_AVAILABLE_ASSIGNEE"] ?? 0) +
        (summary.byType["COVERAGE_BELOW_MIN"] ?? 0) +
        (summary.byType["INSUFFICIENT_STAFFING"] ?? 0)
    ).toBe(121);
    expect(crossBrand).toHaveLength(8);

    expect(summary.byType["NO_WEEKLY_OFF"] ?? 0).toBe(0);
    expect(summary.byType["MAX_CONSECUTIVE_EXCEEDED"] ?? 0).toBe(0);
    expect(summary.byType["WORK_ON_LEAVE"] ?? 0).toBe(0);
    expect(summary.byType["MISSING_CELL"] ?? 0).toBe(0);
  }, 30000);

  it("2027-01 produces zero schedule violations and reports counts", () => {
    const { data } = buildSeededEngineData();
    const generated = generateRoster("2027-01", data);
    const conflicts = validateRoster("2027-01", generated.roster, data);
    const summary = summarizeConflicts(conflicts);

    expect(summary.byType["NO_WEEKLY_OFF"] ?? 0).toBe(0);
    expect(summary.byType["MAX_CONSECUTIVE_EXCEEDED"] ?? 0).toBe(0);
    expect(summary.byType["WORK_ON_LEAVE"] ?? 0).toBe(0);
    expect(summary.byType["MISSING_CELL"] ?? 0).toBe(0);

    console.log("2027-01 summary bySeverity:", summary.bySeverity);
    console.log("2027-01 summary byType:", summary.byType);
  }, 30000);
});
