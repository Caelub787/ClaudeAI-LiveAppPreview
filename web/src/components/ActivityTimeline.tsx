export interface ActivityEvent {
  id: string;
  label: string;
  detail?: string;
  isError?: boolean;
}

export default function ActivityTimeline({ events }: { events: ActivityEvent[] }) {
  if (events.length === 0) {
    return <p className="muted">Tool calls and file changes will show up here as Claude works.</p>;
  }
  return (
    <div className="stack" style={{ fontSize: "0.85rem" }}>
      {events.map((e) => (
        <div key={e.id} className="row" style={{ alignItems: "flex-start" }}>
          <span style={{ color: e.isError ? "var(--danger)" : "var(--accent)" }}>●</span>
          <div>
            <div>{e.label}</div>
            {e.detail && <div className="muted">{e.detail}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}
