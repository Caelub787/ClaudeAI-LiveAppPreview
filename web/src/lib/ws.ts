export type ChatFrame =
  | { type: "assistant_delta"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown }
  | { type: "tool_result"; toolUseId: string; output: unknown; isError?: boolean }
  | { type: "turn_complete"; sessionId: string | null }
  | { type: "file_changed"; path: string; action: "add" | "change" | "unlink" }
  | { type: "error"; message: string }
  | { type: "raw"; data: unknown };

export function connectChat(projectId: string, onFrame: (frame: ChatFrame) => void): WebSocket {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${location.host}/ws/chat?projectId=${encodeURIComponent(projectId)}`);
  ws.onmessage = (event) => {
    try {
      onFrame(JSON.parse(event.data));
    } catch {
      // ignore malformed frames
    }
  };
  return ws;
}

export function sendUserMessage(ws: WebSocket, text: string) {
  ws.send(JSON.stringify({ type: "user_message", id: crypto.randomUUID(), text }));
}
