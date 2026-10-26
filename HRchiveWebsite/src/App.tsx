import { useState, useEffect } from "react";
import AuthApp from "./pages/authApp";
import MainApp from "./pages/mainApp";
import { supabase } from "./lib/supabaseClient";

type Page = "login" | "register" | "dashboard";

export default function App() {
  const [page, setPage] = useState<Page>("login");
  const [loading, setLoading] = useState(true);

  // Old block-scoped variable
  // const [page, setPage] = useState<Page>(() => {
  //   // Allow direct dashboard access during local development
  //   if (import.meta.env.DEV && window.location.pathname === "/main") {
  //     return "dashboard";
  //   }
  //
  //   return "login";
  // });

  useEffect(() => {
    // 1. Fetch current active session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setPage("dashboard");
      } else {
        setPage("login");
      }
      setLoading(false);
    });

    // 2. Dynamically listen to auth state updates (e.g. login, logout)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setPage("dashboard");
      } else {
        setPage("login");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Show a blank screen or a loading spinner while validating session
  if (loading) {
    return <div>Loading authentication...</div>;
  }

  if (page === "dashboard") {
    return <MainApp />;
  }

  return <AuthApp page={page} onNavigate={setPage} />;
}
