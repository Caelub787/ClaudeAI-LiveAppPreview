import archiver from "archiver";
import type { FastifyReply } from "fastify";
import { projectDir } from "../paths.js";

export function streamZipExport(projectId: string, reply: FastifyReply) {
  const archive = archiver("zip", { zlib: { level: 9 } });
  reply.header("Content-Type", "application/zip");
  reply.header("Content-Disposition", `attachment; filename="${projectId}.zip"`);
  reply.hijack();
  archive.on("error", () => reply.raw.destroy());
  archive.pipe(reply.raw);
  archive.glob("**/*", {
    cwd: projectDir(projectId),
    ignore: ["node_modules/**", ".git/**", "dist/**"],
    dot: true,
  });
  archive.finalize();
}
