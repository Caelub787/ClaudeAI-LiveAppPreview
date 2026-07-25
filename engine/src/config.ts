import path from "node:path";
import fs from "node:fs";

// The whole point of this engine is to bill Claude usage against the
// operator's subscription (via `claude login`), not per-token API billing.
// If ANTHROPIC_API_KEY is set anywhere in this process's environment, the
// `claude` CLI silently switches to API-key billing instead of the OAuth
// subscription session. Fail hard rather than let that happen quietly.
if (process.env.ANTHROPIC_API_KEY) {
  throw new Error(
    "ANTHROPIC_API_KEY is set in the engine's environment. Remove it — this " +
      "engine must run Claude Code against your subscription login " +
      "(`claude login`), not a pay-per-token API key. Check .env, the " +
      "systemd unit, and your shell profile on the host."
  );
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const dataDir = path.resolve(process.env.DATA_DIR ?? "./data");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(path.join(dataDir, "projects"), { recursive: true });

export const config = {
  port: Number(process.env.PORT ?? 8787),
  host: process.env.HOST ?? "127.0.0.1",
  dataDir,
  projectsDir: path.join(dataDir, "projects"),
  dbPath: path.join(dataDir, "engine.sqlite"),
  engineToken: requireEnv("ENGINE_TOKEN"),
  sessionCookieName: "engine_session",
  sessionTtlMs: 12 * 60 * 60 * 1000, // 12h
  devServerPortRangeStart: Number(process.env.DEVSERVER_PORT_START ?? 4100),
  devServerPortRangeEnd: Number(process.env.DEVSERVER_PORT_END ?? 4199),
  devServerIdleTimeoutMs: Number(process.env.DEVSERVER_IDLE_TIMEOUT_MS ?? 30 * 60 * 1000),
  claudeBin: process.env.CLAUDE_BIN ?? "claude",
};
