const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://geofissura.com.br"

export const SITE_URL = rawSiteUrl.replace(/\/$/, "")

export const SITE_NAME = "GeoFissura"

export const SITE_TITLE =
  "GeoFissura | Monitoramento de fissuras, enchentes e barragens"

export const SITE_DESCRIPTION =
  "Monitoramento inteligente de fissuras, enchentes e barragens com sensores IoT e alertas em tempo real. Ajude a evitar desastres e salvar vidas com a GeoFissura."
