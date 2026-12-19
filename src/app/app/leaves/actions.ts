"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { fromDateStr } from "@/lib/dates";
import { idSchema, leaveSchema, leaveStatusEnum } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function createLeaveAction(input: {
  employeeId: string;
  date: string;
  type: "PLANNED" | "COMP_OFF";
  status: "PENDING" | "APPROVED" | "REJECTED";
  note: string | null;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = leaveSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid leave input");
  }

  try {
    const dateObj = fromDateStr(parsed.data.date);
    const duplicate = await prisma.leave.findUnique({
      where: {
        employeeId_date: {
          employeeId: parsed.data.employeeId,
          date: dateObj,
        },
      },
      select: { id: true },
    });
    if (duplicate) {
      return fail(
        `This employee already has a leave recorded on ${parsed.data.date}.`
      );
    }

    const leave = await prisma.leave.create({
      data: {
        employeeId: parsed.data.employeeId,
        date: dateObj,
        type: parsed.data.type,
        status: parsed.data.status,
        note: parsed.data.note || null,
      },
      select: { id: true },
    });
    revalidatePath("/app/leaves");
    revalidatePath("/app/team/employees");
    return ok(leave);
  } catch (err) {
    return handleActionError(err, "Failed to create leave");
  }
}

export async function updateLeaveAction(
  id: string,
  input: {
    employeeId: string;
    date: string;
    type: "PLANNED" | "COMP_OFF";
    status: "PENDING" | "APPROVED" | "REJECTED";
    note: string | null;
  }
): Promise<ActionResult> {
  const parsed = leaveSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid leave input");
  }

  try {
    const dateObj = fromDateStr(parsed.data.date);
    const duplicate = await prisma.leave.findFirst({
      where: {
        employeeId: parsed.data.employeeId,
        date: dateObj,
        NOT: { id },
      },
      select: { id: true },
    });
    if (duplicate) {
      return fail(
        `This employee already has a leave recorded on ${parsed.data.date}.`
      );
    }

    await prisma.leave.update({
      where: { id },
      data: {
        employeeId: parsed.data.employeeId,
        date: dateObj,
        type: parsed.data.type,
        status: parsed.data.status,
        note: parsed.data.note || null,
      },
    });
    revalidatePath("/app/leaves");
    revalidatePath("/app/team/employees");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update leave");
  }
}

export async function updateLeaveStatusAction(
  id: string,
  status: "PENDING" | "APPROVED" | "REJECTED"
): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid leave ID");
  const parsed = leaveStatusEnum.safeParse(status);
  if (!parsed.success) {
    return fail("Invalid leave status");
  }

  try {
    await prisma.leave.update({
      where: { id },
      data: { status: parsed.data },
    });
    revalidatePath("/app/leaves");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update leave status");
  }
}

export async function deleteLeaveAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid leave ID");
  try {
    await prisma.leave.delete({ where: { id } });
    revalidatePath("/app/leaves");
    revalidatePath("/app/team/employees");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete leave");
  }
}
