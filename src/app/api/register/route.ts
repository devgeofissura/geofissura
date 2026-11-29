import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { usuarios } from "@/lib/db/schema/usuarios"
import { eq } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import bcrypt from "bcryptjs"
import { z } from "zod"

const Cadastro = z.object({
  nomeCliente: z.string().trim().min(2, "Informe o nome da empresa").max(200),
  slug: z
    .string()
    .trim()
    .min(2, "Informe o slug da empresa")
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug deve usar letras minúsculas, números e hífens"),
  nome: z.string().trim().min(2, "Informe seu nome").max(200),
  email: z.string().trim().email("Email inválido").max(255),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres").max(200),
})

function ehConflito(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "23505"
}

export async function POST(req: NextRequest) {
  try {
    const parsed = Cadastro.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }

    const { nomeCliente, slug, nome, email, password } = parsed.data

    const resultado = await db.transaction(async (tx) => {
      const [cliente] = await tx
        .insert(clientes)
        .values({ nome: nomeCliente, slug, ativo: "S" })
        .returning()

      const [usuario] = await tx
        .insert(usuarios)
        .values({
          clienteId: cliente.id,
          nome,
          email,
          password: bcrypt.hashSync(password, 10),
          role: "ADMIN",
        })
        .returning()

      // O dono do cliente é o ADMIN criado junto com ele.
      await tx
        .update(clientes)
        .set({ ownerUserId: usuario.id, updatedAt: new Date() })
        .where(eq(clientes.id, cliente.id))

      return { clienteId: cliente.id, usuarioId: usuario.id }
    })

    return NextResponse.json(
      { ok: true, ...resultado },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (err) {
    if (ehConflito(err)) {
      return NextResponse.json(
        { error: "Empresa (slug) ou email já cadastrado" },
        { status: 409 },
      )
    }
    return apiError(err)
  }
}
