// Deprecated
// import {
//   createContext,
//   useCallback,
//   useContext,
//   useEffect,
//   useState,
//   type ReactNode,
// } from "react";
// import { supabase } from "../lib/supabaseClient";
//
// export type ShiftAssignments = {
//   id: string; // uuid, used for keys and selection
//   employee: string; // uuid
//   shift_type: string; // uuid
//   created_at: string;
// };
//
// export type ShiftTypes = {
//   id: string; // uuid, used for keys and selection
//   created_at: string;
//   updated_at: string;
//   name: string;
//   start_time: string;
//   end_time: string;
//   code: string;
//   color_code: string;
//   is_active: boolean;
//   unpaid_break_minutes: number;
//   paid_break_minutes: number;
//   grace_period_in_minutes: number | null;
//   early_out_threshold_minutes: number | null;
//   total_paid_minutes: number;
//   crosses_midnight: boolean;
// };
//
// type AssignmentsRow = {
//   id: string; // uuid, used for keys and selection
//   employee: string; // uuid
//   shift_type: string; // uuid
//   created_at: string;
// };
//
// type TypesRow = {
//   id: string; // uuid, used for keys and selection
//   created_at: string;
//   updated_at: string;
//   name: string;
//   start_time: string;
//   end_time: string;
//   code: string;
//   color_code: string;
//   is_active: boolean;
//   unpaid_break_minutes: number;
//   paid_break_minutes: number;
//   grace_period_in_minutes: number | null;
//   early_out_threshold_minutes: number | null;
//   total_paid_minutes: number;
//   crosses_midnight: boolean;
// };
//
// const toShiftTypes = (r: TypesRow): ShiftTypes => ({
//   id: r.id,
//   created_at: r.updated_at,
//   updated_at: r.updated_at,
//   name: r.name,
//   start_time: r.start_time,
//   end_time: r.end_time,
//   code: r.code,
//   color_code: r.color_code,
//   is_active: r.is_active,
//   unpaid_break_minutes: r.unpaid_break_minutes,
//   paid_break_minutes: r.paid_break_minutes,
//   grace_period_in_minutes: r.grace_period_in_minutes,
//   early_out_threshold_minutes: r.early_out_threshold_minutes,
//   total_paid_minutes: r.total_paid_minutes,
//   crosses_midnight: r.crosses_midnight,
// });
//
// const toShiftAssignments = (r: AssignmentsRow): ShiftAssignments => ({
//   id: r.id,
//   employee: r.employee,
//   shift_type: r.shift_type,
//   created_at: r.created_at,
// });
//
// type TypesCtx = {
//   shift_types: ShiftTypes[];
//   loading: boolean;
//   error: string | null;
//   refresh: () => Promise<void>;
// };
//
// type AssignmentsCtx = {
//   shift_assignments: ShiftAssignments[];
//   loading: boolean;
//   error: string | null;
//   refresh: () => Promise<void>;
// };
//
// const TypesContext = createContext<TypesCtx>({
//   shift_types: [],
//   loading: true,
//   error: null,
//   refresh: async () => {},
// });
//
// const AssignmentsContext = createContext<AssignmentsCtx>({
//   shift_assignments: [],
//   loading: true,
//   error: null,
//   refresh: async () => {},
// });
//
// export function SchedulesProvider({ children }: { children: ReactNode }) {
//   const [shift_types, setShiftTypes] = useState<ShiftTypes[]>([]);
//   const [shift_assignments, setShiftAssignments] = useState<ShiftAssignments[]>(
//     [],
//   );
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//
//   const refresh = useCallback(async () => {
//     setLoading(true);
//     const { data, error } = await supabase
//       .from("shift_types")
//       .select("*")
//       .order("name");
//
//     if (error) {
//       console.error(error.code, error.message);
//       setError(error.message);
//     } else {
//       setError(null);
//       setShiftTypes((data as TypesRow[]).map(toShiftTypes));
//     }
//     setLoading(false);
//     const { data, error } = await supabase
//       .from("shift_assignments")
//       .select("*")
//       .order("created_at");
//
//     if (error) {
//       console.error(error.code, error.message);
//       setError(error.message);
//     } else {
//       setError(null);
//       setShiftTypes((data as TypesRow[]).map(toShiftTypes));
//     }
//     setLoading(false);
//   }, []);
//
//   useEffect(() => {
//     refresh();
//   }, [refresh]);
//
//   return (
//     <TypesContext.Provider value={{ shift_types, loading, error, refresh }}>
//       {children}
//     </TypesContext.Provider>
//   );
// }
//
// export const useShiftAssignments = () => useContext(AssignmentsContext);
// export const useShiftTypes = () => useContext(TypesContext);
