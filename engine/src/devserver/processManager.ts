import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { projectsRepo, type ProjectRow } from "../db/index.js";
import { projectDir } from "../paths.js";
import { config } from "../config.js";
import { allocatePort, releasePort } from "./portAllocator.js";

interface DevServerEntry {
  proc: ChildProcess;
  port: number;
  status: "starting" | "ready" | "crashed";
  lastAccessed: number;
  logTail: string[];
}

const running = new Map<string, DevServerEntry>();

function waitForPort(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect({ port, host: "127.0.0.1" }, () => {
        socket.end();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) {
          reject(new Error(`Dev server on port ${port} did not become ready in time`));
        } else {
          setTimeout(attempt, 300);
        }
      });
    };
    attempt();
  });
}

function npmInstallIfNeeded(dir: string): Promise<void> {
  if (fs.existsSync(path.join(dir, "node_modules"))) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const proc = spawn("npm", ["install"], { cwd: dir, stdio: "pipe" });
    let stderr = "";
    proc.stderr.on("data", (chunk) => (stderr += chunk.toString()));
    proc.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install failed (exit ${code}): ${stderr.slice(-2000)}`));
    });
    proc.on("error", reject);
  });
}

/** Returns { type: 'static' } for templates with no dev command, or { type: 'proxy', port } once the dev server is ready. */
export async function ensureDevServer(
  project: ProjectRow
): Promise<{ type: "static" } | { type: "proxy"; port: number }> {
  if (!project.dev_command) {
    return { type: "static" };
  }

  const existing = running.get(project.id);
  if (existing && existing.proc.exitCode === null) {
    existing.lastAccessed = Date.now();
    if (existing.status === "ready") return { type: "proxy", port: existing.port };
  }

  const dir = projectDir(project.id);
  await npmInstallIfNeeded(dir);

  const port = await allocatePort(project.port);
  if (port !== project.port) projectsRepo.setPort(project.id, port);

  const [cmd, ...args] = project.dev_command.replace("{{PORT}}", String(port)).split(" ");
  const proc = spawn(cmd, args, { cwd: dir, stdio: "pipe", env: { ...process.env } });

  const entry: DevServerEntry = { proc, port, status: "starting", lastAccessed: Date.now(), logTail: [] };
  running.set(project.id, entry);

  const captureLog = (chunk: Buffer) => {
    entry.logTail.push(chunk.toString());
    if (entry.logTail.length > 50) entry.logTail.shift();
  };
  proc.stdout?.on("data", captureLog);
  proc.stderr?.on("data", captureLog);
  proc.on("exit", () => {
    entry.status = "crashed";
    releasePort(port);
  });

  await waitForPort(port, 60_000);
  entry.status = "ready";
  projectsRepo.setStatus(project.id, "running");
  return { type: "proxy", port };
}

export function touch(projectId: string) {
  const entry = running.get(projectId);
  if (entry) entry.lastAccessed = Date.now();
}

export function stopDevServer(projectId: string) {
  const entry = running.get(projectId);
  if (!entry) return;
  entry.proc.kill();
  releasePort(entry.port);
  running.delete(projectId);
}

/** Reaps dev servers idle longer than config.devServerIdleTimeoutMs to bound memory on small VMs. */
export function startIdleReaper() {
  setInterval(() => {
    const now = Date.now();
    for (const [projectId, entry] of running.entries()) {
      if (now - entry.lastAccessed > config.devServerIdleTimeoutMs) {
        stopDevServer(projectId);
      }
    }
  }, 60_000).unref();
}
