-- Enable Row Level Security (RLS) on all public tables with no permissive policies.
-- CoverGrid accesses Postgres exclusively via Prisma (as the postgres role, which bypasses RLS).
-- This locks down Supabase Data API (anon / authenticated) access to all application tables.
-- Re-run after `prisma db push`:
--   npx prisma db execute --file prisma/enable-rls.sql --schema prisma/schema.prisma

ALTER TABLE "public"."Pod" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Employee" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Brand" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Process" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Assignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Holiday" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Leave" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Roster" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."RosterEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."TemporaryCover" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ChangeLog" ENABLE ROW LEVEL SECURITY;
