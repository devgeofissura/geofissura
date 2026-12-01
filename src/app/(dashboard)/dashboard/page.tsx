import { getSession } from "@/lib/cliente"
import { db } from "@/lib/db"
import { edificacoes } from "@/lib/db/schema/edificacoes"
import { sensores } from "@/lib/db/schema/sensores"
import { leituras } from "@/lib/db/schema/leituras"
import { notificacoes } from "@/lib/db/schema/notificacoes"
import { eq, and, inArray, sql } from "drizzle-orm"
import { DashboardCards } from "@/components/dashboard-cards"
import { ReadingsChart } from "./chart"
import { buscarPontosGrafico } from "@/lib/leituras-grafico"
import { normalizarIntervalo, rotuloIntervalo } from "@/lib/intervalos-grafico"

// Quantidade de leituras cruas para a lista "Últimas Leituras".
const LIMITE_LISTA_LEITURAS = 50

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { edificacao_id?: string; tipo_sensor?: string; intervalo?: string }
}) {
  const { session, clienteId, isSuper } = await getSession()
  if (!session) {
    return <p>Não autorizado</p>
  }

  let edificacaoId: number | null = null
  if (searchParams?.edificacao_id) {
    const parsed = Number(searchParams.edificacao_id)
    if (!isNaN(parsed) && parsed > 0) edificacaoId = parsed
  }
  const tipoSensor = searchParams?.tipo_sensor?.trim() || null
  const intervaloMinutos = normalizarIntervalo(searchParams?.intervalo)

  // SUPER padrao: iniciar no primeiro edificio de exemplo
  if (!searchParams?.edificacao_id && isSuper && !edificacaoId) {
    edificacaoId = 1
  }

  function clienteFilter(table: any) {
    const c: any[] = [eq(table.ativo, "S")]
    if (!isSuper) c.push(eq(table.clienteId, clienteId!))
    return c
  }
  function onlyCliente(table: any) {
    const c: any[] = []
    if (!isSuper) c.push(eq(table.clienteId, clienteId!))
    return c
  }

  const [[totalEdificacoes], [totalSensores], [totalLeituras], [totalAlertas]] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(edificacoes).where(and(...clienteFilter(edificacoes))),
    db.select({ count: sql<number>`count(*)` }).from(sensores).where(and(...clienteFilter(sensores))),
    db.select({ count: sql<number>`count(*)` }).from(leituras).where(and(...onlyCliente(leituras))),
    db.select({ count: sql<number>`count(*)` }).from(notificacoes).where(and(...onlyCliente(notificacoes))),
  ])

  const [listaEdificacoes, listaSensores] = await Promise.all([
    db.select({ id: edificacoes.id, nome: edificacoes.nome }).from(edificacoes).where(and(...clienteFilter(edificacoes))),
    db.select({
      id: sensores.id,
      nome: sensores.nome,
      edificacaoId: sensores.edificacaoId,
      tipoSensor: sensores.tipoSensor,
      unidade: sensores.unidade,
    }).from(sensores).where(and(...clienteFilter(sensores))),
  ])

  // Quando ha edificacao selecionada, o escopo sao os sensores dela.
  // `null` significa "todos os sensores do cliente".
  const sensorIdsEscopo = edificacaoId
    ? listaSensores.filter((s) => s.edificacaoId === edificacaoId).map((s) => s.id)
    : null

  const filtrosLista = [...onlyCliente(leituras)]
  if (sensorIdsEscopo) filtrosLista.push(inArray(leituras.sensorId, sensorIdsEscopo))

  const [ultimasLeituras, pontosGrafico] = await Promise.all([
    sensorIdsEscopo && sensorIdsEscopo.length === 0
      ? Promise.resolve([] as (typeof leituras.$inferSelect)[])
      : db
          .select()
          .from(leituras)
          .where(and(...filtrosLista))
          .orderBy(sql`lida_em DESC`)
          .limit(LIMITE_LISTA_LEITURAS),
    buscarPontosGrafico({
      clienteId: clienteId ?? null,
      isSuper,
      sensorIds: sensorIdsEscopo,
      intervaloMinutos,
    }),
  ])

  const sensorNomes: Record<number, string> = {}
  for (const s of listaSensores) sensorNomes[s.id] = s.nome

  const counts = {
    Edificações: Number(totalEdificacoes.count),
    Sensores: Number(totalSensores.count),
    Leituras: Number(totalLeituras.count),
    Alertas: Number(totalAlertas.count),
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Bem-vindo ao GeoFissura
        </p>
      </div>

      <DashboardCards counts={counts} />

      <ReadingsChart
        data={pontosGrafico}
        sensorNomes={sensorNomes}
        sensores={listaSensores}
        edificacoes={listaEdificacoes}
        edificacaoId={edificacaoId}
        tipoSensor={tipoSensor}
        intervaloMinutos={intervaloMinutos}
        rotuloIntervalo={rotuloIntervalo(intervaloMinutos)}
      />

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
        <div className="p-4 border-b border-[var(--border)]">
          <h2 className="text-sm font-medium text-[var(--text-secondary)]">Últimas Leituras</h2>
        </div>
        {ultimasLeituras.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">
            Nenhuma leitura registrada
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {ultimasLeituras.slice(0, 10).map((leitura) => (
              <div key={leitura.id} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {sensorNomes[leitura.sensorId] ?? `Sensor #${leitura.sensorId}`}
                  </span>
                  <p className="text-lg font-bold">
                    {String(leitura.valor)} {leitura.unidade}
                  </p>
                </div>
                <span className="text-xs text-[var(--text-secondary)]">
                  {leitura.lidaEm?.toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                    day: "2-digit",
                    month: "2-digit",
                    year: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
