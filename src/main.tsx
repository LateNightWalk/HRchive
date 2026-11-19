import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/authCSS.css";
import "./styles/mainCSS.css";
const root = ReactDOM.createRoot(document.getElementById("root")!);
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
let validUrl = false;

try {
  const url = new URL(supabaseUrl ?? "");
  validUrl = url.protocol === "https:" || url.protocol === "http:";
} catch {
  validUrl = false;
}

if (!validUrl || !supabaseKey || supabaseKey.startsWith("your_")) {
  root.render(
    <main style={{ padding: "40px", maxWidth: "720px", margin: "0 auto", fontFamily: "sans-serif", color: "#1f2937", background: "white" }}>
      <h1>Requires Supabase configuration</h1>
    </main>,
  );
} else {
  Promise.all([import("./App"), import("./backend/EnumsContext")])
    .then(([{ default: App }, { EnumsProvider }]) => {
      root.render(
        <React.StrictMode>
          <EnumsProvider>
            <App />
          </EnumsProvider>
        </React.StrictMode>,
      );
    })
    .catch((error) => {
      console.error("App startup failed:", error);
      root.render(<p role="alert">Error: App unable to load. Check browser console for error details.</p>);
    });
}
