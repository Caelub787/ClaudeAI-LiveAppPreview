import crypto from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import * as cookie from "cookie";
import { config } from "../config.js";

// Single-user, single-secret auth. Not multi-tenant, not meant to be.
// The PWA authenticates once with ENGINE_TOKEN and exchanges it for a
// short-lived signed cookie so same-origin preview iframe requests (which
// can't carry a custom Authorization header) are authenticated too.

interface SessionRecord {
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSession(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + config.sessionTtlMs;
  sessions.set(token, { expiresAt });
  return { token, expiresAt };
}

export function isValidSession(token: string | undefined): boolean {
  if (!token) return false;
  const record = sessions.get(token);
  if (!record) return false;
  if (record.expiresAt < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

/** For contexts without a Fastify request object, e.g. raw `upgrade` events. */
export function isValidSessionFromCookieHeader(cookieHeader: string | undefined): boolean {
  const cookies = cookie.parse(cookieHeader ?? "");
  return isValidSession(cookies[config.sessionCookieName]);
}

export function isValidBearer(header: string | undefined): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  return timingSafeEqual(header.slice("Bearer ".length), config.engineToken);
}

/** Guards /api/* and /ws/* — requires the raw bearer token. */
export async function requireBearer(req: FastifyRequest, reply: FastifyReply) {
  if (!isValidBearer(req.headers.authorization)) {
    reply.code(401).send({ error: "unauthorized" });
  }
}

/** Guards /preview/* — requires the session cookie minted from a valid bearer exchange. */
export async function requireSessionCookie(req: FastifyRequest, reply: FastifyReply) {
  if (!isValidSessionFromCookieHeader(req.headers.cookie)) {
    reply.code(401).send({ error: "unauthorized" });
  }
}

export function registerAuthRoutes(app: FastifyInstance) {
  app.post("/api/auth/session", { preHandler: requireBearer }, async (_req, reply) => {
    const { token, expiresAt } = createSession();
    reply.header(
      "Set-Cookie",
      cookie.serialize(config.sessionCookieName, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/",
        expires: new Date(expiresAt),
      })
    );
    return { ok: true, expiresAt };
  });
}
