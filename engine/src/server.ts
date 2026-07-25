import "dotenv/config";
import Fastify from "fastify";
import { config } from "./config.js";
import "./db/index.js";
import { registerAuthRoutes } from "./auth/index.js";
import { registerProjectRoutes } from "./routes/projects.js";
import { registerPublishRoutes } from "./routes/publish.js";
import { registerPreviewHttpRoutes, handlePreviewUpgrade } from "./proxy/previewProxy.js";
import { handleChatUpgrade } from "./routes/chat.js";
import { startIdleReaper } from "./devserver/processManager.js";
import { registerStaticSite } from "./staticSite.js";

const app = Fastify({ logger: true });

app.get("/api/health", async () => ({ ok: true }));

registerAuthRoutes(app);

// Registered inside `app.register()` so the `requireBearer` hook these two
// add is scoped to their own encapsulation context — Fastify hooks added
// directly on the root instance apply to EVERY route on the server
// (including ones registered earlier, like /api/health, and unrelated ones
// like the preview proxy and static site below), which would otherwise wall
// off the whole app behind a header a plain browser navigation can never
// send.
app.register(async (scoped) => {
  registerProjectRoutes(scoped);
  registerPublishRoutes(scoped);
});

registerPreviewHttpRoutes(app);
registerStaticSite(app);

app.server.on("upgrade", async (req, socket, head) => {
  if (await handlePreviewUpgrade(req, socket, head)) return;
  if (handleChatUpgrade(req, socket, head)) return;
  socket.destroy();
});

startIdleReaper();

app
  .listen({ port: config.port, host: config.host })
  .then(() => {
    app.log.info(`Engine listening on http://${config.host}:${config.port}`);
  })
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
