import { weekdayOf } from "@/lib/dates";
import { computeCoverage } from "./compute-coverage";
import { getDemand } from "./get-demand";
import { getMonthDates } from "./month-dates";
import { validateDelta } from "./validate-delta";
import { validateRoster } from "./validate-roster";
import type {
  Conflict,
  EngineData,
  EngineEmployee,
  EngineProcess,
  Roster,
  Suggestion,
  SuggestionChange,
  SuggestionImpact,
  SuggestionKind,
  TemporaryCoverEntry,
} from "./types";

const KIND_ORDER: Record<SuggestionKind, number> = {
  BACKUP_COVER: 0,
  SWAP_WEEKLY_OFF: 1,
  COMP_OFF_SHIFT: 2,
  ADJUST_REQUIREMENT: 3,
  UNRESOLVABLE: 4,
};

function applyChangesToRoster(
  roster: Roster,
  changes: SuggestionChange[]
): Roster {
  const next: Roster = { ...roster };
  for (const ch of changes) {
    const empMap = { ...(next[ch.employeeId] ?? {}) };
    const prev = empMap[ch.date];
    empMap[ch.date] = {
      employeeId: ch.employeeId,
      date: ch.date,
      status: ch.to,
      locked: prev?.locked ?? false,
      source: "MANUAL",
    };
    next[ch.employeeId] = empMap;
  }
  return next;
}

function splitIntoWeeks(dates: string[]): string[][] {
  const weeks: string[][] = [];
  let current: string[] = [];
  for (const d of dates) {
    if (current.length > 0 && weekdayOf(d) === 1) {
      weeks.push(current);
      current = [];
    }
    current.push(d);
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}

function diffValidation(
  month: string,
  beforeRoster: Roster,
  beforeData: EngineData,
  afterRoster: Roster,
  afterData: EngineData
): SuggestionImpact {
  const before = validateRoster(month, beforeRoster, beforeData);
  const after = validateRoster(month, afterRoster, afterData);
  const bIds = new Set(before.map((c) => c.id));
  const aIds = new Set(after.map((c) => c.id));

  const resolved = before.filter((c) => !aIds.has(c.id)).length;
  const addedList = after.filter((c) => !bIds.has(c.id));
  const newMandatory = addedList.filter(
    (c) => c.severity === "MANDATORY"
  ).length;

  return {
    resolved,
    added: addedList.length,
    newMandatory,
  };
}

/**
 * Generate up to 5 ranked, deterministic resolution suggestions for a given `Conflict`.
 * Uses `validateDelta` / `validateRoster` to compute exact conflict impact.
 *
 * @example
 * const suggestions = suggestResolutions("2026-12", roster, engineData, conflict);
 */
export function suggestResolutions(
  month: string,
  roster: Roster,
  data: EngineData,
  conflict: Conflict,
  options: { limit?: number } = {}
): Suggestion[] {
  const limit = options.limit ?? 5;
  const monthDates = getMonthDates(month);
  const activeEmployees = data.employees.filter((e) => e.active);
  const empById = new Map(activeEmployees.map((e) => [e.id, e]));
  const procById = new Map(data.processes.map((p) => [p.id, p]));
  const coverage = computeCoverage(roster, data, month);
  const covByProcDate = new Map(
    coverage.map((c) => [`${c.processId}:${c.date}`, c])
  );

  const candidates: Array<Omit<Suggestion, "rank"> & { subPriority?: number }> =
    [];

  if (conflict.processId) {
    const proc = procById.get(conflict.processId);
    if (proc) {
      const regularAssignees = data.assignments.filter(
        (a) => a.processId === proc.id && empById.has(a.employeeId)
      );
      const regularIds = new Set(regularAssignees.map((a) => a.employeeId));
      const existingTempIds = new Set(
        (data.temporaryCover ?? [])
          .filter(
            (tc) => tc.processId === proc.id && tc.date === conflict.date
          )
          .map((tc) => tc.employeeId)
      );

      // Infer pod preference from regular assignees of this process
      const preferredPods = new Set(
        regularAssignees
          .map((a) => empById.get(a.employeeId)?.podId)
          .filter((p): p is string => Boolean(p))
      );

      // Precompute monthly work load & approved leaves for backup ranking
      const workLoadByEmp = new Map<string, number>();
      for (const emp of activeEmployees) {
        let load = 0;
        for (const d of monthDates) {
          if (roster[emp.id]?.[d]?.status === "WORK") load += 1;
        }
        workLoadByEmp.set(emp.id, load);
      }

      const leaveSet = new Set(
        data.leaves.map((l) => `${l.employeeId}:${l.date}`)
      );
      const procsByEmp = new Map<string, EngineProcess[]>();
      for (const emp of activeEmployees) procsByEmp.set(emp.id, []);
      for (const a of data.assignments) {
        const p = procById.get(a.processId);
        if (p && procsByEmp.has(a.employeeId)) {
          procsByEmp.get(a.employeeId)!.push(p);
        }
      }

      // a) BACKUP_COVER: unassigned active employees free on conflict.date without hurting own processes
      const backupPool: Array<{
        emp: EngineEmployee;
        samePod: boolean;
        load: number;
        changes: SuggestionChange[];
      }> = [];

      for (const emp of activeEmployees) {
        if (regularIds.has(emp.id) || existingTempIds.has(emp.id)) continue;
        if (leaveSet.has(`${emp.id}:${conflict.date}`)) continue;

        const cellStatus = roster[emp.id]?.[conflict.date]?.status;
        if (
          cellStatus === "LEAVE" ||
          cellStatus === "COMP_OFF" ||
          cellStatus === "HOLIDAY"
        ) {
          continue;
        }

        // Check if candidate's own open processes on conflict.date have slack (or are closed)
        const ownProcs = procsByEmp.get(emp.id) ?? [];
        const wouldHurtOwn = ownProcs.some((op) => {
          const cov = covByProcDate.get(`${op.id}:${conflict.date}`);
          if (!cov || cov.demand <= 0) return false;
          // If candidate is already WORK, they are counted in supply; moving them to cover shouldn't create a gap,
          // so require supply > demand if they are WORK on an incompatible/tight process, or slack > 0.
          if (cellStatus === "WORK") {
            return cov.supply <= cov.demand;
          }
          return false;
        });
        if (wouldHurtOwn) continue;

        if (cellStatus !== "WORK" && cellStatus !== "WEEKLY_OFF") continue;

        const changes: SuggestionChange[] =
          cellStatus === "WEEKLY_OFF"
            ? [
                {
                  employeeId: emp.id,
                  date: conflict.date,
                  from: "WEEKLY_OFF",
                  to: "WORK",
                },
              ]
            : [];

        backupPool.push({
          emp,
          samePod: preferredPods.has(emp.podId),
          load: workLoadByEmp.get(emp.id) ?? 0,
          changes,
        });
      }

      backupPool.sort((a, b) => {
        if (a.samePod !== b.samePod) return a.samePod ? -1 : 1;
        if (a.load !== b.load) return a.load - b.load;
        return a.emp.id.localeCompare(b.emp.id);
      });

      backupPool.forEach((cand, idx) => {
        if (idx >= 5) return;
        const tempAssign: TemporaryCoverEntry = {
          employeeId: cand.emp.id,
          processId: proc.id,
          date: conflict.date,
        };
        const candRoster = applyChangesToRoster(roster, cand.changes);
        const candData: EngineData = {
          ...data,
          temporaryCover: [...(data.temporaryCover ?? []), tempAssign],
        };
        const impact = diffValidation(
          month,
          roster,
          data,
          candRoster,
          candData
        );

        if (impact.resolved > 0 && impact.newMandatory === 0) {
          candidates.push({
            id: `BACKUP_COVER:${proc.id}:${conflict.date}:${cand.emp.id}`,
            kind: "BACKUP_COVER",
            title: `Assign ${cand.emp.name} as temporary cover`,
            explanation: `${cand.emp.name} (${
              cand.samePod ? "same pod" : "cross-pod"
            }, ${cand.load} work days) can cover ${proc.type} on ${
              conflict.date
            } without creating new gaps.`,
            changes: cand.changes,
            temporaryAssignment: tempAssign,
            impact,
            applicable: true,
            subPriority: idx,
          });
        }
      });

      // b) SWAP_WEEKLY_OFF: move an assignee's WEEKLY_OFF on conflict.date to another WORK day in same week
      const weeks = splitIntoWeeks(monthDates);
      const week = weeks.find((w) => w.includes(conflict.date)) ?? [];

      for (const assign of regularAssignees) {
        const emp = empById.get(assign.employeeId);
        if (!emp) continue;
        if (roster[emp.id]?.[conflict.date]?.status !== "WEEKLY_OFF") {
          continue;
        }

        for (const candDate of week) {
          if (candDate === conflict.date) continue;
          if (roster[emp.id]?.[candDate]?.status !== "WORK") continue;

          const changes: SuggestionChange[] = [
            {
              employeeId: emp.id,
              date: conflict.date,
              from: "WEEKLY_OFF",
              to: "WORK",
            },
            {
              employeeId: emp.id,
              date: candDate,
              from: "WORK",
              to: "WEEKLY_OFF",
            },
          ];
          const candRoster = applyChangesToRoster(roster, changes);
          const delta = validateDelta(month, roster, candRoster, data);
          const newMandatory = delta.added.filter(
            (c) => c.severity === "MANDATORY"
          ).length;

          if (delta.resolved.length > 0 && newMandatory === 0) {
            candidates.push({
              id: `SWAP_WEEKLY_OFF:${proc.id}:${conflict.date}:${emp.id}:${candDate}`,
              kind: "SWAP_WEEKLY_OFF",
              title: `Swap ${emp.name}'s weekly off to ${candDate}`,
              explanation: `Move ${emp.name}'s WEEKLY_OFF from ${conflict.date} to ${candDate} (same week) while keeping 7-day and consecutive-day rules.`,
              changes,
              impact: {
                resolved: delta.resolved.length,
                added: delta.added.length,
                newMandatory,
              },
              applicable: true,
            });
            break; // One best swap per employee
          }
        }
      }

      // c) COMP_OFF_SHIFT: ask an assignee currently WEEKLY_OFF on conflict.date to WORK + COMP_OFF within 7 days
      const targetIdx = monthDates.indexOf(conflict.date);
      if (targetIdx >= 0) {
        const windowStart = Math.max(0, targetIdx - 7);
        const windowEnd = Math.min(monthDates.length - 1, targetIdx + 7);
        const nearbyDates = monthDates.slice(windowStart, windowEnd + 1);

        for (const assign of regularAssignees) {
          const emp = empById.get(assign.employeeId);
          if (!emp) continue;
          if (roster[emp.id]?.[conflict.date]?.status !== "WEEKLY_OFF") {
            continue;
          }

          for (const compDate of nearbyDates) {
            if (compDate === conflict.date) continue;
            if (roster[emp.id]?.[compDate]?.status !== "WORK") continue;

            const changes: SuggestionChange[] = [
              {
                employeeId: emp.id,
                date: conflict.date,
                from: "WEEKLY_OFF",
                to: "WORK",
              },
              {
                employeeId: emp.id,
                date: compDate,
                from: "WORK",
                to: "COMP_OFF",
              },
            ];
            const candRoster = applyChangesToRoster(roster, changes);
            const delta = validateDelta(month, roster, candRoster, data);
            const newMandatory = delta.added.filter(
              (c) => c.severity === "MANDATORY"
            ).length;

            if (delta.resolved.length > 0 && newMandatory === 0) {
              candidates.push({
                id: `COMP_OFF_SHIFT:${proc.id}:${conflict.date}:${emp.id}:${compDate}`,
                kind: "COMP_OFF_SHIFT",
                title: `Work ${conflict.date}, comp-off ${compDate} (${emp.name})`,
                explanation: `Ask ${emp.name} to cover ${conflict.date} and take a COMP_OFF on ${compDate}.`,
                changes,
                impact: {
                  resolved: delta.resolved.length,
                  added: delta.added.length,
                  newMandatory,
                },
                applicable: true,
              });
              break;
            }
          }
        }
      }

      // d) ADJUST_REQUIREMENT: only for INSUFFICIENT_STAFFING or override-driven gaps
      const hasOverrideOnDate =
        proc.dayOverrides.some((ov) => ov.date === conflict.date) ||
        proc.dayOverrides.some(
          (ov) => ov.weekday === weekdayOf(conflict.date)
        );
      if (conflict.type === "INSUFFICIENT_STAFFING" || hasOverrideOnDate) {
        const cov = covByProcDate.get(`${proc.id}:${conflict.date}`);
        const demand = getDemand(proc, conflict.date, data.holidays);
        const targetMin = Math.max(1, cov?.supply ?? 1);
        if (targetMin < demand) {
          const adjustedProc: EngineProcess = {
            ...proc,
            minCoverage: Math.min(proc.minCoverage, targetMin),
            dayOverrides: [
              ...proc.dayOverrides.filter((ov) => ov.date !== conflict.date),
              { date: conflict.date, minCoverage: targetMin },
            ],
          };
          const candData: EngineData = {
            ...data,
            processes: data.processes.map((p) =>
              p.id === proc.id ? adjustedProc : p
            ),
          };
          const impact = diffValidation(month, roster, data, roster, candData);
          if (impact.resolved > 0) {
            candidates.push({
              id: `ADJUST_REQUIREMENT:${proc.id}:${conflict.date}:${targetMin}`,
              kind: "ADJUST_REQUIREMENT",
              title: `Lower ${proc.type} requirement on ${conflict.date} to ${targetMin}`,
              explanation: `Adjust minimum coverage on ${conflict.date} from ${demand} to ${targetMin} to match available staffing.`,
              changes: [],
              adjustedRequirement: {
                processId: proc.id,
                date: conflict.date,
                minCoverage: targetMin,
              },
              impact,
              applicable: true,
            });
          }
        }
      }
    }
  }

  // Sort deterministically: newMandatory asc, resolved desc, fewest changes, kind priority, id
  candidates.sort((a, b) => {
    if (a.impact.newMandatory !== b.impact.newMandatory) {
      return a.impact.newMandatory - b.impact.newMandatory;
    }
    if (a.impact.resolved !== b.impact.resolved) {
      return b.impact.resolved - a.impact.resolved;
    }
    if (a.changes.length !== b.changes.length) {
      return a.changes.length - b.changes.length;
    }
    if (KIND_ORDER[a.kind] !== KIND_ORDER[b.kind]) {
      return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    }
    if ((a.subPriority ?? 0) !== (b.subPriority ?? 0)) {
      return (a.subPriority ?? 0) - (b.subPriority ?? 0);
    }
    return a.id.localeCompare(b.id);
  });

  // e) UNRESOLVABLE when no resolving suggestion exists
  const hasResolving = candidates.some(
    (c) => c.applicable && c.impact.resolved > 0 && c.impact.newMandatory === 0
  );
  if (!hasResolving) {
    const proc = conflict.processId
      ? procById.get(conflict.processId)
      : undefined;
    const isSoleAll365 =
      proc?.calendarType === "ALL_365" &&
      data.assignments.filter((a) => a.processId === proc.id).length === 1;

    candidates.push({
      id: `UNRESOLVABLE:${conflict.id}`,
      kind: "UNRESOLVABLE",
      title: "No automatic resolution available",
      explanation: isSoleAll365
        ? "Sole owner of an ALL_365 process: Assign a backup or accept the gap."
        : "No conflict-free swap, comp-off, or temporary cover is available for this date.",
      changes: [],
      impact: { resolved: 0, added: 0, newMandatory: 0 },
      applicable: false,
    });
  }

  return candidates.slice(0, limit).map((c, idx) => ({
    id: c.id,
    kind: c.kind,
    title: c.title,
    explanation: c.explanation,
    changes: c.changes,
    temporaryAssignment: c.temporaryAssignment,
    impact: c.impact,
    applicable: c.applicable,
    rank: idx + 1,
  }));
}
