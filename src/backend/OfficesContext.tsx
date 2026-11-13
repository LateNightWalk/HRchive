import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type Office = {
  id: string; // uuid, used for keys and selection
  code: string;
  name: string;
  parent_office_id: string | null; // uuid
  head_employee_id: string | null; // head_employee_id uuid null,
  address: string | null; // address text null,
  is_active: boolean; // is_active boolean not null default true,
  created_at: string; // created_at timestamp with time zone not null default now(),
  updated_at: string; // updated_at timestamp with time zone not null default now(),
};

type OfficeRow = {
  id: string;
  code: string;
  name: string;
  parent_office_id: string | null;
  head_employee_id: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

const toOffice = (r: OfficeRow): Office => ({
  id: r.id,
  code: r.code,
  name: r.name,
  parent_office_id: r.parent_office_id,
  head_employee_id: r.head_employee_id,
  address: r.address,
  is_active: r.is_active,
  created_at: r.created_at,
  updated_at: r.updated_at,
});

type OfficeCtx = {
  offices: Office[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const OfficesContext = createContext<OfficeCtx>({
  offices: [],
  loading: true,
  error: null,
  refresh: async () => {},
});

export function OfficesProvider({ children }: { children: ReactNode }) {
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("offices")
      .select("*")
      .order("name");

    if (error) {
      console.error(error.code, error.message);
      setError(error.message);
    } else {
      setError(null);
      setOffices((data as OfficeRow[]).map(toOffice));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <OfficesContext.Provider value={{ offices, loading, error, refresh }}>
      {children}
    </OfficesContext.Provider>
  );
}
