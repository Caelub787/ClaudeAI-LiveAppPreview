import { useState } from "react";
import { api } from "../lib/api";
import { getEngineToken } from "../lib/storage";

type Tab = "export-zip" | "export-github" | "cloudflare-pages" | "github-pages";

async function downloadZip(projectId: string) {
  const res = await fetch(api.exportZipUrl(projectId), {
    headers: { Authorization: `Bearer ${getEngineToken()}` },
  });
  if (!res.ok) throw new Error(`Export failed: ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${projectId}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PublishDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("export-zip");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [repoFullName, setRepoFullName] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [cfAccountId, setCfAccountId] = useState("");
  const [cfApiToken, setCfApiToken] = useState("");
  const [cfProjectName, setCfProjectName] = useState("");

  async function run(action: () => Promise<{ url: string }>) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await action();
      setResult(r.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
      }}
      onClick={onClose}
    >
      <div className="card stack" style={{ width: "min(480px, 90vw)" }} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Publish</h3>
          <button className="secondary" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="row">
          <button className={tab === "export-zip" ? "" : "secondary"} onClick={() => setTab("export-zip")}>
            Export .zip
          </button>
          <button className={tab === "export-github" ? "" : "secondary"} onClick={() => setTab("export-github")}>
            Push to GitHub
          </button>
          <button className={tab === "cloudflare-pages" ? "" : "secondary"} onClick={() => setTab("cloudflare-pages")}>
            Cloudflare Pages
          </button>
          <button className={tab === "github-pages" ? "" : "secondary"} onClick={() => setTab("github-pages")}>
            GitHub Pages
          </button>
        </div>

        {tab === "export-zip" && (
          <div className="stack">
            <p className="muted">Download the project's current files as a zip.</p>
            <button disabled={busy} onClick={() => downloadZip(projectId).catch((e) => setError(String(e)))}>
              Download .zip
            </button>
          </div>
        )}

        {tab === "export-github" && (
          <div className="stack">
            <p className="muted">Push this project to a GitHub repo you own (uses a personal access token, never stored).</p>
            <input
              placeholder="owner/repo"
              value={repoFullName}
              onChange={(e) => setRepoFullName(e.target.value)}
            />
            <input
              type="password"
              placeholder="GitHub personal access token"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
            />
            <button
              disabled={busy || !repoFullName || !githubToken}
              onClick={() => run(() => api.publishGithubExport(projectId, repoFullName, githubToken))}
            >
              Push
            </button>
          </div>
        )}

        {tab === "cloudflare-pages" && (
          <div className="stack">
            <p className="muted">Builds the project and deploys it to Cloudflare Pages (free).</p>
            <input placeholder="Cloudflare account ID" value={cfAccountId} onChange={(e) => setCfAccountId(e.target.value)} />
            <input
              type="password"
              placeholder="Cloudflare API token"
              value={cfApiToken}
              onChange={(e) => setCfApiToken(e.target.value)}
            />
            <input
              placeholder="Pages project name"
              value={cfProjectName}
              onChange={(e) => setCfProjectName(e.target.value)}
            />
            <button
              disabled={busy || !cfAccountId || !cfApiToken || !cfProjectName}
              onClick={() => run(() => api.publishCloudflarePages(projectId, cfAccountId, cfApiToken, cfProjectName))}
            >
              Deploy
            </button>
          </div>
        )}

        {tab === "github-pages" && (
          <div className="stack">
            <p className="muted">Builds the project and pushes it to a `gh-pages` branch.</p>
            <input
              placeholder="owner/repo"
              value={repoFullName}
              onChange={(e) => setRepoFullName(e.target.value)}
            />
            <input
              type="password"
              placeholder="GitHub personal access token"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
            />
            <button
              disabled={busy || !repoFullName || !githubToken}
              onClick={() => run(() => api.publishGithubPages(projectId, repoFullName, githubToken))}
            >
              Deploy
            </button>
          </div>
        )}

        {busy && <p className="muted">Working…</p>}
        {result && (
          <p>
            Done:{" "}
            <a href={result} target="_blank" rel="noreferrer">
              {result}
            </a>
          </p>
        )}
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      </div>
    </div>
  );
}
