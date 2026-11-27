import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type Position = {
  id: string; // uuid
  item_number: string | null; // unique
  title: string;
  salary_grade: number | null; // 1-33
  office_id: string | null; // uuid, references offices(id)
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type PositionCtx = {
  positions: Position[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const PositionsContext = createContext<PositionCtx>({
  positions: [],
  loading: true,
  error: null,
  refresh: async () => {},
});

export function PositionsProvider({ children }: { children: ReactNode }) {
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("positions")
      .select("*")
      .order("title");

    if (error) {
      console.error(error.code, error.message);
      setError(error.message);
    } else {
      setError(null);
      setPositions((data ?? []) as Position[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <PositionsContext.Provider value={{ positions, loading, error, refresh }}>
      {children}
    </PositionsContext.Provider>
  );
}

export const usePositions = () => useContext(PositionsContext);