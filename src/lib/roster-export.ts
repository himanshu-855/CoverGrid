import ExcelJS from "exceljs";
import type {
  Conflict,
  EngineAssignment,
  EngineEmployee,
  EngineProcess,
  ProcessCoverage,
  Roster,
  RosterCellStatus,
} from "@/lib/engine";
import { explainConflict, type ExplainConflictContext } from "./explain-conflict";

const STATUS_LETTER: Record<RosterCellStatus, string> = {
  WORK: "W",
  WEEKLY_OFF: "O",
  LEAVE: "L",
  COMP_OFF: "C",
  HOLIDAY: "H",
};

const FORMULA_PREFIX_RE = /^[=+\-@]/;

/**
 * Prevent spreadsheet formula injection by prefixing strings starting with `=`, `+`, `-`, or `@` with `'`.
 */
export function escapeSpreadsheetCell(value: string): string {
  if (FORMULA_PREFIX_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

function escapeCsvField(value: string | number): string {
  const str = typeof value === "number" ? String(value) : escapeSpreadsheetCell(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface RosterExportInput {
  month: string;
  status: string;
  dates: string[];
  pods: Array<{ id: string; name: string }>;
  brands: Array<{ id: string; name: string }>;
  employees: EngineEmployee[];
  processes: EngineProcess[];
  assignments: EngineAssignment[];
  roster: Roster;
  conflicts: Conflict[];
  coverage: ProcessCoverage[];
}

export interface RosterExportTables {
  month: string;
  status: string;
  gridHeaders: string[];
  gridRows: string[][];
  conflictHeaders: string[];
  conflictRows: string[][];
  coverageHeaders: string[];
  coverageRows: Array<[string, string, number, number, string]>;
}

export function buildRosterExportTables(
  input: RosterExportInput
): RosterExportTables {
  const podNameById = new Map(input.pods.map((p) => [p.id, p.name]));
  const brandNameById = new Map(input.brands.map((b) => [b.id, b.name]));
  const procById = new Map(input.processes.map((p) => [p.id, p]));
  const employeeNameById = new Map(input.employees.map((e) => [e.id, e.name]));

  const processLabelById = new Map<string, string>();
  for (const p of input.processes) {
    const bName = brandNameById.get(p.brandId) ?? "Unknown";
    processLabelById.set(
      p.id,
      `${bName} ${p.type}${p.name ? ` (${p.name})` : ""}`
    );
  }

  const explainCtx: ExplainConflictContext = {
    brandNameById,
    processLabelById,
    employeeNameById,
  };

  // Map employeeId -> distinct brand names served
  const brandsByEmpId = new Map<string, Set<string>>();
  for (const a of input.assignments) {
    const proc = procById.get(a.processId);
    if (!proc) continue;
    const bName = brandNameById.get(proc.brandId);
    if (!bName) continue;
    const set = brandsByEmpId.get(a.employeeId) ?? new Set<string>();
    set.add(bName);
    brandsByEmpId.set(a.employeeId, set);
  }

  const activeEmployees = input.employees.filter((e) => e.active);
  const gridHeaders = ["Employee", "Pod", "Brand(s)", ...input.dates];
  const gridRows = activeEmployees.map((emp) => {
    const podName = podNameById.get(emp.podId) ?? "";
    const brandList = [...(brandsByEmpId.get(emp.id) ?? [])]
      .sort()
      .join(", ");
    const dayCells = input.dates.map((d) => {
      const st = input.roster[emp.id]?.[d]?.status;
      return st ? STATUS_LETTER[st] : "";
    });
    return [emp.name, podName, brandList, ...dayCells];
  });

  const conflictHeaders = [
    "Severity",
    "Type",
    "Cause",
    "Date",
    "Brand",
    "Process",
    "Employees",
    "Message",
    "Suggestion",
  ];
  const conflictRows = input.conflicts.map((c) => {
    const proc = c.processId ? procById.get(c.processId) : undefined;
    const bId = c.brandId ?? proc?.brandId;
    const brandName = bId ? brandNameById.get(bId) ?? "" : "";
    const procLabel = c.processId
      ? processLabelById.get(c.processId) ?? c.processId
      : "";
    const emps = c.employeeIds
      .map((id) => employeeNameById.get(id) ?? id)
      .join(", ");

    return [
      c.severity,
      c.type,
      c.cause ?? "",
      c.date,
      brandName,
      procLabel,
      emps,
      explainConflict(c, explainCtx),
      c.suggestion ?? "",
    ];
  });

  const coverageHeaders = ["Process", "Date", "Demand", "Supply", "Status"];
  const coverageRows: Array<[string, string, number, number, string]> =
    input.coverage.map((cov) => [
      processLabelById.get(cov.processId) ?? cov.processId,
      cov.date,
      cov.demand,
      cov.supply,
      cov.status,
    ]);

  return {
    month: input.month,
    status: input.status,
    gridHeaders,
    gridRows,
    conflictHeaders,
    conflictRows,
    coverageHeaders,
    coverageRows,
  };
}

/**
 * Build CSV string for the Grid sheet only, with metadata header row and formula-injection escaping.
 */
export function buildRosterCsv(tables: RosterExportTables): string {
  const lines: string[] = [];
  lines.push(
    ["Month", tables.month, "Status", tables.status]
      .map(escapeCsvField)
      .join(",")
  );
  lines.push(tables.gridHeaders.map(escapeCsvField).join(","));
  for (const row of tables.gridRows) {
    lines.push(row.map(escapeCsvField).join(","));
  }
  return lines.join("\r\n");
}

/**
 * Build an Excel (.xlsx) workbook buffer with Grid, Conflicts, and Coverage sheets.
 */
export async function buildRosterXlsxBuffer(
  tables: RosterExportTables
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CoverGrid";

  const sanitizeRow = (row: Array<string | number>) =>
    row.map((cell) =>
      typeof cell === "string" ? escapeSpreadsheetCell(cell) : cell
    );

  // Sheet 1: Grid
  const gridSheet = wb.addWorksheet("Grid");
  gridSheet.addRow(sanitizeRow(["Month", tables.month, "Status", tables.status]));
  gridSheet.addRow(sanitizeRow(tables.gridHeaders));
  for (const row of tables.gridRows) {
    gridSheet.addRow(sanitizeRow(row));
  }

  // Sheet 2: Conflicts
  const conflictSheet = wb.addWorksheet("Conflicts");
  conflictSheet.addRow(sanitizeRow(tables.conflictHeaders));
  for (const row of tables.conflictRows) {
    conflictSheet.addRow(sanitizeRow(row));
  }

  // Sheet 3: Coverage
  const coverageSheet = wb.addWorksheet("Coverage");
  coverageSheet.addRow(sanitizeRow(tables.coverageHeaders));
  for (const row of tables.coverageRows) {
    coverageSheet.addRow(sanitizeRow(row));
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
