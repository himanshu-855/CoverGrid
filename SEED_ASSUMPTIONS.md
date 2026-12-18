# CoverGrid Seed Assumptions

This document records the deterministic dataset seeded by [`prisma/seed.ts`](prisma/seed.ts) (`npm run db:seed`) and all modeling assumptions behind it.

## General Assumptions

1. **Deterministic & Idempotent**: No `Math.random()` is used. Running `npm run db:seed` clears `RosterEntry`, `Roster`, `ChangeLog`, `Leave`, `Assignment`, `Process`, `Brand`, `Pod.leadId`, `Employee`, `Pod`, and `Holiday` in dependency order, then re-inserts identical records.
2. **UTC-Only Dates**: All `@db.Date` fields (`Holiday.date`, `Leave.date`) are constructed via `fromDateStr()` in [`src/lib/dates.ts`](src/lib/dates.ts) at `00:00:00.000Z`.
3. **Weekday Convention**: `preferredOffDays` and `dayOverrides[].weekday` use `0 = Sunday ... 6 = Saturday`.
4. **Pod Leads**: Every pod lead is also an `Employee` (`isPodLead: true`) in that pod and is linked to `Pod.leadId` after employee creation.
5. **Single-Resource Ratio**: 19 of 24 brands (~79.2%) are single-resource brands where one employee holds `PRIMARY` on every process of that brand. Three employees (`Ishita Sen`, `Ritu Saxena`, `Aishwarya Pawar`) own 2 single-resource brands each.
6. **Holidays**: The 4 seeded holidays for Dec 2026 – Jan 2027 are an **illustrative subset** of Indian public holidays; holidays are data-driven and editable in the UI.
7. **Day Overrides**:
   - `RoastCraft` (`CS`): `{ "date": "2026-12-26", "minCoverage": 2 }` (year-end sale spike).
   - `KetoKraft` (`CS`): `{ "weekday": 1, "minCoverage": 2 }` (Monday volume override reinforcing `minCoverage: 2`).

---

## 1. Pods and Leads (6 Pods)

| Pod | Lead | Lead Email | Employee Count |
| --- | --- | --- | --- |
| Alpha Pod | Aarav Sharma | `aarav.sharma@covergrid.in` | 5 |
| Beacon Pod | Ananya Gupta | `ananya.gupta@covergrid.in` | 6 |
| Crest Pod | Neha Kulkarni | `neha.kulkarni@covergrid.in` | 5 |
| Delta Pod | Rahul Chatterjee | `rahul.chatterjee@covergrid.in` | 6 |
| Echo Pod | Manish Tiwari | `manish.tiwari@covergrid.in` | 4 |
| Flux Pod | Suresh Shetty | `suresh.shetty@covergrid.in` | 6 |

---

## 2. Employees by Pod (32 Employees)

| Pod | Name | Lead | Preferred Off Days | Max Consecutive Work Days |
| --- | --- | --- | --- | --- |
| Alpha Pod | Aarav Sharma | Yes | `[0]` (Sun) | 6 |
| Alpha Pod | Priya Nair | No | `[6]` (Sat) | 6 |
| Alpha Pod | Rohan Verma | No | `[0, 6]` (Sun, Sat) | 5 |
| Alpha Pod | Sneha Iyer | No | `[3]` (Wed) | 6 |
| Alpha Pod | Kabir Mehta | No | `[0]` (Sun) | 6 |
| Beacon Pod | Ananya Gupta | Yes | `[0]` (Sun) | 6 |
| Beacon Pod | Vikram Joshi | No | `[0]` (Sun) | 6 |
| Beacon Pod | Meera Krishnan | No | `[6]` (Sat) | 6 |
| Beacon Pod | Arjun Reddy | No | `[]` | 6 |
| Beacon Pod | Kavya Menon | No | `[0, 6]` (Sun, Sat) | 5 |
| Beacon Pod | Siddharth Rao | No | `[3]` (Wed) | 6 |
| Crest Pod | Neha Kulkarni | Yes | `[0]` (Sun) | 6 |
| Crest Pod | Aditya Deshmukh | No | `[0]` (Sun) | 6 |
| Crest Pod | Pooja Bansal | No | `[6]` (Sat) | 6 |
| Crest Pod | Karan Malhotra | No | `[]` | 6 |
| Crest Pod | Divya Pillai | No | `[0]` (Sun) | 5 |
| Delta Pod | Rahul Chatterjee | Yes | `[0]` (Sun) | 6 |
| Delta Pod | Ishita Sen | No | `[6]` (Sat) | 6 |
| Delta Pod | Nikhil Agarwal | No | `[0]` (Sun) | 6 |
| Delta Pod | Tanvi Kapoor | No | `[0, 6]` (Sun, Sat) | 5 |
| Delta Pod | Varun Bhatia | No | `[3]` (Wed) | 6 |
| Delta Pod | Shreya Bose | No | `[]` | 6 |
| Echo Pod | Manish Tiwari | Yes | `[0]` (Sun) | 6 |
| Echo Pod | Ritu Saxena | No | `[6]` (Sat) | 6 |
| Echo Pod | Deepak Choudhary | No | `[0]` (Sun) | 6 |
| Echo Pod | Nandini Hegde | No | `[3]` (Wed) | 6 |
| Flux Pod | Suresh Shetty | Yes | `[0]` (Sun) | 6 |
| Flux Pod | Aishwarya Pawar | No | `[6]` (Sat) | 6 |
| Flux Pod | Gaurav Mishra | No | `[0]` (Sun) | 6 |
| Flux Pod | Swati Deshpande | No | `[0, 6]` (Sun, Sat) | 5 |
| Flux Pod | Pranav Kulkarni | No | `[]` | 6 |
| Flux Pod | Zoya Khan | No | `[0]` (Sun) | 6 |

---

## 3. Brand-by-Brand Assignments (24 Brands)

### Single-Resource Brands (19)

| # | Brand | Pod | Processes & Calendars | Assigned Employee (Role) |
| --- | --- | --- | --- | --- |
| 1 | GlowVeda | Alpha Pod | `CS` (`ALL_365`), `ACC` (`EXCEPT_SUN_AND_HOLIDAYS`) | Aarav Sharma (`PRIMARY`) |
| 2 | KhaadiCraft | Alpha Pod | `CS` (`EXCEPT_HOLIDAYS`), `NDR` (`EXCEPT_SUN_AND_HOLIDAYS`) | Priya Nair (`PRIMARY`) |
| 3 | NutriCrunch | Alpha Pod | `CS` (`ALL_365`), `RETENTION` (`EXCEPT_HOLIDAYS`) | Rohan Verma (`PRIMARY`) |
| 4 | PawPure | Beacon Pod | `CS` (`ALL_365`), `NDR` (`EXCEPT_HOLIDAYS`) | Ananya Gupta (`PRIMARY`) |
| 5 | VedaHerbals | Beacon Pod | `CS` (`EXCEPT_HOLIDAYS`), `ACC` (`EXCEPT_SUN_AND_HOLIDAYS`) | Vikram Joshi (`PRIMARY`) |
| 6 | BreezeWear | Beacon Pod | `CS` (`EXCEPT_SUN_AND_HOLIDAYS`) | Meera Krishnan (`PRIMARY`) |
| 7 | SpiceBox | Beacon Pod | `CS` (`ALL_365`), `NDR` (`ALL_365`) | Arjun Reddy (`PRIMARY`) |
| 8 | AuraSkin | Crest Pod | `CS` (`ALL_365`), `RETENTION` (`EXCEPT_SUN_AND_HOLIDAYS`) | Neha Kulkarni (`PRIMARY`) |
| 9 | MunchMate | Crest Pod | `CS` (`ALL_365`) | Aditya Deshmukh (`PRIMARY`) |
| 10 | TailWag | Crest Pod | `CS` (`ALL_365`), `NDR` (`EXCEPT_HOLIDAYS`) | Pooja Bansal (`PRIMARY`) |
| 11 | Loomora | Delta Pod | `CS` (`EXCEPT_SUN_AND_HOLIDAYS`), `ACC` (`EXCEPT_SUN_AND_HOLIDAYS`) | Rahul Chatterjee (`PRIMARY`) |
| 12 | ZestBite | Delta Pod | `CS` (`ALL_365`) | Ishita Sen (`PRIMARY`) |
| 13 | SilkRoot | Delta Pod | `CS` (`EXCEPT_HOLIDAYS`), `RETENTION` (`EXCEPT_HOLIDAYS`) | Ishita Sen (`PRIMARY`) |
| 14 | RoastCraft | Echo Pod | `CS` (`ALL_365`, override `2026-12-26 -> 2`) | Manish Tiwari (`PRIMARY`) |
| 15 | Pawsome | Echo Pod | `CS` (`EXCEPT_HOLIDAYS`) | Ritu Saxena (`PRIMARY`) |
| 16 | ThreadLine | Echo Pod | `CS` (`EXCEPT_SUN_AND_HOLIDAYS`), `NDR` (`EXCEPT_SUN_AND_HOLIDAYS`) | Ritu Saxena (`PRIMARY`) |
| 17 | DewDrop | Flux Pod | `CS` (`ALL_365`), `ACC` (`EXCEPT_HOLIDAYS`) | Suresh Shetty (`PRIMARY`) |
| 18 | CrunchCo | Flux Pod | `CS` (`ALL_365`) | Aishwarya Pawar (`PRIMARY`) |
| 19 | FurHaven | Flux Pod | `CS` (`EXCEPT_SUN_AND_HOLIDAYS`), `NDR` (`EXCEPT_SUN_AND_HOLIDAYS`) | Aishwarya Pawar (`PRIMARY`) |

### Multi-Employee Brands (5)

| # | Brand | Pod | Pattern | Process | Calendar | Min Coverage | Assignments |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20 | UrbanThread | Alpha Pod | Split by process | `CS` | `ALL_365` | 1 | Sneha Iyer (`PRIMARY`) |
| 20 | UrbanThread | Alpha Pod | Split by process | `ACC` | `EXCEPT_HOLIDAYS` | 1 | Kabir Mehta (`PRIMARY`) |
| 20 | UrbanThread | Alpha Pod | Split by process | `NDR` | `EXCEPT_SUN_AND_HOLIDAYS` | 1 | Priya Nair (`PRIMARY`) |
| 21 | PurePetal | Crest Pod | Split by process | `CS` | `ALL_365` | 1 | Karan Malhotra (`PRIMARY`) |
| 21 | PurePetal | Crest Pod | Split by process | `ACC` | `EXCEPT_SUN_AND_HOLIDAYS` | 1 | Divya Pillai (`PRIMARY`) |
| 21 | PurePetal | Crest Pod | Split by process | `NDR` | `EXCEPT_HOLIDAYS` | 1 | Aditya Deshmukh (`PRIMARY`) |
| 22 | KetoKraft | Delta Pod | Shared (`minCoverage: 2`) | `CS` | `EXCEPT_SUN_AND_HOLIDAYS` | 2 (Mon override: 2) | Nikhil Agarwal (`PRIMARY`), Tanvi Kapoor (`PRIMARY`) |
| 23 | VelvetPaws | Echo Pod | 3-employee w/ `BACKUP` | `CS` | `EXCEPT_HOLIDAYS` | 1 | Deepak Choudhary (`PRIMARY`), Nandini Hegde (`BACKUP`) |
| 23 | VelvetPaws | Echo Pod | 3-employee w/ `BACKUP` | `RETENTION` | `EXCEPT_SUN_AND_HOLIDAYS` | 1 | Manish Tiwari (`PRIMARY`) |
| 24 | ZenHydrate | Flux Pod | Overlapping assignments | `CS` | `ALL_365` | 1 | Gaurav Mishra (`PRIMARY`), Swati Deshpande (`PRIMARY`) |
| 24 | ZenHydrate | Flux Pod | Overlapping assignments | `RETENTION` | `EXCEPT_HOLIDAYS` | 1 | Gaurav Mishra (`PRIMARY`) |

---

## 4. Calendar Type Distribution (43 Processes)

| Calendar Type | Count | Share |
| --- | --- | --- |
| `ALL_365` | 15 | 34.9% |
| `EXCEPT_HOLIDAYS` | 15 | 34.9% |
| `EXCEPT_SUN_AND_HOLIDAYS` | 13 | 30.2% |

---

## 5. Holidays (Dec 2026 – Jan 2027)

Illustrative subset of Indian public holidays (editable in the UI):

| Date | Weekday | Holiday Name |
| --- | --- | --- |
| `2026-12-25` | Friday | Christmas Day |
| `2027-01-01` | Friday | New Year's Day |
| `2027-01-14` | Thursday | Makar Sankranti / Pongal |
| `2027-01-26` | Tuesday | Republic Day |

---

## 6. Leaves (Dec 2026 – Jan 2027)

| Date | Weekday | Employee | Type | Status | Note |
| --- | --- | --- | --- | --- | --- |
| `2026-12-21` | Monday | Tanvi Kapoor | `PLANNED` | `APPROVED` | Family wedding (Scenario c: `minCoverage` 2 clash) |
| `2026-12-28` | Monday | Aarav Sharma | `PLANNED` | `APPROVED` | Year-end break (Scenario a: single-employee `ALL_365` gap) |
| `2026-12-29` | Tuesday | Priya Nair | `PLANNED` | `APPROVED` | Personal leave |
| `2027-01-04` | Monday | Vikram Joshi | `PLANNED` | `APPROVED` | Outstation travel |
| `2027-01-08` | Friday | Karan Malhotra | `COMP_OFF` | `APPROVED` | Comp-off for Christmas Day coverage |
| `2027-01-15` | Friday | Neha Kulkarni | `PLANNED` | `APPROVED` | Post-Sankranti family visit |
| `2027-01-19` | Tuesday | Deepak Choudhary | `PLANNED` | `APPROVED` | Medical appointment (Scenario b: backup required) |
| `2027-01-22` | Friday | Varun Bhatia | `PLANNED` | `APPROVED` | Personal errand |

---

## 7. Deliberate Conflict Scenarios

| Scenario | Brand / Process | Date | Why It Triggers | Expected Available vs Required |
| --- | --- | --- | --- | --- |
| **(a)** Single-employee `ALL_365` brand, no backup | `GlowVeda` `CS` (`ALL_365`) | `2026-12-28` (Mon) — and any weekly off | Only Aarav Sharma (`PRIMARY`) is assigned; on `2026-12-28` he has an approved `PLANNED` leave. | **0 available vs 1 required** (hard gap) |
| **(b)** 3-employee brand, leave covered with 0 slack | `VelvetPaws` `CS` (`EXCEPT_HOLIDAYS`) | `2027-01-19` (Tue, open) | `PRIMARY` Deepak Choudhary is on `PLANNED` leave; `BACKUP` Nandini Hegde (prefers Wed off) is available on Tuesday. | **1 available (Backup) vs 1 required** (0 slack) |
| **(c)** `minCoverage: 2` process with leave clash | `KetoKraft` `CS` (`EXCEPT_SUN_AND_HOLIDAYS`) | `2026-12-21` (Mon, open, not holiday) | Both Nikhil Agarwal and Tanvi Kapoor are needed for `minCoverage: 2`; Tanvi Kapoor is on `PLANNED` leave. | **1 available vs 2 required** (shortfall of 1) |
