import { useEffect, useState, type ReactNode } from "react";
import { useEmployees } from "../backend/EmployeesContext";
import { useShiftAssignments } from "../backend/ShiftAssignmentsContext";
import { useShiftTypes } from "../backend/ShiftTypesContext";
import "./DashboardOverview.css";
import DepartmentChart from "./DepartmentChart";
import NeedsAttention from "./NeedsAttention";

type Destination = "employees" | "admin" | "schedule" | "documents" | "history";

export default function DashboardOverview({ isAdmin, onNavigate, onOpenRecord, onViewAssignments, onOpenDepartment, onOpenScheduleDate, summary }: {
  isAdmin: boolean;
  summary: ReactNode;
  onNavigate: (page: Destination) => void;
  onViewAssignments: () => void;
  onOpenRecord: (page: "employees" | "admin", id: string) => void;
  onOpenDepartment: (department: string | null) => void;
  onOpenScheduleDate: (date: string) => void;
}) {
  const employees = useEmployees();
  const assignments = useShiftAssignments();
  const shifts = useShiftTypes();
  const [now, setNow] = useState(() => new Date());
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => today.find((item) => item.type === type)?.value;
  const dateKey = `${part("year")}-${part("month")}-${part("day")}`;
  const dateLabel = now.toLocaleDateString("en-PH", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" });
  useEffect(() => {
    const refresh = () => {
      setNow(new Date());
      void assignments.refresh();
      void shifts.refresh();
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [assignments.refresh, shifts.refresh, dateKey]);
  const roster = assignments.shift_assignments.filter((a) => a.schedule_date === dateKey);
  const recent = [...assignments.shift_assignments].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4);
  const employeeName = (id: string) => employees.employees.find((e) => e.id === id)?.name ?? "Employee unavailable";
  const shiftName = (id: string) => shifts.shift_types.find((s) => s.id === id)?.name ?? "Shift unavailable";
  const scheduleState = assignments.loading || employees.loading || shifts.loading ? "Loading schedules…" : assignments.error || employees.error || shifts.error ? "Unable to load schedule details. Please try again later." : null;
  const panel = (title: string, subtitle: string, content: ReactNode, action?: Destination | (() => void)) => {
    const icon = title === "Needs Attention" ? "dashboard/file-warning.svg" : title === "Recent Assignments" ? "sidebar/history.svg" : title === "Employees by Department" ? "employee-details/building-2.svg" : "sidebar/calendar-days.svg";
    return <section className="dash-panel"><div className="dash-panel-heading"><div className="dash-panel-title"><span className="dash-panel-icon" aria-hidden="true"><img src={`/assets/${icon}`} alt="" /></span><div><h2>{title}</h2><p>{subtitle}</p></div></div>{action && <button className="dash-link" onClick={() => typeof action === "function" ? action() : onNavigate(action)}>View all</button>}</div>{content}</section>;
  };
  const scheduleItem = (id: string, name: string, shift: string, date: string, open: (date: string) => void = () => onNavigate("schedule")) => <button className="dash-list-row" key={id} onClick={() => open(date)}><span className="dash-schedule-person"><span className="dash-employee-avatar" aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("")}</span><span><b>{name}</b><small>{shift}</small></span></span><span className="dash-date">{new Date(`${date}T12:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</span></button>;
  const scheduleRows = (rows: typeof roster, empty: string, open?: (date: string) => void) => scheduleState ? <p className="dash-empty" role="status">{scheduleState}</p> : rows.length ? <div className="dash-list">{rows.map((a) => scheduleItem(a.id, employeeName(a.employee), shiftName(a.shift_type), a.schedule_date, open))}</div> : <p className="dash-empty">{empty}</p>;

  return <div className="records-page dash-overview">
    <div className="page-heading"><div><h1>Dashboard</h1><p>Overview of employee records and daily HR tasks.</p></div><div className="dash-today"><svg className="dash-today-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2" /></svg><div className="dash-today-copy"><span className="dash-today-label">Today</span><time dateTime={dateKey}>{dateLabel}</time></div></div></div>
    {summary}
    <div className="dash-grid">
      <div className="dash-column">
      {panel("Needs Attention", "Records that need your review", <NeedsAttention isAdmin={isAdmin} onOpen={onOpenRecord} />)}
      {panel(
        "Employees by Department",
        "Employee count across departments",
        <DepartmentChart onSelectedChange={setSelectedDepartment} />,
        () => onOpenDepartment(selectedDepartment),
      )}
      </div>
      <div className="dash-column">
      {panel("Today’s Schedule", "Duty assignments for today", <>
        {!scheduleState && roster.length > 0 && <p className="dash-schedule-summary">{roster.length} {roster.length === 1 ? "assignment" : "assignments"} today{roster.length > 4 ? " · Showing first 4" : ""}</p>}
        {scheduleRows(roster.slice(0, 4), "No shift assignments for today.", onOpenScheduleDate)}
        {(assignments.error || employees.error || shifts.error) && <button type="button" className="dash-link dash-more" onClick={() => { void assignments.refresh(); void employees.refresh(); void shifts.refresh(); }}>Retry loading schedules</button>}
      </>, "schedule")}
      {panel("Recent Assignments", "Latest created assignments · Dates show scheduled duty", <>{scheduleRows(recent, "No shift assignments recorded yet.", onViewAssignments)}{(assignments.error || employees.error || shifts.error) && <button type="button" className="dash-link dash-more" onClick={() => { void assignments.refresh(); void employees.refresh(); void shifts.refresh(); }}>Retry loading assignments</button>}</>, onViewAssignments)}
      </div>
    </div>
  </div>;
}
