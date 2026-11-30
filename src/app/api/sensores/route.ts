import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { sensores } from "@/lib/db/schema/sensores"
import { edificacoes } from "@/lib/db/schema/edificacoes"
import { clientes } from "@/lib/db/schema/clientes"
import { getSession } from "@/lib/cliente"
import { eq, and } from "drizzle-orm"
import { apiError } from "@/lib/api-error"

export async function GET() {
  try {
    const { session, clienteId, isSuper } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const conditions = []
    if (!isSuper) conditions.push(eq(sensores.clienteId, clienteId!))
    const dados = await db.select({
      id: sensores.id,
      uuid: sensores.uuid,
      clienteId: sensores.clienteId,
      edificacaoId: sensores.edificacaoId,
      tipoSensor: sensores.tipoSensor,
      nome: sensores.nome,
      descricao: sensores.descricao,
      modelo: sensores.modelo,
      unidade: sensores.unidade,
      fabricante: sensores.fabricante,
      valorMensal: sensores.valorMensal,
      dados: sensores.dados,
      ativo: sensores.ativo,
      createdAt: sensores.createdAt,
      updatedAt: sensores.updatedAt,
      edificacaoNome: edificacoes.nome,
      clienteNome: clientes.nome,
    })
      .from(sensores)
      .leftJoin(edificacoes, eq(sensores.edificacaoId, edificacoes.id))
      .leftJoin(clientes, eq(sensores.clienteId, clientes.id))
      .where(and(...conditions))

    return NextResponse.json(dados)
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session, clienteId, isSuper, role } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (role !== "SUPER" && role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão para criar" }, { status: 403 })
    }

    const body = await req.json()
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Payload inválido" }, { status: 400 })
    }

    const campos = [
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

    const valores: Record<string, unknown> = {}
    for (const campo of campos) {
      if (campo in body) valores[campo] = body[campo]
    }
    const targetClienteId = isSuper && body.clienteId ? Number(body.clienteId) : clienteId!
    const [novo] = await db.insert(sensores)
      .values({ ...valores, clienteId: targetClienteId } as any)
      .returning()

    return NextResponse.json(novo, { status: 201 })
  } catch (err) {
    return apiError(err)
  }
}
