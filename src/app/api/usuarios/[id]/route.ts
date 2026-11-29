import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { usuarios } from "@/lib/db/schema/usuarios"
import { getAccess, usuariosScope } from "@/lib/cliente"
import { and, eq, type SQL } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import { z } from "zod"

function parseId(raw: string): number | null {
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
}

const EditarUsuario = z
  .object({
    nome: z.string().trim().min(2).max(200).optional(),
    email: z.string().trim().email().max(255).optional(),
    role: z.enum(["SUPER", "ADMIN", "USER", "VIEWER"]).optional(),
  })
  .strict()

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageUsuarios) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const id = parseId(params.id)
    if (id === null) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }

    const [target] = await db.select().from(usuarios).where(eq(usuarios.id, id))
    if (!target) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
    }
    if (!access.canAccessCliente(target.clienteId)) {
      return NextResponse.json({ error: "Sem permissão neste cliente" }, { status: 403 })
    }

    const parsed = EditarUsuario.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }
    if (parsed.data.role === "SUPER" && !access.isSuper) {
      return NextResponse.json({ error: "Somente SUPER pode definir SUPER" }, { status: 403 })
    }
    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json({ error: "Nada para atualizar" }, { status: 400 })
    }

    const escopo = usuariosScope(access)
    const condicoes: (SQL | undefined)[] = [eq(usuarios.id, id), escopo]
    const [atualizado] = await db
      .update(usuarios)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(...condicoes))
      .returning()

    if (!atualizado) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
    }

    return NextResponse.json({
      id: atualizado.id,
      nome: atualizado.nome,
      email: atualizado.email,
      role: atualizado.role,
      clienteId: atualizado.clienteId,
      createdAt: atualizado.createdAt,
      updatedAt: atualizado.updatedAt,
    })
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageUsuarios) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const id = parseId(params.id)
    if (id === null) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }
    if (access.userId === id) {
      return NextResponse.json({ error: "Não é possível excluir a própria conta" }, { status: 403 })
    }

    const [target] = await db.select().from(usuarios).where(eq(usuarios.id, id))
    if (!target) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
    }
    if (!access.canAccessCliente(target.clienteId)) {
      return NextResponse.json({ error: "Sem permissão neste cliente" }, { status: 403 })
    }

    const escopo = usuariosScope(access)
    const condicoes: (SQL | undefined)[] = [eq(usuarios.id, id), escopo]
    await db.delete(usuarios).where(and(...condicoes))

    return NextResponse.json({ ok: true })
  } catch (err) {
    return apiError(err)
  }
}
