"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromDateStr, toDateStr } from "@/lib/dates";
import { loadRosterEngineContext } from "@/lib/queries";
import {
  generateRoster,
  validateRoster,
  type Roster,
  type RosterCell,
} from "@/lib/engine";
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
