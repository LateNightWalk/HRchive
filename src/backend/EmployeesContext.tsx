import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type Employee = {
  id: string;
  agency_employee_no: string;
  surname: string;
  first_name: string;
  middle_name: string | null;
  name_extension: string | null;
  name: string;
  birth_date: string;
  birth_place: string | null;
  sex: string;
  civil_status: string;
  civil_status_other: string | null;
  height_m: number | null;
  weight_kg: number | null;
  blood_type: string | null;
  gsis_id_no: string | null;
  pagibig_id_no: string | null;
  philhealth_no: string | null;
  sss_no: string | null;
  tin: string | null;
  umid_no: string | null;
  philsys_no: string | null;
  citizenship: string;
  is_dual_citizen: boolean;
  dual_citizenship_basis: string | null;
  dual_citizenship_country: string | null;
  telephone_no: string | null;
  mobile_no: string | null;
  email: string | null;
  photo_path: string | null;
  employee_status: string;
  status: string;
  date_hired: string | null;
  date_separated: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  office_id: string | null;
  position_id: string | null;
  office_name: string;
  position: string;
};

type EmployeeRow = Omit<Employee, "name" | "status" | "office_name" | "position">;
type OfficeRow = { id: string; name: string };
type PositionRow = { id: string; title: string; office_id: string | null };

type Ctx = {
  employees: Employee[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const EmployeesContext = createContext<Ctx>({
  employees: [],
  loading: true,
  error: null,
  refresh: async () => {},
});

export function EmployeesProvider({ children }: { children: ReactNode }) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [employeeResult, officeResult, positionResult] = await Promise.all([
      supabase.from("employees").select("*").is("deleted_at", null).order("surname"),
      supabase.from("offices").select("id, name"),
      supabase.from("positions").select("id, title, office_id"),
    ]);

    const loadError = employeeResult.error ?? officeResult.error ?? positionResult.error;
    if (loadError) {
      console.error(loadError.code, loadError.message);
      setError(loadError.message);
    } else {
      const offices = new Map(((officeResult.data ?? []) as OfficeRow[]).map((office) => [office.id, office.name]));
      const positions = new Map(((positionResult.data ?? []) as PositionRow[]).map((position) => [position.id, position]));
      setError(null);
      setEmployees(((employeeResult.data ?? []) as EmployeeRow[]).map((row) => {
        const position = row.position_id ? positions.get(row.position_id) : undefined;
        const assignedOfficeId = row.office_id ?? position?.office_id ?? null;
        return {
          ...row,
          name: [row.first_name, row.middle_name, row.surname, row.name_extension].filter(Boolean).join(" "),
          status: row.employee_status,
          office_name: (assignedOfficeId && offices.get(assignedOfficeId)) || "Unassigned",
          position: position?.title ?? "No position",
        };
      }));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <EmployeesContext.Provider value={{ employees, loading, error, refresh }}>
      {children}
    </EmployeesContext.Provider>
  );
}

export const useEmployees = () => useContext(EmployeesContext);
