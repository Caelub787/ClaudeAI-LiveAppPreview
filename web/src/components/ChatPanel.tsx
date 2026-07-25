import { useState } from "react";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export default function ChatPanel({
  messages,
  busy,
  onSend,
}: {
  messages: ChatMessage[];
  busy: boolean;
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    onSend(draft.trim());
    setDraft("");
  }

  return (
    <div className="stack" style={{ height: "100%" }}>
      <div className="stack" style={{ flex: 1, overflowY: "auto" }}>
        {messages.length === 0 && (
          <p className="muted">Tell Claude what you want to build — it'll edit files in this project directly.</p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className="card"
            style={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start",
              background: m.role === "user" ? "var(--accent)" : "var(--panel)",
              maxWidth: "85%",
              whiteSpace: "pre-wrap",
            }}
          >
            {m.text}
          </div>
        ))}
        {busy && <p className="muted">Claude is working…</p>}
      </div>
      <form onSubmit={submit} className="row">
        <input
          style={{ flex: 1 }}
          placeholder="Describe what to build or change…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={busy}
        />
        <button type="submit" disabled={busy || !draft.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
