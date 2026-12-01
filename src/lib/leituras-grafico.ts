import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { BLOCOS_POR_JANELA } from "@/lib/intervalos-grafico"

export type PontoGrafico = {
  id: number
  sensorId: number
  valor: string | null
  unidade: string | null
  /** Inicio do bloco (bucket) de tempo. */
  lidaEm: Date | null
  /** Momento real da leitura escolhida como representante do bloco. */
  lidaRealEm: Date | null
  topicoMqtt: string | null
}

type LinhaAgregada = {
  id: number
  sensor_id: number
  valor: string | null
  unidade: string | null
  lida_em: string | Date | null
  bucket_em: string | Date | null
  topico_mqtt: string | null
}

function paraData(valor: string | Date | null): Date | null {
  if (!valor) return null
  if (valor instanceof Date) return valor
  // `lida_em` e "timestamp without time zone" gravado em UTC. O driver devolve
  // string ("2026-12-01 21:52:00") e o Date nativo interpretaria como hora
  // local do servidor; normalizamos para ISO com fuso explicito (UTC).
  const normalizado = valor.includes("T") ? valor : valor.replace(" ", "T")
  let comFuso = normalizado
  if (/(?:[zZ]|[+-]\d{2}:\d{2})$/.test(comFuso)) {
    // ja tem fuso completo (+00:00 / -03:00 / Z)
  } else if (/[+-]\d{4}$/.test(comFuso)) {
    comFuso = comFuso.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")
  } else if (/[+-]\d{2}$/.test(comFuso)) {
    comFuso = `${comFuso}:00`
  } else {
    comFuso = `${comFuso}Z`
  }
  const data = new Date(comFuso)
  return Number.isNaN(data.getTime()) ? null : data
}

/** Fuso usado para alinhar os blocos (mesmo fuso exibido na interface). */
export const FUSO_GRAFICO = "America/Sao_Paulo"

/**
 * Busca os pontos do grafico ja agregados no banco: uma linha por sensor
 * e por bloco de tempo, usando a leitura mais recente de cada bloco.
 *
 * A janela e proporcional ao intervalo (BLOCOS_POR_JANELA blocos), de modo
 * que "1 hora" cobre ~60 horas e "24 horas" cobre ~60 dias.
 */
export async function buscarPontosGrafico(opts: {
  clienteId: number | null
  isSuper: boolean
  /** `null` = todos os sensores do cliente; array vazio = nenhum. */
  sensorIds: number[] | null
  intervaloMinutos: number
}): Promise<PontoGrafico[]> {
  const { clienteId, isSuper, sensorIds, intervaloMinutos } = opts

  if (sensorIds && sensorIds.length === 0) return []
  if (!isSuper && clienteId === null) return []

  const bucketSegundos = intervaloMinutos * 60
  const janelaMinutos = intervaloMinutos * BLOCOS_POR_JANELA

  const condicoes = [
    // `lida_em` guarda wall-clock UTC; comparamos com o "agora" em UTC sem
    // depender do TimeZone da sessao do banco.
    sql`lida_em >= (now() AT TIME ZONE 'UTC') - make_interval(mins => ${janelaMinutos}::int)`,
  ]
  if (!isSuper) condicoes.push(sql`cliente_id = ${clienteId}`)
  if (sensorIds) {
    condicoes.push(
      sql`sensor_id in (${sql.join(sensorIds.map((id) => sql`${id}`), sql`, `)})`
    )
  }

  // Blocos alinhados ao relogio local (America/Sao_Paulo): assim "6 horas"
  // cai em 00/06/12/18 local, e nao em horarios quebrados como 21:00.
  // O resultado volta para wall-clock UTC, que e o formato de `lida_em`.
  const resultado = await db.execute(sql`
    WITH leituras_janela AS (
      SELECT
        id,
        sensor_id,
        valor,
        unidade,
        topico_mqtt,
        lida_em,
        (
          to_timestamp(
            floor(
              extract(
                epoch from ((lida_em AT TIME ZONE 'UTC') AT TIME ZONE ${FUSO_GRAFICO})
              ) / ${bucketSegundos}
            ) * ${bucketSegundos}
          ) AT TIME ZONE 'UTC'
        ) AT TIME ZONE ${FUSO_GRAFICO} AT TIME ZONE 'UTC' AS bucket_em
      FROM leituras
      WHERE ${sql.join(condicoes, sql` AND `)}
    ),
    ultima_por_bloco AS (
      SELECT DISTINCT ON (sensor_id, bucket_em) *
      FROM leituras_janela
      ORDER BY sensor_id, bucket_em, lida_em DESC
    )
    SELECT * FROM ultima_por_bloco
    ORDER BY bucket_em ASC, sensor_id ASC
  `)

  const linhas = resultado as unknown as LinhaAgregada[]

  return linhas.map((linha) => ({
    id: Number(linha.id),
    sensorId: Number(linha.sensor_id),
    valor: linha.valor,
    unidade: linha.unidade,
    lidaEm: paraData(linha.bucket_em),
    lidaRealEm: paraData(linha.lida_em),
    topicoMqtt: linha.topico_mqtt,
  }))
}
