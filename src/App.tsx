import { useState, useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import AuthApp from "./pages/authApp";
import MainApp from "./pages/mainApp";
import { supabase } from "./lib/supabaseClient";

type Page = "login" | "register" | "dashboard";

export default function App() {
  const [page, setPage] = useState<Page>("login");
  // undefined = not known yet, null = signed out
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  // 1. Track the session. This also fires once on load with the current session.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Only go to the dashboard if the profile is approved.
  useEffect(() => {
    if (session === undefined) return;

    if (session === null) {
      setPage((p) => (p === "dashboard" ? "login" : p));
      setLoading(false);
      return;
    }

    let cancelled = false;

    supabase
      .from("profiles")
      .select("status")
      .eq("id", session.user.id)
      .single()
      .then(({ data }) => {
        if (cancelled) return;

        if (data?.status === "approved") {
          setPage("dashboard");
        } else {
          setPage((p) => (p === "dashboard" ? "login" : p));
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  if (loading) {
    return <div>Loading authentication...</div>;
  }

  if (page === "dashboard") {
    return <MainApp />;
  }

  return <AuthApp page={page} onNavigate={setPage} />;
}
