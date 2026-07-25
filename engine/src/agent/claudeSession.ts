import { spawn } from "node:child_process";
import readline from "node:readline";
import { config } from "../config.js";
import { projectDir } from "../paths.js";
import { projectsRepo, type ProjectRow } from "../db/index.js";

/**
 * Normalized frames sent to the PWA over the chat websocket. The `claude`
 * CLI's `--output-format stream-json` schema is versioned internally and can
 * shift between CLI releases; `raw` frames carry anything this parser
 * doesn't recognize so nothing is silently dropped — treat unexpected `raw`
 * traffic as a signal to update the `type`/`subtype` matches below against
 * whatever CLI version is actually installed.
 */
export type ChatFrame =
  | { type: "assistant_delta"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: "tool_result"; toolUseId: string; output: unknown; isError?: boolean }
  | { type: "turn_complete"; sessionId: string | null }
  | { type: "error"; message: string }
  | { type: "raw"; data: unknown };

export function runTurn(project: ProjectRow, userText: string, onFrame: (frame: ChatFrame) => void): Promise<void> {
  const args = [
    "-p",
    userText,
    "--output-format",
    "stream-json",
    "--include-partial-messages",
    "--permission-mode",
    "bypassPermissions",
  ];
  if (project.claude_session_id) {
    args.push("--resume", project.claude_session_id);
  }

  const proc = spawn(config.claudeBin, args, {
    cwd: projectDir(project.id),
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const rl = readline.createInterface({ input: proc.stdout! });
  let sessionId: string | null = project.claude_session_id;
  let stderrTail = "";

  rl.on("line", (line) => {
    if (!line.trim()) return;
    let event: any;
    try {
      event = JSON.parse(line);
    } catch {
      onFrame({ type: "raw", data: line });
      return;
    }

    if (event.session_id && typeof event.session_id === "string") {
      sessionId = event.session_id;
    }

    switch (event.type) {
      case "system":
        // init / status events — not surfaced directly, session_id already captured above.
        break;
      case "assistant": {
        const blocks = event.message?.content ?? [];
        for (const block of blocks) {
          if (block.type === "text" && typeof block.text === "string") {
            onFrame({ type: "assistant_delta", text: block.text });
          } else if (block.type === "tool_use") {
            onFrame({ type: "tool_use", id: block.id, name: block.name, input: block.input });
          }
        }
        break;
      }
      case "user": {
        const blocks = event.message?.content ?? [];
        for (const block of blocks) {
          if (block.type === "tool_result") {
            onFrame({
              type: "tool_result",
              toolUseId: block.tool_use_id,
              output: block.content,
              isError: block.is_error,
            });
          }
        }
        break;
      }
      case "result":
        break;
      default:
        onFrame({ type: "raw", data: event });
    }
  });

  proc.stderr?.on("data", (chunk) => {
    stderrTail += chunk.toString();
    if (stderrTail.length > 4000) stderrTail = stderrTail.slice(-4000);
  });

  return new Promise((resolve, reject) => {
    proc.on("error", reject);
    proc.on("exit", (code) => {
      if (sessionId) projectsRepo.setSessionId(project.id, sessionId);
      if (code !== 0) {
        onFrame({ type: "error", message: stderrTail || `claude exited with code ${code}` });
        reject(new Error(stderrTail || `claude exited with code ${code}`));
        return;
      }
      onFrame({ type: "turn_complete", sessionId });
      resolve();
    });
  });
}
