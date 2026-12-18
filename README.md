# CoverGrid

> Every brand covered, every day.

Smart Roster Management System built with Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Prisma, and PostgreSQL (Supabase).

## Setup & Database

1. Copy `.env.example` to `.env` and set `DATABASE_URL` (pooled, port `6543`) and `DIRECT_URL` (direct, port `5432`).
2. Push schema and seed deterministic data:

```bash
npm run db:push
npm run db:seed
```

See [SEED_ASSUMPTIONS.md](SEED_ASSUMPTIONS.md) for full details of the seeded pods, employees, brands, calendars, holidays, and leaves.

## Seeded Conflict Scenarios

| Scenario | Brand / Process | Date | Description | Available vs Required |
| --- | --- | --- | --- | --- |
| **(a)** | `GlowVeda` `CS` (`ALL_365`) | `2026-12-28` (and weekly offs) | Single-employee `ALL_365` brand with no backup; Aarav Sharma is on `PLANNED` leave. | `0` vs `1` |
| **(b)** | `VelvetPaws` `CS` (`EXCEPT_HOLIDAYS`) | `2027-01-19` (Tue) | 3-employee brand where `PRIMARY` Deepak Choudhary is on leave; `BACKUP` Nandini Hegde is available with zero slack. | `1` (`BACKUP`) vs `1` |
| **(c)** | `KetoKraft` `CS` (`EXCEPT_SUN_AND_HOLIDAYS`) | `2026-12-21` (Mon) | `minCoverage: 2` process on an open Monday where Tanvi Kapoor is on `PLANNED` leave. | `1` vs `2` |
