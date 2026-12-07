import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "SinFuga – Stop Money Leaks. Budget with Purpose.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#090D16",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 96,
            height: 96,
            borderRadius: 24,
            background: "#D3FF3D",
            marginBottom: 32,
          }}
        >
          <span style={{ fontSize: 52, fontWeight: 800, color: "#090D16" }}>S</span>
        </div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 700,
            color: "#ffffff",
            letterSpacing: "-0.02em",
            marginBottom: 16,
          }}
        >
          SinFuga
        </div>
        <div
          style={{
            fontSize: 32,
            color: "#94a3b8",
            textAlign: "center",
            maxWidth: 800,
          }}
        >
          Stop money leaks. Budget every dollar.
        </div>
      </div>
    ),
    { ...size }
  );
}
