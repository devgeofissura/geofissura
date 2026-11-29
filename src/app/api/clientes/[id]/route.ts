import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { getAccess, clientesScope } from "@/lib/cliente"
import { and, eq, type SQL } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import { z } from "zod"

function parseId(raw: string): number | null {
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
}

const EditarCliente = z
  .object({
    nome: z.string().trim().min(2).max(200).optional(),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    ativo: z.enum(["S", "N"]).optional(),
  })
  .strict()

async function buscar(access: Awaited<ReturnType<typeof getAccess>>, id: number) {
  const escopo = clientesScope(access)
  const condicoes: (SQL | undefined)[] = [eq(clientes.id, id), escopo]
  const [cliente] = await db
    .select()
    .from(clientes)
    .where(and(...condicoes))
  return cliente
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const id = parseId(params.id)
    if (id === null) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }
    if (!access.canAccessCliente(id)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const cliente = await buscar(access, id)
    if (!cliente) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 })
    }

    return NextResponse.json(cliente)
  } catch (err) {
    return apiError(err)
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageClientes) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const id = parseId(params.id)
    if (id === null) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }
    if (!access.canAccessCliente(id)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const parsed = EditarCliente.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }
    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json({ error: "Nada para atualizar" }, { status: 400 })
    }

    const escopo = clientesScope(access)
    const condicoes: (SQL | undefined)[] = [eq(clientes.id, id), escopo]
    const [atualizado] = await db
      .update(clientes)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(...condicoes))
      .returning()

    if (!atualizado) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 })
    }

    return NextResponse.json(atualizado)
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
    if (!access.canManageClientes) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const id = parseId(params.id)
    if (id === null) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }
    if (!access.canAccessCliente(id)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const cliente = await buscar(access, id)
    if (!cliente) {
      return NextResponse.json({ error: "Cliente não encontrado" }, { status: 404 })
    }
    if (!access.isSuper && id === access.clienteId) {
      return NextResponse.json(
        { error: "Não é possível excluir seu cliente principal" },
        { status: 403 },
      )
    }

    const escopo = clientesScope(access)
    const condicoes: (SQL | undefined)[] = [eq(clientes.id, id), escopo]
    await db.delete(clientes).where(and(...condicoes))

    return NextResponse.json({ success: true })
  } catch (err) {
    return apiError(err)
  }
}
