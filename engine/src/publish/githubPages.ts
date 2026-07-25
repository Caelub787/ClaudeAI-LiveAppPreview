import path from "node:path";
import { projectDir } from "../paths.js";
import { runCommand } from "./shell.js";

/** Builds the project and pushes the output to a `gh-pages` branch via the `gh-pages` npm package. */
export async function deployToGithubPages(
  projectId: string,
  buildCommand: string,
  buildOutputDir: string,
  opts: { repoFullName: string; token: string; branch?: string }
): Promise<{ url: string }> {
  const dir = projectDir(projectId);

  if (buildCommand) {
    await runCommand(buildCommand, dir);
  }

  const outputPath = path.join(dir, buildOutputDir);
  const remoteUrl = `https://${opts.token}@github.com/${opts.repoFullName}.git`;
  const branch = opts.branch ?? "gh-pages";

  await runCommand(
    `npx --yes gh-pages -d ${JSON.stringify(outputPath)} -r ${JSON.stringify(remoteUrl)} -b ${JSON.stringify(
      branch
    )} --dotfiles`,
    dir
  );

  const [owner, repo] = opts.repoFullName.split("/");
  return { url: `https://${owner}.github.io/${repo}/` };
}
