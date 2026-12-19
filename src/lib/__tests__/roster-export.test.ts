import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  computeCoverage,
  generateRoster,
  getMonthDates,
  validateRoster,
  type Conflict,
  type EngineData,
} from "@/lib/engine";
import { explainConflict } from "@/lib/explain-conflict";
import {
  buildRosterCsv,
  buildRosterExportTables,
  buildRosterXlsxBuffer,
  escapeSpreadsheetCell,
} from "@/lib/roster-export";

describe("explainConflict", () => {
  const ctx = {
    brandNameById: new Map([["b1", "GlowVeda"]]),
    processLabelById: new Map([["p1", "GlowVeda CS"]]),
    employeeNameById: new Map([["e1", "Aarav Sharma"]]),
  };

  it("produces deterministic plain-English explanation mentioning brand, process, date, and person", () => {
    const conflict: Conflict = {
      id: "c1",
      type: "NO_AVAILABLE_ASSIGNEE",
      severity: "MANDATORY",
      date: "2026-12-06",
      processId: "p1",
      brandId: "b1",
      employeeIds: ["e1"],
      cause: "SOLE_OWNER_OFF",
      message: "raw",
      suggestion: "Assign a backup or accept the gap.",
    };

    const text1 = explainConflict(conflict, ctx);
    const text2 = explainConflict(conflict, ctx);

    expect(text1).toBe(text2);
    expect(text1).toContain("GlowVeda CS");
    expect(text1).toContain("Sunday 6 Dec");
    expect(text1).toContain("Aarav Sharma");
    expect(text1).toContain("weekly off");
  });

  it("handles every conflict type and missing lookup names without throwing", () => {
    const allTypes = [
      "NO_AVAILABLE_ASSIGNEE",
      "COVERAGE_BELOW_MIN",
      "INSUFFICIENT_STAFFING",
      "CROSS_BRAND_GAP",
      "NO_WEEKLY_OFF",
      "MAX_CONSECUTIVE_EXCEEDED",
      "WORK_ON_LEAVE",
      "DOUBLE_BOOKED",
      "MISSING_CELL",
      "OFF_ON_NON_PREFERRED_DAY",
      "UNFAIR_SUNDAY_DISTRIBUTION",
      "UNKNOWN_CUSTOM_TYPE",
    ];

    const emptyCtx = {
      brandNameById: new Map<string, string>(),
      processLabelById: new Map<string, string>(),
      employeeNameById: new Map<string, string>(),
    };

    for (const type of allTypes) {
      const c: Conflict = {
        id: `id-${type}`,
        type,
        severity: "MANDATORY",
        date: "2026-12-10",
        processId: "missing-proc",
        brandId: "missing-brand",
        employeeIds: ["missing-emp"],
        message: "fallback message",
      };
      const out = explainConflict(c, emptyCtx);
      expect(typeof out).toBe("string");
      expect(out.length).toBeGreaterThan(10);
    }
  });
});

describe("roster-export (CSV & Excel .xlsx)", () => {
  it("matches employees x days, validateRoster conflict count, and processes x days coverage count", async () => {
    const data: EngineData = {
      employees: [
        {
          id: "e1",
          name: "=Aarav",
          podId: "pod1",
          isPodLead: true,
          preferredOffDays: [0],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
        {
          id: "e2",
          name: "+Priya",
          podId: "pod1",
          isPodLead: false,
          preferredOffDays: [6],
          maxConsecutiveWorkDays: 6,
          active: true,
        },
      ],
      processes: [
        {
          id: "p1",
          brandId: "b1",
          type: "CS",
          name: null,
          calendarType: "ALL_365",
          minCoverage: 1,
          dayOverrides: [],
        },
        {
          id: "p2",
          brandId: "b1",
          type: "ACC",
          name: null,
          calendarType: "EXCEPT_HOLIDAYS",
          minCoverage: 1,
          dayOverrides: [],
        },
      ],
      assignments: [
        { employeeId: "e1", processId: "p1", role: "PRIMARY" },
        { employeeId: "e2", processId: "p2", role: "PRIMARY" },
      ],
      leaves: [],
      holidays: new Set(["2026-12-25"]),
    };

    const dates = getMonthDates("2026-12");
    const { roster } = generateRoster("2026-12", data);
    const conflicts = validateRoster("2026-12", roster, data);
    const coverage = computeCoverage(roster, data, "2026-12");

    const tables = buildRosterExportTables({
      month: "2026-12",
      status: "DRAFT",
      dates,
      pods: [{ id: "pod1", name: "Alpha Pod" }],
      brands: [{ id: "b1", name: "GlowVeda" }],
      employees: data.employees,
      processes: data.processes,
      assignments: data.assignments,
      roster,
      conflicts,
      coverage,
    });

    // Grid dimensions: 3 metadata columns + 31 days = 34 columns; 2 employee rows
    expect(tables.gridHeaders).toHaveLength(3 + dates.length);
    expect(tables.gridRows).toHaveLength(data.employees.length);

    // CSV checks: 2 header rows (Month/Status + gridHeaders) + 2 employee rows = 4 lines, formula escaped
    const csv = buildRosterCsv(tables);
    const csvLines = csv.split("\r\n");
    expect(csvLines).toHaveLength(2 + data.employees.length);
    expect(csvLines[0]).toContain("2026-12");
    expect(csvLines[0]).toContain("DRAFT");
    expect(csvLines[2].startsWith("'=Aarav")).toBe(true);
    expect(csvLines[3].startsWith("'+Priya")).toBe(true);

    // Excel workbook checks
    const buffer = await buildRosterXlsxBuffer(tables);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    const gridSheet = wb.getWorksheet("Grid")!;
    const conflictsSheet = wb.getWorksheet("Conflicts")!;
    const coverageSheet = wb.getWorksheet("Coverage")!;

    expect(gridSheet.rowCount).toBe(2 + data.employees.length);
    expect(gridSheet.getRow(3).getCell(1).value).toBe("'=Aarav");
    expect(conflictsSheet.rowCount).toBe(1 + conflicts.length);
    expect(coverageSheet.rowCount).toBe(
      1 + data.processes.length * dates.length
    );
  });

  it("escapes =, +, -, @ prefixes in escapeSpreadsheetCell", () => {
    expect(escapeSpreadsheetCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeSpreadsheetCell("+cmd")).toBe("'+cmd");
    expect(escapeSpreadsheetCell("-1+1")).toBe("'-1+1");
    expect(escapeSpreadsheetCell("@user")).toBe("'@user");
    expect(escapeSpreadsheetCell("Normal Name")).toBe("Normal Name");
  });
});
