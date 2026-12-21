import { withAuth } from "next-auth/middleware"

export default withAuth({
  callbacks: {
    authorized({ req, token }) {
      const { pathname } = req.nextUrl
      const isPublic =
        pathname === "/" ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/api/register")

      if (isPublic) return true
      return !!token
    },
  },
})

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|\\.well-known|favicon\\.ico|icon\\.svg|opengraph-image|twitter-image|apple-icon|manifest\\.webmanifest|site\\.webmanifest|robots\\.txt|sitemap\\.xml|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml)$).*)",
  ],
}
