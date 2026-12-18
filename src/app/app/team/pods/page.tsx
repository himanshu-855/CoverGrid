import { connection } from "next/server";
import { getPodsWithStats } from "@/lib/queries";
import { PodsClient } from "./pods-client";

export const instant = false;

export default async function PodsPage() {
  await connection();
  const pods = await getPodsWithStats();
  return <PodsClient pods={pods} />;
}
