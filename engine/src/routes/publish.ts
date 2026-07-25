import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { getProject } from "../projects/index.js";
import { publishRepo } from "../db/index.js";
import { requireBearer } from "../auth/index.js";
import { streamZipExport } from "../publish/zipExport.js";
import { pushToGithub } from "../publish/githubExport.js";
import { deployToCloudflarePages } from "../publish/cloudflarePages.js";
import { deployToGithubPages } from "../publish/githubPages.js";

function recordPublish(projectId: string, target: string, resultUrl: string | null) {
  publishRepo.insert({
    id: crypto.randomUUID(),
    project_id: projectId,
    target,
    result_url: resultUrl,
    created_at: new Date().toISOString(),
  });
}

export function registerPublishRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireBearer);

  app.get<{ Params: { id: string } }>("/api/projects/:id/publish/export/zip", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) {
      reply.code(404).send({ error: "not found" });
      return;
    }
    streamZipExport(project.id, reply);
  });

  app.post<{ Params: { id: string }; Body: { repoFullName: string; token: string } }>(
    "/api/projects/:id/publish/github-export",
    async (req, reply) => {
      const project = getProject(req.params.id);
      if (!project) return reply.code(404).send({ error: "not found" });
      try {
        const result = await pushToGithub(project.id, req.body.repoFullName, req.body.token);
        recordPublish(project.id, "github-export", result.url);
        return result;
      } catch (err) {
        reply.code(502);
        return { error: err instanceof Error ? err.message : String(err) };
      }
    }
  );

  app.post<{
    Params: { id: string };
    Body: { accountId: string; apiToken: string; pagesProjectName: string };
  }>("/api/projects/:id/publish/cloudflare-pages", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) return reply.code(404).send({ error: "not found" });
    try {
      const result = await deployToCloudflarePages(
        project.id,
        project.build_command,
        project.build_output_dir,
        req.body
      );
      recordPublish(project.id, "cloudflare-pages", result.url);
      return result;
    } catch (err) {
      reply.code(502);
      return { error: err instanceof Error ? err.message : String(err) };
    }
  });

  app.post<{
    Params: { id: string };
    Body: { repoFullName: string; token: string; branch?: string };
  }>("/api/projects/:id/publish/github-pages", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) return reply.code(404).send({ error: "not found" });
    try {
      const result = await deployToGithubPages(project.id, project.build_command, project.build_output_dir, req.body);
      recordPublish(project.id, "github-pages", result.url);
      return result;
    } catch (err) {
      reply.code(502);
      return { error: err instanceof Error ? err.message : String(err) };
    }
  });

  app.get<{ Params: { id: string } }>("/api/projects/:id/publish/history", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) return reply.code(404).send({ error: "not found" });
    return publishRepo.listForProject(project.id);
  });
}
