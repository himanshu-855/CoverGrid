import { NextRequest, NextResponse } from "next/server";
import { getRosterPageData } from "@/lib/queries";
import {
  buildRosterCsv,
  buildRosterExportTables,
  buildRosterXlsxBuffer,
} from "@/lib/roster-export";

const MONTH_RE = /^\d{4}-\d{2}$/;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month") ?? "";
  const format = (searchParams.get("format") ?? "").toLowerCase();

  if (!MONTH_RE.test(month)) {
    return NextResponse.json(
      { error: "Invalid month parameter. Expected YYYY-MM." },
      { status: 400 }
    );
  }
  const mm = Number(month.slice(5, 7));
  if (mm < 1 || mm > 12) {
    return NextResponse.json(
      { error: "Invalid month number in YYYY-MM." },
      { status: 400 }
    );
  }
  if (format !== "csv" && format !== "xlsx") {
    return NextResponse.json(
      { error: "Invalid format parameter. Expected 'csv' or 'xlsx'." },
      { status: 400 }
    );
  }

  const data = await getRosterPageData(month);
  if (!data.rosterRecord) {
    return NextResponse.json(
      { error: `No roster exists for ${month}. Generate a roster first.` },
      { status: 404 }
    );
  }

  const tables = buildRosterExportTables({
    month,
    status: data.rosterRecord.status,
    dates: data.dates,
    pods: data.pods,
    brands: data.brands,
    employees: data.employees,
    processes: data.processes,
    assignments: data.assignments,
    roster: data.roster,
    conflicts: data.conflicts,
    coverage: data.coverage,
  });

  if (format === "csv") {
    const csv = buildRosterCsv(tables);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="covergrid-roster-${month}.csv"`,
      },
    });
  }

  const buffer = await buildRosterXlsxBuffer(tables);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="covergrid-roster-${month}.xlsx"`,
    },
  });
}
