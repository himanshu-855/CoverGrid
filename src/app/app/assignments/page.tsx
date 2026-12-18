import { connection } from "next/server";
import { getAssignmentsMatrixData } from "@/lib/queries";
import { AssignmentsClient } from "./assignments-client";

export const instant = false;

export default async function AssignmentsPage() {
  await connection();
  const data = await getAssignmentsMatrixData();
  return <AssignmentsClient {...data} />;
}
