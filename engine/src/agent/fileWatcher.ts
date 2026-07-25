import chokidar, { type FSWatcher } from "chokidar";
import { projectDir } from "../paths.js";

export interface FileChangedFrame {
  type: "file_changed";
  path: string;
  action: "add" | "change" | "unlink";
}

const watchers = new Map<string, FSWatcher>();

export function watchProject(projectId: string, onChange: (frame: FileChangedFrame) => void) {
  if (watchers.has(projectId)) return;
  const watcher = chokidar.watch(projectDir(projectId), {
    ignored: /(^|[/\\])(node_modules|\.git|dist)([/\\]|$)/,
    ignoreInitial: true,
  });
  watcher.on("add", (path) => onChange({ type: "file_changed", path, action: "add" }));
  watcher.on("change", (path) => onChange({ type: "file_changed", path, action: "change" }));
  watcher.on("unlink", (path) => onChange({ type: "file_changed", path, action: "unlink" }));
  watchers.set(projectId, watcher);
}

export function unwatchProject(projectId: string) {
  const watcher = watchers.get(projectId);
  if (watcher) {
    watcher.close();
    watchers.delete(projectId);
  }
}
