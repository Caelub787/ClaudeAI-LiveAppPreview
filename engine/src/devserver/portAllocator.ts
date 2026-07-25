import net from "node:net";
import { config } from "../config.js";

const inUse = new Set<number>();

function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

export async function allocatePort(preferred?: number | null): Promise<number> {
  if (preferred && !inUse.has(preferred) && (await portFree(preferred))) {
    inUse.add(preferred);
    return preferred;
  }
  for (let port = config.devServerPortRangeStart; port <= config.devServerPortRangeEnd; port++) {
    if (inUse.has(port)) continue;
    if (await portFree(port)) {
      inUse.add(port);
      return port;
    }
  }
  throw new Error("No free dev-server ports available in configured range");
}

export function releasePort(port: number) {
  inUse.delete(port);
}
