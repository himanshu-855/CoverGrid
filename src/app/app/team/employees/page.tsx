import { connection } from "next/server";
import { getEmployeesWithDetails } from "@/lib/queries";
import { EmployeesClient } from "./employees-client";

export const instant = false;

export default async function EmployeesPage() {
  await connection();
  const { pods, employees } = await getEmployeesWithDetails();
  return <EmployeesClient pods={pods} employees={employees} />;
}
