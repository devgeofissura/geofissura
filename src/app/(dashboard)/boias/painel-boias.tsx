"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { AlertTriangle, RefreshCw, Waves } from "lucide-react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { calcularDominioY, converterValor } from "../dashboard/chart-domain"
import {
  CANAIS_BOIA,
  criticidadeCanal,
  formatarValorCanal,
  rotuloGrupo,
  type GrupoBoia,
  type PainelBoias,
} from "@/lib/boias"
import { INTERVALOS_GRAFICO, rotuloIntervalo } from "@/lib/intervalos-grafico"

const GRUPOS: GrupoBoia[] = ["boia", "redundancia", "sirene"]
const CORES = ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6", "#ec4899"]

type Criticidade = "ok" | "atencao" | "critico" | "neutro"

const CLASSE_CRITICIDADE: Record<Criticidade, string> = {
  ok: "text-emerald-700 dark:text-emerald-400",
  atencao: "text-amber-700 dark:text-amber-400",
  critico: "text-red-700 dark:text-red-400",
  neutro: "text-[var(--text-secondary)]",
}

const ROTULO_CRITICIDADE: Record<Criticidade, string> = {
  ok: "Normal",
  atencao: "Atenção",
  critico: "Crítico",
  neutro: "Sem dado",
}

function urlComFiltros(
  edificacaoId: number | null,
  intervaloMinutos: number
) {
  const params = new URLSearchParams()
  if (edificacaoId && edificacaoId > 0) {
    params.set("edificacao_id", String(edificacaoId))
  }
  if (intervaloMinutos !== 1) {
    params.set("intervalo", String(intervaloMinutos))
  }
  const query = params.toString()
  return query ? `/boias?${query}` : "/boias"
}

function formatarDataHora(iso: string | null, comSegundos = false) {
  if (!iso) return "Sem leitura"
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return "Data inválida"
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    ...(comSegundos ? { second: "2-digit" } : {}),
    // Os blocos do grafico sao alinhados a America/Sao_Paulo.
    timeZone: "America/Sao_Paulo",
  })
}

function formatarHoraCurta(iso: string) {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })
}

function idadeLegivel(iso: string | null, agoraIso: string) {
  if (!iso) return "sem leitura registrada"
  const passado = new Date(iso).getTime()
  const agora = new Date(agoraIso).getTime()
  if (!Number.isFinite(passado) || !Number.isFinite(agora)) {
    return "horário indisponível"
  }
  const segundos = Math.max(0, Math.floor((agora - passado) / 1000))
  if (segundos < 60) return `há ${segundos}s`
  const minutos = Math.floor(segundos / 60)
  if (minutos < 60) return `há ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `há ${horas} h`
  return `há ${Math.floor(horas / 24)} d`
}

type TooltipBoiasProps = {
  active?: boolean
  payload?: Array<{
    name?: string | number
    value?: string | number | null
    dataKey?: string | number
  }>
  label?: string | number
  campo: string
}

function TooltipBoias({ active, payload, label, campo }: TooltipBoiasProps) {
  if (!active || !payload?.length) return null
  const instante = typeof label === "string" ? label : String(label ?? "")

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] p-3 text-xs shadow-lg">
      <p className="mb-2 font-medium">{formatarDataHora(instante, true)}</p>
      <ul className="space-y-1">
        {payload.map((item, indice) => (
          <li
            key={String(item.dataKey ?? indice)}
            className="flex items-center justify-between gap-4"
          >
            <span className="text-[var(--text-secondary)]">
              {String(item.name ?? "Sensor")}
            </span>
            <span className="font-medium">
              {formatarValorCanal(
                campo,
                item.value === null || item.value === undefined
                  ? null
                  : String(item.value)
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PainelBoias({ initialData }: { initialData: PainelBoias }) {
  const router = useRouter()
  const [campoGrafico, setCampoGrafico] = useState<string>("angulo")

  const { data: painel = initialData, isFetching, isError, refetch } = useQuery({
    queryKey: [
      "painel-boias",
      initialData.edificacaoId ?? 0,
      initialData.intervaloMinutos,
    ],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (initialData.edificacaoId && initialData.edificacaoId > 0) {
        params.set("edificacao_id", String(initialData.edificacaoId))
      }
      if (initialData.intervaloMinutos !== 1) {
        params.set("intervalo", String(initialData.intervaloMinutos))
      }
      const query = params.toString()
      const resposta = await fetch(
        `/api/boias/painel${query ? `?${query}` : ""}`,
        { cache: "no-store" }
      )
      if (!resposta.ok) {
        throw new Error("Não foi possível atualizar o painel de boias")
      }
      return (await resposta.json()) as PainelBoias
    },
    initialData,
    staleTime: 5_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  })

  const sensoresPorId = useMemo(() => {
    const mapa = new Map<number, PainelBoias["sensores"][number]>()
    for (const sensor of painel.sensores) mapa.set(sensor.id, sensor)
    return mapa
  }, [painel.sensores])

  const canaisDisponiveis = useMemo(() => {
    const campos = new Set<string>()
    for (const sensor of painel.sensores) {
      if (sensor.campo) campos.add(sensor.campo)
    }
    return CANAIS_BOIA.filter((canal) => campos.has(canal.campo)).map(
      (canal) => canal.campo
    )
  }, [painel.sensores])

  const campoEfetivo = canaisDisponiveis.includes(campoGrafico)
    ? campoGrafico
    : canaisDisponiveis[0] ?? ""
  const canalGrafico = CANAIS_BOIA.find((canal) => canal.campo === campoEfetivo)

  const sensoresGrafico = useMemo(
    () => painel.sensores.filter((sensor) => sensor.campo === campoEfetivo),
    [painel.sensores, campoEfetivo]
  )

  const linhasGrafico = useMemo(() => {
    if (!campoEfetivo || sensoresGrafico.length === 0) return []
    const porBloco = new Map<string, Record<string, unknown>>()

    for (const ponto of painel.pontos) {
      if (!ponto.lidaEm || !sensoresGrafico.some((s) => s.id === ponto.sensorId)) {
        continue
      }
      if (!porBloco.has(ponto.lidaEm)) {
        const linha: Record<string, unknown> = {
          bucket: ponto.lidaEm,
          time: formatarDataHora(ponto.lidaEm),
        }
        for (const sensor of sensoresGrafico) linha[`v${sensor.id}`] = null
        porBloco.set(ponto.lidaEm, linha)
      }
      const linha = porBloco.get(ponto.lidaEm)!
      linha[`v${ponto.sensorId}`] = converterValor(ponto.valor)
    }

    return Array.from(porBloco.values()).sort((a, b) =>
      String(a.bucket).localeCompare(String(b.bucket))
    )
  }, [painel.pontos, sensoresGrafico, campoEfetivo])

  const valoresGrafico = useMemo(() => {
    const valores: number[] = []
    for (const linha of linhasGrafico) {
      for (const sensor of sensoresGrafico) {
        const valor = linha[`v${sensor.id}`]
        if (typeof valor === "number" && Number.isFinite(valor)) valores.push(valor)
      }
    }
    return valores
  }, [linhasGrafico, sensoresGrafico])

  const dominioY = useMemo(() => {
    if (campoEfetivo === "estado" || campoEfetivo === "modo") {
      return [0, 4] as [number, number]
    }
    if (campoEfetivo === "sirene") return [0, 3] as [number, number]
    return calcularDominioY(valoresGrafico, "boia", canalGrafico?.unidade ?? null)
  }, [campoEfetivo, valoresGrafico, canalGrafico])

  const alertas = useMemo(
    () =>
      painel.sensores.filter(
        (sensor) =>
          criticidadeCanal(
            sensor.campo ?? "",
            sensor.ultimaLeitura?.valor ?? null
          ) === "critico"
      ),
    [painel.sensores]
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Waves className="h-6 w-6 text-[var(--brand)]" aria-hidden="true" />
            <h1 className="text-2xl font-bold">Monitoramento de boias</h1>
            <span className="rounded-full border border-emerald-500 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              tempo real
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Telemetria MQTT ingerida no GeoFissura, com redundâncias de nível e
            sirene industrial reservadas para os próximos sensores.
          </p>
        </div>
        <div
          aria-live="polite"
          className="flex items-center gap-2 text-xs text-[var(--text-secondary)]"
        >
          <span>
            {isFetching
              ? "Atualizando…"
              : `Atualizado às ${formatarDataHora(painel.atualizadoEm, true)}`}
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label="Atualizar painel de boias agora"
            className="rounded-md border border-[var(--border)] p-1.5 transition-colors hover:bg-[var(--bg-secondary)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500 bg-red-500/10 p-4 text-sm"
        >
          <span>Não foi possível atualizar o painel. Os últimos dados seguem exibidos.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-md border border-red-500 px-3 py-1 text-xs font-medium"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      {alertas.length > 0 ? (
        <section
          role="alert"
          aria-labelledby="alertas-boia-title"
          className="rounded-lg border border-red-500 bg-red-500/10 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
            <div>
              <h2 id="alertas-boia-title" className="text-sm font-semibold">
                Canais em estado crítico
              </h2>
              <ul className="mt-1 space-y-1 text-xs">
                {alertas.map((sensor) => (
                  <li key={sensor.id}>
                    {sensor.nome}: {formatarValorCanal(sensor.campo ?? "", sensor.ultimaLeitura?.valor ?? null)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      <section aria-label="Filtros do painel" className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>Edificação</span>
            <select
              aria-label="Filtrar por edificação"
              value={painel.edificacaoId ? String(painel.edificacaoId) : "0"}
              onChange={(evento) =>
                router.replace(
                  urlComFiltros(
                    Number(evento.target.value) || null,
                    painel.intervaloMinutos
                  ),
                  { scroll: false }
                )
              }
              className="h-9 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900"
            >
              <option value="0">Todas as edificações</option>
              {painel.edificacoes.map((edificacao) => (
                <option key={edificacao.id} value={edificacao.id}>
                  {edificacao.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>Intervalo do gráfico</span>
            <select
              aria-label="Intervalo de agregação do gráfico"
              value={String(painel.intervaloMinutos)}
              onChange={(evento) =>
                router.replace(
                  urlComFiltros(
                    painel.edificacaoId,
                    Number(evento.target.value)
                  ),
                  { scroll: false }
                )
              }
              className="h-9 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900"
            >
              {INTERVALOS_GRAFICO.map((intervalo) => (
                <option key={intervalo.minutos} value={intervalo.minutos}>
                  {intervalo.rotulo}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium">
            <span>Canal do gráfico</span>
            <select
              aria-label="Canal exibido no gráfico"
              value={canaisDisponiveis.length ? campoEfetivo : ""}
              disabled={canaisDisponiveis.length === 0}
              onChange={(evento) => setCampoGrafico(evento.target.value)}
              className="h-9 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900 disabled:opacity-50"
            >
              {canaisDisponiveis.length === 0 ? (
                <option value="">Sem canais com dados</option>
              ) : (
                canaisDisponiveis.map((campo) => {
                  const canal = CANAIS_BOIA.find((item) => item.campo === campo)
                  return (
                    <option key={campo} value={campo}>
                      {canal?.titulo ?? campo}
                    </option>
                  )
                })
              )}
            </select>
          </label>
        </div>
      </section>

      <section aria-labelledby="canais-title" aria-busy={isFetching} className="space-y-4">
        <div>
          <h2 id="canais-title" className="text-lg font-semibold">
            Canais monitorados
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Cartões com a última leitura de cada sensor. Canais futuros aparecem
            como reservados até ter um sensor cadastrado — nenhum valor é simulado.
          </p>
        </div>

        {GRUPOS.map((grupo) => (
          <div key={grupo} className="space-y-3">
            <h3 className="text-sm font-medium text-[var(--text-secondary)]">
              {rotuloGrupo(grupo)}
            </h3>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {CANAIS_BOIA.filter((canal) => canal.grupo === grupo).map((canal) => {
                const sensoresCanal = painel.sensores.filter(
                  (sensor) => sensor.campo === canal.campo
                )
                return (
                  <article
                    key={canal.campo}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm"
                  >
                    <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-4">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold">{canal.titulo}</h4>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {canal.descricao}
                        </p>
                      </div>
                      {canal.futuro && sensoresCanal.length === 0 ? (
                        <span className="shrink-0 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">
                          reservado
                        </span>
                      ) : null}
                    </header>

                    {sensoresCanal.length === 0 ? (
                      <p className="p-4 text-xs text-[var(--text-secondary)]">
                        Sem sensor cadastrado para este canal.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--border)]">
                        {sensoresCanal.map((sensor) => {
                          const criticidade = criticidadeCanal(
                            canal.campo,
                            sensor.ultimaLeitura?.valor ?? null
                          )
                          const local = [
                            sensor.edificacaoNome,
                            painel.clientes.length > 1 ? sensor.clienteNome : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                          return (
                            <li
                              key={sensor.id}
                              className="flex items-start justify-between gap-3 p-4"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{sensor.nome}</p>
                                <p className="truncate text-xs text-[var(--text-secondary)]">
                                  {local || `Sensor #${sensor.id}`}
                                </p>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                  {idadeLegivel(
                                    sensor.ultimaLeitura?.lidaEm ?? null,
                                    painel.atualizadoEm
                                  )}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="text-lg font-semibold">
                                  {formatarValorCanal(
                                    canal.campo,
                                    sensor.ultimaLeitura?.valor ?? null
                                  )}
                                </p>
                                <p className={`text-xs ${CLASSE_CRITICIDADE[criticidade]}`}>
                                  {ROTULO_CRITICIDADE[criticidade]}
                                </p>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </article>
                )
              })}
            </div>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="grafico-boias-title"
        className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="grafico-boias-title" className="text-sm font-medium text-[var(--text-secondary)]">
              Histórico do canal
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {canalGrafico?.titulo ?? "—"} · {rotuloIntervalo(painel.intervaloMinutos)} ·{" "}
              {linhasGrafico.length} ponto(s)
            </p>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {sensoresGrafico.length} sensor(es) neste canal
          </p>
        </div>

        {linhasGrafico.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-secondary)]">
            Ainda não há pontos para este canal no intervalo selecionado.
          </p>
        ) : (
          <div
            role="img"
            aria-label={`Gráfico de ${canalGrafico?.titulo ?? "canal"} com ${linhasGrafico.length} pontos agregados`}
            className="h-72 w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={linhasGrafico}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.15} />
                <XAxis
                  dataKey="bucket"
                  tickFormatter={(valor) => formatarHoraCurta(String(valor))}
                  tick={{ fontSize: 11 }}
                  minTickGap={32}
                />
                <YAxis
                  domain={dominioY ?? ["auto", "auto"]}
                  tick={{ fontSize: 11 }}
                  width={52}
                />
                <Tooltip content={<TooltipBoias campo={campoEfetivo} />} />
                <Legend />
                {sensoresGrafico.map((sensor, indice) => (
                  <Line
                    key={sensor.id}
                    type="monotone"
                    dataKey={`v${sensor.id}`}
                    name={sensor.nome}
                    stroke={CORES[indice % CORES.length]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section
        aria-labelledby="eventos-boias-title"
        className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm"
      >
        <div className="border-b border-[var(--border)] p-4">
          <h2 id="eventos-boias-title" className="text-sm font-medium text-[var(--text-secondary)]">
            Últimas leituras recebidas
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Lista crua, sem a agregação usada no gráfico.
          </p>
        </div>
        {painel.eventos.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--text-secondary)]">
            Nenhuma leitura recebida ainda.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {painel.eventos.map((evento) => {
              const sensor = sensoresPorId.get(evento.sensorId)
              return (
                <li
                  key={evento.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {sensor?.nome ?? `Sensor #${evento.sensorId}`}
                    </p>
                    {evento.origem ? (
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {evento.origem}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">
                      {formatarValorCanal(sensor?.campo ?? "", evento.valor)}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatarDataHora(evento.lidaEm, true)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
