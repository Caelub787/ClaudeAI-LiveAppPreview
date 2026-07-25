export type DevicePreset = "phone" | "tablet" | "desktop";

const PRESETS: { id: DevicePreset; label: string }[] = [
  { id: "phone", label: "Phone" },
  { id: "tablet", label: "Tablet" },
  { id: "desktop", label: "Desktop" },
];

export function devicePresetSize(preset: DevicePreset): { width: string; height: string } {
  switch (preset) {
    case "phone":
      return { width: "375px", height: "667px" };
    case "tablet":
      return { width: "768px", height: "1024px" };
    case "desktop":
      return { width: "100%", height: "100%" };
  }
}

export default function DeviceFrameToggle({
  value,
  onChange,
}: {
  value: DevicePreset;
  onChange: (preset: DevicePreset) => void;
}) {
  return (
    <div className="row">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          className={value === p.id ? "" : "secondary"}
          onClick={() => onChange(p.id)}
          type="button"
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
