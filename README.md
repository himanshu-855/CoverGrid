# CoverGrid

Smart roster management for multi-brand D2C operations

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-94_passing-6E9F18?style=flat-square)

[Live app](https://cover-grid.vercel.app) | [Deploy guide](DEPLOY.md) | [How I think](#tell-us-how-you-think)

![CoverGrid roster view](docs/screenshot-roster.png)
*Monthly roster grid for December 2026 showing coverage status, conflicts, and per-day assignments.*

## Quick facts

| Item | Value |
| --- | --- |
| Employees | 32 active employees |
| Pods | 6 pods (each led by an employee) |
| Brands | 24 D2C brands (19 single-resource, 5 multi-employee) |
| Processes | 43 processes across CS, ACC, RETENTION, and NDR |
| Validator checks | 11 total (9 mandatory, 2 preference) |
| Automated tests | 94 passing across 14 test files |
| Stack | Next.js 16 (App Router), TypeScript, Prisma, PostgreSQL (Supabase), Tailwind CSS, shadcn/ui, Vitest |

## Table of contents

- [Try it in 2 minutes](#try-it-in-2-minutes)
- [Approach note](#approach-note)
- [Architecture](#architecture)
- [Scheduling](#scheduling)
- [The 11 validator checks](#the-11-validator-checks)
- [Handling changes and seeded scenarios](#handling-changes-and-seeded-scenarios)
- [Implemented optional features](#implemented-optional-features)
- [Sample data and assumptions](#sample-data-and-assumptions)
- [Local setup, tests, and benchmarks](#local-setup-tests-and-benchmarks)
- [Known limitations](#known-limitations)
- [Tell us how you think](#tell-us-how-you-think)

## Try it in 2 minutes

1. Open `/app` in the [live app](https://cover-grid.vercel.app) and click **Open Roster** (or **Generate roster** if no roster is saved yet).
2. Confirm the month selector is set to **December 2026**.
3. Click **Actions** → **Add leave after generation**, select **Aarav Sharma** (sole owner of `GlowVeda CS`) on a required working day (for example `2026-12-28` or another open `WORK` day), and click **Add Leave & Check Impact**.
4. Review the ranked `BACKUP_COVER` candidates in the suggestions dialog and click **Apply** on one to cover the gap.

## Approach note

CoverGrid treats roster generation and roster validation as pure, deterministic TypeScript functions under [`src/lib/engine/`](src/lib/engine/), isolated from Prisma, React, and Next.js. All scheduling rules, calendar types, and staffing overrides live in PostgreSQL via Prisma rather than hardcoded constants. When a roster is generated or edited, the system never hides an impossible constraint: it schedules mandatory weekly rest, runs 11 validation checks, and reports every gap with its root cause and ranked delta-scored resolutions. Conflicts are never stored in the database; they are recomputed fresh on every read and edit.

## Architecture

- **Pure engine ([`src/lib/engine/`](src/lib/engine/))**: Zero `prisma`, `react`, or `next` imports. Uses UTC `"YYYY-MM-DD"` date-only strings and helpers in [`src/lib/dates.ts`](src/lib/dates.ts) (`toDateStr`, `fromDateStr`, `daysInMonth`, `weekdayOf`).
- **Adapter ([`src/lib/engine-adapter.ts`](src/lib/engine-adapter.ts))**: Converts Prisma rows (`Employee`, `Process`, `Assignment`, `APPROVED` `Leave`, `Holiday`, `TemporaryCover`) into plain `EngineData` structures.
- **Why this split**: Engine functions run identically in Vitest, CLI benchmarks, and Next.js Server Actions without database mocks or timezone drift.

## Scheduling

- **Process calendars vs. employee schedules**: Each process has its own `CalendarType` (`ALL_365`, `EXCEPT_HOLIDAYS`, `EXCEPT_SUN_AND_HOLIDAYS`), `minCoverage`, and `dayOverrides` (specific `"YYYY-MM-DD"` dates beat weekday `0–6` overrides, which beat base `minCoverage`; closed days always yield `0` demand). Employees are scheduled separately with `preferredOffDays` (`0 = Sun ... 6 = Sat`) and `maxConsecutiveWorkDays`.
- **Generator (`generateRoster`)**: Processes active employees most-constrained first (count of sole-owner `ALL_365` processes, then total processes, then deterministic `id` tie-break, with optional `seedOffset` rotation). Places weekly offs in Monday–Sunday weeks, enforces rolling 7-day rest and `maxConsecutiveWorkDays`, and runs up to 3 repair-swap passes that only apply if total gaps do not increase.

| Cost term | Weight | Trigger |
| --- | --- | --- |
| Coverage gap (`slack < 0`) | `+1000` per open process | Removing this employee drops supply below demand |
| Zero-slack risk (`slack === 0`) | `+100` per open process | Removing this employee leaves zero spare cover |
| Window clustering | `+200` | Candidate would put 3+ `WEEKLY_OFF`s in a rolling 7-day window |
| Adjacent off day | `+50` | Previous or next day is already an off day |
| Non-preferred weekday | `+10` | Candidate weekday is not in `preferredOffDays` |
| Sunday fairness | `+5` per existing Sunday off | Rotates Sunday offs across eligible staff |

## The 11 validator checks

`validateRoster` runs all 11 checks on every read and edit:

| # | Check type | Severity | Description |
| --- | --- | --- | --- |
| 1 | `NO_AVAILABLE_ASSIGNEE` | `MANDATORY` | Open process has `demand > 0` and `0` assignees working (`SOLE_OWNER_OFF` or `SOLE_OWNER_LEAVE`). |
| 2 | `COVERAGE_BELOW_MIN` | `MANDATORY` | `0 < supply < demand` on an open process (`PARTIAL_TEAM_OFF`), deduped when structural. |
| 3 | `INSUFFICIENT_STAFFING` | `MANDATORY` | Active assignees `< demand` (`STRUCTURAL_UNDERSTAFFED`); no roster swap can fix it. |
| 4 | `NO_WEEKLY_OFF` | `MANDATORY` | Rolling 7-day window contains zero off days (`WEEKLY_OFF`, `LEAVE`, `COMP_OFF`, `HOLIDAY`). |
| 5 | `MAX_CONSECUTIVE_EXCEEDED` | `MANDATORY` | Consecutive `WORK` run exceeds the employee's `maxConsecutiveWorkDays`. |
| 6 | `WORK_ON_LEAVE` | `MANDATORY` | Employee is `WORK` on an approved leave/comp-off or on a holiday when all served processes are closed. |
| 7 | `DOUBLE_BOOKED` | `MANDATORY` | Employee is `WORK` when 2+ assigned processes are open and listed in `incompatibleProcessPairs`. |
| 8 | `MISSING_CELL` | `MANDATORY` | Active employee has no roster cell for a date in the month. |
| 9 | `CROSS_BRAND_GAP` | `MANDATORY` | One employee's absence on one date causes gaps across 2+ brands. |
| 10 | `OFF_ON_NON_PREFERRED_DAY` | `PREFERENCE` | `WEEKLY_OFF` falls outside `preferredOffDays` when the employee has preferences (never blocks publish). |
| 11 | `UNFAIR_SUNDAY_DISTRIBUTION` | `PREFERENCE` | Sunday off count spread is 2+ days across eligible employees (never blocks publish). |

## Handling changes and seeded scenarios

When a roster is edited or a leave is added post-generation, `validateDelta` computes exact `{ added, resolved, unchanged }` conflicts, and `suggestResolutions` returns up to 5 ranked fixes (`BACKUP_COVER`, `SWAP_WEEKLY_OFF`, `COMP_OFF_SHIFT`, `ADJUST_REQUIREMENT`, `UNRESOLVABLE`). Applying a `BACKUP_COVER` stores a date-scoped `TemporaryCover` row that counts toward supply on that date only and can be undone in one step via `ChangeLog`.

1. **Scenario (a) — GlowVeda sole owner (`ALL_365`)**: Open `/app/roster` (`2026-12`), click **Actions** → **Demo: sole owner on leave** (or open Conflicts → `GlowVeda — CS` → **Suggestions**). Shows `NO_AVAILABLE_ASSIGNEE` (`SOLE_OWNER_OFF` / `SOLE_OWNER_LEAVE`) and ranked cross-pod `BACKUP_COVER` candidates.
2. **Scenario (b) — VelvetPaws tight/backup (`2027-01-19`)**: Switch to `2027-01` (or click **Actions** → **Demo: one of three unavailable**). Primary `Deepak Choudhary` is on leave; backup `Nandini Hegde` covers `CS` with `0` slack (`COVERED_TIGHT` / `reliesOnBackup`, zero mandatory conflict).
3. **Scenario (c) — KetoKraft CS needing 2 (`2026-12-21`)**: On `2026-12`, open Conflicts → `KetoKraft — CS` → `2026-12-21`. `Tanvi Kapoor` is on approved leave while `minCoverage` is `2`, producing `COVERAGE_BELOW_MIN` (`PARTIAL_TEAM_OFF`).

## Implemented optional features

- **Plain-language conflict explanations ([`src/lib/explain-conflict.ts`](src/lib/explain-conflict.ts))**: Rule-based, deterministic formatter (not an LLM) turning every `Conflict` into 1–2 readable sentences naming brand, process, date, and employee.
- **CSV and Excel export ([`src/app/api/roster/export/route.ts`](src/app/api/roster/export/route.ts))**: Grid-only CSV and 3-sheet `.xlsx` (`Grid`, `Conflicts`, `Coverage`) generated via `exceljs` with formula-injection escaping (`=`, `+`, `-`, `@`).
- **Full CRUD management screens**: Pods (`/app/team/pods`), Employees (`/app/team/employees`), Brands and Processes (`/app/brands`), Assignments matrix (`/app/assignments`), Holidays (`/app/holidays`), and Leaves (`/app/leaves`) with `zod` validation and `onDelete: Restrict` dependency guards.

## Sample data and assumptions

Documented in full in [`SEED_ASSUMPTIONS.md`](SEED_ASSUMPTIONS.md):

- **6 pods**, **32 active employees** (4–7 per pod, each pod lead is an employee), **24 D2C brands**, **43 processes**.
- **19 of 24 brands (~79.2%)** are single-resource; 3 employees own 2 single-resource brands each; 5 brands are multi-employee.
- **4 illustrative holidays** (`2026-12-25`, `2027-01-01`, `2027-01-14`, `2027-01-26`) and **8 approved leaves** (`7 PLANNED`, `1 COMP_OFF`).

## Local setup, tests, and benchmarks

Source repository: [github.com/himanshu-855/CoverGrid](https://github.com/himanshu-855/CoverGrid)

```bash
cp .env.example .env   # fill DATABASE_URL, DIRECT_URL, NEXT_PUBLIC_SITE_URL
npm install
npm run db:push
npm run db:seed
npm run dev
```

- **Tests (`npm test`)**: `14` test files, `94` passing tests (`0` failures, `0` skipped).
- **Scale benchmark (`npx tsx scripts/benchmark-scale.ts`, measured on a local Windows machine)**:
  - Synthetic `100` employees × `70` brands (`140` processes): `generateRoster` **48.7 ms**, `validateRoster` **17.8 ms**, `computeCoverage` **6.1 ms**.
  - Seeded `2026-12` `getRosterPageData`: **4982.4 ms** cold, **1917.6 ms** warm (`439.4 KB` JSON, `2.0 ms` serialization).

## Known limitations

- **No authentication**: Anyone with the URL can view and edit rosters, leaves, and settings.
- **Single-tenant**: No multi-organization isolation or role-based access control.
- **No approval workflow or notifications**: Leaves are created directly with selectable status (`APPROVED` default) and no email or Slack alerts are sent.
- **Rule-based explanations**: [`explainConflict`](src/lib/explain-conflict.ts) uses deterministic templates, not an LLM.
- **Local benchmarks**: Scale timings above were measured on a local machine; database latency depends on Supabase region proximity.

## Tell us how you think

1. **How did you model employees, brands, processes, pods, and their relationships?**
   I separated organizational grouping (`Pod` with a `leadId` back-reference to `Employee`) from operational demand (`Brand` → `Process`) and staffing (`Assignment` joining `Employee` and `Process` with `PRIMARY` or `BACKUP` roles). Each `Process` owns its `calendarType`, `minCoverage`, and `dayOverrides` JSON, so a single brand can run `ALL_365` customer support alongside `EXCEPT_SUN_AND_HOLIDAYS` accounting. `Leave` and `Holiday` are stored as UTC `@db.Date` rows, while `Roster` and `RosterEntry` store monthly cell states (`WORK`, `WEEKLY_OFF`, `LEAVE`, `COMP_OFF`, `HOLIDAY`) plus `locked` and `source` (`AUTO`/`MANUAL`). `TemporaryCover` models single-date emergency cover without mutating permanent `Assignment` rows.

2. **How does your system generate a roster and determine whether it satisfies the required constraints?**
   `generateRoster` in [`src/lib/engine/generate-roster.ts`](src/lib/engine/generate-roster.ts) initializes all active employees for the month, applies `getFixedUnavailability` (`LEAVE`, `COMP_OFF`, `HOLIDAY`), preserves any locked or manual cells, and orders employees by constraint score (`soleAll365Count` descending, process count descending, `id` ascending). For each Monday–Sunday week lacking an off, `scoreCandidateOffDay` scores candidate days using coverage slack (`+1000` per gap, `+100` for zero slack), rolling-window clustering (`+200`), adjacency (`+50`), preferred off days (`+10`), and Sunday fairness (`+5` per Sunday off), then runs rolling 7-day, `maxConsecutiveWorkDays`, and 3-pass repair checks. After generation (and on every page load), `validateRoster` in [`src/lib/engine/validate-roster.ts`](src/lib/engine/validate-roster.ts) independently checks all 9 `MANDATORY` and 2 `PREFERENCE` rules and returns deterministically sorted `Conflict` objects.

3. **How did you handle the difference between single-resource brands and brands with multiple employees?**
   The engine never hardcodes a "single-resource" flag; instead, `computeCoverage` and `validateRoster` evaluate active assignees per `Process` per date. On multi-employee processes (such as `ZenHydrate` or `KetoKraft`), `scoreCandidateOffDay` reads teammates' already-placed offs from the live `roster` map so offs stagger naturally and keep supply above demand. On single-resource processes (19 of 24 seeded brands), `soleAll365Count` prioritizes those owners first so any `EXCEPT_HOLIDAYS` or `EXCEPT_SUN_AND_HOLIDAYS` window is used when available, and `RosterGrid` suppresses tight-coverage corner dots on 1-assignee processes so they do not add visual noise.

4. **What happens when an employee manages all processes for a brand but is unavailable on a required working day?**
   In `generateRoster`, an employee who owns an `ALL_365` process like `GlowVeda` `CS` (`Aarav Sharma`) still receives their mandatory weekly off on the lowest-cost day (preferring days when their other processes like `EXCEPT_SUN_AND_HOLIDAYS` `ACC` are closed). `validateRoster` never hides the resulting shortfall: it emits `NO_AVAILABLE_ASSIGNEE` with cause `SOLE_OWNER_OFF` (for a weekly off) or `SOLE_OWNER_LEAVE` (for approved leave, such as `2026-12-28`). In the UI, `suggestResolutions` flags it as `UNRESOLVABLE` by internal swaps and ranks cross-pod `BACKUP_COVER` candidates who have slack on that date.

5. **How does your system handle conflicting requirements or insufficient staffing?**
   When `activeAssignees < demand`, `validateRoster` emits `INSUFFICIENT_STAFFING` (`STRUCTURAL_UNDERSTAFFED`) and suppresses duplicate `COVERAGE_BELOW_MIN` entries for that process and date. On the seeded December 2026 data, `RoastCraft` `CS` has a `{ date: "2026-12-26", minCoverage: 2 }` override with only 1 assigned owner (`Manish Tiwari`), producing that exact structural gap which no off-day swap can solve. `suggestResolutions` responds by offering `BACKUP_COVER` alongside `ADJUST_REQUIREMENT`, and `publishRosterAction` blocks clean publishing unless the manager explicitly confirms `"Publish with acknowledged conflicts"`, which writes an audit entry to `ChangeLog`.

6. **Which parts of the process did you automate, and which did you leave under human control? Why?**
   I automated deterministic weekly-off placement, rolling 7-day and consecutive-day enforcement, 11-check validation, delta impact previews (`validateDelta`), and ranked suggestion scoring so managers do not have to scan 32 × 31 grids manually for rule violations. I kept final conflict resolution, cell locking, leave approvals, and publishing with acknowledged conflicts under explicit human control, because staffing trade-offs (pulling a cross-pod backup vs. accepting a temporary gap) carry operational context that belongs to a lead rather than an automated solver.

7. **If the company doubled its team and brand count, what would you change about your solution?**
   In [`scripts/benchmark-scale.ts`](scripts/benchmark-scale.ts) at 100 employees and 70 brands (`140` processes), pure engine computation took `48.7 ms` (`generateRoster`), `17.8 ms` (`validateRoster`), and `6.1 ms` (`computeCoverage`), whereas `getRosterPageData` took `1917.6 ms` warm (`4982.4 ms` cold) due to database round-trips and loading the full `439.4 KB` payload. At 2× scale, the engine stays fast, so I would optimize the data layer first: cache reference tables (`pods`, `brands`, `processes`), paginate or virtualize the `RosterGrid` by pod or department, and compute `validateDelta` incrementally on edits without re-fetching all month entries.

8. **If you had one additional week to work on this, what would you improve first?**
   First, I would add role-based authentication (pod lead vs. ops admin) and move leave requests to an explicit `PENDING` to `APPROVED` workflow with audit notifications. Second, I would extend `generateRoster` to read the trailing 6 days of the previous month from the database so rolling 7-day and `maxConsecutiveWorkDays` checks hold across month boundaries in production, not just within a single month's grid.
