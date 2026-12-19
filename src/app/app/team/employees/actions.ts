"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { employeeSchema, idSchema } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function createEmployeeAction(input: {
  name: string;
  email: string | null;
  podId: string;
  preferredOffDays: number[];
  maxConsecutiveWorkDays: number;
  active: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = employeeSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid employee input");
  }

  try {
    const emp = await prisma.employee.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email || null,
        podId: parsed.data.podId,
        preferredOffDays: Array.from(new Set(parsed.data.preferredOffDays)).sort(
          (a, b) => a - b
        ),
        maxConsecutiveWorkDays: parsed.data.maxConsecutiveWorkDays,
        active: parsed.data.active,
        isPodLead: false,
      },
      select: { id: true },
    });
    revalidatePath("/app/team/employees");
    revalidatePath("/app/team/pods");
    revalidatePath("/app/assignments");
    revalidatePath("/app/leaves");
    return ok(emp);
  } catch (err) {
    return handleActionError(err, "Failed to create employee");
  }
}

export async function updateEmployeeAction(
  id: string,
  input: {
    name: string;
    email: string | null;
    podId: string;
    preferredOffDays: number[];
    maxConsecutiveWorkDays: number;
    active: boolean;
  }
): Promise<ActionResult<{ clearedPodLead: boolean }>> {
  const parsed = employeeSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid employee input");
  }

  try {
    const existing = await prisma.employee.findUnique({
      where: { id },
      include: { leadingPod: { select: { id: true } } },
    });
    if (!existing) return fail("Employee not found.");

    const podChanged = existing.podId !== parsed.data.podId;
    const wasLeadOfOldPod = Boolean(existing.leadingPod);
    const clearedPodLead = podChanged && wasLeadOfOldPod;

    await prisma.$transaction(async (tx) => {
      if (clearedPodLead && existing.leadingPod) {
        await tx.pod.update({
          where: { id: existing.leadingPod.id },
          data: { leadId: null },
        });
      }

      await tx.employee.update({
        where: { id },
        data: {
          name: parsed.data.name,
          email: parsed.data.email || null,
          podId: parsed.data.podId,
          isPodLead: clearedPodLead ? false : existing.isPodLead,
          preferredOffDays: Array.from(
            new Set(parsed.data.preferredOffDays)
          ).sort((a, b) => a - b),
          maxConsecutiveWorkDays: parsed.data.maxConsecutiveWorkDays,
          active: parsed.data.active,
        },
      });
    });

    revalidatePath("/app/team/employees");
    revalidatePath("/app/team/pods");
    revalidatePath("/app/assignments");
    revalidatePath("/app/leaves");
    return ok({ clearedPodLead });
  } catch (err) {
    return handleActionError(err, "Failed to update employee");
  }
}

export async function toggleEmployeeActiveAction(
  id: string,
  active: boolean
): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success || typeof active !== "boolean") {
    return fail("Invalid employee status input");
  }
  try {
    await prisma.employee.update({
      where: { id },
      data: { active },
    });
    revalidatePath("/app/team/employees");
    revalidatePath("/app/team/pods");
    revalidatePath("/app/assignments");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update employee status");
  }
}

export async function deleteEmployeeAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid employee ID");
  try {
    const emp = await prisma.employee.findUnique({
      where: { id },
      include: {
        leadingPod: { select: { id: true, name: true } },
        _count: {
          select: {
            assignments: true,
            leaves: true,
            rosterEntries: true,
          },
        },
      },
    });
    if (!emp) return fail("Employee not found.");

    const blockers: string[] = [];
    if (emp._count.assignments > 0) {
      blockers.push(`${emp._count.assignments} process assignment(s)`);
    }
    if (emp._count.leaves > 0) {
      blockers.push(`${emp._count.leaves} leave record(s)`);
    }
    if (emp._count.rosterEntries > 0) {
      blockers.push(`${emp._count.rosterEntries} roster entry/entries`);
    }
    if (emp.leadingPod) {
      blockers.push(`pod lead of "${emp.leadingPod.name}"`);
    }

    if (blockers.length > 0) {
      return fail(
        `Cannot delete "${emp.name}" because they still have ${blockers.join(
          ", "
        )}. Remove those dependencies first or deactivate the employee instead.`
      );
    }

    await prisma.employee.delete({ where: { id } });
    revalidatePath("/app/team/employees");
    revalidatePath("/app/team/pods");
    revalidatePath("/app/assignments");
    revalidatePath("/app/leaves");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete employee");
  }
}
