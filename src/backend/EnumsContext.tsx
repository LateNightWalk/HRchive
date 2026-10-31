import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

type Enums = Record<string, string[]>;

const EnumsContext = createContext<Enums>({});

export function EnumsProvider({ children }: { children: ReactNode }) {
  const [enums, setEnums] = useState<Enums>({});

  useEffect(() => {
    supabase.rpc("get_enums").then(({ data, error }) => {
      if (error) console.error(error);
      else setEnums((data as Enums) ?? {});
    });
  }, []);

  return (
    <EnumsContext.Provider value={enums}>{children}</EnumsContext.Provider>
  );
}

export const useEnums = () => useContext(EnumsContext);
