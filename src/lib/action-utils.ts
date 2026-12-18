import { Prisma } from "@prisma/client";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function fail(error: string): ActionResult<never> {
  return { ok: false, error };
}

export function handleActionError(err: unknown, fallback: string): ActionResult<never> {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return fail("A record with this unique value already exists.");
    }
    if (err.code === "P2003") {
      return fail(
        "Cannot delete or modify this record because other records depend on it."
      );
    }
    if (err.code === "P2025") {
      return fail("Record not found.");
    }
  }
  if (err instanceof Error && err.message) {
    return fail(err.message);
  }
  return fail(fallback);
}
