import {
  computeCoverage,
  generateRoster,
  validateRoster,
  type EngineAssignment,
  type EngineData,
  type EngineEmployee,
  type EngineProcess,
} from "../src/lib/engine";
import { getRosterPageData } from "../src/lib/queries";
import { prisma } from "../src/lib/prisma";

function buildSyntheticScaleData(): EngineData {
  const employees: EngineEmployee[] = Array.from({ length: 100 }, (_, i) => ({
    id: `emp-${String(i).padStart(3, "0")}`,
    name: `Employee ${i + 1}`,
    podId: `pod-${i % 10}`,
    isPodLead: i % 10 === 0,
    preferredOffDays: [i % 7],
    maxConsecutiveWorkDays: i % 5 === 0 ? 5 : 6,
    active: true,
  }));

  // 70 brands, 2 processes per brand = 140 processes
  const processes: EngineProcess[] = [];
  for (let b = 0; b < 70; b++) {
    processes.push({
      id: `proc-${b}-cs`,
      brandId: `brand-${b}`,
      type: "CS",
      name: null,
      calendarType: b % 3 === 0 ? "ALL_365" : "EXCEPT_SUN_AND_HOLIDAYS",
      minCoverage: 1,
      dayOverrides: [],
    });
    processes.push({
      id: `proc-${b}-acc`,
      brandId: `brand-${b}`,
      type: "ACC",
      name: null,
      calendarType: b % 2 === 0 ? "EXCEPT_HOLIDAYS" : "EXCEPT_SUN_AND_HOLIDAYS",
      minCoverage: 1,
      dayOverrides: [],
    });
  }

  const assignments: EngineAssignment[] = processes.map((p, idx) => ({
    employeeId: employees[idx % employees.length].id,
    processId: p.id,
    role: "PRIMARY",
  }));

  return {
    employees,
    processes,
    assignments,
    leaves: [
      { employeeId: "emp-001", date: "2026-12-10", type: "PLANNED" },
      { employeeId: "emp-015", date: "2026-12-18", type: "COMP_OFF" },
    ],
    holidays: new Set(["2026-12-25"]),
  };
}

async function main() {
  // 1. In-memory synthetic 100-employee, 70-brand (140-process) engine timings
  const scaleData = buildSyntheticScaleData();

  const t0 = performance.now();
  const gen = generateRoster("2026-12", scaleData);
  const tGen = performance.now() - t0;

  const t1 = performance.now();
  const val = validateRoster("2026-12", gen.roster, scaleData);
  const tVal = performance.now() - t1;

  const t2 = performance.now();
  const cov = computeCoverage(gen.roster, scaleData, "2026-12");
  const tCov = performance.now() - t2;

  console.log("=== Synthetic Scale Benchmark (100 employees, 70 brands / 140 processes) ===");
  console.log(`generateRoster:  ${tGen.toFixed(1)} ms (workDays=${gen.stats.workDays}, gaps=${gen.stats.gapsRemaining})`);
  console.log(`validateRoster:  ${tVal.toFixed(1)} ms (conflicts=${val.length})`);
  console.log(`computeCoverage: ${tCov.toFixed(1)} ms (cells=${cov.length})`);

  // 2. Read-only /app/roster query + adapter + validation + JSON serialization timing on seeded DB
  const tPage0 = performance.now();
  const pageData = await getRosterPageData("2026-12");
  const tCold = performance.now() - tPage0;

  const tWarm0 = performance.now();
  await getRosterPageData("2026-12");
  const tWarm = performance.now() - tWarm0;

  const tSer0 = performance.now();
  const payloadBytes = Buffer.byteLength(JSON.stringify(pageData), "utf8");
  const tSer = performance.now() - tSer0;

  console.log("\n=== /app/roster Read-Only Page Load (DB Query + Engine + Serialization) ===");
  console.log(`getRosterPageData("2026-12") cold: ${tCold.toFixed(1)} ms`);
  console.log(`getRosterPageData("2026-12") warm: ${tWarm.toFixed(1)} ms (hasRoster=${Boolean(pageData.rosterRecord)}, employees=${pageData.employees.length}, processes=${pageData.processes.length})`);
  console.log(`JSON serialization:                ${tSer.toFixed(1)} ms (payload=${(payloadBytes / 1024).toFixed(1)} KB)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
