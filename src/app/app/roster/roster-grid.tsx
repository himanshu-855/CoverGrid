"use client";

import { memo, useEffect, useRef } from "react";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { weekdayOf } from "@/lib/dates";
import type {
  EngineEmployee,
  Roster,
  RosterCell,
  RosterCellStatus,
} from "@/lib/engine";

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

const STATUS_LETTER: Record<RosterCellStatus, string> = {
  WORK: "W",
  WEEKLY_OFF: "O",
  LEAVE: "L",
  COMP_OFF: "C",
  HOLIDAY: "H",
};

const STATUS_CLASSES: Record<RosterCellStatus, string> = {
  WORK: "bg-card text-foreground",
  WEEKLY_OFF: "bg-[#e5e7eb] text-[#374151]",
  LEAVE: "bg-[#dbeafe] text-[#1e3a8a]",
  COMP_OFF: "bg-[#46fbce] text-[#0f0003]",
  HOLIDAY: "bg-[#ede9fe] text-[#5b21b6]",
};

export interface HighlightTarget {
  employeeIds: string[];
  date?: string;
}

interface RosterRowProps {
  emp: EngineEmployee;
  podName: string;
  isPodLead: boolean;
  dates: string[];
  empCells: Record<string, RosterCell> | undefined;
  redCellKeys: Set<string>;
  amberCellKeys: Set<string>;
  approvedLeaveKeySet: Set<string>;
  highlightedEmployeeIds: Set<string>;
  highlightedDate?: string;
  onCellClick?: (emp: EngineEmployee, date: string, cell: RosterCell | null) => void;
}

const RosterRow = memo(function RosterRow({
  emp,
  podName,
  isPodLead,
  dates,
  empCells,
  redCellKeys,
  amberCellKeys,
  approvedLeaveKeySet,
  highlightedEmployeeIds,
  highlightedDate,
  onCellClick,
}: RosterRowProps) {
  const isRowHighlighted = highlightedEmployeeIds.has(emp.id);

  return (
    <tr
      data-emp-row={emp.id}
      className={cn(isRowHighlighted && "bg-[#fff0f4]")}
    >
      <td className="sticky left-0 z-10 min-w-48 border-r border-b bg-card px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <span className="font-medium">{emp.name}</span>
          {isPodLead && (
            <Badge
              variant="outline"
              className="border-primary/30 bg-primary/10 px-1.5 py-0 text-[10px] text-foreground"
            >
              Lead
            </Badge>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground">{podName}</div>
      </td>
      {dates.map((date) => {
        const cell = empCells?.[date];
        const status = cell?.status;
        const key = `${emp.id}:${date}`;
        const isRed = redCellKeys.has(key);
        const isAmber = !isRed && amberCellKeys.has(key);
        const isTarget = isRowHighlighted && highlightedDate === date;

        const isMissingLeaveRecord =
          (status === "LEAVE" || status === "COMP_OFF") &&
          !approvedLeaveKeySet.has(key);

        const tooltipParts = [emp.name, date, status ?? "MISSING"];
        if (cell?.source === "MANUAL") tooltipParts.push("Manual");
        if (cell?.locked) tooltipParts.push("Locked");
        if (isMissingLeaveRecord) tooltipParts.push("no leave record");
        if (isRed) tooltipParts.push("Mandatory conflict");
        else if (isAmber) tooltipParts.push("Tight coverage");

        return (
          <td
            key={date}
            data-cell-key={key}
            className="border-r border-b p-0"
          >
            <button
              type="button"
              disabled={!onCellClick}
              title={tooltipParts.join(" • ")}
              aria-label={tooltipParts.join(", ")}
              onClick={() => onCellClick?.(emp, date, cell ?? null)}
              className={cn(
                "relative flex h-8 w-full min-w-8 items-center justify-center text-xs font-medium select-none focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1",
                onCellClick && "cursor-pointer hover:brightness-95",
                status ? STATUS_CLASSES[status] : "bg-[#c1121f]/10 text-[#c1121f]",
                isRed && "ring-2 ring-inset ring-[#c1121f]",
                isTarget && "outline-2 outline-offset-[-2px] outline-primary"
              )}
            >
              <span>{status ? STATUS_LETTER[status] : "?"}</span>
              {cell?.locked && (
                <Lock
                  className="absolute top-0.5 right-0.5 h-2.5 w-2.5 opacity-70"
                  aria-label="Locked"
                />
              )}
              {isAmber && (
                <span
                  className="absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-full bg-[#d97706] ring-1 ring-[#92400e]"
                  aria-label="Tight coverage"
                />
              )}
            </button>
          </td>
        );
      })}
    </tr>
  );
});

export function RosterGrid({
  employees,
  podNameById,
  podLeadIds,
  dates,
  holidaysByDate,
  roster,
  redCellKeys,
  amberCellKeys,
  approvedLeaveKeySet,
  highlight,
  onCellClick,
}: {
  employees: EngineEmployee[];
  podNameById: Map<string, string>;
  podLeadIds?: Set<string>;
  dates: string[];
  holidaysByDate: Map<string, string>;
  roster: Roster;
  redCellKeys: Set<string>;
  amberCellKeys: Set<string>;
  approvedLeaveKeySet: Set<string>;
  highlight: HighlightTarget | null;
  onCellClick?: (emp: EngineEmployee, date: string, cell: RosterCell | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  const highlightedEmployeeIds = new Set(highlight?.employeeIds ?? []);
  const highlightedDate = highlight?.date;

  useEffect(() => {
    if (!highlight || highlight.employeeIds.length === 0) return;
    const container = containerRef.current;
    if (!container) return;

    const firstEmpId = highlight.employeeIds[0];
    const selector = highlight.date
      ? `[data-cell-key="${firstEmpId}:${highlight.date}"]`
      : `[data-emp-row="${firstEmpId}"]`;
    const target = container.querySelector(selector);
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ block: "center", inline: "center" });
    }
  }, [highlight]);

  return (
    <div
      ref={containerRef}
      data-lenis-prevent
      className="max-h-[calc(100vh-22rem)] overflow-auto rounded-[4px] border border-border bg-card"
    >
      <table className="w-max min-w-full border-collapse text-xs">
        <thead className="sticky top-0 z-20 bg-background shadow-xs">
          <tr>
            <th className="sticky left-0 z-30 min-w-48 border-r border-b bg-background px-3 py-2 text-left font-semibold">
              Employee ({employees.length})
            </th>
            {dates.map((date) => {
              const wd = weekdayOf(date);
              const holidayName = holidaysByDate.get(date);
              const isSunday = wd === 0;
              return (
                <th
                  key={date}
                  title={holidayName ? `${date} — ${holidayName}` : date}
                  className={cn(
                    "min-w-8 border-r border-b px-1 py-1 text-center font-medium",
                    holidayName && "bg-purple-100/70 text-purple-900",
                    !holidayName && isSunday && "bg-muted/60"
                  )}
                >
                  <div>{date.slice(8)}</div>
                  <div className="text-[10px] font-normal text-muted-foreground">
                    {WEEKDAY_LETTERS[wd]}
                    {holidayName ? "*" : ""}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {employees.length === 0 ? (
            <tr>
              <td
                colSpan={1 + dates.length}
                className="py-8 text-center text-muted-foreground"
              >
                No employees to display.
              </td>
            </tr>
          ) : (
            employees.map((emp) => (
              <RosterRow
                key={emp.id}
                emp={emp}
                podName={podNameById.get(emp.podId) ?? ""}
                isPodLead={Boolean(podLeadIds?.has(emp.id)) || emp.isPodLead}
                dates={dates}
                empCells={roster[emp.id]}
                redCellKeys={redCellKeys}
                amberCellKeys={amberCellKeys}
                approvedLeaveKeySet={approvedLeaveKeySet}
                highlightedEmployeeIds={highlightedEmployeeIds}
                highlightedDate={highlightedDate}
                onCellClick={onCellClick}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
