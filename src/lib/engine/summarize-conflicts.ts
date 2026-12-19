import type {
  Conflict,
  ConflictCause,
  ConflictSeverity,
  ConflictSummary,
  ProcessConflictGroup,
} from "./types";

/**
 * Summarize a list of `Conflict` objects by severity, by type, and grouped by process.
 * `CROSS_BRAND_GAP` conflicts are listed separately in `crossBrandGaps` and never counted as extra process gaps.
 *
 * @example
 * const summary = summarizeConflicts(conflicts);
 */
export function summarizeConflicts(conflicts: Conflict[]): ConflictSummary {
  const bySeverity: Record<ConflictSeverity, number> = {
    MANDATORY: 0,
    PREFERENCE: 0,
  };
  const byType: Record<string, number> = {};
  const crossBrandGaps: Conflict[] = [];
  const procMap = new Map<
    string,
    {
      processId: string;
      brandId?: string;
      gapDates: Set<string>;
      cause?: ConflictCause;
    }
  >();

  for (const c of conflicts) {
    bySeverity[c.severity] = (bySeverity[c.severity] ?? 0) + 1;
    byType[c.type] = (byType[c.type] ?? 0) + 1;

    if (c.type === "CROSS_BRAND_GAP") {
      crossBrandGaps.push(c);
      continue;
    }

    if (c.processId) {
      let group = procMap.get(c.processId);
      if (!group) {
        group = {
          processId: c.processId,
          brandId: c.brandId,
          gapDates: new Set<string>(),
          cause: c.cause,
        };
        procMap.set(c.processId, group);
      }
      group.gapDates.add(c.date);
      if (!group.cause && c.cause) {
        group.cause = c.cause;
      }
    }
  }

  const byProcess: ProcessConflictGroup[] = [...procMap.values()]
    .map((g) => ({
      processId: g.processId,
      brandId: g.brandId,
      gapDates: [...g.gapDates].sort(),
      cause: g.cause,
    }))
    .sort((a, b) => a.processId.localeCompare(b.processId));

  return {
    bySeverity,
    byType,
    byProcess,
    crossBrandGaps,
  };
}

