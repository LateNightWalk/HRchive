import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "../lib/supabaseClient";

export type AuditJson =
  | string
  | number
  | boolean
  | null
  | AuditJson[]
  | { [key: string]: AuditJson };

export type AuditLogEntry = {
  id: number;
  table_name: string;
  record_id: string | null;
  action: "INSERT" | "UPDATE" | "DELETE";
  changed_by: string | null;
  changed_at: string;
  old_data: { [key: string]: AuditJson } | null;
  new_data: { [key: string]: AuditJson } | null;
};

type AuditLogContextValue = {
  entries: AuditLogEntry[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadOlderEntries: () => Promise<void>;
};

const PAGE_SIZE = 200;
const AUDIT_LOG_COLUMNS =
  "id, table_name, record_id, action, changed_by, changed_at, old_data, new_data";

const AuditLogContext = createContext<AuditLogContextValue>({
  entries: [],
  loading: true,
  loadingMore: false,
  hasMore: false,
  error: null,
  refresh: async () => {},
  loadOlderEntries: async () => {},
});

export function AuditLogProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from("audit_log")
      .select(AUDIT_LOG_COLUMNS)
      .order("changed_at", { ascending: false })
      .order("id", { ascending: false })
      .range(0, PAGE_SIZE - 1);

    if (fetchError) {
      console.error("Could not load audit_log", fetchError.code, fetchError.message);
      setError(fetchError.message);
      setEntries([]);
      setHasMore(false);
    } else {
      const rows = (data ?? []) as AuditLogEntry[];
      setEntries(rows);
      setHasMore(rows.length === PAGE_SIZE);
      setError(null);
    }
    setLoading(false);
  }, []);

  const loadOlderEntries = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const { data, error: fetchError } = await supabase
      .from("audit_log")
      .select(AUDIT_LOG_COLUMNS)
      .order("changed_at", { ascending: false })
      .order("id", { ascending: false })
      .range(entries.length, entries.length + PAGE_SIZE - 1);

    if (fetchError) {
      console.error("Could not load older audit_log entries", fetchError.code, fetchError.message);
      setError(fetchError.message);
    } else {
      const rows = (data ?? []) as AuditLogEntry[];
      setEntries((current) => [...current, ...rows]);
      setHasMore(rows.length === PAGE_SIZE);
      setError(null);
    }
    setLoadingMore(false);
  }, [entries.length, hasMore, loadingMore]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <AuditLogContext.Provider
      value={{ entries, loading, loadingMore, hasMore, error, refresh, loadOlderEntries }}
    >
      {children}
    </AuditLogContext.Provider>
  );
}

export const useAuditLog = () => useContext(AuditLogContext);
