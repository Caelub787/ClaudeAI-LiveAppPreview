import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { connectChat, sendUserMessage, type ChatFrame } from "../lib/ws";
import ChatPanel, { type ChatMessage } from "../components/ChatPanel";
import ActivityTimeline, { type ActivityEvent } from "../components/ActivityTimeline";
import PreviewFrame from "../components/PreviewFrame";
import PublishDialog from "../components/PublishDialog";

export default function ProjectWorkspace() {
  const { id } = useParams<{ id: string }>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "preview">("chat");
  const wsRef = useRef<WebSocket | null>(null);
  const currentAssistantId = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const ws = connectChat(id, onFrame);
    wsRef.current = ws;
    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function onFrame(frame: ChatFrame) {
    switch (frame.type) {
      case "assistant_delta": {
        setMessages((prev) => {
          if (currentAssistantId.current) {
            return prev.map((m) => (m.id === currentAssistantId.current ? { ...m, text: m.text + frame.text } : m));
          }
          const newId = crypto.randomUUID();
          currentAssistantId.current = newId;
          return [...prev, { id: newId, role: "assistant", text: frame.text }];
        });
        break;
      }
      case "tool_use":
        setEvents((prev) => [...prev, { id: frame.id, label: `Used tool: ${frame.name}` }]);
        break;
      case "tool_result":
        setEvents((prev) => [
          ...prev,
          { id: `${frame.toolUseId}-result`, label: frame.isError ? "Tool error" : "Tool result", isError: frame.isError },
        ]);
        break;
      case "file_changed":
        setEvents((prev) => [...prev, { id: `${frame.path}-${Date.now()}`, label: `${frame.action}: ${frame.path}` }]);
        break;
      case "turn_complete":
        currentAssistantId.current = null;
        setBusy(false);
        break;
      case "error":
        setEvents((prev) => [...prev, { id: `err-${Date.now()}`, label: frame.message, isError: true }]);
        setBusy(false);
        currentAssistantId.current = null;
        break;
    }
  }

  function send(text: string) {
    if (!wsRef.current) return;
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text }]);
    setBusy(true);
    sendUserMessage(wsRef.current, text);
  }

  if (!id) return null;

  return (
    <div className="container stack" style={{ height: "calc(100% - 3.5rem)" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <Link to="/" className="muted" style={{ textDecoration: "none" }}>
          ← Projects
        </Link>
        <div className="row">
          <div className="row" style={{ display: "none" }} />
          <button className="secondary" onClick={() => setPublishOpen(true)}>
            Publish
          </button>
        </div>
      </div>

      <div className="row" style={{ display: "flex" }}>
        <button className={mobileTab === "chat" ? "" : "secondary"} onClick={() => setMobileTab("chat")}>
          Chat
        </button>
        <button className={mobileTab === "preview" ? "" : "secondary"} onClick={() => setMobileTab("preview")}>
          Preview
        </button>
      </div>

      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "1rem",
          minHeight: 0,
        }}
        className="workspace-grid"
      >
        <div
          className="card stack"
          style={{ minHeight: 0, display: mobileTab === "chat" ? "flex" : "none" }}
        >
          <div style={{ flex: 1, minHeight: 0 }}>
            <ChatPanel messages={messages} busy={busy} onSend={send} />
          </div>
          <details>
            <summary className="muted">Activity</summary>
            <ActivityTimeline events={events} />
          </details>
        </div>

        <div className="card" style={{ minHeight: 0, display: mobileTab === "preview" ? "flex" : "none" }}>
          <PreviewFrame projectId={id} />
        </div>
      </div>

      {publishOpen && <PublishDialog projectId={id} onClose={() => setPublishOpen(false)} />}

      <style>{`
        @media (min-width: 900px) {
          .workspace-grid > div { display: flex !important; }
          .workspace-grid ~ .row:has(button.secondary) { }
        }
      `}</style>
    </div>
  );
}
