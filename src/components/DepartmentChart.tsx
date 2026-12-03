import { useEffect, useState, type CSSProperties } from "react";
import { useEmployees } from "../backend/EmployeesContext";
import { useOffices } from "../backend/OfficesContext";

export default function DepartmentChart({
  onSelectedChange,
}: {
  onSelectedChange?: (department: string | null) => void;
}) {
  const employees = useEmployees();
  const offices = useOffices();
  const [selected, setSelected] = useState<string | null>(null);
  const selectDepartment = (name: string | null) => {
    setSelected(name);
    onSelectedChange?.(name);
  };
  useEffect(() => {
    const refresh = () => { void offices.refresh(); };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [offices.refresh]);
  if ((employees.loading || offices.loading)) return <p className="dash-empty" role="status">Loading department breakdown…</p>;
  if ((employees.error || offices.error)) return <div><p className="dash-empty" role="status">Unable to load department breakdown. Please try again later.</p><button type="button" className="dash-link dash-more" onClick={() => { void employees.refresh(); void offices.refresh(); }}>Retry loading departments</button></div>;

  const counts = new Map<string, number>();
  offices.offices.forEach((office) => counts.set(office.name.trim(), 0));
  employees.employees.forEach((employee) => {
    const officeName = employee.office_name.trim();
    const name = !officeName || officeName.toLowerCase() === "unassigned" ? "Unassigned" : officeName;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const rows = [...counts].sort(([a, ac], [b, bc]) => {
    if (a === "Unassigned") return 1;
    if (b === "Unassigned") return -1;
    return bc - ac || a.localeCompare(b);
  });
  if (!rows.length) return <p className="dash-empty">No departments or employee records yet.</p>;
  const maximum = Math.max(1, ...rows.map(([, value]) => value));
  const palette = ["#0f5b3c", "#34798a", "#70649a", "#477b61", "#a16a52", "#55749b", "#8b7040"];
  const departmentColors = new Map([...counts.keys()].filter((name) => name !== "Unassigned").sort((a, b) => a.localeCompare(b)).map((name, index) => [name, palette[index % palette.length]]));
  const selectedCount = selected === null ? null : counts.get(selected);
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  return <div className="dept-chart">
    <div className="dept-chart-hint"><span>Employees per department</span><span>Click a bar for details</span></div>
    <div className="dept-chart-vertical">
    <ul className="dept-chart-list" aria-label="Employee count by department">
      {rows.map(([name, value]) => <li className={`dept-chart-row${name === "Unassigned" ? " dept-chart-unassigned" : ""}`} key={name} style={{ "--dept-bar-color": name === "Unassigned" ? "#bc7a32" : departmentColors.get(name) } as CSSProperties} aria-label={`${name}: ${value} employees`}>
        <button type="button" className="dept-chart-select" aria-pressed={selected === name} aria-label={`${name}: ${value} employees. Show breakdown.`} onClick={() => selectDepartment(selected === name ? null : name)}>
        <span className="dept-chart-column"><b className="dept-chart-value" style={{ bottom: `${value / maximum * 140 + 8}px` }}>{value}</b><span className="dept-chart-bar" style={{ height: `${value / maximum * 140}px` }} aria-hidden="true" /></span>
        <span className="dept-chart-department">{name}</span>
        </button>
      </li>)}
    </ul>
    </div>
    {selectedCount !== undefined && selectedCount !== null && <div key={selected} className="dept-chart-selection" role="status"><b>{selected}</b><span>{selectedCount} {selectedCount === 1 ? "employee" : "employees"} <span aria-hidden="true">·</span> {total ? Math.round(selectedCount / total * 100) : 0}% of workforce</span></div>}
  </div>;
}

