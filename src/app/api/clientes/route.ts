import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { getAccess, clientesScope } from "@/lib/cliente"
import { desc } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import { z } from "zod"

const NovoCliente = z.object({
  nome: z.string().trim().min(2, "Nome é obrigatório").max(200),
  slug: z
    .string()
    .trim()
    .min(2, "Slug é obrigatório")
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug deve usar letras minúsculas, números e hífens"),
  ownerUserId: z.number().int().positive().nullable().optional(),
})

export async function GET() {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageClientes) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const dados = await db
      .select()
      .from(clientes)
      .where(clientesScope(access))
      .orderBy(desc(clientes.createdAt))

    return NextResponse.json(dados)
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageClientes) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const parsed = NovoCliente.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }

    const ownerUserId = access.isSuper
      ? (parsed.data.ownerUserId ?? null)
      : access.userId

    const [novo] = await db
      .insert(clientes)
      .values({
        nome: parsed.data.nome,
        slug: parsed.data.slug,
        ownerUserId,
      })
      .returning()

    return NextResponse.json(novo, { status: 201 })
  } catch (err) {
    return apiError(err)
  }
}
