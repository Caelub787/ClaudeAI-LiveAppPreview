import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { isValidSessionFromCookieHeader } from "../auth/index.js";
import { getProject } from "../projects/index.js";
import { runTurn } from "../agent/claudeSession.js";
import { watchProject, unwatchProject } from "../agent/fileWatcher.js";

const wss = new WebSocketServer({ noServer: true });

interface ClientMessage {
  type: "user_message";
  id: string;
  text: string;
}

wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
  const url = new URL(req.url ?? "", "http://localhost");
  const projectId = url.searchParams.get("projectId");
  const project = projectId ? getProject(projectId) : undefined;

  if (!project) {
    ws.send(JSON.stringify({ type: "error", message: "Unknown project" }));
    ws.close();
    return;
  }

  const send = (frame: unknown) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(frame));
  };

  watchProject(project.id, send);

  let turnInFlight = false;

  ws.on("message", async (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send({ type: "error", message: "Malformed message" });
      return;
    }
    if (msg.type !== "user_message") return;
    if (turnInFlight) {
      send({ type: "error", message: "A turn is already in progress for this project" });
      return;
    }

    turnInFlight = true;
    try {
      const latest = getProject(project.id);
      if (!latest) throw new Error("Project was deleted");
      await runTurn(latest, msg.text, send);
    } catch (err) {
      send({ type: "error", message: err instanceof Error ? err.message : String(err) });
    } finally {
      turnInFlight = false;
    }
  });

  ws.on("close", () => {
    unwatchProject(project.id);
  });
});

const CHAT_PATH = /^\/ws\/chat(\?.*)?$/;

/** Called from the server's single `upgrade` dispatcher. Returns true if this request was ours to handle. */
export function handleChatUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
  if (!req.url || !CHAT_PATH.test(req.url)) return false;

  if (!isValidSessionFromCookieHeader(req.headers.cookie)) {
    socket.destroy();
    return true;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req);
  });
  return true;
}
