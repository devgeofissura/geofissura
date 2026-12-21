import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/lib/auth"
import { LandingPage } from "@/components/landing/landing-page"

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    languages: {
      "pt-BR": "/",
      "x-default": "/",
    },
  },
  openGraph: {
    url: "/",
  },
}

export default async function Home() {
  const session = await auth()

  if (session) {
    redirect("/dashboard")
  }

  return <LandingPage />
}
