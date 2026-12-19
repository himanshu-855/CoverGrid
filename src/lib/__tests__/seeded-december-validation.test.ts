import { describe, expect, it } from "vitest";
import { buildSeededEngineData } from "@/lib/seed-fixture";
import {
  computeCoverage,
  generateRoster,
  summarizeConflicts,
  validateRoster,
} from "@/lib/engine";

/**
 * Seeded December 2026 validation test against the deterministic seed fixture in `src/lib/seed-fixture.ts`.
 * Assumptions:
 * - Builds `EngineData` in memory from the shared seed fixture (6 pods, 32 active employees,
 *   24 brands, 43 processes, 4 holidays, 8 approved leaves) with deterministic insertion-ordered IDs.
 * - Has zero dependency on mutable database state and never reads or writes PostgreSQL.
 */
describe("Seeded December 2026 validation (121-gap bucket reproduction)", () => {
  it("reproduces the 121 gaps: 112 SOLE_OWNER_OFF, 5 SOLE_OWNER_LEAVE, 3 PARTIAL_TEAM_OFF, 1 STRUCTURAL_UNDERSTAFFED", () => {
    const { data: baseData, brandNameById, processById } =
      buildSeededEngineData();
    const data = { ...baseData, temporaryCover: [] };

    const generated = generateRoster("2026-12", data);
    const conflicts = validateRoster("2026-12", generated.roster, data);
    const summary = summarizeConflicts(conflicts);

    // Adjustment #1: Seeded December output is identical with and without empty temporaryCover
    const dataWithoutTemp = { ...baseData };
    const genNoTemp = generateRoster("2026-12", dataWithoutTemp);
    expect(genNoTemp).toEqual(generated);
    expect(validateRoster("2026-12", genNoTemp.roster, dataWithoutTemp)).toEqual(
      conflicts
    );
    expect(computeCoverage(genNoTemp.roster, dataWithoutTemp, "2026-12")).toEqual(
      computeCoverage(generated.roster, data, "2026-12")
    );

    const soleOff = conflicts.filter(
      (c) =>
        c.type === "NO_AVAILABLE_ASSIGNEE" && c.cause === "SOLE_OWNER_OFF"
    );
    const soleLeave = conflicts.filter(
      (c) =>
        c.type === "NO_AVAILABLE_ASSIGNEE" && c.cause === "SOLE_OWNER_LEAVE"
    );
    const partialTeam = conflicts.filter(
      (c) =>
        c.type === "COVERAGE_BELOW_MIN" && c.cause === "PARTIAL_TEAM_OFF"
    );
    const structural = conflicts.filter(
      (c) =>
        c.type === "INSUFFICIENT_STAFFING" &&
        c.cause === "STRUCTURAL_UNDERSTAFFED"
    );

    expect(soleOff).toHaveLength(112);
    expect(soleLeave).toHaveLength(5);
    expect(partialTeam).toHaveLength(3);
    expect(structural).toHaveLength(1);
    expect(
      (summary.byType["NO_AVAILABLE_ASSIGNEE"] ?? 0) +
        (summary.byType["COVERAGE_BELOW_MIN"] ?? 0) +
        (summary.byType["INSUFFICIENT_STAFFING"] ?? 0)
    ).toBe(121);

    const roastCraftGap = structural[0];
    expect(roastCraftGap.date).toBe("2026-12-26");
    expect(brandNameById.get(processById.get(roastCraftGap.processId!)!.brandId)).toBe(
      "RoastCraft"
    );
  }, 30000);
});
