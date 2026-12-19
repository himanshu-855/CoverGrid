import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { toEngineData } from "@/lib/engine-adapter";
import {
  computeCoverage,
  generateRoster,
  summarizeConflicts,
  validateRoster,
} from "@/lib/engine";

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});

describe("Seeded December 2026 validation (121-gap bucket reproduction)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("reproduces the 121 gaps: 112 SOLE_OWNER_OFF, 5 SOLE_OWNER_LEAVE, 3 PARTIAL_TEAM_OFF, 1 STRUCTURAL_UNDERSTAFFED", async () => {
    const [brands, employees, processes, assignments, leaves, holidays] =
      await Promise.all([
        prisma.brand.findMany(),
        prisma.employee.findMany(),
        prisma.process.findMany(),
        prisma.assignment.findMany(),
        prisma.leave.findMany(),
        prisma.holiday.findMany(),
      ]);

    const brandById = new Map(brands.map((b) => [b.id, b]));
    const procById = new Map(processes.map((p) => [p.id, p]));
    const data = toEngineData({
      employees,
      processes,
      assignments,
      leaves,
      holidays,
    });

    const generated = generateRoster("2026-12", data);
    const conflicts = validateRoster("2026-12", generated.roster, data);
    const summary = summarizeConflicts(conflicts);

    // Adjustment #1: Seeded December output is identical with and without empty temporaryCover
    const dataWithoutTemp = { ...data };
    delete dataWithoutTemp.temporaryCover;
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
    expect(
      brandById.get(procById.get(roastCraftGap.processId!)!.brandId)?.name
    ).toBe("RoastCraft");
  }, 30000);
});
