import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { db } from "@/lib/db"
import { usuarios } from "@/lib/db/schema/usuarios"
import { clientes } from "@/lib/db/schema/clientes"
import { eq } from "drizzle-orm"
import bcrypt from "bcryptjs"
import { getServerSession } from "next-auth"

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await db.query.usuarios.findFirst({
          where: eq(usuarios.email, credentials.email as string),
        })

        if (!user || !bcrypt.compareSync(credentials.password as string, user.password)) {
          return null
        }

        const ownedClienteIds = user.role === "ADMIN"
          ? (await db
              .select({ id: clientes.id })
              .from(clientes)
              .where(eq(clientes.ownerUserId, user.id))).map((c) => c.id)
          : []

        return {
          id: String(user.id),
          email: user.email,
          name: user.nome,
          role: user.role ?? "USER",
          clienteId: user.clienteId,
          ownedClienteIds,
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.clienteId = user.clienteId
        token.role = user.role
        token.ownedClienteIds = user.ownedClienteIds ?? []
      }
      return token
    },
    session({ session, token }) {
      session.user.id = (token.sub as string) ?? ""
      session.user.clienteId = token.clienteId as number
      session.user.role = token.role as string
      session.user.ownedClienteIds = (token.ownedClienteIds as number[]) ?? []
      return session
    },
  },
}

export function auth() {
  return getServerSession(authOptions)
}
