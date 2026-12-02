import type { ReactNode } from "react";
import { useEmployees } from "../backend/EmployeesContext";
import { useProfiles } from "../backend/ProfilesContext";
import { useShiftAssignments } from "../backend/ShiftAssignmentsContext";
import { useShiftTypes } from "../backend/ShiftTypesContext";
import "./DashboardOverview.css";

type Destination = "employees" | "admin" | "schedule" | "documents" | "history";

export default function DashboardOverview({ isAdmin, onNavigate, summary }: {
  isAdmin: boolean;
  summary: ReactNode;
  onNavigate: (page: Destination) => void;
}) {
  const employees = useEmployees();
  const profiles = useProfiles();
  const assignments = useShiftAssignments();
  const shifts = useShiftTypes();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => today.find((item) => item.type === type)?.value;
  const dateKey = `${part("year")}-${part("month")}-${part("day")}`;
  const dateLabel = new Date().toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const pending = profiles.profiles.filter((p) => p.status.toLowerCase() === "pending");
  const incomplete = employees.employees.filter((e) => !e.position_id || e.office_name === "Unassigned");
  const roster = assignments.shift_assignments.filter((a) => a.schedule_date === dateKey);
  const upcoming = assignments.shift_assignments.filter((a) => a.schedule_date > dateKey).sort((a, b) => a.schedule_date.localeCompare(b.schedule_date)).slice(0, 4);
  const recent = [...assignments.shift_assignments].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4);
  const employeeName = (id: string) => employees.employees.find((e) => e.id === id)?.name ?? "Employee unavailable";
  const shiftName = (id: string) => shifts.shift_types.find((s) => s.id === id)?.name ?? "Shift unavailable";
  const count = (loading: boolean, error: string | null, value: number) => loading ? "…" : error ? "—" : value;
  const scheduleState = assignments.loading || employees.loading || shifts.loading ? "Loading schedules…" : assignments.error || employees.error || shifts.error ? "Unable to load schedule details. Please try again later." : null;
  const panel = (title: string, subtitle: string, content: ReactNode, action?: Destination) => <section className="dash-panel"><div className="dash-panel-heading"><div><h2>{title}</h2><p>{subtitle}</p></div>{action && <button className="dash-link" onClick={() => onNavigate(action)}>View all</button>}</div>{content}</section>;
  const scheduleRows = (rows: typeof roster, empty: string) => scheduleState ? <p className="dash-empty" role="status">{scheduleState}</p> : rows.length ? <div className="dash-list">{rows.map((a) => <button className="dash-list-row" key={a.id} onClick={() => onNavigate("schedule")}><span><b>{employeeName(a.employee)}</b><small>{shiftName(a.shift_type)}</small></span><span className="dash-date">{new Date(`${a.schedule_date}T12:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</span></button>)}</div> : <p className="dash-empty">{empty}</p>;

  return <div className="records-page dash-overview">
    <div className="page-heading"><div><h1>Dashboard</h1><p>Overview of employee records and daily HR tasks.</p></div><span className="dash-today">{dateLabel}</span></div>
    {summary}
    <div className="dash-grid">
      {panel("Needs Attention", "Records that need your review", <div className="dash-list">
        {isAdmin && <div className="dash-attention"><span className="dash-count">{count(profiles.loading, profiles.error, pending.length)}</span><div><b>Pending account approvals</b><p>{profiles.error ? "Unable to load account approvals." : "Review registration requests for system access."}</p></div><button className="dash-link" onClick={() => onNavigate("admin")}>Review</button></div>}
        <div className="dash-attention"><span className="dash-count">{count(employees.loading, employees.error, incomplete.length)}</span><div><b>Incomplete work assignments</b><p>{employees.error ? "Unable to load employee records." : "Employees without a position or assigned office."}</p></div><button className="dash-link" onClick={() => onNavigate("employees")}>Review</button></div>
        {!employees.loading && !employees.error && incomplete.slice(0, 3).map((e) => <div className="dash-note" key={e.id}><b>{e.name}</b><span>{!e.position_id ? "No position assigned" : "No office assigned"}</span></div>)}
      </div>)}
      {panel("Today’s Schedule", "Duty assignments for today · Asia/Manila", scheduleRows(roster.slice(0, 4), "No shift assignments for today."), "schedule")}
      {panel("Upcoming Schedule", "Next scheduled duty assignments", scheduleRows(upcoming, "No upcoming shift assignments."), "schedule")}
      {panel("Recent Assignments", "Latest recorded shift assignments", scheduleRows(recent, "No shift assignments recorded yet."), "schedule")}
      {panel("Document Deadlines", "Renewals and submission reminders", <p className="dash-empty">Document due dates are not available yet. Deadlines will appear here once expiry tracking is connected.</p>)}
      {panel("Recent Activity", "Employee and document changes", <p className="dash-empty">Activity tracking is not connected yet. Verified record changes will appear here when available.</p>)}
    </div>
  </div>;
}
