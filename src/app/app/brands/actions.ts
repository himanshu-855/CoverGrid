"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { brandSchema, idSchema, processSchema, type DayOverrideInput } from "@/lib/schemas";
import { fail, handleActionError, ok, type ActionResult } from "@/lib/action-utils";

export async function createBrandAction(input: {
  name: string;
  podId: string;
  active: boolean;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = brandSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid brand input");
  }

  try {
    const brand = await prisma.brand.create({
      data: {
        name: parsed.data.name,
        podId: parsed.data.podId,
        active: parsed.data.active,
      },
      select: { id: true },
    });
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    revalidatePath("/app/team/pods");
    return ok(brand);
  } catch (err) {
    return handleActionError(err, "Failed to create brand");
  }
}

export async function updateBrandAction(
  id: string,
  input: { name: string; podId: string; active: boolean }
): Promise<ActionResult> {
  const parsed = brandSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid brand input");
  }

  try {
    await prisma.brand.update({
      where: { id },
      data: {
        name: parsed.data.name,
        podId: parsed.data.podId,
        active: parsed.data.active,
      },
    });
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    revalidatePath("/app/team/pods");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update brand");
  }
}

export async function deleteBrandAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid brand ID");
  try {
    const brand = await prisma.brand.findUnique({
      where: { id },
      include: { _count: { select: { processes: true } } },
    });
    if (!brand) return fail("Brand not found.");

    if (brand._count.processes > 0) {
      return fail(
        `Cannot delete brand "${brand.name}" because it has ${brand._count.processes} process(es). Delete those processes first.`
      );
    }

    await prisma.brand.delete({ where: { id } });
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    revalidatePath("/app/team/pods");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete brand");
  }
}

export async function createProcessAction(input: {
  brandId: string;
  type: "CS" | "ACC" | "RETENTION" | "NDR" | "OTHER";
  name: string | null;
  calendarType: "ALL_365" | "EXCEPT_HOLIDAYS" | "EXCEPT_SUN_AND_HOLIDAYS";
  minCoverage: number;
  dayOverrides: DayOverrideInput[];
}): Promise<ActionResult<{ id: string }>> {
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid process input");
  }

  try {
    const normalizedName = parsed.data.name?.trim() || null;
    const duplicate = await prisma.process.findFirst({
      where: {
        brandId: parsed.data.brandId,
        type: parsed.data.type,
        name: normalizedName,
      },
      select: { id: true },
    });
    if (duplicate) {
      return fail(
        `This brand already has a ${parsed.data.type} process${
          normalizedName ? ` named "${normalizedName}"` : ""
        }.`
      );
    }

    const proc = await prisma.process.create({
      data: {
        brandId: parsed.data.brandId,
        type: parsed.data.type,
        name: normalizedName,
        calendarType: parsed.data.calendarType,
        minCoverage: parsed.data.minCoverage,
        dayOverrides: parsed.data.dayOverrides,
      },
      select: { id: true },
    });

    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(proc);
  } catch (err) {
    return handleActionError(err, "Failed to create process");
  }
}

export async function updateProcessAction(
  id: string,
  input: {
    brandId: string;
    type: "CS" | "ACC" | "RETENTION" | "NDR" | "OTHER";
    name: string | null;
    calendarType: "ALL_365" | "EXCEPT_HOLIDAYS" | "EXCEPT_SUN_AND_HOLIDAYS";
    minCoverage: number;
    dayOverrides: DayOverrideInput[];
  }
): Promise<ActionResult> {
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid process input");
  }

  try {
    const normalizedName = parsed.data.name?.trim() || null;
    const duplicate = await prisma.process.findFirst({
      where: {
        brandId: parsed.data.brandId,
        type: parsed.data.type,
        name: normalizedName,
        NOT: { id },
      },
      select: { id: true },
    });
    if (duplicate) {
      return fail(
        `This brand already has a ${parsed.data.type} process${
          normalizedName ? ` named "${normalizedName}"` : ""
        }.`
      );
    }

    await prisma.process.update({
      where: { id },
      data: {
        brandId: parsed.data.brandId,
        type: parsed.data.type,
        name: normalizedName,
        calendarType: parsed.data.calendarType,
        minCoverage: parsed.data.minCoverage,
        dayOverrides: parsed.data.dayOverrides,
      },
    });

    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to update process");
  }
}

export async function deleteProcessAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Invalid process ID");
  try {
    const proc = await prisma.process.findUnique({
      where: { id },
      include: {
        brand: { select: { name: true } },
        _count: { select: { assignments: true } },
      },
    });
    if (!proc) return fail("Process not found.");

    if (proc._count.assignments > 0) {
      return fail(
        `Cannot delete ${proc.brand.name} ${proc.type} because it has ${proc._count.assignments} employee assignment(s). Unassign them first.`
      );
    }

    await prisma.process.delete({ where: { id } });
    revalidatePath("/app/brands");
    revalidatePath("/app/assignments");
    return ok(undefined);
  } catch (err) {
    return handleActionError(err, "Failed to delete process");
  }
}
