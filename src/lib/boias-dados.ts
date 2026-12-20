import { and, eq, inArray, or, sql } from "drizzle-orm"
import { getAccess } from "@/lib/cliente"
import { db } from "@/lib/db"
import { clientes } from "@/lib/db/schema/clientes"
import { edificacoes } from "@/lib/db/schema/edificacoes"
import { leituras } from "@/lib/db/schema/leituras"
import { sensores } from "@/lib/db/schema/sensores"
import { interpretarDataUtc } from "@/lib/data-utc"
import { buscarPontosGrafico } from "@/lib/leituras-grafico"
import { normalizarIntervalo } from "@/lib/intervalos-grafico"
import {
  CAMPOS_BOIA,
  CANAIS_BOIA,
  campoDoSensor,
  type EventoBoia,
  type PainelBoias,
  type PontoBoia,
  type SensorBoia,
  type UltimaLeituraBoia,
} from "@/lib/boias"

type UltimaLinha = {
  sensor_id: number
  valor: string | null
  unidade: string | null
  lida_em: string | Date | null
  metadata: unknown
}

function comoMetadata(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== "object") return null
  if (Array.isArray(valor)) return null
  return valor as Record<string, unknown>
}

function iso(valor: string | Date | null | undefined): string | null {
  const data = interpretarDataUtc(valor)
  return data ? data.toISOString() : null
}

/**
 * Carrega todo o estado do painel de boias em uma unica chamada.
 * Usado tanto pela pagina (HTML inicial) quanto pela API de atualizacao.
 */
export async function carregarPainelBoias(opts: {
  edificacaoId?: number | null
  intervalo?: string | null
}): Promise<PainelBoias> {
  const access = await getAccess()
  if (!access.session) {
    return {
      sensores: [],
      pontos: [],
      eventos: [],
      edificacoes: [],
      clientes: [],
      edificacaoId: null,
      intervaloMinutos: normalizarIntervalo(opts.intervalo),
      atualizadoEm: new Date().toISOString(),
    }
  }

  const intervaloMinutos = normalizarIntervalo(opts.intervalo)
  const clientesVisiveis = access.visibleClienteIds
  const escopoClientes = clientesVisiveis
    ? clientesVisiveis.length
      ? clientesVisiveis
      : [-1]
    : null

  const condicoes = [eq(sensores.ativo, "S")]
  if (escopoClientes) condicoes.push(inArray(sensores.clienteId, escopoClientes))
  if (opts.edificacaoId && opts.edificacaoId > 0) {
    condicoes.push(eq(sensores.edificacaoId, opts.edificacaoId))
  }

  // Sensores da boia e dos canais futuros (laser, regua e sirene) podem ser
  // cadastrados com tipo "boia" ou apenas com o campo logico no JSONB.
  const campos = sql.join(CAMPOS_BOIA.map((campo) => sql`${campo}`), sql`, `)
  const condicaoBoia = or(
    eq(sensores.tipoSensor, "boia"),
    sql`sensores.dados -> 'boia' is not null`,
    sql`sensores.dados -> 'mqtt' ->> 'campo' in (${campos})`
  )
  if (condicaoBoia) condicoes.push(condicaoBoia)

  const encontrados = await db
    .select({
      id: sensores.id,
      nome: sensores.nome,
      tipoSensor: sensores.tipoSensor,
      unidade: sensores.unidade,
      dados: sensores.dados,
      ativo: sensores.ativo,
      edificacaoId: sensores.edificacaoId,
      edificacaoNome: edificacoes.nome,
      clienteId: sensores.clienteId,
      clienteNome: clientes.nome,
    })
    .from(sensores)
    .leftJoin(edificacoes, eq(sensores.edificacaoId, edificacoes.id))
    .leftJoin(clientes, eq(sensores.clienteId, clientes.id))
    .where(and(...condicoes))
    .orderBy(edificacoes.nome, sensores.nome)

  const ids = encontrados.map((sensor) => sensor.id)
  const ultimas = await buscarUltimas(ids)
  const canaisPorCampo = new Map(CANAIS_BOIA.map((canal) => [canal.campo, canal]))

  const sensoresBoia: SensorBoia[] = encontrados.map((sensor) => {
    const campo = campoDoSensor(sensor.dados as Record<string, any>)
    const canal = campo ? canaisPorCampo.get(campo) : undefined
    return {
      id: sensor.id,
      nome: sensor.nome,
      campo,
      titulo: canal?.titulo ?? sensor.nome,
      unidade: sensor.unidade ?? canal?.unidade ?? null,
      grupo: canal?.grupo ?? null,
      edificacaoId: sensor.edificacaoId,
      edificacaoNome: sensor.edificacaoNome,
      clienteId: sensor.clienteId,
      clienteNome: sensor.clienteNome,
      ativo: sensor.ativo,
      ultimaLeitura: ultimas.get(sensor.id) ?? null,
    }
  })

  const [pontosBrutos, linhasEventos] = await Promise.all([
    buscarPontosGrafico({
      clienteId: access.clienteId ?? null,
      isSuper: access.isSuper,
      clienteIds: escopoClientes,
      sensorIds: ids,
      intervaloMinutos,
    }),
    ids.length
      ? db
          .select({
            id: leituras.id,
            sensorId: leituras.sensorId,
            valor: leituras.valor,
            unidade: leituras.unidade,
            lidaEm: leituras.lidaEm,
            metadata: leituras.metadata,
          })
          .from(leituras)
          .where(inArray(leituras.sensorId, ids))
          .orderBy(sql`lida_em DESC, id DESC`)
          .limit(20)
      : Promise.resolve([]),
  ])

  const pontos: PontoBoia[] = pontosBrutos.map((ponto) => ({
    id: ponto.id,
    sensorId: ponto.sensorId,
    valor: ponto.valor,
    unidade: ponto.unidade,
    lidaEm: iso(ponto.lidaEm),
    lidaRealEm: iso(ponto.lidaRealEm),
  }))

  const eventos: EventoBoia[] = linhasEventos.map((linha) => {
    const metadata = comoMetadata(linha.metadata)
    return {
      id: linha.id,
      sensorId: linha.sensorId,
      valor: linha.valor,
      unidade: linha.unidade,
      lidaEm: iso(linha.lidaEm),
      origem: typeof metadata?.origem === "string" ? metadata.origem : null,
    }
  })

  const edificacaoMap = new Map<number, string>()
  const clienteMap = new Map<number, string>()
  for (const sensor of sensoresBoia) {
    edificacaoMap.set(sensor.edificacaoId, sensor.edificacaoNome ?? `Edificação ${sensor.edificacaoId}`)
    clienteMap.set(sensor.clienteId, sensor.clienteNome ?? `Cliente ${sensor.clienteId}`)
  }

  return {
    sensores: sensoresBoia,
    pontos,
    eventos,
    edificacoes: Array.from(edificacaoMap, ([id, nome]) => ({ id, nome })).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    ),
    clientes: Array.from(clienteMap, ([id, nome]) => ({ id, nome })).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    ),
    edificacaoId: opts.edificacaoId ?? null,
    intervaloMinutos,
    atualizadoEm: new Date().toISOString(),
  }
}

async function buscarUltimas(sensorIds: number[]): Promise<Map<number, UltimaLeituraBoia>> {
  const mapa = new Map<number, UltimaLeituraBoia>()
  if (sensorIds.length === 0) return mapa

  const ids = sql.join(sensorIds.map((id) => sql`${id}`), sql`, `)
  const resultado = await db.execute(sql`
    SELECT s.id AS sensor_id, u.valor, u.unidade, u.lida_em, u.metadata
    FROM unnest(ARRAY[${ids}]::int[]) AS s(id)
    LEFT JOIN LATERAL (
      SELECT valor, unidade, lida_em, metadata
      FROM leituras
      WHERE sensor_id = s.id
      ORDER BY lida_em DESC, id DESC
      LIMIT 1
    ) u ON true
  `)

  for (const linha of resultado as unknown as UltimaLinha[]) {
    mapa.set(Number(linha.sensor_id), {
      valor: linha.valor,
      unidade: linha.unidade,
      lidaEm: iso(linha.lida_em),
      metadata: comoMetadata(linha.metadata),
    })
  }
  return mapa
}
