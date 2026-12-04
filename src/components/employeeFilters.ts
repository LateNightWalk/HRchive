import type { Employee } from "../backend/EmployeesContext";

export type EmployeeFilter = "all" | "active" | "unassigned" | "leave";
export const employeeFilterLabels: Record<EmployeeFilter, string> = {
  all: "All employees", active: "Active employees", unassigned: "Unassigned employees", leave: "Employees on leave",
};
export function matchesEmployeeFilter(employee: Employee, filter: EmployeeFilter) {
  const status = employee.status.trim().toLowerCase().replace(/[_-]+/g, " ");
  if (filter === "active") return status === "active";
  if (filter === "leave") return status === "on leave";
  if (filter === "unassigned") return !employee.position_id || !employee.office_name.trim() || employee.office_name.trim().toLowerCase() === "unassigned" || employee.office_reference_missing || employee.position_reference_missing || employee.office_inactive || employee.position_inactive;
  return true;
}
