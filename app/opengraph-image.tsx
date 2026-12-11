import { ImageResponse } from "next/og";

export const alt = "Crowd Dx: can a whole room diagnose a mystery patient?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const bars = [
  { label: "Panic attack", pct: 8 },
  { label: "Pneumonia", pct: 15 },
  { label: "Pulmonary embolism", pct: 77 },
];

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#F4F1EC", color: "#1D1A2B", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="15" fill="#1D1A2B" />
            <circle cx="16" cy="33" r="4.5" fill="#A9A5BF" />
            <rect x="11.5" y="40" width="9" height="12" rx="4.5" fill="#A9A5BF" />
            <circle cx="32" cy="25" r="4.5" fill="#A9A5BF" />
            <rect x="27.5" y="32" width="9" height="20" rx="4.5" fill="#A9A5BF" />
            <circle cx="48" cy="15" r="4.5" fill="#5B7DFF" />
            <rect x="43.5" y="22" width="9" height="30" rx="4.5" fill="#5B7DFF" />
          </svg>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>
            Crowd<span style={{ color: "#2F5BFF" }}>Dx</span>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>
          Can a whole room diagnose a mystery patient?
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {bars.map((b) => (
            <div key={b.label} style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ display: "flex", width: 330, fontSize: 28, color: "#5D5872" }}>{b.label}</div>
              <div style={{ display: "flex", flex: 1, height: 22, borderRadius: 11, background: "#E3DED6" }}>
                <div style={{ display: "flex", width: `${b.pct}%`, height: 22, borderRadius: 11, background: b.pct > 50 ? "#2F5BFF" : "#8B87A3" }} />
              </div>
              <div style={{ display: "flex", width: 80, fontSize: 28, justifyContent: "flex-end" }}>{b.pct}%</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
