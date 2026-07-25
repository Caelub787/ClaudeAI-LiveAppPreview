import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import httpProxy from "http-proxy";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getProject } from "../projects/index.js";
import { ensureDevServer, touch } from "../devserver/processManager.js";
import { projectDir } from "../paths.js";
import { requireSessionCookie, isValidSessionFromCookieHeader } from "../auth/index.js";

const proxy = httpProxy.createProxyServer({ ws: true, xfwd: true });
proxy.on("error", (err, _req, res) => {
  if (res && "writeHead" in res && !(res as ServerResponse).headersSent) {
    (res as ServerResponse).writeHead(502, { "Content-Type": "text/plain" });
    (res as ServerResponse).end(`Preview dev server error: ${err.message}`);
  }
});

const STATIC_MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function serveStatic(projectId: string, subPath: string, res: ServerResponse) {
  const dir = projectDir(projectId);
  const relPath = subPath === "/" || subPath === "" ? "/index.html" : subPath;
  const filePath = path.normalize(path.join(dir, relPath));
  if (!filePath.startsWith(dir)) {
    res.writeHead(400).end("Bad path");
    return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": STATIC_MIME[ext] ?? "application/octet-stream" });
    res.end(data);
  });
}

async function handlePreview(req: FastifyRequest, reply: FastifyReply) {
  const { projectId, "*": wildcard } = req.params as { projectId: string; "*"?: string };
  const project = getProject(projectId);
  if (!project) {
    reply.code(404).send("Unknown project");
    return;
  }
  touch(projectId);

  const target = await ensureDevServer(project).catch((err: Error) => {
    reply.code(502).send(`Dev server failed to start: ${err.message}`);
    return null;
  });
  if (!target) return;

  reply.hijack();
  if (target.type === "static") {
    serveStatic(projectId, "/" + (wildcard ?? ""), reply.raw);
    return;
  }
  proxy.web(req.raw, reply.raw, { target: `http://127.0.0.1:${target.port}` });
}

/** Registers `/preview/:projectId` and `/preview/:projectId/*` HTTP routes on the Fastify app. */
export function registerPreviewHttpRoutes(app: FastifyInstance) {
  app.all("/preview/:projectId", { preHandler: requireSessionCookie }, handlePreview);
  app.all("/preview/:projectId/*", { preHandler: requireSessionCookie }, handlePreview);
}

const PREVIEW_PREFIX = /^\/preview\/([^/]+)(\/.*)?$/;

/** Called from the server's single `upgrade` dispatcher. Returns true if this request was ours to handle. */
export async function handlePreviewUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): Promise<boolean> {
  const match = req.url?.match(PREVIEW_PREFIX);
  if (!match) return false;

  if (!isValidSessionFromCookieHeader(req.headers.cookie)) {
    socket.destroy();
    return true;
  }

  const [, projectId] = match;
  const project = getProject(projectId);
  if (!project) {
    socket.destroy();
    return true;
  }
  touch(projectId);

  const target = await ensureDevServer(project).catch(() => null);
  if (!target || target.type !== "proxy") {
    socket.destroy();
    return true;
  }

  proxy.ws(req, socket, head, { target: `http://127.0.0.1:${target.port}` });
  return true;
}
