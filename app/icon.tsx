import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8cb46" }}>
        <div style={{ width: 230, height: 290, background: "#1c1c1c", borderRadius: 36, display: "flex", flexDirection: "column", padding: 48, gap: 26 }}>
          <div style={{ height: 22, width: "70%", background: "#f8cb46", borderRadius: 11 }} />
          <div style={{ height: 22, width: "100%", background: "#ffffff", borderRadius: 11 }} />
          <div style={{ height: 22, width: "85%", background: "#ffffff", borderRadius: 11 }} />
          <div style={{ height: 22, width: "55%", background: "#0c831f", borderRadius: 11 }} />
        </div>
      </div>
    ),
    size,
  );
}
