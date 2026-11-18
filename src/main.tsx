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
      <h1>Kailangan ng Supabase configuration</h1>
      <p>Palitan ang placeholders sa <code>.env</code> ng totoong values ng project ninyo:</p>
      <ul>
        <li><code>VITE_SUPABASE_URL</code></li>
        <li><code>VITE_SUPABASE_PUBLISHABLE_KEY</code></li>
      </ul>
      <p>Pagkatapos mag-save, ihinto ang server gamit ang Ctrl + C at patakbuhin ulit ang <code>npm.cmd run dev</code>.</p>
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
      root.render(<p role="alert">Hindi ma-load ang app. Tingnan ang browser Console para sa detalye.</p>);
    });
}
