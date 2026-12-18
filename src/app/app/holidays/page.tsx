import { connection } from "next/server";
import { getHolidaysList } from "@/lib/queries";
import { HolidaysClient } from "./holidays-client";

export const instant = false;

export default async function HolidaysPage() {
  await connection();
  const holidays = await getHolidaysList();
  return <HolidaysClient holidays={holidays} />;
}
