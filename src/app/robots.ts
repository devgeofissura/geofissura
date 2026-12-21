import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/login",
          "/register",
          "/dashboard",
          "/boias",
          "/admin",
          "/configuracoes",
          "/sensores",
          "/edificacoes",
          "/leituras",
          "/notificacoes",
          "/relatorios",
          "/cobranca",
          "/vision",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
