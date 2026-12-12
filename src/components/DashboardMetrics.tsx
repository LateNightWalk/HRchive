import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useEmployees } from "../backend/EmployeesContext";
import { useOffices } from "../backend/OfficesContext";
import { matchesEmployeeFilter, type EmployeeFilter } from "./employeeFilters";

export default function DashboardMetrics({ onOpen }: { onOpen: (tab: "employees" | "offices" | "documents", filter: EmployeeFilter, documentView?: "all" | "missing" | "unverified") => void }) {
  const employees = useEmployees();
  const offices = useOffices();
  const [notice, setNotice] = useState<string | null>(null);
  const [documentCount, setDocumentCount] = useState<number | null>(null);
  const [missingCount, setMissingCount] = useState<number | null>(null);
  const [unverifiedCount, setUnverifiedCount] = useState<number | null>(null);
  const [documentError, setDocumentError] = useState(false);
  const loadDocuments = useCallback(async () => {
    const [documentsResult, missingResult, unverifiedResult] = await Promise.all([
      supabase.from("employee_documents").select("employee_id, document_type_id").is("archived_at", null).is("archived_by", null),
      supabase.from("employee_missing_documents").select("employee_id"),
      supabase.from("employee_documents").select("id").eq("is_verified", false).is("archived_at", null).is("archived_by", null),
    ]);
    if (documentsResult.error || missingResult.error || unverifiedResult.error) {
      setDocumentError(true);
      return;
    }
    const docs = documentsResult.data ?? [];
    setDocumentCount(docs.length);
    setMissingCount((missingResult.data ?? []).length);
    setUnverifiedCount((unverifiedResult.data ?? []).length);
    setDocumentError(false);
  }, []);
  useEffect(() => { void loadDocuments(); }, [loadDocuments]);
  useEffect(() => {
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") void loadDocuments(); };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadDocuments]);
  const employeeCount = (filter: EmployeeFilter) => employees.loading ? "…" : employees.error ? "—" : String(employees.employees.filter((employee) => matchesEmployeeFilter(employee, filter)).length);
  type MetricCard = {
    label: string;
    value: string;
    icon: string;
    filter?: EmployeeFilter;
    tab?: "employees" | "offices" | "documents";
    documentView?: "all" | "missing" | "unverified";
    kind?: string;
    unavailable?: string;
  };
  const cards: MetricCard[] = [
    { label: "Total Employees", value: employeeCount("all"), icon: "dashboard/users-round.svg", filter: "all" as EmployeeFilter },
    { label: "Total Departments", value: offices.loading ? "…" : offices.error ? "—" : String(offices.offices.length), icon: "employee-details/building-2.svg", tab: "offices" as const },
    { label: "Active Employees", value: employeeCount("active"), icon: "dashboard/user-round-check.svg", filter: "active" as EmployeeFilter },
    { label: "Documents", value: documentError ? "—" : documentCount === null ? "…" : String(documentCount), icon: "dashboard/files.svg", tab: "documents" as const },
    { label: "Unverified Documents", value: documentError ? "—" : unverifiedCount === null ? "…" : String(unverifiedCount), icon: "dashboard/file-warning.svg", kind: "warning", tab: "documents" as const, documentView: "unverified" as const },
    { label: "Missing Documents", value: documentError ? "—" : missingCount === null ? "…" : String(missingCount), icon: "dashboard/file-warning.svg", tab: "documents" as const, documentView: "missing" as const },
    { label: "Unassigned Employees", value: employeeCount("unassigned"), icon: "employee-details/briefcase-business.svg", filter: "unassigned" as EmployeeFilter },
    { label: "Employees on Leave", value: employeeCount("leave"), icon: "dashboard/user-round-minus.svg", filter: "leave" as EmployeeFilter },
  ];
  return <>
    <div className="stats">{cards.map((card) => <button type="button" className="stat-card stat-card-button" data-stat={card.label} key={card.label} aria-label={`${card.label}: ${card.value}. ${card.unavailable ? "View availability details" : "View records"}`} onClick={() => {
      if (card.unavailable) { setNotice(card.unavailable); return; }
      setNotice(null);
      onOpen(card.tab ?? "employees", card.filter ?? "all", card.documentView);
    }}><span className={`stat-icon ${card.kind ?? ""}`}><img className="icon" src={`/assets/${card.icon}`} alt="" /></span><span className="stat-copy"><small>{card.label}</small><strong className={card.kind ?? ""}>{card.value}</strong></span></button>)}</div>
    {(notice || employees.error || offices.error || documentError) && <div className="dash-metric-notice" role="status"><p>{notice ?? "Some totals could not be loaded. Retry to refresh the records."}</p><button type="button" className="dash-link" onClick={() => { if (notice) setNotice(null); else { void employees.refresh(); void offices.refresh(); void loadDocuments(); } }}>{notice ? "Dismiss" : "Retry"}</button></div>}
  </>;
}
