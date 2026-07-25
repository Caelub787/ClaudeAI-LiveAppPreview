import crypto from "node:crypto";
import fs from "node:fs";
import { simpleGit } from "simple-git";
import { projectsRepo, type ProjectRow } from "../db/index.js";
import { templates, type TemplateId } from "./templates.js";
import { stopDevServer } from "../devserver/processManager.js";
import { projectDir } from "../paths.js";

export { projectDir };

export async function createProject(name: string, templateId: TemplateId): Promise<ProjectRow> {
  const template = templates[templateId];
  if (!template) throw new Error(`Unknown template: ${templateId}`);

  const id = crypto.randomUUID();
  const dir = projectDir(id);
  fs.mkdirSync(dir, { recursive: true });
  template.scaffold(dir, id);

  const git = simpleGit(dir);
  await git.init();
  await git.add(".");
  await git.commit("Initial scaffold", { "--author": "vibe-engine <engine@localhost>" }).catch(() => {
    // Commit can fail if git user.name/email aren't configured globally and
    // --author wasn't accepted by this git version; not fatal for v1.
  });

  const now = new Date().toISOString();
  const row: ProjectRow = {
    id,
    name,
    template: template.id,
    dev_command: template.devCommand,
    build_command: template.buildCommand,
    build_output_dir: template.buildOutputDir,
    port: null,
    claude_session_id: null,
    status: "idle",
    created_at: now,
    updated_at: now,
  };
  projectsRepo.insert(row);
  return row;
}

export function listProjects(): ProjectRow[] {
  return projectsRepo.list();
}

export function getProject(id: string): ProjectRow | undefined {
  return projectsRepo.get(id);
}

export function deleteProject(id: string) {
  stopDevServer(id);
  const dir = projectDir(id);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  projectsRepo.delete(id);
}
