import { spawn } from "node:child_process";

export function runCommand(
  command: string,
  cwd: string,
  extraEnv: Record<string, string> = {}
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, { cwd, shell: true, env: { ...process.env, ...extraEnv } });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (chunk) => (stdout += chunk.toString()));
    proc.stderr.on("data", (chunk) => (stderr += chunk.toString()));
    proc.on("error", reject);
    proc.on("exit", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`Command failed (exit ${code}): ${command}\n${stderr.slice(-2000)}`));
    });
  });
}
