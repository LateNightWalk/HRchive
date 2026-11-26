import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type ShiftAssignments = {
  id: string; // uuid, used for keys and selection
  employee: string; // uuid
  shift_type: string; // uuid
  created_at: string;
  schedule_date: string;
};

type AssignmentsRow = {
  id: string; // uuid, used for keys and selection
  employee: string; // uuid
  shift_type: string; // uuid
  created_at: string;
  schedule_date: string;
};

const toShiftAssignments = (r: AssignmentsRow): ShiftAssignments => ({
  id: r.id,
  employee: r.employee,
  shift_type: r.shift_type,
  created_at: r.created_at,
  schedule_date: r.schedule_date,
});

type AssignmentsCtx = {
  shift_assignments: ShiftAssignments[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const AssignmentsContext = createContext<AssignmentsCtx>({
  shift_assignments: [],
  loading: true,
  error: null,
  refresh: async () => {},
});

export function SchedulesProvider({ children }: { children: ReactNode }) {
  const [shift_assignments, setShiftAssignments] = useState<ShiftAssignments[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("shift_assignments")
      .select("*")
      .order("schedule_date", { ascending: true });

    if (error) {
      console.error(error.code, error.message);
      setError(error.message);
    } else {
      setError(null);
      setShiftAssignments((data as AssignmentsRow[]).map(toShiftAssignments));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <AssignmentsContext.Provider
      value={{ shift_assignments, loading, error, refresh }}
    >
      {children}
    </AssignmentsContext.Provider>
  );
}

export const useShiftAssignments = () => useContext(AssignmentsContext);
