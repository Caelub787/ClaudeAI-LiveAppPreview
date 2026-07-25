import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyInstance } from "fastify";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// engine/dist/staticSite.js -> ../../web/dist, unless overridden (e.g. a
// deployment that builds the web app into a different location).
const webDistDir = process.env.WEB_DIST_DIR ?? path.resolve(__dirname, "..", "..", "web", "dist");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

/**
 * Serves the built PWA (web/dist) at the site root, with an SPA fallback to
 * index.html so client-side routes (e.g. /projects/:id) load correctly on a
 * hard refresh. Registered last / as a wildcard so it never shadows the
 * more specific /api, /ws, /preview routes.
 */
export function registerStaticSite(app: FastifyInstance) {
  if (!fs.existsSync(webDistDir)) {
    app.log.warn(`WEB_DIST_DIR (${webDistDir}) does not exist — run \`npm run build:web\` first. Serving 404s for the app shell.`);
  }

  app.get("/*", async (req, reply) => {
    const reqPath = (req.params as { "*": string })["*"] ?? "";
    const candidate = path.normalize(path.join(webDistDir, reqPath));
    const filePath = candidate.startsWith(webDistDir) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(webDistDir, "index.html");

    if (!fs.existsSync(filePath)) {
      reply.code(404).send("Not found — build the web app first (npm run build:web)");
      return;
    }
    const ext = path.extname(filePath);
    reply.header("Content-Type", MIME[ext] ?? "application/octet-stream");
    reply.send(fs.createReadStream(filePath));
  });
}
