import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { sensores } from "@/lib/db/schema/sensores"
import { getSession } from "@/lib/cliente"
import { eq, and } from "drizzle-orm"
import { apiError } from "@/lib/api-error"

const CAMPOS_PERMITIDOS = [
  "tipoSensor",
  "nome",
  "descricao",
  "modelo",
  "unidade",
  "fabricante",
  "valorMensal",
  "uuid",
  "edificacaoId",
  "ativo",
  "dados",
] as const

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { session, clienteId, isSuper } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const conditions = [eq(sensores.id, Number(params.id))]
    if (!isSuper) conditions.push(eq(sensores.clienteId, clienteId!))
    const dado = await db.query.sensores.findFirst({
      where: and(...conditions),
    })

    if (!dado) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
    }

    return NextResponse.json(dado)
  } catch (err) {
    return apiError(err)
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { session, clienteId, isSuper, role } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (role !== "SUPER" && role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão para editar" }, { status: 403 })
    }

    const body = await req.json()
    if (!ehObjeto(body)) {
      return NextResponse.json({ error: "Payload inválido" }, { status: 400 })
    }

    const updConditions = [eq(sensores.id, Number(params.id))]
    if (!isSuper) updConditions.push(eq(sensores.clienteId, clienteId!))

    const atual = await db.query.sensores.findFirst({
      where: and(...updConditions),
    })
    if (!atual) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 })
    }

    const patch: Record<string, unknown> = {}
    for (const campo of CAMPOS_PERMITIDOS) {
      if (campo in body) patch[campo] = body[campo]
    }
    if ("dados" in body) {
      const dadosAtuais = ehObjeto(atual.dados) ? atual.dados : {}
      const dadosEnviados = ehObjeto(body.dados) ? body.dados : {}
      patch.dados = { ...dadosAtuais, ...dadosEnviados }
    }

    const [atualizado] = await db.update(sensores)
      .set(patch as any)
      .where(and(...updConditions))
      .returning()

    return NextResponse.json(atualizado)
  } catch (err) {
    return apiError(err)
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { session, clienteId, isSuper } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const conditions = [eq(sensores.id, Number(params.id))]
    if (!isSuper) conditions.push(eq(sensores.clienteId, clienteId!))

    const force = req.nextUrl.searchParams.get("force") === "true"

    if (force && isSuper) {
      await db.delete(sensores).where(and(...conditions))
    } else {
      await db.update(sensores).set({ ativo: "N" }).where(and(...conditions))
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    return apiError(err)
  }
}
