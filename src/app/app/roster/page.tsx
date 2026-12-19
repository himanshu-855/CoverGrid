import { Suspense } from "react";
import { connection } from "next/server";
import { getRosterPageData } from "@/lib/queries";
import { RosterClient } from "./roster-client";

const MONTH_RE = /^\d{4}-\d{2}$/;

async function RosterContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await connection();
  const resolved = await searchParams;
  const rawMonth = resolved.month ?? "2026-12";
  const month = MONTH_RE.test(rawMonth) ? rawMonth : "2026-12";

  const data = await getRosterPageData(month);
  return <RosterClient key={month} {...data} />;
}

export default function RosterPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="py-8 text-sm text-muted-foreground">
          Loading roster...
        </div>
      }
    >
      <RosterContent searchParams={searchParams} />
    </Suspense>
  );
}
