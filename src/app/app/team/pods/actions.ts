"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { idSchema, podSchema } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function createPodAction(input: {
  name: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = podSchema.safeParse({ name: input.name, leadId: null });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid pod input");
  }

  try {
    const pod = await prisma.pod.create({
      data: { name: parsed.data.name },
      select: { id: true },
    });
    revalidatePath("/app/team/pods");
    revalidatePath("/app/team/employees");
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(pod);
  } catch (err) {
    return handleActionError(err, "Failed to create pod");
  }
}

export async function updatePodAction(
  id: string,
  input: { name: string; leadId: string | null }
): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid pod ID");
  const parsed = podSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid pod input");
  }

  try {
    const existingPod = await prisma.pod.findUnique({
      where: { id },
      select: { id: true, leadId: true },
    });
    if (!existingPod) return fail("Pod not found.");

    const nextLeadId = parsed.data.leadId ?? null;
    if (nextLeadId) {
      const leadEmp = await prisma.employee.findUnique({
        where: { id: nextLeadId },
        select: { id: true, podId: true },
      });
      if (!leadEmp) return fail("Selected pod lead does not exist.");
      if (leadEmp.podId !== id) {
        return fail("Pod lead must belong to this pod.");
      }
    }

    await prisma.$transaction(async (tx) => {
      if (existingPod.leadId && existingPod.leadId !== nextLeadId) {
        await tx.employee.update({
          where: { id: existingPod.leadId },
          data: { isPodLead: false },
        });
      }
      if (nextLeadId) {
        await tx.employee.update({
          where: { id: nextLeadId },
          data: { isPodLead: true },
        });
      }
      await tx.pod.update({
        where: { id },
        data: {
          name: parsed.data.name,
          leadId: nextLeadId,
        },
      });
    });

    revalidatePath("/app/team/pods");
    revalidatePath("/app/team/employees");
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update pod");
  }
}

export async function deletePodAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid pod ID");
  try {
    const pod = await prisma.pod.findUnique({
      where: { id },
      include: {
        _count: { select: { employees: true, brands: true } },
      },
    });
    if (!pod) return fail("Pod not found.");

    const blockers: string[] = [];
    if (pod._count.employees > 0) {
      blockers.push(`${pod._count.employees} employee(s)`);
    }
    if (pod._count.brands > 0) {
      blockers.push(`${pod._count.brands} brand(s)`);
    }
    if (blockers.length > 0) {
      return fail(
        `Cannot delete pod "${pod.name}" because it still has ${blockers.join(
          " and "
        )}. Reassign or delete them first.`
      );
    }

    await prisma.pod.delete({ where: { id } });
    revalidatePath("/app/team/pods");
    revalidatePath("/app/team/employees");
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete pod");
  }
}
