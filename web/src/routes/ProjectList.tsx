import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Project, type Template } from "../lib/api";

export default function ProjectList() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("vite-react");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const [p, t] = await Promise.all([api.listProjects(), api.listTemplates()]);
    setProjects(p);
    setTemplates(t);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await api.createProject(name.trim(), template);
      setName("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this project? This removes its files on the engine too.")) return;
    await api.deleteProject(id);
    await refresh();
  }

  return (
    <div className="container stack">
      <div className="card stack">
        <h2 style={{ margin: 0 }}>New project</h2>
        <form onSubmit={createProject} className="row">
          <input placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} required />
          <select value={template} onChange={(e) => setTemplate(e.target.value)}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={creating}>
            {creating ? "Creating…" : "Create"}
          </button>
        </form>
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      </div>

      <div className="stack">
        {projects === null && <p className="muted">Loading projects…</p>}
        {projects?.length === 0 && <p className="muted">No projects yet — create one above.</p>}
        {projects?.map((p) => (
          <div key={p.id} className="card row" style={{ justifyContent: "space-between" }}>
            <div>
              <Link to={`/projects/${p.id}`} style={{ fontWeight: 600, textDecoration: "none" }}>
                {p.name}
              </Link>
              <div className="muted">
                {p.template} · {p.status} · updated {new Date(p.updated_at).toLocaleString()}
              </div>
            </div>
            <button className="secondary" onClick={() => remove(p.id)}>
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
