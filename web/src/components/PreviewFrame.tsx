import { useState } from "react";
import DeviceFrameToggle, { devicePresetSize, type DevicePreset } from "./DeviceFrameToggle";

export default function PreviewFrame({ projectId }: { projectId: string }) {
  const [device, setDevice] = useState<DevicePreset>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const size = devicePresetSize(device);

  return (
    <div className="stack" style={{ height: "100%" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <DeviceFrameToggle value={device} onChange={setDevice} />
        <button className="secondary" onClick={() => setReloadKey((k) => k + 1)}>
          Reload
        </button>
      </div>
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#000",
          borderRadius: 10,
          overflow: "auto",
        }}
      >
        <iframe
          key={reloadKey}
          title="Live preview"
          src={`/preview/${projectId}/`}
          style={{
            width: size.width,
            height: size.height,
            border: "1px solid var(--border)",
            background: "white",
          }}
        />
      </div>
    </div>
  );
}
