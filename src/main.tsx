import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/authCSS.css";
import "./styles/mainCSS.css";
import { EnumsProvider } from "./backend/EnumsContext";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <EnumsProvider>
      <App />
    </EnumsProvider>
  </React.StrictMode>,
);
