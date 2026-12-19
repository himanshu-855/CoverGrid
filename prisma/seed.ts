import { CalendarType, Prisma, PrismaClient, ProcessType } from "@prisma/client";
import { fromDateStr, weekdayOf } from "../src/lib/dates";
import {
  BRANDS,
  EMPLOYEES,
  HOLIDAYS,
  LEAVES,
  PODS,
  type PodKey,
} from "../src/lib/seed-fixture";

const rawUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";
const sep = rawUrl.includes("?") ? "&" : "?";
const seedUrl = rawUrl.includes("connect_timeout=")
  ? rawUrl
  : `${rawUrl}${sep}connect_timeout=30&pool_timeout=30`;

const prisma = new PrismaClient({
  datasourceUrl: seedUrl,
});

// ---------------------------------------------------------------------------
// Seed Data Definitions (100% deterministic, no Math.random)
// ---------------------------------------------------------------------------

// Seed data definitions live in src/lib/seed-fixture.ts so both prisma/seed.ts
// and in-memory unit/e2e tests share a single deterministic source of truth.

// ---------------------------------------------------------------------------
// Seed Execution
// ---------------------------------------------------------------------------

async function clearDatabase() {
  // Delete in dependency order respecting onDelete: Restrict
  await prisma.rosterEntry.deleteMany();
  await prisma.roster.deleteMany();
  await prisma.changeLog.deleteMany();
  await prisma.leave.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.process.deleteMany();
  await prisma.brand.deleteMany();

  // Break Pod.leadId -> Employee circular FK before deleting employees
  await prisma.pod.updateMany({ data: { leadId: null } });
  await prisma.employee.deleteMany();
  await prisma.pod.deleteMany();
  await prisma.holiday.deleteMany();
}

function isProcessOpenOnDate(
  calendarType: CalendarType,
  dateStr: string,
  holidayDates: Set<string>
): boolean {
  if (calendarType === "ALL_365") return true;
  if (calendarType === "EXCEPT_HOLIDAYS") return !holidayDates.has(dateStr);
  // EXCEPT_SUN_AND_HOLIDAYS
  return weekdayOf(dateStr) !== 0 && !holidayDates.has(dateStr);
}

function requiredCoverageForDate(
  minCoverage: number,
  dayOverrides: Array<{ weekday?: number; date?: string; minCoverage: number }>,
  dateStr: string
): number {
  const exact = dayOverrides.find((o) => o.date === dateStr);
  if (exact) return exact.minCoverage;
  const wd = weekdayOf(dateStr);
  const byWeekday = dayOverrides.find((o) => o.weekday === wd);
  if (byWeekday) return byWeekday.minCoverage;
  return minCoverage;
}

async function main() {
  console.log("Clearing existing data...");
  await clearDatabase();

  // 1. Create pods without leadId (batch)
  const createdPods = await prisma.pod.createManyAndReturn({
    data: PODS.map((pod) => ({ name: pod.name })),
  });
  const podIdByKey = new Map<PodKey, string>();
  for (const pod of PODS) {
    const match = createdPods.find((p) => p.name === pod.name)!;
    podIdByKey.set(pod.key, match.id);
  }

  // 2. Create employees (batch)
  const createdEmployees = await prisma.employee.createManyAndReturn({
    data: EMPLOYEES.map((emp) => {
      const podId = podIdByKey.get(emp.podKey);
      if (!podId) throw new Error(`Missing podId for ${emp.podKey}`);
      return {
        name: emp.name,
        email: emp.email,
        podId,
        isPodLead: emp.isPodLead,
        preferredOffDays: emp.preferredOffDays,
        maxConsecutiveWorkDays: emp.maxConsecutiveWorkDays,
        active: true,
      };
    }),
  });
  const employeeIdByEmail = new Map<string, string>();
  for (const emp of createdEmployees) {
    if (emp.email) employeeIdByEmail.set(emp.email, emp.id);
  }

  // 3. Link Pod.leadId to each pod's lead employee
  for (const pod of PODS) {
    await prisma.pod.update({
      where: { id: podIdByKey.get(pod.key)! },
      data: { leadId: employeeIdByEmail.get(pod.leadEmail)! },
    });
  }

  // 4. Create brands (batch)
  const createdBrands = await prisma.brand.createManyAndReturn({
    data: BRANDS.map((brand) => ({
      name: brand.name,
      podId: podIdByKey.get(brand.podKey)!,
      active: true,
    })),
  });
  const brandIdByName = new Map(createdBrands.map((b) => [b.name, b.id]));

  // 5. Create processes (batch)
  const processRows = BRANDS.flatMap((brand) =>
    brand.processes.map((proc) => ({
      brandId: brandIdByName.get(brand.name)!,
      type: proc.type,
      name: proc.name ?? null,
      calendarType: proc.calendarType,
      minCoverage: proc.minCoverage,
      dayOverrides: proc.dayOverrides as unknown as Prisma.InputJsonValue,
    }))
  );
  const createdProcesses = await prisma.process.createManyAndReturn({
    data: processRows,
  });
  const processIdByKey = new Map<string, string>();
  for (const p of createdProcesses) {
    processIdByKey.set(`${p.brandId}:${p.type}:${p.name ?? ""}`, p.id);
  }

  // 6. Create assignments (batch)
  const assignmentRows = BRANDS.flatMap((brand) => {
    const brandId = brandIdByName.get(brand.name)!;
    return brand.processes.flatMap((proc) => {
      const processId = processIdByKey.get(
        `${brandId}:${proc.type}:${proc.name ?? ""}`
      )!;
      return proc.assignments.map((assign) => {
        const employeeId = employeeIdByEmail.get(assign.email);
        if (!employeeId) throw new Error(`Missing employee for ${assign.email}`);
        return {
          employeeId,
          processId,
          role: assign.role,
        };
      });
    });
  });
  await prisma.assignment.createMany({ data: assignmentRows });

  // 7. Create holidays (batch)
  await prisma.holiday.createMany({
    data: HOLIDAYS.map((h) => ({
      date: fromDateStr(h.date),
      name: h.name,
    })),
  });

  // 8. Create leaves (batch)
  await prisma.leave.createMany({
    data: LEAVES.map((l) => ({
      employeeId: employeeIdByEmail.get(l.email)!,
      date: fromDateStr(l.date),
      type: l.type,
      status: l.status,
      note: l.note,
    })),
  });

  // ---------------------------------------------------------------------------
  // Verification Output
  // ---------------------------------------------------------------------------
  const podCount = await prisma.pod.count();
  const employeeCount = await prisma.employee.count();
  const brandCount = await prisma.brand.count();
  const processCount = await prisma.process.count();
  const assignmentCount = await prisma.assignment.count();
  const holidayCount = await prisma.holiday.count();
  const leaveCount = await prisma.leave.count();

  const brandsWithAssignments = await prisma.brand.findMany({
    include: {
      processes: {
        include: {
          assignments: true,
        },
      },
    },
  });

  const singleResourceBrands = brandsWithAssignments.filter((b) => {
    const empIds = new Set(
      b.processes.flatMap((p) => p.assignments.map((a) => a.employeeId))
    );
    return empIds.size === 1;
  });

  console.log("\n=== Seed Table Counts ===");
  console.log(`Pods:        ${podCount}`);
  console.log(`Employees:   ${employeeCount}`);
  console.log(`Brands:      ${brandCount}`);
  console.log(`Processes:   ${processCount}`);
  console.log(`Assignments: ${assignmentCount}`);
  console.log(`Holidays:    ${holidayCount}`);
  console.log(`Leaves:      ${leaveCount}`);
  console.log(
    `Single-resource brands: ${singleResourceBrands.length} / ${brandCount}`
  );

  // Verify the 3 deliberate conflict scenarios directly from DB state
  const holidayDates = new Set(HOLIDAYS.map((h) => h.date));
  const checkScenario = async (
    label: string,
    brandName: string,
    processType: ProcessType,
    dateStr: string
  ) => {
    const proc = await prisma.process.findFirstOrThrow({
      where: { brand: { name: brandName }, type: processType },
      include: {
        brand: true,
        assignments: {
          include: {
            employee: {
              include: {
                leaves: {
                  where: { date: fromDateStr(dateStr), status: "APPROVED" },
                },
              },
            },
          },
        },
      },
    });
    const open = isProcessOpenOnDate(proc.calendarType, dateStr, holidayDates);
    const overrides = proc.dayOverrides as Array<{
      weekday?: number;
      date?: string;
      minCoverage: number;
    }>;
    const required = open
      ? requiredCoverageForDate(proc.minCoverage, overrides, dateStr)
      : 0;
    const availableEmps = proc.assignments.filter(
      (a) => a.employee.active && a.employee.leaves.length === 0
    );
    console.log(
      `${label}: date=${dateStr} process=${proc.brand.name} ${proc.type} open=${open} available=${availableEmps.length} (${availableEmps.map((a) => `${a.employee.name}[${a.role}]`).join(", ") || "none"}) vs required=${required}`
    );
  };

  console.log("\n=== Conflict Scenario Verification ===");
  await checkScenario("Scenario (a)", "GlowVeda", "CS", "2026-12-28");
  await checkScenario("Scenario (b)", "VelvetPaws", "CS", "2027-01-19");
  await checkScenario("Scenario (c)", "KetoKraft", "CS", "2026-12-21");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
