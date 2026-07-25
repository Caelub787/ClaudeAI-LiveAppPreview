import { simpleGit } from "simple-git";
import { projectDir } from "../paths.js";

/**
 * Commits any pending changes and pushes the project to a GitHub repo the
 * user owns. The PAT is embedded in the remote URL only for the duration of
 * this push and is never persisted to disk or to the engine's own config.
 */
export async function pushToGithub(
  projectId: string,
  repoFullName: string,
  token: string
): Promise<{ url: string }> {
  const dir = projectDir(projectId);
  const git = simpleGit(dir);

  await git.add(".");
  const status = await git.status();
  if (status.files.length > 0) {
    await git.commit("Update from vibe-coding engine");
  }

  const remoteName = "publish-github";
  const remoteUrl = `https://${token}@github.com/${repoFullName}.git`;
  const remotes = await git.getRemotes();
  if (remotes.some((r) => r.name === remoteName)) {
    await git.remote(["set-url", remoteName, remoteUrl]);
  } else {
    await git.addRemote(remoteName, remoteUrl);
  }

  const branch = (await git.status()).current ?? "main";
  await git.push(remoteName, branch, ["--set-upstream"]);

  return { url: `https://github.com/${repoFullName}` };
}
