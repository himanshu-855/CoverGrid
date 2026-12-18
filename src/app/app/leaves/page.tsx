import { connection } from "next/server";
import { getLeavesData } from "@/lib/queries";
import { LeavesClient } from "./leaves-client";

export const instant = false;

export default async function LeavesPage() {
  await connection();
  const { employees, leaves } = await getLeavesData();
  return <LeavesClient employees={employees} leaves={leaves} />;
}
