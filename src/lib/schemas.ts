import { z } from "zod";
import { fromDateStr } from "@/lib/dates";

export const idSchema = z.string().trim().min(1, "ID is required");

export const dateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((val) => {
    try {
      fromDateStr(val);
      return true;
    } catch {
      return false;
    }
  }, "Invalid calendar date");

export const weekdaySchema = z
  .number()
  .int()
  .min(0, "Weekday must be between 0 (Sun) and 6 (Sat)")
  .max(6, "Weekday must be between 0 (Sun) and 6 (Sat)");

export const dayOverrideSchema = z
  .object({
    weekday: weekdaySchema.optional(),
    date: dateStrSchema.optional(),
    minCoverage: z.number().int().min(1, "minCoverage must be at least 1"),
  })
  .refine(
    (item) =>
      (item.weekday !== undefined) !== (item.date !== undefined),
    "Each override must specify either a weekday (0-6) OR a date (YYYY-MM-DD), not both"
  );

export type DayOverrideInput = z.infer<typeof dayOverrideSchema>;

export const podSchema = z.object({
  name: z.string().trim().min(1, "Pod name is required").max(80),
  leadId: z.string().cuid().nullable().optional(),
});

export const employeeSchema = z.object({
  name: z.string().trim().min(1, "Employee name is required").max(100),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .nullable()
    .optional()
    .or(z.literal("")),
  podId: z.string().min(1, "Pod is required"),
  preferredOffDays: z.array(weekdaySchema).max(7),
  maxConsecutiveWorkDays: z
    .number()
    .int()
    .min(1, "Must be at least 1")
    .max(31, "Must be 31 or less"),
  active: z.boolean(),
});

export const brandSchema = z.object({
  name: z.string().trim().min(1, "Brand name is required").max(100),
  podId: z.string().min(1, "Pod is required"),
  active: z.boolean(),
});

export const processTypeEnum = z.enum([
  "CS",
  "ACC",
  "RETENTION",
  "NDR",
  "OTHER",
]);

export const calendarTypeEnum = z.enum([
  "ALL_365",
  "EXCEPT_HOLIDAYS",
  "EXCEPT_SUN_AND_HOLIDAYS",
]);

export const processSchema = z.object({
  brandId: z.string().min(1, "Brand is required"),
  type: processTypeEnum,
  name: z.string().trim().max(80).nullable().optional(),
  calendarType: calendarTypeEnum,
  minCoverage: z.number().int().min(1, "minCoverage must be at least 1"),
  dayOverrides: z.array(dayOverrideSchema),
});

export const assignmentToggleSchema = z.object({
  employeeId: z.string().min(1),
  processId: z.string().min(1),
  role: z.enum(["PRIMARY", "BACKUP"]).nullable(),
});

export const holidaySchema = z.object({
  date: dateStrSchema,
  name: z.string().trim().min(1, "Holiday name is required").max(100),
});

export const leaveTypeEnum = z.enum(["PLANNED", "COMP_OFF"]);
export const leaveStatusEnum = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const leaveSchema = z.object({
  employeeId: z.string().min(1, "Employee is required"),
  date: dateStrSchema,
  type: leaveTypeEnum,
  status: leaveStatusEnum,
  note: z.string().trim().max(250).nullable().optional(),
});
