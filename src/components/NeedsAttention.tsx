import { useEffect, useState } from "react";
import { useEmployees } from "../backend/EmployeesContext";
import { useProfiles } from "../backend/ProfilesContext";

export default function NeedsAttention({ isAdmin, onOpen }: {
  isAdmin: boolean;
  onOpen: (page: "employees" | "admin", id: string) => void;
}) {
  const employees = useEmployees();
  const profiles = useProfiles();
  const [showAccounts, setShowAccounts] = useState(false);
  const [showAllEmployees, setShowAllEmployees] = useState(false);
  const pending = profiles.profiles.filter((profile) => profile.status.trim().toLowerCase() === "pending");
  const incomplete = employees.employees.filter((employee) => !employee.position_id || !employee.office_name.trim() || employee.office_name.trim().toLowerCase() === "unassigned" || employee.office_reference_missing || employee.position_reference_missing || employee.office_inactive || employee.position_inactive);

  useEffect(() => {
    const refresh = () => {
      void employees.refresh();
      if (isAdmin) void profiles.refresh();
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [employees.refresh, profiles.refresh, isAdmin]);

  const count = (loading: boolean, error: string | null, value: number) => loading ? "…" : error ? "—" : value;
  return <div className="dash-list">
    {isAdmin && <>
      <div className="dash-attention">
        <span className="dash-count">{count(profiles.loading, profiles.error, pending.length)}</span>
        <div><b>Pending account approvals</b><p>{profiles.loading ? "Checking registration requests…" : profiles.error ? "Unable to load account approvals." : pending.length ? "Registration requests awaiting your approval." : "No accounts awaiting approval."}</p></div>
        {profiles.error ? <button type="button" className="dash-link" onClick={() => void profiles.refresh()}>Retry</button> : <button type="button" className="dash-link" disabled={profiles.loading || !pending.length} aria-expanded={showAccounts} aria-controls="attention-accounts" onClick={() => setShowAccounts(!showAccounts)}>{showAccounts ? "Hide" : "Review"}</button>}
      </div>
      {showAccounts && !profiles.loading && !profiles.error && pending.length > 0 && <div className="dash-assignment-preview" id="attention-accounts"><p className="dash-preview-label">Accounts awaiting approval</p>{pending.map((profile) => <button type="button" className="dash-list-row" key={profile.id} onClick={() => onOpen("admin", profile.id)}><span><b>{profile.full_name || profile.email}</b><small>{profile.email}</small></span><span className="dash-record-action">Review account</span></button>)}</div>}
    </>}
    <div className="dash-attention">
      <span className="dash-count">{count(employees.loading, employees.error, incomplete.length)}</span>
      <div><b>Incomplete work assignments</b><p>{employees.loading ? "Checking employee assignments…" : employees.error ? "Unable to load employee records." : incomplete.length ? "Employees without an active position or department, or with a missing reference." : "All employees have an active position and department."}</p></div>
      {employees.error ? <button type="button" className="dash-link" onClick={() => void employees.refresh()}>Retry</button> : <button type="button" className="dash-link" disabled={employees.loading || !incomplete.length} aria-expanded={showAllEmployees} aria-controls="attention-employees" onClick={() => setShowAllEmployees(!showAllEmployees)}>{showAllEmployees ? "Show less" : "Review"}</button>}
    </div>
    {!employees.loading && !employees.error && incomplete.length > 0 && <div className="dash-assignment-preview" id="attention-employees"><p className="dash-preview-label">Employees to review</p>{(showAllEmployees ? incomplete : incomplete.slice(0, 3)).map((employee) => {
      const noDepartment = !employee.office_name.trim() || employee.office_name.trim().toLowerCase() === "unassigned";
      const reason = employee.position_reference_missing && employee.office_reference_missing ? "Position and office missing / deleted" : employee.position_reference_missing ? "Position missing / deleted" : employee.office_reference_missing ? "Office missing / deleted" : employee.position_inactive && employee.office_inactive ? "Position and office inactive" : employee.position_inactive ? "Position inactive" : employee.office_inactive ? "Office inactive" : !employee.position_id && noDepartment ? "Position and department not assigned" : !employee.position_id ? "Position not assigned" : "Department not assigned";
      return <button type="button" className="dash-list-row" key={employee.id} onClick={() => onOpen("employees", employee.id)} aria-label={`Open ${employee.name}: ${reason}`}><span className="dash-schedule-person"><span className="dash-employee-avatar" aria-hidden="true">{employee.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("")}</span><span><b>{employee.name}</b><small>{reason}</small></span></span><span className="dash-record-action">Open</span></button>;
    })}{incomplete.length > 3 && <button type="button" className="dash-link dash-more" onClick={() => setShowAllEmployees(!showAllEmployees)}>{showAllEmployees ? "Show fewer employees" : `View all ${incomplete.length} employees`}</button>}</div>}
  </div>;
}
