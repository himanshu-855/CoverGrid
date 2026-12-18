Project: CoverGrid, a Smart Roster Management System (hiring assignment). Tagline: "Every brand covered, every day."
Priorities: reliable scheduling, accurate coverage, clear conflict detection over visual polish.

Stack: Next.js (App Router, TypeScript), Tailwind, shadcn/ui, React Bits (components), Prisma + Postgres, Vitest.

Engine rules:
- All scheduling logic lives in /lib/engine as pure functions (no DB, no UI imports).
- Never hardcode brands, processes or rules; everything is data-driven and editable in the UI.
- Operating calendar of a process is separate from an employee's working schedule.
- Distinguish hard constraints (must hold) from soft preferences (scored).
- Never silently produce an invalid roster; return explicit Conflict objects with type, severity, date, process, employees involved, explanation.
- Dates are date-only UTC strings (YYYY-MM-DD). No local-timezone Date math.
- Write Vitest tests for every engine function. Keep code simple and commented.

Frontend rules:
- Landing page (/): showpiece. Hero, animated sections, built from the Motionsites design I provide.
- App screens (/app/*): dashboard stats may use React Bits (count-up numbers, subtle transitions on cards and tabs).
- Roster grid, conflicts panel, CRUD tables: plain shadcn/ui, high contrast, no animation on grid cells, fast with 30+ employees x 31 days.
- Colour system: green = covered, amber = at risk, red = gap, grey = off/holiday.
- Grid scrolls horizontally with sticky employee-name column and sticky date header.
- Use React Bits by copying components into /components/react-bits, not by adding heavy dependencies. Respect prefers-reduced-motion.