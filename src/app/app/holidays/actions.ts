"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/dates";
import { holidaySchema, idSchema } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function createHolidayAction(input: {
  date: string;
  name: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid holiday input");
  }

  try {
    const dateObj = fromDateStr(parsed.data.date);
    const existing = await prisma.holiday.findUnique({
      where: { date: dateObj },
      select: { id: true, name: true },
    });
    if (existing) {
      return fail(
        `A holiday ("${existing.name}") already exists on ${parsed.data.date}.`
      );
    }

    const holiday = await prisma.holiday.create({
      data: {
        date: dateObj,
        name: parsed.data.name,
      },
      select: { id: true },
    });
    revalidatePath("/app/holidays");
    return ok(holiday);
  } catch (err) {
    return handleActionError(err, "Failed to create holiday");
  }
}

export async function updateHolidayAction(
  id: string,
  input: { date: string; name: string }
): Promise<ActionResult> {
  const parsed = holidaySchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid holiday input");
  }

  try {
    const dateObj = fromDateStr(parsed.data.date);
    const existing = await prisma.holiday.findFirst({
      where: { date: dateObj, NOT: { id } },
      select: { id: true, name: true },
    });
    if (existing) {
      return fail(
        `A holiday ("${existing.name}") already exists on ${parsed.data.date}.`
      );
    }

    await prisma.holiday.update({
      where: { id },
      data: {
        date: dateObj,
        name: parsed.data.name,
      },
    });
    revalidatePath("/app/holidays");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update holiday");
  }
}

export async function deleteHolidayAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid holiday ID");
  try {
    await prisma.holiday.delete({ where: { id } });
    revalidatePath("/app/holidays");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete holiday");
  }
}
