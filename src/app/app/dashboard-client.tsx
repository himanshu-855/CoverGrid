"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  PlaneTakeoff,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { CountUp } from "@/components/react-bits/count-up";
import { RiveAnimation } from "@/components/rive/rive-animation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DashboardData } from "@/lib/queries";

function StaticGridFallback() {
  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 88 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="text-foreground"
    >
      <rect
        x="6"
        y="6"
        width="76"
        height="76"
        rx="4"
        fill="#ffffff"
        stroke="#0f0003"
        strokeWidth="2"
      />
      <rect x="16" y="16" width="16" height="16" rx="2" fill="#fa0f42" />
      <rect x="36" y="16" width="16" height="16" rx="2" fill="#85fc83" />
      <rect x="56" y="16" width="16" height="16" rx="2" fill="#46fbce" />
      <rect x="16" y="36" width="16" height="16" rx="2" fill="#f7e4ea" />
      <rect x="36" y="36" width="16" height="16" rx="2" fill="#f7e4ea" />
      <rect x="56" y="36" width="16" height="16" rx="2" fill="#85fc83" />
      <rect x="16" y="56" width="16" height="16" rx="2" fill="#85fc83" />
      <rect x="36" y="56" width="16" height="16" rx="2" fill="#46fbce" />
      <rect x="56" y="56" width="16" height="16" rx="2" fill="#f7e4ea" />
    </svg>
  );
}

export function DashboardClient({ data }: { data: DashboardData }) {
  if (!data.hasRoster) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Overview"
          title="Dashboard"
          description="Live staffing, coverage, and conflict signals across every pod and brand."
        />

        <div className="animate-editorial-in flex flex-col items-center justify-center gap-5 rounded-[4px] border border-border bg-card px-6 py-16 text-center">
          <RiveAnimation
            src="/rive/empty-state.riv"
            width={88}
            height={88}
            fallback={<StaticGridFallback />}
          />
          <div className="max-w-md space-y-1.5">
            <h2 className="text-xl font-bold tracking-tight">
              No roster yet
            </h2>
            <p className="text-sm text-muted-foreground">
              Generate a monthly roster to view coverage, pod capacity, and
              conflicts.
            </p>
          </div>
          <Link href="/app/roster">
            <Button>
              <CalendarDays className="mr-1.5 h-4 w-4" />
              Generate roster
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const { stats, needsAttention, podOverview, calendarBreakdown, latestMonth } =
    data;
  const rosterHref = `/app/roster?month=${encodeURIComponent(latestMonth ?? "")}`;

  const all365Pct =
    calendarBreakdown.total > 0
      ? Math.round((calendarBreakdown.ALL_365 / calendarBreakdown.total) * 100)
      : 0;
  const exHolPct =
    calendarBreakdown.total > 0
      ? Math.round(
          (calendarBreakdown.EXCEPT_HOLIDAYS / calendarBreakdown.total) * 100
        )
      : 0;
  const exSunHolPct = Math.max(0, 100 - all365Pct - exHolPct);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description={`Latest roster: ${latestMonth} (${data.latestStatus}). Live coverage and conflict metrics.`}
        action={
          <Link href={rosterHref}>
            <Button>
              Open Roster
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        }
      />

      {/* Stat Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="animate-editorial-in rounded-[4px] border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Employees
          </div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">
            <CountUp value={stats.activeEmployees} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Active team members
          </div>
        </div>

        <div className="animate-editorial-in rounded-[4px] border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Brands
          </div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">
            <CountUp value={stats.brands} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {stats.singleResourceBrands} of {stats.brands} single-resource
          </div>
        </div>

        <div className="animate-editorial-in rounded-[4px] border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Processes
          </div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">
            <CountUp value={stats.processes} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Active brand workflows
          </div>
        </div>

        <div className="animate-editorial-in rounded-[4px] border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Mandatory Conflicts
          </div>
          <div
            className={`mt-2 text-3xl font-extrabold tracking-tight tabular-nums ${
              stats.mandatoryConflicts > 0
                ? "text-[#c1121f]"
                : "text-[#14532d]"
            }`}
          >
            <CountUp value={stats.mandatoryConflicts} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            For {latestMonth}
          </div>
        </div>

        <div className="animate-editorial-in rounded-[4px] border border-border bg-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Coverage
          </div>
          <div className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums">
            <CountUp value={stats.coveragePct} suffix="%" />
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-[#14532d]"
              style={{ width: `${stats.coveragePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Middle Row: Needs Attention + Next Steps & Calendar Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="animate-editorial-in rounded-[4px] border border-border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Needs attention
              </h2>
              <p className="text-xs text-muted-foreground">
                Top processes by gap count in {latestMonth}
              </p>
            </div>
            <Link
              href={rosterHref}
              className="rounded-[4px] text-xs font-semibold text-[#b90830] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-1"
            >
              View all in Roster &rarr;
            </Link>
          </div>

          {needsAttention.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              Zero process coverage gaps for {latestMonth}.
            </p>
          ) : (
            <div className="divide-y divide-border border-t border-border">
              {needsAttention.map((item) => (
                <Link
                  key={item.processId}
                  href={rosterHref}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-background/60"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#c1121f]" />
                    <span className="font-semibold">{item.brandName}</span>
                    <span className="text-muted-foreground">
                      {item.processType}
                      {item.processName ? ` (${item.processName})` : ""}
                    </span>
                    {item.cause && (
                      <Badge variant="outline" className="text-[10px]">
                        {item.cause}
                      </Badge>
                    )}
                  </div>
                  <Badge
                    variant="outline"
                    className="border-[#c1121f]/30 bg-[#c1121f]/10 font-mono text-[#c1121f]"
                  >
                    {item.gapCount} gap(s)
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          {/* Next steps */}
          <section className="animate-editorial-in rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-base font-bold tracking-tight">Next steps</h2>
            <p className="mb-3 text-xs text-muted-foreground">
              Common scheduling actions
            </p>
            <div className="space-y-2">
              <Link href="/app/roster" className="block">
                <Button variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    Generate roster
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href={rosterHref} className="block">
                <Button variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#c1121f]" />
                    Open conflicts
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href="/app/leaves" className="block">
                <Button variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <PlaneTakeoff className="h-4 w-4 text-foreground" />
                    Add leave
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </section>

          {/* Calendar-type breakdown */}
          <section className="animate-editorial-in rounded-[4px] border border-border bg-card p-5">
            <h2 className="text-base font-bold tracking-tight">
              Calendar breakdown
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">
              {calendarBreakdown.total} processes by operating calendar
            </p>
            <div className="flex h-3 w-full overflow-hidden rounded-[2px] border border-border bg-muted">
              {all365Pct > 0 && (
                <div
                  className="h-full bg-primary"
                  style={{ width: `${all365Pct}%` }}
                  title={`ALL_365: ${calendarBreakdown.ALL_365}`}
                />
              )}
              {exHolPct > 0 && (
                <div
                  className="h-full bg-[#85fc83]"
                  style={{ width: `${exHolPct}%` }}
                  title={`EXCEPT_HOLIDAYS: ${calendarBreakdown.EXCEPT_HOLIDAYS}`}
                />
              )}
              {exSunHolPct > 0 && (
                <div
                  className="h-full bg-[#46fbce]"
                  style={{ width: `${exSunHolPct}%` }}
                  title={`EXCEPT_SUN_AND_HOLIDAYS: ${calendarBreakdown.EXCEPT_SUN_AND_HOLIDAYS}`}
                />
              )}
            </div>
            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-primary" />
                  ALL_365
                </span>
                <span className="font-mono font-semibold">
                  {calendarBreakdown.ALL_365}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#85fc83]" />
                  EXCEPT_HOLIDAYS
                </span>
                <span className="font-mono font-semibold">
                  {calendarBreakdown.EXCEPT_HOLIDAYS}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#46fbce]" />
                  EXCEPT_SUN_AND_HOLIDAYS
                </span>
                <span className="font-mono font-semibold">
                  {calendarBreakdown.EXCEPT_SUN_AND_HOLIDAYS}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Pod Overview */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Pod overview</h2>
          <p className="text-xs text-muted-foreground">
            Lead, headcount, brand count, and {latestMonth} gap count per pod
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {podOverview.map((pod) => (
            <div
              key={pod.id}
              className="animate-editorial-in rounded-[4px] border border-border bg-card p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold tracking-tight">{pod.name}</h3>
                <Badge
                  variant="outline"
                  className={
                    pod.gapCount > 0
                      ? "border-[#c1121f]/30 bg-[#c1121f]/10 font-mono text-[#c1121f]"
                      : "border-[#14532d]/20 bg-[#85fc83]/50 font-mono text-[#14532d]"
                  }
                >
                  {pod.gapCount} gap(s)
                </Badge>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Lead: {pod.leadName ?? "Unassigned"}
              </div>
              <div className="mt-3 flex items-center gap-4 border-t border-border pt-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground">Headcount: </span>
                  <span className="font-mono font-semibold">{pod.headcount}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Brands: </span>
                  <span className="font-mono font-semibold">
                    {pod.brandCount}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
