import { ImageResponse } from "next/og"

export const runtime = "edge"
export const alt =
  "GeoFissura — monitoramento de fissuras, enchentes e barragens para evitar desastres"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#030712",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(16,185,129,0.28), transparent 42%), radial-gradient(circle at 10% 90%, rgba(16,185,129,0.18), transparent 38%)",
          color: "#ffffff",
          padding: 72,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              borderRadius: 16,
              backgroundColor: "#10b981",
              fontSize: 36,
              fontWeight: 700,
            }}
          >
            G
          </div>
          <div style={{ fontSize: 28, letterSpacing: 3, color: "#6ee7b7" }}>
            GEOFISSURA
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 66,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: -1.5,
          }}
        >
          <span>Fissuras, enchentes</span>
          <span>e barragens sob controle.</span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 32, color: "#d1fae5" }}>
            Sensores IoT e alertas em tempo real.
          </div>
          <div style={{ fontSize: 32, color: "#10b981", fontWeight: 600 }}>
            Evitando desastres. Salvando vidas.
          </div>
        </div>
      </div>
    ),
    size,
  )
}
