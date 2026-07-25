import Database from "better-sqlite3";
import { config } from "../config.js";

export const db = new Database(config.dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    template TEXT NOT NULL,
    dev_command TEXT NOT NULL,
    build_command TEXT NOT NULL,
    build_output_dir TEXT NOT NULL,
    port INTEGER,
    claude_session_id TEXT,
    status TEXT NOT NULL DEFAULT 'idle',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS publish_history (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    target TEXT NOT NULL,
    result_url TEXT,
    created_at TEXT NOT NULL
  );
`);

export interface ProjectRow {
  id: string;
  name: string;
  template: string;
  dev_command: string;
  build_command: string;
  build_output_dir: string;
  port: number | null;
  claude_session_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export const projectsRepo = {
  insert(row: ProjectRow) {
    db.prepare(
      `INSERT INTO projects
        (id, name, template, dev_command, build_command, build_output_dir, port, claude_session_id, status, created_at, updated_at)
       VALUES (@id, @name, @template, @dev_command, @build_command, @build_output_dir, @port, @claude_session_id, @status, @created_at, @updated_at)`
    ).run(row);
  },
  list(): ProjectRow[] {
    return db.prepare(`SELECT * FROM projects ORDER BY updated_at DESC`).all() as ProjectRow[];
  },
  get(id: string): ProjectRow | undefined {
    return db.prepare(`SELECT * FROM projects WHERE id = ?`).get(id) as ProjectRow | undefined;
  },
  setPort(id: string, port: number) {
    db.prepare(`UPDATE projects SET port = ?, updated_at = ? WHERE id = ?`).run(port, new Date().toISOString(), id);
  },
  setSessionId(id: string, sessionId: string) {
    db.prepare(`UPDATE projects SET claude_session_id = ?, updated_at = ? WHERE id = ?`).run(
      sessionId,
      new Date().toISOString(),
      id
    );
  },
  setStatus(id: string, status: string) {
    db.prepare(`UPDATE projects SET status = ?, updated_at = ? WHERE id = ?`).run(status, new Date().toISOString(), id);
  },
  delete(id: string) {
    db.prepare(`DELETE FROM projects WHERE id = ?`).run(id);
  },
};

export const publishRepo = {
  insert(row: { id: string; project_id: string; target: string; result_url: string | null; created_at: string }) {
    db.prepare(
      `INSERT INTO publish_history (id, project_id, target, result_url, created_at) VALUES (@id, @project_id, @target, @result_url, @created_at)`
    ).run(row);
  },
  listForProject(projectId: string) {
    return db
      .prepare(`SELECT * FROM publish_history WHERE project_id = ? ORDER BY created_at DESC`)
      .all(projectId);
  },
};
