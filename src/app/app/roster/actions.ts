"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromDateStr, toDateStr } from "@/lib/dates";
import { loadRosterEngineContext } from "@/lib/queries";
import {
  generateRoster,
  getMonthDates,
  suggestResolutions,
  validateDelta,
  validateRoster,
  type Conflict,
  type Roster,
  type RosterCell,
  type RosterCellStatus,
  type Suggestion,
  type TemporaryCoverEntry,
} from "@/lib/engine";
import { dateStrSchema, leaveTypeEnum } from "@/lib/schemas";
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
    const existingRoster = await prisma.roster.findUnique({
      where: { month: parsed.data },
      include: {
        entries: {
          where: {
            OR: [{ locked: true }, { source: "MANUAL" }],
          },
        },
        temporaryCovers: true,
      },
    });

    const ctx = await loadRosterEngineContext(existingRoster?.id);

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

    const droppedTempCoverIds = (existingRoster?.temporaryCovers ?? [])
      .filter((tc) => !preservedKeys.has(`${tc.employeeId}:${toDateStr(tc.date)}`))
      .map((tc) => tc.id);

    const engineDataForGen = {
      ...ctx.engineData,
      temporaryCover: (ctx.engineData.temporaryCover ?? []).filter((tc) =>
        preservedKeys.has(`${tc.employeeId}:${tc.date}`)
      ),
    };

    const generated = generateRoster(parsed.data, engineDataForGen, {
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

      if (droppedTempCoverIds.length > 0) {
        await tx.temporaryCover.deleteMany({
          where: { id: { in: droppedTempCoverIds } },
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
            droppedTemporaryCovers: droppedTempCoverIds.length,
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
    const rosterRow = await prisma.roster.findUnique({
      where: { month: parsed.data },
      include: { entries: true },
    });

    if (!rosterRow) {
      return fail("No roster exists for this month. Generate one first.");
    }

    const ctx = await loadRosterEngineContext(rosterRow.id);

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
    const rosterRow = await prisma.roster.findUnique({
      where: { month },
      include: { entries: true },
    });

    if (!rosterRow) return fail("No roster exists for this month.");

    const ctx = await loadRosterEngineContext(rosterRow.id);

    const recentLogs = await prisma.changeLog.findMany({
      where: {
        rosterId: rosterRow.id,
        action: { in: ["CELL_UPDATED", "SUGGESTION_APPLIED", "CELL_UNDONE"] },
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
      } else if (
        (log.action === "CELL_UPDATED" || log.action === "SUGGESTION_APPLIED") &&
        !undoneIds.has(log.id)
      ) {
        targetLog = log;
        break;
      }
    }

    if (!targetLog) {
      return fail("No manual edit or applied suggestion available to undo.");
    }

    const currentRoster = entriesToRosterMap(rosterRow.entries);
    const revertedToDraft = rosterRow.status === "PUBLISHED";

    if (targetLog.action === "SUGGESTION_APPLIED") {
      const details = targetLog.details as unknown as {
        changes: Array<{
          employeeId: string;
          date: string;
          before: CellSnapshot | null;
          after: CellSnapshot;
        }>;
        temporaryAssignment?: TemporaryCoverEntry;
      };

      for (const ch of details.changes) {
        const liveCell = currentRoster[ch.employeeId]?.[ch.date] ?? null;
        const liveSnap: CellSnapshot | null = liveCell
          ? {
              status: liveCell.status,
              locked: liveCell.locked,
              source: liveCell.source,
            }
          : null;
        if (!cellsMatch(liveSnap, ch.after)) {
          return fail(
            "Cannot undo: one or more cells from this suggestion have changed since it was applied."
          );
        }
      }

      const afterUndoRoster: Roster = structuredClone(currentRoster);
      for (const ch of details.changes) {
        if (ch.before === null) {
          delete afterUndoRoster[ch.employeeId]?.[ch.date];
        } else {
          if (!afterUndoRoster[ch.employeeId]) afterUndoRoster[ch.employeeId] = {};
          afterUndoRoster[ch.employeeId][ch.date] = {
            employeeId: ch.employeeId,
            date: ch.date,
            status: ch.before.status,
            locked: ch.before.locked,
            source: ch.before.source,
          };
        }
      }

      const delta = validateDelta(
        month,
        currentRoster,
        afterUndoRoster,
        ctx.engineData
      );

      await prisma.$transaction(async (tx) => {
        for (const ch of details.changes) {
          const dObj = fromDateStr(ch.date);
          if (ch.before === null) {
            await tx.rosterEntry.deleteMany({
              where: {
                rosterId: rosterRow.id,
                employeeId: ch.employeeId,
                date: dObj,
              },
            });
          } else {
            await tx.rosterEntry.upsert({
              where: {
                rosterId_employeeId_date: {
                  rosterId: rosterRow.id,
                  employeeId: ch.employeeId,
                  date: dObj,
                },
              },
              create: {
                rosterId: rosterRow.id,
                employeeId: ch.employeeId,
                date: dObj,
                status: ch.before.status,
                locked: ch.before.locked,
                source: ch.before.source,
              },
              update: {
                status: ch.before.status,
                locked: ch.before.locked,
                source: ch.before.source,
              },
            });
          }
        }

        if (details.temporaryAssignment) {
          await tx.temporaryCover.deleteMany({
            where: {
              rosterId: rosterRow.id,
              employeeId: details.temporaryAssignment.employeeId,
              processId: details.temporaryAssignment.processId,
              date: fromDateStr(details.temporaryAssignment.date),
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
                employeeId:
                  details.changes[0]?.employeeId ??
                  details.temporaryAssignment?.employeeId ??
                  "",
                date:
                  details.changes[0]?.date ??
                  details.temporaryAssignment?.date ??
                  "",
                removedTemporaryCover: Boolean(details.temporaryAssignment),
                revertedToDraft,
              })
            ),
          },
        });
      });

      revalidatePath("/app/roster");
      return ok({
        ...delta,
        employeeId:
          details.changes[0]?.employeeId ??
          details.temporaryAssignment?.employeeId ??
          "",
        date:
          details.changes[0]?.date ??
          details.temporaryAssignment?.date ??
          "",
        revertedToDraft,
      });
    }

    const details = targetLog.details as unknown as {
      employeeId: string;
      date: string;
      before: CellSnapshot | null;
      after: CellSnapshot;
    };
    const { employeeId, date, before: prevSnap, after: afterSnap } = details;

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

export interface GapWithSuggestions {
  conflict: Conflict;
  suggestions: Suggestion[];
}

export async function getSuggestionsForConflictAction(
  month: string,
  conflict: Conflict
): Promise<ActionResult<Suggestion[]>> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");

  try {
    const rosterRow = await prisma.roster.findUnique({
      where: { month },
      include: { entries: true },
    });
    if (!rosterRow) return fail("No roster exists for this month.");

    const ctx = await loadRosterEngineContext(rosterRow.id);
    const roster = entriesToRosterMap(rosterRow.entries);
    const suggestions = suggestResolutions(
      month,
      roster,
      ctx.engineData,
      conflict
    );
    return ok(suggestions);
  } catch (err) {
    return handleActionError(err, "Failed to compute suggestions");
  }
}

export async function addLeaveAndSuggestAction(
  month: string,
  input: {
    employeeId: string;
    startDate: string;
    endDate: string;
    type: "PLANNED" | "COMP_OFF";
  }
): Promise<
  ActionResult<{
    addedDates: string[];
    newGaps: GapWithSuggestions[];
    revertedToDraft: boolean;
  }>
> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");
  if (!dateStrSchema.safeParse(input.startDate).success) {
    return fail("Invalid start date");
  }
  if (!dateStrSchema.safeParse(input.endDate).success) {
    return fail("Invalid end date");
  }
  if (!leaveTypeEnum.safeParse(input.type).success) {
    return fail("Invalid leave type");
  }
  if (input.startDate > input.endDate) {
    return fail("Start date must be on or before end date.");
  }

  const monthDates = getMonthDates(month);
  const targetDates = monthDates.filter(
    (d) => d >= input.startDate && d <= input.endDate
  );
  if (targetDates.length === 0) {
    return fail(`Selected dates must fall within ${month}.`);
  }
  if (
    !input.startDate.startsWith(month) ||
    !input.endDate.startsWith(month)
  ) {
    return fail(`Leave range must stay within ${month}.`);
  }

  try {
    const rosterRow = await prisma.roster.findUnique({
      where: { month },
      include: { entries: true },
    });
    if (!rosterRow) {
      return fail("No roster exists for this month. Generate one first.");
    }

    const ctx = await loadRosterEngineContext(rosterRow.id);
    const emp = ctx.engineData.employees.find((e) => e.id === input.employeeId);
    if (!emp) return fail("Employee not found.");
    if (!emp.active) {
      return fail("Cannot add leave for an inactive employee.");
    }

    const existingLeaves = await prisma.leave.findMany({
      where: {
        employeeId: input.employeeId,
        date: { in: targetDates.map(fromDateStr) },
      },
    });
    if (existingLeaves.length > 0) {
      return fail(
        `${emp.name} already has a leave on ${toDateStr(existingLeaves[0].date)}.`
      );
    }

    const beforeRoster = entriesToRosterMap(rosterRow.entries);
    const afterRoster: Roster = structuredClone(beforeRoster);
    const cellStatus: RosterCellStatus =
      input.type === "COMP_OFF" ? "COMP_OFF" : "LEAVE";

    for (const d of targetDates) {
      if (!afterRoster[input.employeeId]) afterRoster[input.employeeId] = {};
      afterRoster[input.employeeId][d] = {
        employeeId: input.employeeId,
        date: d,
        status: cellStatus,
        locked: false,
        source: "MANUAL",
      };
    }

    const afterData = {
      ...ctx.engineData,
      leaves: [
        ...ctx.engineData.leaves,
        ...targetDates.map((d) => ({
          employeeId: input.employeeId,
          date: d,
          type: input.type,
        })),
      ],
    };

    const beforeConflicts = validateRoster(month, beforeRoster, ctx.engineData);
    const afterConflicts = validateRoster(month, afterRoster, afterData);
    const beforeIds = new Set(beforeConflicts.map((c) => c.id));

    const newMandatoryGaps = afterConflicts.filter(
      (c) =>
        !beforeIds.has(c.id) &&
        c.severity === "MANDATORY" &&
        Boolean(c.processId)
    );

    const newGaps: GapWithSuggestions[] = newMandatoryGaps.map((conflict) => ({
      conflict,
      suggestions: suggestResolutions(month, afterRoster, afterData, conflict),
    }));

    const revertedToDraft = rosterRow.status === "PUBLISHED";

    await prisma.$transaction(async (tx) => {
      await tx.leave.createMany({
        data: targetDates.map((d) => ({
          employeeId: input.employeeId,
          date: fromDateStr(d),
          type: input.type,
          status: "APPROVED",
          note: "Added after roster generation",
        })),
      });

      for (const d of targetDates) {
        const dObj = fromDateStr(d);
        await tx.rosterEntry.upsert({
          where: {
            rosterId_employeeId_date: {
              rosterId: rosterRow.id,
              employeeId: input.employeeId,
              date: dObj,
            },
          },
          create: {
            rosterId: rosterRow.id,
            employeeId: input.employeeId,
            date: dObj,
            status: cellStatus,
            locked: false,
            source: "MANUAL",
          },
          update: {
            status: cellStatus,
            locked: false,
            source: "MANUAL",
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
          action: "LEAVE_ADDED_AFTER_GEN",
          details: JSON.parse(
            JSON.stringify({
              month,
              employeeId: input.employeeId,
              employeeName: emp.name,
              dates: targetDates,
              type: input.type,
              newGapCount: newGaps.length,
              revertedToDraft,
            })
          ),
        },
      });
    });

    revalidatePath("/app/roster");
    revalidatePath("/app/leaves");
    return ok({
      addedDates: targetDates,
      newGaps,
      revertedToDraft,
    });
  } catch (err) {
    return handleActionError(err, "Failed to add leave");
  }
}

export async function applySuggestionAction(
  month: string,
  conflict: Conflict,
  suggestionId: string
): Promise<ActionResult<{ revertedToDraft: boolean; title: string }>> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");

  try {
    const rosterRow = await prisma.roster.findUnique({
      where: { month },
      include: { entries: true },
    });
    if (!rosterRow) return fail("No roster exists for this month.");

    const ctx = await loadRosterEngineContext(rosterRow.id);
    const currentRoster = entriesToRosterMap(rosterRow.entries);

    // Re-compute suggestions on the server so we never trust client payloads
    const freshSuggestions = suggestResolutions(
      month,
      currentRoster,
      ctx.engineData,
      conflict
    );
    const suggestion = freshSuggestions.find(
      (s) => s.id === suggestionId && s.applicable
    );
    if (!suggestion) {
      return fail(
        "This suggestion is no longer applicable to the current roster."
      );
    }

    const loggedChanges: Array<{
      employeeId: string;
      date: string;
      before: CellSnapshot | null;
      after: CellSnapshot;
    }> = [];

    for (const ch of suggestion.changes) {
      const liveCell = currentRoster[ch.employeeId]?.[ch.date] ?? null;
      const beforeSnap: CellSnapshot | null = liveCell
        ? {
            status: liveCell.status,
            locked: liveCell.locked,
            source: liveCell.source,
          }
        : null;
      const afterSnap: CellSnapshot = {
        status: ch.to,
        locked: liveCell?.locked ?? false,
        source: "MANUAL",
      };
      loggedChanges.push({
        employeeId: ch.employeeId,
        date: ch.date,
        before: beforeSnap,
        after: afterSnap,
      });
    }

    const revertedToDraft = rosterRow.status === "PUBLISHED";

    await prisma.$transaction(async (tx) => {
      for (const ch of loggedChanges) {
        const dObj = fromDateStr(ch.date);
        await tx.rosterEntry.upsert({
          where: {
            rosterId_employeeId_date: {
              rosterId: rosterRow.id,
              employeeId: ch.employeeId,
              date: dObj,
            },
          },
          create: {
            rosterId: rosterRow.id,
            employeeId: ch.employeeId,
            date: dObj,
            status: ch.after.status,
            locked: ch.after.locked,
            source: "MANUAL",
          },
          update: {
            status: ch.after.status,
            locked: ch.after.locked,
            source: "MANUAL",
          },
        });
      }

      if (suggestion.temporaryAssignment) {
        const ta = suggestion.temporaryAssignment;
        const dObj = fromDateStr(ta.date);
        await tx.temporaryCover.upsert({
          where: {
            rosterId_employeeId_processId_date: {
              rosterId: rosterRow.id,
              employeeId: ta.employeeId,
              processId: ta.processId,
              date: dObj,
            },
          },
          create: {
            rosterId: rosterRow.id,
            employeeId: ta.employeeId,
            processId: ta.processId,
            date: dObj,
          },
          update: {},
        });
      }

      if (suggestion.adjustedRequirement) {
        const adj = suggestion.adjustedRequirement;
        const proc = await tx.process.findUniqueOrThrow({
          where: { id: adj.processId },
        });
        const existingOverrides = Array.isArray(proc.dayOverrides)
          ? (proc.dayOverrides as Array<{
              weekday?: number;
              date?: string;
              minCoverage: number;
            }>)
          : [];
        const nextOverrides = [
          ...existingOverrides.filter((ov) => ov.date !== adj.date),
          { date: adj.date, minCoverage: adj.minCoverage },
        ];
        await tx.process.update({
          where: { id: adj.processId },
          data: {
            minCoverage: Math.min(proc.minCoverage, adj.minCoverage),
            dayOverrides: nextOverrides,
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
          action: "SUGGESTION_APPLIED",
          details: JSON.parse(
            JSON.stringify({
              month,
              conflictId: conflict.id,
              suggestionId: suggestion.id,
              kind: suggestion.kind,
              title: suggestion.title,
              changes: loggedChanges,
              temporaryAssignment: suggestion.temporaryAssignment ?? null,
              adjustedRequirement: suggestion.adjustedRequirement ?? null,
              revertedToDraft,
            })
          ),
        },
      });
    });

    revalidatePath("/app/roster");
    return ok({ revertedToDraft, title: suggestion.title });
  } catch (err) {
    return handleActionError(err, "Failed to apply suggestion");
  }
}

export async function runDemoScenarioAction(
  month: string,
  scenario: "sole_owner" | "three_person"
): Promise<
  ActionResult<{
    employeeName: string;
    date: string;
    newGaps: GapWithSuggestions[];
  }>
> {
  if (!monthSchema.safeParse(month).success) return fail("Invalid month");

  try {
    const brandName = scenario === "sole_owner" ? "GlowVeda" : "VelvetPaws";
    const brand = await prisma.brand.findUnique({
      where: { name: brandName },
      include: {
        processes: {
          include: {
            assignments: {
              include: { employee: true },
            },
          },
        },
      },
    });

    if (!brand) {
      return fail(
        `Seed data missing: brand "${brandName}" not found. Run db:seed first.`
      );
    }

    const csProc =
      brand.processes.find((p) => p.type === "CS") ?? brand.processes[0];
    if (!csProc || csProc.assignments.length === 0) {
      return fail(
        `Seed data missing: no assigned employee found on ${brandName}.`
      );
    }

    const primaryAssign =
      csProc.assignments.find((a) => a.role === "PRIMARY") ??
      csProc.assignments[0];
    const targetEmp = primaryAssign.employee;

    const rosterRow = await prisma.roster.findUnique({
      where: { month },
      include: { entries: true },
    });
    if (!rosterRow) {
      return fail("No roster exists for this month. Click Generate first.");
    }

    const roster = entriesToRosterMap(rosterRow.entries);
    const monthDates = getMonthDates(month);
    const existingLeaves = await prisma.leave.findMany({
      where: { employeeId: targetEmp.id },
    });
    const leaveDates = new Set(existingLeaves.map((l) => toDateStr(l.date)));

    const workingDate = monthDates.find(
      (d) => roster[targetEmp.id]?.[d]?.status === "WORK" && !leaveDates.has(d)
    );
    if (!workingDate) {
      return fail(
        `No available WORK day without leave found for ${targetEmp.name} in ${month}.`
      );
    }

    const res = await addLeaveAndSuggestAction(month, {
      employeeId: targetEmp.id,
      startDate: workingDate,
      endDate: workingDate,
      type: "PLANNED",
    });
    if (!res.ok) return res;

    return ok({
      employeeName: targetEmp.name,
      date: workingDate,
      newGaps: res.data.newGaps,
    });
  } catch (err) {
    return handleActionError(err, "Failed to run demo scenario");
  }
}
