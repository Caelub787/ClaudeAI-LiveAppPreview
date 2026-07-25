import { Navigate, Route, Routes, Link, useLocation } from "react-router-dom";
import { isConfigured } from "./lib/storage";
import Settings from "./routes/Settings";
import ProjectList from "./routes/ProjectList";
import ProjectWorkspace from "./routes/ProjectWorkspace";

function RequireEngine({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  if (!isConfigured()) {
    return <Navigate to="/settings" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" style={{ fontWeight: 700, textDecoration: "none", color: "var(--text)" }}>
          Vibe Coding
        </Link>
        <Link to="/settings" className="muted" style={{ textDecoration: "none" }}>
          Settings
        </Link>
      </header>
      <Routes>
        <Route path="/settings" element={<Settings />} />
        <Route
          path="/"
          element={
            <RequireEngine>
              <ProjectList />
            </RequireEngine>
          }
        />
        <Route
          path="/projects/:id"
          element={
            <RequireEngine>
              <ProjectWorkspace />
            </RequireEngine>
          }
        />
      </Routes>
    </div>
  );
}
