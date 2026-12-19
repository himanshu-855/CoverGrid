import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { fromDateStr, toDateStr } from "@/lib/dates";
import {
  generateRoster,
  validateDelta,
  type EngineData,
  type RosterCell,
} from "@/lib/engine";
import {
  buildEditedRoster,
  cellsMatch,
  previewCellEdit,
  type CellSnapshot,
} from "@/lib/roster-edit";

const prisma = new PrismaClient({
  datasourceUrl: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});

const TEST_MONTH = "2099-01";

describe("roster-edit helpers & DB lifecycle", () => {
  afterAll(async () => {
    await prisma.roster.deleteMany({ where: { month: TEST_MONTH } });
    await prisma.$disconnect();
  });

  it("previewCellEdit matches validateDelta on the saved edited roster", () => {
    const data: EngineData = {
      employees: [
        {
          id: "e1",
          name: "Emp 1",
          podId: "pod-1",
          isPodLead: false,
          preferredOffDays: [0],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
        {
          id: "e2",
          name: "Emp 2",
          podId: "pod-1",
          isPodLead: false,
          preferredOffDays: [0],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
      ],
      processes: [
        {
          id: "p1",
          brandId: "b1",
          type: "CS",
          name: null,
          calendarType: "ALL_365",
          minCoverage: 2,
          dayOverrides: [],
        },
      ],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p1", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(),
    };

    const { roster: before } = generateRoster("2026-12", data);
    const preview = previewCellEdit(
      "2026-12",
      before,
      data,
      "e1",
      "2026-12-10",
      "WEEKLY_OFF",
      true
    );

    const savedAfter = buildEditedRoster(
      before,
      "e1",
      "2026-12-10",
      "WEEKLY_OFF",
      true
    );
    const savedDelta = validateDelta("2026-12", before, savedAfter, data);

    expect(preview.added).toEqual(savedDelta.added);
    expect(preview.resolved).toEqual(savedDelta.resolved);
    expect(preview.unchanged).toBe(savedDelta.unchanged);
    expect(preview.newMandatoryCount).toBe(
      savedDelta.added.filter((c) => c.severity === "MANDATORY").length
    );
  });

  it("MANUAL unlocked cell survives Regenerate (keep locked)", () => {
    const data: EngineData = {
      employees: [
        {
          id: "e1",
          name: "Emp 1",
          podId: "pod-1",
          isPodLead: false,
          preferredOffDays: [0],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
      ],
      processes: [
        {
          id: "p1",
          brandId: "b1",
          type: "CS",
          name: null,
          calendarType: "ALL_365",
          minCoverage: 1,
          dayOverrides: [],
        },
      ],
      assignments: [{ employeeId: "e1", processId: "p1", role: "PRIMARY" }],
      leaves: [],
      holidays: new Set(),
    };

    // Simulate a MANUAL unlocked cell passed as lockedCells (as generateRosterAction does)
    const manualUnlockedCell: RosterCell = {
      employeeId: "e1",
      date: "2026-12-16",
      status: "WEEKLY_OFF",
      locked: false,
      source: "MANUAL",
    };

    const regenerated = generateRoster("2026-12", data, {
      lockedCells: [manualUnlockedCell],
    });

    expect(regenerated.roster.e1["2026-12-16"].status).toBe("WEEKLY_OFF");
  });

  it("undo restores previous row exactly, deletes row when before was null, and edit reverts PUBLISHED to DRAFT", async () => {
    const emp = await prisma.employee.findFirstOrThrow({
      where: { active: true },
    });

    await prisma.roster.deleteMany({ where: { month: TEST_MONTH } });
    const roster = await prisma.roster.create({
      data: {
        month: TEST_MONTH,
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    const d1 = fromDateStr("2099-01-05");
    const d2 = fromDateStr("2099-01-06");

    // Existing AUTO unlocked entry on d1; no entry on d2 (before === null)
    await prisma.rosterEntry.create({
      data: {
        rosterId: roster.id,
        employeeId: emp.id,
        date: d1,
        status: "WORK",
        locked: false,
        source: "AUTO",
      },
    });

    // Simulate edit on d1 (PUBLISHED -> DRAFT)
    const beforeD1: CellSnapshot = {
      status: "WORK",
      locked: false,
      source: "AUTO",
    };
    const afterD1: CellSnapshot = {
      status: "WEEKLY_OFF",
      locked: true,
      source: "MANUAL",
    };

    await prisma.$transaction(async (tx) => {
      await tx.rosterEntry.update({
        where: {
          rosterId_employeeId_date: {
            rosterId: roster.id,
            employeeId: emp.id,
            date: d1,
          },
        },
        data: afterD1,
      });
      await tx.roster.update({
        where: { id: roster.id },
        data: { status: "DRAFT", publishedAt: null },
      });
    });

    const revertedRoster = await prisma.roster.findUniqueOrThrow({
      where: { id: roster.id },
    });
    expect(revertedRoster.status).toBe("DRAFT");
    expect(revertedRoster.publishedAt).toBeNull();

    // Undo d1 restores exact previous cell (WORK, locked: false, source: AUTO)
    const liveD1 = await prisma.rosterEntry.findUniqueOrThrow({
      where: {
        rosterId_employeeId_date: {
          rosterId: roster.id,
          employeeId: emp.id,
          date: d1,
        },
      },
    });
    expect(cellsMatch(liveD1, afterD1)).toBe(true);

    await prisma.rosterEntry.update({
      where: { id: liveD1.id },
      data: beforeD1,
    });
    const restoredD1 = await prisma.rosterEntry.findUniqueOrThrow({
      where: { id: liveD1.id },
    });
    expect(toDateStr(restoredD1.date)).toBe("2099-01-05");
    expect(restoredD1.status).toBe("WORK");
    expect(restoredD1.locked).toBe(false);
    expect(restoredD1.source).toBe("AUTO");

    // Simulate edit on d2 where before === null, then undo deletes the row
    await prisma.rosterEntry.create({
      data: {
        rosterId: roster.id,
        employeeId: emp.id,
        date: d2,
        status: "LEAVE",
        locked: true,
        source: "MANUAL",
      },
    });
    await prisma.rosterEntry.deleteMany({
      where: { rosterId: roster.id, employeeId: emp.id, date: d2 },
    });
    const afterUndoD2 = await prisma.rosterEntry.findUnique({
      where: {
        rosterId_employeeId_date: {
          rosterId: roster.id,
          employeeId: emp.id,
          date: d2,
        },
      },
    });
    expect(afterUndoD2).toBeNull();
  }, 30000);

  it("regenerate keeps TemporaryCover with MANUAL/locked cell and drops orphan TemporaryCover rows", async () => {
    const emp = await prisma.employee.findFirstOrThrow({
      where: { active: true },
    });
    const proc = await prisma.process.findFirstOrThrow();

    await prisma.roster.deleteMany({ where: { month: TEST_MONTH } });
    const roster = await prisma.roster.create({
      data: { month: TEST_MONTH, status: "DRAFT" },
    });

    const keepDate = fromDateStr("2099-01-10");
    const dropDate = fromDateStr("2099-01-11");

    await prisma.rosterEntry.createMany({
      data: [
        {
          rosterId: roster.id,
          employeeId: emp.id,
          date: keepDate,
          status: "WORK",
          locked: false,
          source: "MANUAL",
        },
        {
          rosterId: roster.id,
          employeeId: emp.id,
          date: dropDate,
          status: "WORK",
          locked: false,
          source: "AUTO",
        },
      ],
    });

    await prisma.temporaryCover.createMany({
      data: [
        {
          rosterId: roster.id,
          employeeId: emp.id,
          processId: proc.id,
          date: keepDate,
        },
        {
          rosterId: roster.id,
          employeeId: emp.id,
          processId: proc.id,
          date: dropDate,
        },
      ],
    });

    const preserved = await prisma.rosterEntry.findMany({
      where: {
        rosterId: roster.id,
        OR: [{ locked: true }, { source: "MANUAL" }],
      },
    });
    const preservedKeys = new Set(
      preserved.map((e) => `${e.employeeId}:${toDateStr(e.date)}`)
    );
    const allCovers = await prisma.temporaryCover.findMany({
      where: { rosterId: roster.id },
    });
    const dropIds = allCovers
      .filter((tc) => !preservedKeys.has(`${tc.employeeId}:${toDateStr(tc.date)}`))
      .map((tc) => tc.id);

    await prisma.temporaryCover.deleteMany({ where: { id: { in: dropIds } } });

    const remaining = await prisma.temporaryCover.findMany({
      where: { rosterId: roster.id },
    });
    expect(remaining).toHaveLength(1);
    expect(toDateStr(remaining[0].date)).toBe("2099-01-10");
  }, 30000);

  it("undo of an applied suggestion restores all changed cells and removes TemporaryCover in one step", async () => {
    const emp = await prisma.employee.findFirstOrThrow({
      where: { active: true },
    });
    const proc = await prisma.process.findFirstOrThrow();

    await prisma.roster.deleteMany({ where: { month: TEST_MONTH } });
    const roster = await prisma.roster.create({
      data: { month: TEST_MONTH, status: "DRAFT" },
    });

    const d = fromDateStr("2099-01-12");
    await prisma.rosterEntry.create({
      data: {
        rosterId: roster.id,
        employeeId: emp.id,
        date: d,
        status: "WEEKLY_OFF",
        locked: false,
        source: "AUTO",
      },
    });

    // Apply suggestion: WEEKLY_OFF -> WORK (MANUAL) + TemporaryCover
    await prisma.$transaction(async (tx) => {
      await tx.rosterEntry.update({
        where: {
          rosterId_employeeId_date: {
            rosterId: roster.id,
            employeeId: emp.id,
            date: d,
          },
        },
        data: { status: "WORK", locked: false, source: "MANUAL" },
      });
      await tx.temporaryCover.create({
        data: {
          rosterId: roster.id,
          employeeId: emp.id,
          processId: proc.id,
          date: d,
        },
      });
    });

    // Undo in one transaction: restore cell + delete TemporaryCover
    await prisma.$transaction(async (tx) => {
      await tx.rosterEntry.update({
        where: {
          rosterId_employeeId_date: {
            rosterId: roster.id,
            employeeId: emp.id,
            date: d,
          },
        },
        data: { status: "WEEKLY_OFF", locked: false, source: "AUTO" },
      });
      await tx.temporaryCover.deleteMany({
        where: {
          rosterId: roster.id,
          employeeId: emp.id,
          processId: proc.id,
          date: d,
        },
      });
    });

    const restored = await prisma.rosterEntry.findUniqueOrThrow({
      where: {
        rosterId_employeeId_date: {
          rosterId: roster.id,
          employeeId: emp.id,
          date: d,
        },
      },
    });
    const covers = await prisma.temporaryCover.findMany({
      where: { rosterId: roster.id, date: d },
    });

    expect(restored.status).toBe("WEEKLY_OFF");
    expect(restored.source).toBe("AUTO");
    expect(covers).toHaveLength(0);
  }, 30000);
});
