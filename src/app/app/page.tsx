import { connection } from "next/server";
import { getDashboardData } from "@/lib/queries";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  await connection();
  const data = await getDashboardData();
  return <DashboardClient data={data} />;
}
