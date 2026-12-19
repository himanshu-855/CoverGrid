"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromDateStr, toDateStr } from "@/lib/dates";
import { loadRosterEngineContext } from "@/lib/queries";
import {
  generateRoster,
  validateDelta,
  validateRoster,
  type Conflict,
  type Roster,
  type RosterCell,
  type RosterCellStatus,
} from "@/lib/engine";
import { dateStrSchema } from "@/lib/schemas";
import {
  cellsMatch,
  previewCellEdit,
  type CellSnapshot,
} from "@/lib/roster-edit";
import {
  fail,
  handleActionError,
  ok,
  type ActionResult,
} from "@/lib/action-utils";

const monthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "Month must be YYYY-MM")
  .refine((m) => {
    const mm = Number(m.slice(5, 7));
    return mm >= 1 && mm <= 12;
  }, "Invalid month number");

export async function generateRosterAction(month: string): Promise<
  ActionResult<{
    gapsRemaining: number;
    workDays: number;
    weeklyOffDays: number;
  }>
> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid month");
  }

  try {
    const ctx = await loadRosterEngineContext();

    const existingRoster = await prisma.roster.findUnique({
      where: { month: parsed.data },
      include: {
        entries: {
          where: {
            OR: [{ locked: true }, { source: "MANUAL" }],
          },
        },
      },
    });

    const lockedCells: RosterCell[] = (existingRoster?.entries ?? []).map(
      (e) => ({
        employeeId: e.employeeId,
        date: toDateStr(e.date),
        status: e.status,
        locked: e.locked,
        source: e.source,
      })
    );
    const preservedKeys = new Set(
      lockedCells.map((c) => `${c.employeeId}:${c.date}`)
    );

    const generated = generateRoster(parsed.data, ctx.engineData, {
      lockedCells,
    });

    const entriesToInsert: Array<{
      employeeId: string;
      date: Date;
      status: RosterCell["status"];
      locked: boolean;
      source: RosterCell["source"];
    }> = [];

    for (const byDate of Object.values(generated.roster)) {
      for (const cell of Object.values(byDate)) {
        if (preservedKeys.has(`${cell.employeeId}:${cell.date}`)) continue;
        entriesToInsert.push({
          employeeId: cell.employeeId,
          date: fromDateStr(cell.date),
          status: cell.status,
          locked: false,
          source: "AUTO",
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      const rosterRow = existingRoster
        ? await tx.roster.update({
            where: { id: existingRoster.id },
            data: { status: "DRAFT", publishedAt: null },
            select: { id: true },
          })
        : await tx.roster.create({
            data: { month: parsed.data, status: "DRAFT" },
            select: { id: true },
          });

      await tx.rosterEntry.deleteMany({
        where: {
          rosterId: rosterRow.id,
          locked: false,
          source: "AUTO",
        },
      });

      if (entriesToInsert.length > 0) {
        await tx.rosterEntry.createMany({
          data: entriesToInsert.map((entry) => ({
            rosterId: rosterRow.id,
            employeeId: entry.employeeId,
            date: entry.date,
            status: entry.status,
            locked: entry.locked,
            source: entry.source,
          })),
        });
      }

      await tx.changeLog.create({
        data: {
          rosterId: rosterRow.id,
          action: "ROSTER_GENERATED",
          details: {
            month: parsed.data,
            employeeCount: generated.stats.employeeCount,
            workDays: generated.stats.workDays,
            weeklyOffDays: generated.stats.weeklyOffDays,
            gapsRemaining: generated.stats.gapsRemaining,
            swapsMade: generated.stats.swapsMade,
          },
        },
      });
    });

    revalidatePath("/app/roster");
    return ok({
      gapsRemaining: generated.stats.gapsRemaining,
      workDays: generated.stats.workDays,
      weeklyOffDays: generated.stats.weeklyOffDays,
    });
  } catch (err) {
    return handleActionError(err, "Failed to generate roster");
  }
}

export async function publishRosterAction(
  month: string,
  acknowledgeConflicts: boolean
): Promise<
  ActionResult<{ mandatoryCount: number; preferenceCount: number }>
> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid month");
  }

  try {
    const [ctx, rosterRow] = await Promise.all([
      loadRosterEngineContext(),
      prisma.roster.findUnique({
        where: { month: parsed.data },
        include: { entries: true },
      }),
    ]);

    if (!rosterRow) {
      return fail("No roster exists for this month. Generate one first.");
    }

    const roster: Roster = {};
    for (const entry of rosterRow.entries) {
      const dateStr = toDateStr(entry.date);
      if (!roster[entry.employeeId]) roster[entry.employeeId] = {};
      roster[entry.employeeId][dateStr] = {
        employeeId: entry.employeeId,
        date: dateStr,
        status: entry.status,
        locked: entry.locked,
        source: entry.source,
      };
    }

    // Re-run validateRoster fresh on the server
    const conflicts = validateRoster(parsed.data, roster, ctx.engineData);
    const mandatoryCount = conflicts.filter(
      (c) => c.severity === "MANDATORY"
    ).length;
    const preferenceCount = conflicts.filter(
      (c) => c.severity === "PREFERENCE"
    ).length;

    if (mandatoryCount > 0 && !acknowledgeConflicts) {
      return fail(
        `Cannot publish: ${mandatoryCount} mandatory conflict(s) remain.`
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.roster.update({
        where: { id: rosterRow.id },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      });

      await tx.changeLog.create({
        data: {
          rosterId: rosterRow.id,
          action:
            mandatoryCount > 0
              ? "ROSTER_PUBLISHED_WITH_CONFLICTS"
              : "ROSTER_PUBLISHED",
          details: {
            month: parsed.data,
            mandatoryCount,
            preferenceCount,
            acknowledged: mandatoryCount > 0 ? acknowledgeConflicts : false,
          },
        },
      });
    });

    revalidatePath("/app/roster");
    return ok({ mandatoryCount, preferenceCount });
  } catch (err) {
    return handleActionError(err, "Failed to publish roster");
  }
}

const cellStatusEnum = z.enum([
  "WORK",
  "WEEKLY_OFF",
  "HOLIDAY",
  "LEAVE",
  "COMP_OFF",
]);

function entriesToRosterMap(
  entries: Array<{
    employeeId: string;
    date: Date;
    status: RosterCellStatus;
    locked: boolean;
    source: "AUTO" | "MANUAL";
  }>
): Roster {
  const roster: Roster = {};
  for (const entry of entries) {
    const dateStr = toDateStr(entry.date);
    if (!roster[entry.employeeId]) roster[entry.employeeId] = {};
    roster[entry.employeeId][dateStr] = {
      employeeId: entry.employeeId,
      date: dateStr,
      status: entry.status,
      locked: entry.locked,
      source: entry.source,
    };
  }
  return roster;
}

export async function previewCellAction(
  month: string,
  employeeId: string,
  date: string,
  status: RosterCellStatus,
  locked: boolean
): Promise<
  ActionResult<{
    added: Conflict[];
    resolved: Conflict[];
    unchanged: number;
    newMandatoryCount: number;
    isWorkOnApprovedLeave: boolean;
  }>
> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");
  if (!dateStrSchema.safeParse(date).success) return fail("Invalid date");
  if (!cellStatusEnum.safeParse(status).success) return fail("Invalid status");

  try {
    const [ctx, rosterRow] = await Promise.all([
      loadRosterEngineContext(),
      prisma.roster.findUnique({
        where: { month },
        include: { entries: true },
      }),
    ]);

    if (!rosterRow) return fail("No roster exists for this month.");
    if (status === "HOLIDAY" && !ctx.engineData.holidays.has(date)) {
      return fail(
        "HOLIDAY status can only be set on a configured public holiday."
      );
    }

    const before = entriesToRosterMap(rosterRow.entries);
    const preview = previewCellEdit(
      month,
      before,
      ctx.engineData,
      employeeId,
      date,
      status,
      locked
    );

    const isWorkOnApprovedLeave =
      status === "WORK" &&
      ctx.engineData.leaves.some(
        (l) => l.employeeId === employeeId && l.date === date
      );

    return ok({
      ...preview,
      isWorkOnApprovedLeave,
    });
  } catch (err) {
    return handleActionError(err, "Failed to preview cell edit");
  }
}

export async function updateCellAction(
  month: string,
  employeeId: string,
  date: string,
  status: RosterCellStatus,
  locked: boolean,
  expectedBefore: CellSnapshot | null
): Promise<
  ActionResult<{
    added: Conflict[];
    resolved: Conflict[];
    unchanged: number;
    newMandatoryCount: number;
    revertedToDraft: boolean;
  }>
> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");
  if (!dateStrSchema.safeParse(date).success) return fail("Invalid date");
  if (!cellStatusEnum.safeParse(status).success) return fail("Invalid status");

  try {
    const [ctx, rosterRow] = await Promise.all([
      loadRosterEngineContext(),
      prisma.roster.findUnique({
        where: { month },
        include: { entries: true },
      }),
    ]);

    if (!rosterRow) return fail("No roster exists for this month.");
    if (status === "HOLIDAY" && !ctx.engineData.holidays.has(date)) {
      return fail(
        "HOLIDAY status can only be set on a configured public holiday."
      );
    }

    const before = entriesToRosterMap(rosterRow.entries);
    const liveCell = before[employeeId]?.[date] ?? null;
    const liveSnapshot: CellSnapshot | null = liveCell
      ? {
          status: liveCell.status,
          locked: liveCell.locked,
          source: liveCell.source,
        }
      : null;

    if (!cellsMatch(liveSnapshot, expectedBefore)) {
      return fail("Roster changed, please re-preview.");
    }

    // Re-validate on the server; never trust client preview
    const delta = previewCellEdit(
      month,
      before,
      ctx.engineData,
      employeeId,
      date,
      status,
      locked
    );

    const revertedToDraft = rosterRow.status === "PUBLISHED";
    const dateObj = fromDateStr(date);

    await prisma.$transaction(async (tx) => {
      await tx.rosterEntry.upsert({
        where: {
          rosterId_employeeId_date: {
            rosterId: rosterRow.id,
            employeeId,
            date: dateObj,
          },
        },
        create: {
          rosterId: rosterRow.id,
          employeeId,
          date: dateObj,
          status,
          locked,
          source: "MANUAL",
        },
        update: {
          status,
          locked,
          source: "MANUAL",
        },
      });

      if (revertedToDraft) {
        await tx.roster.update({
          where: { id: rosterRow.id },
          data: { status: "DRAFT", publishedAt: null },
        });
      }

      await tx.changeLog.create({
        data: {
          rosterId: rosterRow.id,
          action: "CELL_UPDATED",
          details: JSON.parse(
            JSON.stringify({
              month,
              employeeId,
              date,
              before: liveSnapshot,
              after: { status, locked, source: "MANUAL" },
              addedCount: delta.added.length,
              resolvedCount: delta.resolved.length,
              revertedToDraft,
            })
          ),
        },
      });
    });

    revalidatePath("/app/roster");
    return ok({
      ...delta,
      revertedToDraft,
    });
  } catch (err) {
    return handleActionError(err, "Failed to update cell");
  }
}

export async function undoLastEditAction(month: string): Promise<
  ActionResult<{
    added: Conflict[];
    resolved: Conflict[];
    unchanged: number;
    employeeId: string;
    date: string;
    revertedToDraft: boolean;
  }>
> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");

  try {
    const [ctx, rosterRow] = await Promise.all([
      loadRosterEngineContext(),
      prisma.roster.findUnique({
        where: { month },
        include: { entries: true },
      }),
    ]);

    if (!rosterRow) return fail("No roster exists for this month.");

    const recentLogs = await prisma.changeLog.findMany({
      where: {
        rosterId: rosterRow.id,
        action: { in: ["CELL_UPDATED", "CELL_UNDONE"] },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    const undoneIds = new Set<string>();
    let targetLog: (typeof recentLogs)[number] | null = null;
    for (const log of recentLogs) {
      const details = log.details as Record<string, unknown>;
      if (
        log.action === "CELL_UNDONE" &&
        typeof details.undoneLogId === "string"
      ) {
        undoneIds.add(details.undoneLogId);
      } else if (log.action === "CELL_UPDATED" && !undoneIds.has(log.id)) {
        targetLog = log;
        break;
      }
    }

    if (!targetLog) {
      return fail("No manual edit available to undo.");
    }

    const details = targetLog.details as unknown as {
      employeeId: string;
      date: string;
      before: CellSnapshot | null;
      after: CellSnapshot;
    };
    const { employeeId, date, before: prevSnap, after: afterSnap } = details;

    const currentRoster = entriesToRosterMap(rosterRow.entries);
    const liveCell = currentRoster[employeeId]?.[date] ?? null;
    const liveSnap: CellSnapshot | null = liveCell
      ? {
          status: liveCell.status,
          locked: liveCell.locked,
          source: liveCell.source,
        }
      : null;

    if (!cellsMatch(liveSnap, afterSnap)) {
      return fail(
        "Cannot undo: this cell no longer matches the logged edit (the roster may have been regenerated or edited since)."
      );
    }

    // Build post-undo roster for delta counts
    const afterUndoRoster: Roster = {
      ...currentRoster,
      [employeeId]: { ...(currentRoster[employeeId] ?? {}) },
    };
    if (prevSnap === null) {
      delete afterUndoRoster[employeeId][date];
    } else {
      afterUndoRoster[employeeId][date] = {
        employeeId,
        date,
        status: prevSnap.status,
        locked: prevSnap.locked,
        source: prevSnap.source,
      };
    }

    const delta = validateDelta(
      month,
      currentRoster,
      afterUndoRoster,
      ctx.engineData
    );
    const revertedToDraft = rosterRow.status === "PUBLISHED";
    const dateObj = fromDateStr(date);

    await prisma.$transaction(async (tx) => {
      if (prevSnap === null) {
        await tx.rosterEntry.deleteMany({
          where: {
            rosterId: rosterRow.id,
            employeeId,
            date: dateObj,
          },
        });
      } else {
        await tx.rosterEntry.upsert({
          where: {
            rosterId_employeeId_date: {
              rosterId: rosterRow.id,
              employeeId,
              date: dateObj,
            },
          },
          create: {
            rosterId: rosterRow.id,
            employeeId,
            date: dateObj,
            status: prevSnap.status,
            locked: prevSnap.locked,
            source: prevSnap.source,
          },
          update: {
            status: prevSnap.status,
            locked: prevSnap.locked,
            source: prevSnap.source,
          },
        });
      }

      if (revertedToDraft) {
        await tx.roster.update({
          where: { id: rosterRow.id },
          data: { status: "DRAFT", publishedAt: null },
        });
      }

      await tx.changeLog.create({
        data: {
          rosterId: rosterRow.id,
          action: "CELL_UNDONE",
          details: JSON.parse(
            JSON.stringify({
              month,
              undoneLogId: targetLog.id,
              employeeId,
              date,
              restored: prevSnap,
              revertedToDraft,
            })
          ),
        },
      });
    });

    revalidatePath("/app/roster");
    return ok({
      ...delta,
      employeeId,
      date,
      revertedToDraft,
    });
  } catch (err) {
    return handleActionError(err, "Failed to undo last edit");
  }
}
