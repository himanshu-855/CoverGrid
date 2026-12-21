import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { MotionControlProvider } from "@/components/landing/backgrounds/use-canvas-raf";
import { FaqAccordion } from "@/components/landing/faq-accordion";
import { HeroStory } from "@/components/landing/hero-story";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { MacScreenReveal } from "@/components/landing/mac-screen-reveal";
import { HeroParallax } from "@/components/landing/scroll-parallax";
import { ScrollToButton } from "@/components/landing/scroll-to-button";
import { SectionReveal } from "@/components/landing/section-reveal";
import { StepsReveal } from "@/components/landing/steps-reveal";
import { UnicornSceneWrapper } from "@/components/landing/unicorn-scene";
import { Button } from "@/components/ui/button";

const GITHUB_URL = "https://github.com/himanshu-855/CoverGrid";

const MARQUEE_ITEMS = [
  "Company View",
  "Pod View",
  "Brand View",
  "Process View",
  "Employee View",
  "CSV Export",
  "Excel (.xlsx) Export",
] as const;

const PIPELINE_STAGES = [
  { step: "01", title: "Demand", detail: "Open calendars & day overrides" },
  { step: "02", title: "Fixed absences", detail: "Leaves, comp-offs & holidays" },
  { step: "03", title: "Weekly offs", detail: "Risk-scored rolling 7-day rest" },
  { step: "04", title: "Validate", detail: "11 mandatory & preference checks" },
  { step: "05", title: "Repair", detail: "Slack-safe weekly-off swap pass" },
  { step: "06", title: "Flag", detail: "Explicit causes & ranked fixes" },
] as const;

const MANDATORY_CHECKS = [
  "NO_AVAILABLE_ASSIGNEE",
  "COVERAGE_BELOW_MIN",
  "INSUFFICIENT_STAFFING",
  "NO_WEEKLY_OFF",
  "MAX_CONSECUTIVE_EXCEEDED",
  "WORK_ON_LEAVE",
  "DOUBLE_BOOKED",
  "MISSING_CELL",
  "CROSS_BRAND_GAP",
] as const;

const PREFERENCE_CHECKS = [
  "OFF_ON_NON_PREFERRED_DAY",
  "UNFAIR_SUNDAY_DISTRIBUTION",
] as const;

export default function HomePage() {
  return (
    <MotionControlProvider>
      <div className="min-h-screen bg-background text-foreground">
        <LandingNav />

        <main>
          {/* 2. Hero */}
          <section className="relative scroll-mt-20 overflow-hidden border-b border-border pt-16 pb-16 sm:pt-24 sm:pb-20 lg:pt-28 lg:pb-24">
            <HeroParallax
              background={<UnicornSceneWrapper />}
              headline={
                <div className="space-y-6 rounded-[4px] bg-background/85 p-3">
                  <p className="animate-cg-hero-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    D2C Operations Roster Engine
                  </p>
                  <h1 className="text-4xl font-extrabold tracking-[-0.035em] text-foreground sm:text-6xl">
                    <span className="animate-cg-hero-1 block">
                      Every brand covered,
                    </span>
                    <span className="animate-cg-hero-2 relative mt-1 inline-block">
                      every day.
                      <span
                        aria-hidden="true"
                        className="animate-cg-underline absolute right-0 -bottom-1.5 left-0 block h-[4px] rounded-[2px] bg-primary"
                      />
                    </span>
                  </h1>
                  <p className="animate-cg-hero-3 mx-auto max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                    Generate deterministic monthly rosters across pods and
                    process calendars, catch every coverage gap before
                    publishing, and resolve last-minute leaves without
                    guesswork.
                  </p>
                  <div className="animate-cg-hero-3 flex flex-wrap items-center justify-center gap-3 pt-1">
                    <Button
                      size="lg"
                      nativeButton={false}
                      render={<Link href="/app" />}
                    >
                      Open the app
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                    <ScrollToButton targetId="how-it-works">
                      See how it works
                    </ScrollToButton>
                  </div>
                </div>
              }
              media={
                <MacScreenReveal>
                  <HeroStory />
                </MacScreenReveal>
              }
            />
          </section>

          {/* 3. Marquee Strip */}
          <section
            aria-label="Views and export formats"
            className="group overflow-hidden border-b border-border bg-card py-3"
          >
            <div className="flex w-max animate-cg-marquee items-center gap-6">
              <div className="flex items-center gap-6 pr-6">
                {MARQUEE_ITEMS.map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-foreground"
                  >
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-primary" />
                    {label}
                  </span>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="flex items-center gap-6 pr-6"
              >
                {MARQUEE_ITEMS.map((label) => (
                  <span
                    key={`dup-${label}`}
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-foreground"
                  >
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-primary" />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 4. From a month to a roster */}
          <section
            id="how-it-works"
            className="scroll-mt-20 border-b border-border py-14 sm:py-16"
          >
            <SectionReveal className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6 lg:px-8">
              <div className="max-w-2xl space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  How it works
                </p>
                <h2 className="text-3xl font-extrabold tracking-[-0.03em]">
                  From a month to a roster
                </h2>
                <p className="text-sm text-muted-foreground">
                  Three deterministic steps turn pod assignments, calendars,
                  and approved leaves into a validated monthly schedule.
                </p>
              </div>
              <StepsReveal />
            </SectionReveal>
          </section>

          {/* 5. Dark Full-Bleed Validation Section */}
          <section className="scroll-mt-20 border-b border-border bg-[#0f0003] py-16 text-[#fff0f4]">
            <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#fff0f4]/15 pb-6">
                <div className="max-w-2xl space-y-3">
                  <Logo size={26} variant="inverse" />
                  <h2 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
                    Every roster is checked before it ships.
                  </h2>
                  <p className="text-sm text-[#fff0f4]/75">
                    Coverage rules always outrank preferences — mandatory gaps
                    require acknowledgement before publishing, while preference
                    warnings never block a schedule.
                  </p>
                </div>
                <span className="rounded-[4px] border border-[#fff0f4]/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em]">
                  11 Validator Checks
                </span>
              </div>

              {/* 6-Stage Pipeline */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                {PIPELINE_STAGES.map((stage) => (
                  <div
                    key={stage.step}
                    className="rounded-[4px] border border-[#fff0f4]/20 bg-[#fff0f4]/5 p-3.5"
                  >
                    <div className="font-mono text-[11px] font-bold text-[#fa0f42]">
                      {stage.step}
                    </div>
                    <div className="mt-1 text-sm font-bold">{stage.title}</div>
                    <div className="mt-1 text-xs text-[#fff0f4]/70">
                      {stage.detail}
                    </div>
                  </div>
                ))}
              </div>

              {/* 11 Checks Split */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-[4px] border border-[#fff0f4]/20 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-[0.1em]">
                      Mandatory (9)
                    </h3>
                    <span className="rounded-[4px] bg-[#c1121f] px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                      Blocks clean publish
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MANDATORY_CHECKS.map((check) => (
                      <span
                        key={check}
                        className="rounded-[4px] border border-[#fff0f4]/20 bg-[#fff0f4]/5 px-2 py-1 font-mono text-[11px]"
                      >
                        {check}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-[4px] border border-[#fff0f4]/20 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-[0.1em]">
                      Preferences (2)
                    </h3>
                    <span className="rounded-[4px] bg-[#85fc83] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#0f0003]">
                      Advisory only
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PREFERENCE_CHECKS.map((check) => (
                      <span
                        key={check}
                        className="rounded-[4px] border border-[#fff0f4]/20 bg-[#fff0f4]/5 px-2 py-1 font-mono text-[11px]"
                      >
                        {check}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 6. Feature Cards */}
          <section
            id="features"
            className="scroll-mt-20 py-14 sm:py-16"
          >
            <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Built for operations
                  </p>
                  <h2 className="text-3xl font-extrabold tracking-[-0.03em]">
                    What the roster workspace includes
                  </h2>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Sample data in previews
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Card 1 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Single- &amp; multi-resource brands
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Separate calendars per process (365-day, no-holiday, or
                      no-Sunday) with automatic single-owner flagging.
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3 text-xs">
                    <span className="rounded-[4px] border border-[#f59e0b]/40 bg-[#f59e0b]/15 px-2 py-0.5 font-medium text-[#92400e]">
                      single-resource
                    </span>
                    <span className="rounded-[4px] border border-[#14532d]/20 bg-[#85fc83]/45 px-2 py-0.5 font-medium text-[#14532d]">
                      multi-resource
                    </span>
                  </div>
                </div>

                {/* Card 2 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Conflict panel with causes
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Gaps are grouped by process with root causes and clickable
                      dates that scroll straight to the affected row.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-[4px] border border-border bg-background px-3 py-2 text-xs">
                    <span className="font-semibold">RoastCraft — CS</span>
                    <span className="rounded-[2px] border border-[#c1121f]/30 bg-[#c1121f]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#c1121f]">
                      STRUCTURAL_UNDERSTAFFED
                    </span>
                  </div>
                </div>

                {/* Card 3 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Ranked suggestions &amp; undo
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Post-generation leaves trigger delta checks and ranked
                      fixes (backup cover, off swaps, comp-offs) with one-click
                      undo.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-[4px] border border-border bg-background px-3 py-2 text-xs">
                    <span className="font-mono">TemporaryCover</span>
                    <span className="rounded-[2px] bg-[#85fc83] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#14532d]">
                      -1 gap / Undo
                    </span>
                  </div>
                </div>

                {/* Card 4 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Five roster views
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Inspect schedules by Company, Pod, Brand coverage strip,
                      Process staffing, or Employee month calendar.
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1 border-t border-border pt-3 text-[11px] font-semibold">
                    {["Company", "Pod", "Brand", "Process", "Employee"].map(
                      (v, i) => (
                        <span
                          key={v}
                          className={
                            i === 0
                              ? "rounded-[4px] bg-primary px-2 py-0.5 text-primary-foreground"
                              : "rounded-[4px] border border-border bg-background px-2 py-0.5"
                          }
                        >
                          {v}
                        </span>
                      )
                    )}
                  </div>
                </div>

                {/* Card 5 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      CSV &amp; Excel export
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Download the grid as CSV, or export a multi-sheet Excel
                      workbook with Grid, Conflicts, and Coverage sheets.
                    </p>
                  </div>
                  <div className="mt-4 flex gap-2 border-t border-border pt-3 font-mono text-xs">
                    <span className="rounded-[4px] border border-border bg-background px-2.5 py-1">
                      .csv
                    </span>
                    <span className="rounded-[4px] border border-border bg-background px-2.5 py-1">
                      .xlsx (3 sheets)
                    </span>
                  </div>
                </div>

                {/* Card 6 */}
                <div className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-5">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">
                      Plain-language explanations
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Every conflict renders as clear prose naming the brand,
                      process, date, employee, and next action.
                    </p>
                  </div>
                  <div className="mt-4 rounded-[4px] border border-border bg-background p-2.5 text-[11px] text-muted-foreground">
                    &ldquo;GlowVeda CS has no cover on Sunday 6 Dec: Aarav
                    Sharma, its only assignee, is on a weekly off.&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 7. FAQ */}
          <section
            id="faq"
            className="scroll-mt-20 border-t border-border"
          >
            <div className="mx-auto max-w-[1280px] border-x border-b border-border px-6 py-6 lg:px-12 lg:py-16">
              <div className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-0">
                <div className="border-b border-border pb-8 lg:border-r lg:border-b-0 lg:pr-12 lg:pb-0">
                  <div className="space-y-4 [@media(min-height:480px)]:lg:sticky [@media(min-height:480px)]:lg:top-[120px]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      FAQ
                    </p>
                    <h2 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
                      <span className="block text-foreground">
                        Questions, answered.
                      </span>
                      <span className="block text-muted-foreground">
                        Something we did not cover?
                      </span>
                    </h2>
                    <div>
                      <a
                        href={GITHUB_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block rounded-[4px] text-sm font-medium text-[#b90830] underline decoration-1 underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2"
                      >
                        Read the source on GitHub
                      </a>
                    </div>
                  </div>
                </div>

                <div className="lg:pl-12">
                  <FaqAccordion />
                </div>
              </div>
            </div>
          </section>

          {/* 8. Closing CTA */}
          <section className="py-14 sm:py-16">
            <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-[4px] border border-border bg-card p-8 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                  Ready to inspect the live workspace?
                </h2>
                <p className="text-sm text-muted-foreground">
                  Open CoverGrid with pre-seeded pods, brands, holidays, and
                  conflict scenarios, or inspect the deterministic engine on
                  GitHub.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  nativeButton={false}
                  render={<Link href="/app" />}
                >
                  Open the app
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  nativeButton={false}
                  render={
                    <a href={GITHUB_URL} target="_blank" rel="noreferrer" />
                  }
                >
                  View the source
                  <ExternalLink className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </div>
          </section>
        </main>

        <LandingFooter />
      </div>
    </MotionControlProvider>
  );
}
