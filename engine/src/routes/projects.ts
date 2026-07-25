import type { FastifyInstance } from "fastify";
import { createProject, listProjects, getProject, deleteProject } from "../projects/index.js";
import { templates, type TemplateId } from "../projects/templates.js";
import { requireBearer } from "../auth/index.js";

export function registerProjectRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireBearer);

  app.get("/api/templates", async () => {
    return Object.values(templates).map((t) => ({ id: t.id, label: t.label }));
  });

  app.get("/api/projects", async () => listProjects());

  app.post<{ Body: { name: string; template: TemplateId } }>("/api/projects", async (req, reply) => {
    const { name, template } = req.body;
    if (!name?.trim() || !templates[template]) {
      reply.code(400);
      return { error: "name and a valid template are required" };
    }
    const project = await createProject(name.trim(), template);
    reply.code(201);
    return project;
  });

  app.get<{ Params: { id: string } }>("/api/projects/:id", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) {
      reply.code(404);
      return { error: "not found" };
    }
    return project;
  });

  app.delete<{ Params: { id: string } }>("/api/projects/:id", async (req, reply) => {
    const project = getProject(req.params.id);
    if (!project) {
      reply.code(404);
      return { error: "not found" };
    }
    deleteProject(req.params.id);
    reply.code(204);
    return null;
  });
}
