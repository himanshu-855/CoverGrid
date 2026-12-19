"use client";

import { Fragment, useMemo, useState } from "react";
import { Grid3X3 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { setAssignmentAction } from "./actions";

type Role = "PRIMARY" | "BACKUP";

interface PodOption {
  id: string;
  name: string;
}

interface EmployeeRow {
  id: string;
  name: string;
  podId: string;
  podName: string;
}

interface ProcessCol {
  id: string;
  brandId: string;
  type: string;
  name: string | null;
  minCoverage: number;
  assignments: Array<{ employeeId: string; role: Role }>;
}

interface BrandGroup {
  id: string;
  name: string;
  podId: string;
  processes: ProcessCol[];
}

function nextRole(current: Role | null): Role | null {
  if (current === null) return "PRIMARY";
  if (current === "PRIMARY") return "BACKUP";
  return null;
}

export function AssignmentsClient({
  pods,
  employees,
  brands,
}: {
  pods: PodOption[];
  employees: EmployeeRow[];
  brands: BrandGroup[];
}) {
  const [podFilter, setPodFilter] = useState<string>("__all__");
  const [brandFilter, setBrandFilter] = useState<string>("__all__");

  // Map key `${employeeId}:${processId}` -> Role
  const [assignmentMap, setAssignmentMap] = useState<Record<string, Role>>(
    () => {
      const map: Record<string, Role> = {};
      for (const brand of brands) {
        for (const proc of brand.processes) {
          for (const a of proc.assignments) {
            map[`${a.employeeId}:${proc.id}`] = a.role;
          }
        }
      }
      return map;
    }
  );

  // Pending cells map `${employeeId}:${processId}` -> true
  const [pendingCells, setPendingCells] = useState<Record<string, boolean>>({});
  const [hoveredProcessId, setHoveredProcessId] = useState<string | null>(null);

  const visibleEmployees = useMemo(() => {
    return employees.filter(
      (emp) => podFilter === "__all__" || emp.podId === podFilter
    );
  }, [employees, podFilter]);

  const visibleBrands = useMemo(() => {
    return brands.filter((brand) => {
      if (podFilter !== "__all__" && brand.podId !== podFilter) return false;
      if (brandFilter !== "__all__" && brand.id !== brandFilter) return false;
      return brand.processes.length > 0;
    });
  }, [brands, podFilter, brandFilter]);

  // Count total assignees per process across ALL active employees (not just filtered rows)
  const assigneeCountsByProcess = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const brand of brands) {
      for (const proc of brand.processes) {
        counts[proc.id] = 0;
      }
    }
    for (const key of Object.keys(assignmentMap)) {
      const [, processId] = key.split(":");
      if (processId && counts[processId] !== undefined) {
        counts[processId] += 1;
      }
    }
    return counts;
  }, [brands, assignmentMap]);

  async function handleCellClick(employeeId: string, processId: string) {
    const cellKey = `${employeeId}:${processId}`;
    if (pendingCells[cellKey]) return;

    const prevRole = assignmentMap[cellKey] ?? null;
    const targetRole = nextRole(prevRole);

    // Optimistic update + pending state
    setPendingCells((prev) => ({ ...prev, [cellKey]: true }));
    setAssignmentMap((prev) => {
      const next = { ...prev };
      if (targetRole === null) {
        delete next[cellKey];
      } else {
        next[cellKey] = targetRole;
      }
      return next;
    });

    const res = await setAssignmentAction({
      employeeId,
      processId,
      role: targetRole,
    });

    setPendingCells((prev) => {
      const next = { ...prev };
      delete next[cellKey];
      return next;
    });

    if (!res.ok) {
      // Revert optimistic update on failure
      setAssignmentMap((prev) => {
        const next = { ...prev };
        if (prevRole === null) {
          delete next[cellKey];
        } else {
          next[cellKey] = prevRole;
        }
        return next;
      });
      toast.error(res.error);
    }
  }

  const podLabel =
    podFilter === "__all__"
      ? "All Pods"
      : pods.find((p) => p.id === podFilter)?.name ?? "All Pods";

  const brandOptions = brands.filter(
    (b) => podFilter === "__all__" || b.podId === podFilter
  );
  const brandLabel =
    brandFilter === "__all__"
      ? "All Brands"
      : brands.find((b) => b.id === brandFilter)?.name ?? "All Brands";

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operations"
        title="Assignments"
        description="Click any cell to cycle Unassigned → PRIMARY → BACKUP → Unassigned."
      />

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 rounded-[4px] border border-border bg-card px-3 py-2 text-xs">
        <span className="font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Legend
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary px-2 py-0.5 font-medium text-primary-foreground">
          PRIMARY
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#14532d]/20 bg-[#85fc83] px-2 py-0.5 font-medium text-[#14532d]">
          BACKUP
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border bg-background px-2 py-0.5 text-muted-foreground">
          — Unassigned
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#c1121f]/40 bg-[#c1121f]/10 px-2 py-0.5 font-medium text-[#c1121f]">
          0 assignees (Gap)
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2 py-0.5 font-medium text-[#92400e]">
          Below minCoverage (At risk)
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-52">
          <Select
            value={podFilter}
            onValueChange={(val) => {
              setPodFilter(val ?? "__all__");
              setBrandFilter("__all__");
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{podLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Pods</SelectItem>
              {pods.map((pod) => (
                <SelectItem key={pod.id} value={pod.id}>
                  {pod.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-56">
          <Select
            value={brandFilter}
            onValueChange={(val) => setBrandFilter(val ?? "__all__")}
          >
            <SelectTrigger className="w-full">
              <SelectValue>{brandLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Brands</SelectItem>
              {brandOptions.map((brand) => (
                <SelectItem key={brand.id} value={brand.id}>
                  {brand.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {(podFilter !== "__all__" || brandFilter !== "__all__") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPodFilter("__all__");
              setBrandFilter("__all__");
            }}
          >
            Reset filters
          </Button>
        )}
      </div>

      {visibleEmployees.length === 0 || visibleBrands.length === 0 ? (
        <EmptyState
          icon={Grid3X3}
          message="No employees or processes match the current filters."
        />
      ) : (
      <div
        data-lenis-prevent
        className="max-h-[calc(100vh-16rem)] overflow-auto rounded-[4px] border border-border bg-card"
      >
        <table className="w-max min-w-full border-collapse text-sm">
          <thead className="sticky top-0 z-20 bg-card">
            {/* Row 1: Brand group headers */}
            <tr>
              <th
                rowSpan={2}
                className="sticky left-0 z-30 min-w-48 border-r border-b bg-muted px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.08em]"
              >
                Employee
              </th>
              {visibleBrands.map((brand) => (
                <th
                  key={brand.id}
                  colSpan={brand.processes.length}
                  className="border-r border-b bg-muted px-3 py-1.5 text-center font-semibold"
                >
                  {brand.name}
                </th>
              ))}
            </tr>
            {/* Row 2: Process headers */}
            <tr>
              {visibleBrands.map((brand) =>
                brand.processes.map((proc) => {
                  const count = assigneeCountsByProcess[proc.id] ?? 0;
                  const isZero = count === 0;
                  const isUnder = count > 0 && count < proc.minCoverage;
                  const isHoveredCol = hoveredProcessId === proc.id;

                  return (
                    <th
                      key={proc.id}
                      onMouseEnter={() => setHoveredProcessId(proc.id)}
                      onMouseLeave={() => setHoveredProcessId(null)}
                      className={cn(
                        "min-w-28 border-r border-b px-2 py-1.5 text-center text-xs font-medium",
                        isZero && "bg-[#c1121f]/12 text-[#c1121f]",
                        isUnder && "bg-[#f59e0b]/15 text-[#92400e]",
                        !isZero && !isUnder && (isHoveredCol ? "bg-muted" : "bg-card")
                      )}
                    >
                      <div>
                        {proc.type}
                        {proc.name ? ` (${proc.name})` : ""}
                      </div>
                      <div className="text-[11px] font-normal opacity-80">
                        {count}/{proc.minCoverage} min
                      </div>
                    </th>
                  );
                })
              )}
            </tr>
          </thead>
          <tbody>
            {visibleEmployees.map((emp) => (
              <tr key={emp.id} className="group hover:bg-muted/40">
                <td className="sticky left-0 z-10 border-r border-b bg-card px-3 py-2 group-hover:bg-muted/60">
                  <div className="font-medium">{emp.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {emp.podName}
                  </div>
                </td>
                {visibleBrands.map((brand) => (
                  <Fragment key={brand.id}>
                    {brand.processes.map((proc) => {
                      const cellKey = `${emp.id}:${proc.id}`;
                      const role = assignmentMap[cellKey] ?? null;
                      const isPending = Boolean(pendingCells[cellKey]);
                      const isHoveredCol = hoveredProcessId === proc.id;

                      return (
                        <td
                          key={proc.id}
                          onMouseEnter={() => setHoveredProcessId(proc.id)}
                          onMouseLeave={() => setHoveredProcessId(null)}
                          className={cn(
                            "border-r border-b p-1 text-center",
                            isHoveredCol && "bg-muted/40"
                          )}
                        >
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleCellClick(emp.id, proc.id)}
                            className={cn(
                              "h-8 w-full rounded-[4px] px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1",
                              isPending && "opacity-50",
                              role === "PRIMARY" &&
                                "bg-primary text-primary-foreground",
                              role === "BACKUP" &&
                                "border border-[#14532d]/20 bg-[#85fc83] text-[#14532d]",
                              role === null &&
                                "text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {isPending
                              ? "..."
                              : role === "PRIMARY"
                                ? "PRIMARY"
                                : role === "BACKUP"
                                  ? "BACKUP"
                                  : "—"}
                          </button>
                        </td>
                      );
                    })}
                  </Fragment>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
