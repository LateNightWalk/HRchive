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
  id: string; // uuid, used for keys and selection
  agency_employee_no: string; // agency_employee_no, shown in the UI
  name: string;
  office_name: string;
  position: string;
  status: string;
  email: string | null;
  mobile: string | null;
  position_id: string | null;
};

type Row = {
  id: string;
  agency_employee_no: string;
  first_name: string;
  surname: string;
  name_extension: string | null;
  employee_status: string;
  mobile_no: string | null;
  email: string | null;
  updated_at: string;
  position_title: string | null;
  office_name: string | null;
  position_id: string | null;
};

const toEmployee = (r: Row): Employee => ({
  id: r.id,
  agency_employee_no: r.agency_employee_no,
  name: [r.first_name, r.surname, r.name_extension].filter(Boolean).join(" "),
  office_name: r.office_name ?? "Unassigned",
  position: r.position_title ?? "No position",
  status: r.employee_status,
  email: r.email,
  mobile: r.mobile_no,
  position_id: r.position_id,
});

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
    const { data, error } = await supabase
      .from("employee_directory")
      .select("*")
      .order("surname");

    if (error) {
      console.error(error.code, error.message);
      setError(error.message);
    } else {
      setError(null);
      setEmployees((data as Row[]).map(toEmployee));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <EmployeesContext.Provider value={{ employees, loading, error, refresh }}>
      {children}
    </EmployeesContext.Provider>
  );
}

export const useEmployees = () => useContext(EmployeesContext);
