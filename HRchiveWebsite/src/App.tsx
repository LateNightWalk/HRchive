import { useState } from "react"
import AuthApp from "./pages/authApp"
import MainApp from "./pages/mainApp"

type Page = "login" | "register" | "dashboard"

export default function App() {
  const [page, setPage] = useState<Page>(() => {
    // Allow direct dashboard access during local development
    if (
      import.meta.env.DEV &&
      window.location.pathname === "/main"
    ) {
      return "dashboard"
    }

    return "login"
  })

  if (page === "dashboard") {
    return <MainApp />
  }

  return (
    <AuthApp
      page={page}
      onNavigate={setPage}
    />
  )
}