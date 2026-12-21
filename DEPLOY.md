# Deploying CoverGrid (Vercel + Supabase)

This guide walks through deploying CoverGrid from scratch. There is **no login or authentication** on the app — once deployed, anyone with the URL can view and edit rosters.

---

## 1. Push to GitHub

Create a **public** GitHub repository and push your local branch:

```bash
git add .
git commit -m "Prepare CoverGrid for deployment"
git remote add origin <REPO_URL>
git push -u origin main
```

---

## 2. Import in Vercel & Set Environment Variables

1. Open [Vercel](https://vercel.com) → **Add New… → Project** → import your GitHub repository.
2. Under **Environment Variables**, add the three required variables (copy values from your Supabase project's **Connect** panel and your Vercel domain):

| Variable | Value | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1` | Transaction pooler (port `6543`). Must include `?pgbouncer=true&connection_limit=1`. |
| `DIRECT_URL` | `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres` | Direct / session connection (port `5432`), used for `db:push`. |
| `NEXT_PUBLIC_SITE_URL` | `https://your-project.vercel.app` | Used for Next.js `metadataBase` and Open Graph metadata. |
| `NEXT_PUBLIC_UNICORN_PROJECT_ID` | *(optional)* | Leave unset to use the built-in `DotField` canvas hero. |

3. Deploy. Vercel runs `postinstall` (`prisma generate`) and `next build` automatically, with serverless functions pinned to `dub1` via [`vercel.json`](vercel.json).

---

## 3. Push the Database Schema & Enable RLS

Run `db:push` locally pointing at your production `.env` (or via Vercel CLI `vercel env pull .env.production.local`):

```bash
npm run db:push
```

Then open your **Supabase Dashboard → SQL Editor**, paste the contents of [`prisma/enable-rls.sql`](prisma/enable-rls.sql), and click **Run** so Row Level Security is enabled on every `public` table (including `TemporaryCover`).

---

## 4. Seed Production Data (Run Once)

> **Warning:** **`npm run db:seed` clears and re-inserts the seeded tables, so running it on production later WIPES any leaves, manual edits, rosters, or temporary covers the reviewer has made. Run it exactly once before submitting, and again only if you want to reset the demo.**

```bash
npm run db:seed
```

---

## 5. Verify Live Numbers

1. Open your Vercel URL and visit `/api/health` — it should return `{"ok":true}`.
2. Open `/app/roster` for **December 2026** and click **Generate roster** (or view the Dashboard at `/app` once generated).
3. Expected numbers for **2026-12** on freshly seeded data:
   - **Employees**: `32`
   - **Brands**: `24`
   - **Processes**: `43`
   - **Mandatory conflicts**: `129` (`121` process gaps + `8` cross-brand gaps)
   - **Preference conflicts**: `49`
   - **Coverage**: `90%`

---

## 6. Troubleshooting

| Symptom / Error | Cause | Fix |
| --- | --- | --- |
| `P1001: Can't reach database server` | Wrong host/port, paused Supabase project, or firewall blocking port `5432`. | Wake the Supabase project in the dashboard; use port `6543` for `DATABASE_URL` and port `5432` for `DIRECT_URL`. |
| `prepared statement "s0" already exists` | Missing `?pgbouncer=true` on Supavisor transaction pooler (`6543`). | Append `?pgbouncer=true&connection_limit=1` to `DATABASE_URL` in Vercel and redeploy. |
| Blank page or `"Something went wrong"` on `/app` | Tables not pushed, RLS blocking without `prisma` connection, or `DATABASE_URL` missing. | Run `npm run db:push`, verify `DATABASE_URL` in Vercel, and check `/api/health`. |
| Stale roster or conflict numbers after editing | Browser cache or uncommitted edit. | Hard-refresh the page; every `/app/*` page uses `connection()` and computes `validateRoster` fresh on load. |
