import { useState } from "react";
import { useEmployees } from "../backend/EmployeesContext";
import { useOffices } from "../backend/OfficesContext";
import { matchesEmployeeFilter, type EmployeeFilter } from "./employeeFilters";

export default function DashboardMetrics({ onOpen }: { onOpen: (tab: "employees" | "offices", filter: EmployeeFilter) => void }) {
  const employees = useEmployees();
  const offices = useOffices();
  const [notice, setNotice] = useState<string | null>(null);
  const employeeCount = (filter: EmployeeFilter) => employees.loading ? "…" : employees.error ? "—" : String(employees.employees.filter((employee) => matchesEmployeeFilter(employee, filter)).length);
  const cards = [
    { label: "Total Employees", value: employeeCount("all"), icon: "dashboard/users-round.svg", filter: "all" as EmployeeFilter },
    { label: "Total Departments", value: offices.loading ? "…" : offices.error ? "—" : String(offices.offices.length), icon: "employee-details/building-2.svg", tab: "offices" as const },
    { label: "Active Employees", value: employeeCount("active"), icon: "dashboard/user-round-check.svg", filter: "active" as EmployeeFilter },
    { label: "Documents", value: "—", icon: "dashboard/files.svg", unavailable: "Document records are not connected yet. A verified total will appear once document uploads and records are connected." },
    { label: "Pending Updates", value: "—", icon: "dashboard/clock.svg", kind: "warning", unavailable: "Pending update tracking is not configured yet. This count needs a defined review workflow and a connected source." },
    { label: "Missing Documents", value: "—", icon: "dashboard/file-warning.svg", unavailable: "Missing document tracking needs uploaded document records and a required document checklist for each employee." },
    { label: "Unassigned Employees", value: employeeCount("unassigned"), icon: "employee-details/briefcase-business.svg", filter: "unassigned" as EmployeeFilter },
    { label: "Employees on Leave", value: employeeCount("leave"), icon: "dashboard/user-round-minus.svg", filter: "leave" as EmployeeFilter },
  ];
  return <>
    <div className="stats">{cards.map((card) => <button type="button" className="stat-card stat-card-button" data-stat={card.label} key={card.label} aria-label={`${card.label}: ${card.value}. ${card.unavailable ? "View availability details" : "View records"}`} onClick={() => {
      if (card.unavailable) { setNotice(card.unavailable); return; }
      setNotice(null);
      onOpen(card.tab ?? "employees", card.filter ?? "all");
    }}><span className={`stat-icon ${card.kind ?? ""}`}><img className="icon" src={`/assets/${card.icon}`} alt="" /></span><span className="stat-copy"><small>{card.label}</small><strong className={card.kind ?? ""}>{card.value}</strong></span></button>)}</div>
    {(notice || employees.error || offices.error) && <div className="dash-metric-notice" role="status"><p>{notice ?? "Some totals could not be loaded. Retry to refresh the records."}</p><button type="button" className="dash-link" onClick={() => { if (notice) setNotice(null); else { void employees.refresh(); void offices.refresh(); } }}>{notice ? "Dismiss" : "Retry"}</button></div>}
  </>;
}
