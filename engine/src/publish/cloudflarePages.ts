import path from "node:path";
import { projectDir } from "../paths.js";
import { runCommand } from "./shell.js";

/**
 * Builds the project (if it has a build step) and deploys the output via
 * Cloudflare's official `wrangler` CLI rather than re-implementing Pages'
 * direct-upload asset-hashing protocol by hand — wrangler is officially
 * maintained and far less likely to silently drift out of date with
 * Cloudflare's API than a hand-rolled client would be.
 */
export async function deployToCloudflarePages(
  projectId: string,
  buildCommand: string,
  buildOutputDir: string,
  opts: { accountId: string; apiToken: string; pagesProjectName: string }
): Promise<{ url: string }> {
  const dir = projectDir(projectId);

  if (buildCommand) {
    await runCommand(buildCommand, dir);
  }

  const outputPath = path.join(dir, buildOutputDir);
  const { stdout } = await runCommand(
    `npx --yes wrangler pages deploy ${JSON.stringify(outputPath)} --project-name=${JSON.stringify(
      opts.pagesProjectName
    )} --commit-dirty=true`,
    dir,
    { CLOUDFLARE_API_TOKEN: opts.apiToken, CLOUDFLARE_ACCOUNT_ID: opts.accountId }
  );

  const match = stdout.match(/https:\/\/[a-z0-9.-]+\.pages\.dev\S*/i);
  return { url: match?.[0] ?? "" };
}
