import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getEngineToken, setEngineToken, clearEngineToken } from "../lib/storage";
import { establishSession, api } from "../lib/api";

export default function Settings() {
  const navigate = useNavigate();
  const [token, setToken] = useState(getEngineToken() ?? "");
  const [status, setStatus] = useState<"idle" | "connecting" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setStatus("connecting");
    setError(null);
    setEngineToken(token.trim());
    try {
      await establishSession();
      await api.health();
      navigate("/");
    } catch (err) {
      clearEngineToken();
      setStatus("error");
      setError(
        err instanceof Error
          ? `Couldn't connect: ${err.message}`
          : "Couldn't connect to the engine with that token."
      );
    }
  }

  return (
    <div className="container">
      <div className="card stack" style={{ maxWidth: 480, margin: "2rem auto" }}>
        <h2>Connect to your engine</h2>
        <p className="muted">
          This app is served from the same origin as your engine, so it just needs the{" "}
          <code>ENGINE_TOKEN</code> you generated during setup (see <code>docs/RUNBOOK.md</code>).
        </p>
        <form onSubmit={connect} className="stack">
          <input
            type="password"
            placeholder="Engine token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            autoFocus
            required
          />
          <button type="submit" disabled={status === "connecting"}>
            {status === "connecting" ? "Connecting…" : "Connect"}
          </button>
        </form>
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      </div>
    </div>
  );
}
