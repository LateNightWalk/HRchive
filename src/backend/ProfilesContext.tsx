import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type Profile = {
  id: string; // uuid, used for keys and selection
  agency_employee_no: string; // agency_employee_no, shown in the UI
  full_name: string;
  department: string;
  email: string;
  status: string;
  role: string;
  created_at: string;
};

type Row = {
  id: string;
  full_name: string;
  employee_number: string;
  department: string;
  email: string;
  status: string;
  role: string;
  created_at: string;
};

const toProfile = (r: Row): Profile => ({
  id: r.id,
  agency_employee_no: r.employee_number,
  full_name: r.full_name,
  department: r.department,
  status: r.status,
  email: r.email,
  role: r.role,
  created_at: r.created_at,
});

type Ctx = {
  profiles: Profile[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const ProfilesContext = createContext<Ctx>({
  profiles: [],
  loading: true,
  error: null,
  refresh: async () => {},
});

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at");

    if (error) {
      console.error(error.code, error.message);
      setError(error.message);
    } else {
      setError(null);
      setProfiles((data as Row[]).map(toProfile));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <ProfilesContext.Provider value={{ profiles, loading, error, refresh }}>
      {children}
    </ProfilesContext.Provider>
  );
}

export const useProfiles = () => useContext(ProfilesContext);
