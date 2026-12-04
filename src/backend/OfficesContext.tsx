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
  parent_office_code: string | null; // uuid
  parent_office_name: string | null; // uuid
  head_employee: string | null; // head_employee_id uuid null,
  address: string | null; // address text null,
  is_active: boolean; // is_active boolean not null default true,
  created_at: string; // created_at timestamp with time zone not null default now(),
  updated_at: string; // updated_at timestamp with time zone not null default now(),
};

type OfficeRow = {
  id: string;
  code: string;
  name: string;
  parent_office_code: string | null;
  parent_office_name: string | null;
  head_employee: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

const toOffice = (r: OfficeRow): Office => ({
  id: r.id,
  code: r.code,
  name: r.name,
  parent_office_code: r.parent_office_code,
  parent_office_name: r.parent_office_name,
  head_employee: r.head_employee,
  address: r.address,
  is_active: r.is_active,
  created_at: r.created_at,
  updated_at: r.updated_at,
});

type OfficeCtx = {
  offices: Office[];
  loading: boolean;
  error: string | null;
  defaultAddress: string;
  setDefaultAddress: (address: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const configBucket = "app-config";
const configPath = "config.json";

const OfficesContext = createContext<OfficeCtx>({
  offices: [],
  loading: true,
  error: null,
  defaultAddress: "",
  setDefaultAddress: async () => {},
  refresh: async () => {},
});

export function OfficesProvider({ children }: { children: ReactNode }) {
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [defaultAddress, setDefaultAddressState] = useState("");

  useEffect(() => {
    let active = true;
    supabase.storage
      .from(configBucket)
      .download(configPath)
      .then(async ({ data, error }) => {
        if (error) {
          if (error.statusCode !== "404") console.error(error.message);
          return;
        }
        try {
          const config = JSON.parse(await data.text()) as {
            defaultOfficeAddress?: unknown;
          };
          if (active && typeof config.defaultOfficeAddress === "string") {
            setDefaultAddressState(config.defaultOfficeAddress);
          }
        } catch (parseError) {
          console.error("Could not parse Supabase config.json", parseError);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const setDefaultAddress = useCallback(async (address: string) => {
    const { error } = await supabase.storage.from(configBucket).upload(
      configPath,
      JSON.stringify({ defaultOfficeAddress: address }, null, 2),
      { contentType: "application/json", upsert: true },
    );
    if (error) throw error;
    setDefaultAddressState(address);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("office_directory")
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
    <OfficesContext.Provider
      value={{ offices, loading, error, defaultAddress, setDefaultAddress, refresh }}
    >
      {children}
    </OfficesContext.Provider>
  );
}

export const useOffices = () => useContext(OfficesContext);
