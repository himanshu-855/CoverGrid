"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assignmentToggleSchema } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function setAssignmentAction(input: {
  employeeId: string;
  processId: string;
  role: "PRIMARY" | "BACKUP" | null;
}): Promise<ActionResult> {
  const parsed = assignmentToggleSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid assignment input");
  }

  try {
    const { employeeId, processId, role } = parsed.data;
    if (role === null) {
      await prisma.assignment.deleteMany({
        where: { employeeId, processId },
      });
    } else {
      await prisma.assignment.upsert({
        where: {
          employeeId_processId: { employeeId, processId },
        },
        create: { employeeId, processId, role },
        update: { role },
      });
    }

    revalidatePath("/app/assignments");
    revalidatePath("/app/brands");
    revalidatePath("/app/team/employees");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update assignment");
  }
}
