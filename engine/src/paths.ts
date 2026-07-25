import path from "node:path";
import { config } from "./config.js";

export function projectDir(id: string): string {
  return path.join(config.projectsDir, id);
}
