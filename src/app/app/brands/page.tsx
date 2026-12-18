import { connection } from "next/server";
import { getBrandsAndProcessesByPod } from "@/lib/queries";
import { BrandsClient } from "./brands-client";

export const instant = false;

export default async function BrandsPage() {
  await connection();
  const pods = await getBrandsAndProcessesByPod();
  return <BrandsClient pods={pods} />;
}
