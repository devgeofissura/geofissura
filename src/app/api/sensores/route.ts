import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { sensores } from "@/lib/db/schema/sensores"
import { edificacoes } from "@/lib/db/schema/edificacoes"
import { clientes } from "@/lib/db/schema/clientes"
import { getSession } from "@/lib/cliente"
import { eq, and, sql } from "drizzle-orm"
import { interpretarDataUtc } from "@/lib/data-utc"
import { apiError } from "@/lib/api-error"

type UltimaLeitura = {
  valor: string | null
  unidade: string | null
  lidaEm: string | null
}

/**
 * Ultima leitura de cada sensor (uma linha por sensor) para a listagem do
 * dashboard, que mostra os sensores ordenados pela leitura mais recente.
 *
 * Usa `LATERAL` por sensor: cada busca e resolvida pelo indice `sensor_id`
 * parando na primeira linha, sem varrer a tabela por `cliente_id` (que nao
 * tem indice) nem ordenar todas as leituras do cliente.
 */
async function buscarUltimasLeituras(
  sensorIds: number[]
): Promise<Map<number, UltimaLeitura>> {
  const mapa = new Map<number, UltimaLeitura>()
  if (sensorIds.length === 0) return mapa

  const ids = sql.join(
    sensorIds.map((id) => sql`${id}`),
    sql`, `
  )
  const resultado = await db.execute(sql`
    SELECT s.id AS sensor_id, u.valor, u.unidade, u.lida_em
    FROM unnest(ARRAY[${ids}]::int[]) AS s(id)
    LEFT JOIN LATERAL (
      SELECT valor, unidade, lida_em
      FROM leituras
      WHERE sensor_id = s.id
      ORDER BY lida_em DESC, id DESC
      LIMIT 1
    ) u ON true
  `)

  const linhas = resultado as unknown as Array<{
    sensor_id: number
    valor: string | null
    unidade: string | null
    lida_em: string | Date | null
  }>

  for (const linha of linhas) {
    const data = interpretarDataUtc(linha.lida_em)
    if (!data) continue
    mapa.set(Number(linha.sensor_id), {
      valor: linha.valor,
      unidade: linha.unidade,
      lidaEm: data.toISOString(),
    })
  }
  return mapa
}

export async function GET() {
  try {
    const { session, clienteId, isSuper } = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const conditions = []
    if (!isSuper) conditions.push(eq(sensores.clienteId, clienteId!))
    const dados = await db
      .select({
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

    const ultimasLeituras = await buscarUltimasLeituras(dados.map((s) => s.id))

    return NextResponse.json(
      dados.map((sensor) => ({
        ...sensor,
        ultimaLeitura: ultimasLeituras.get(sensor.id) ?? null,
      }))
    )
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
