"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts"
import { Modal } from "@/components/ui/modal"
import { INTERVALOS_GRAFICO } from "@/lib/intervalos-grafico"
import { calcularDominioY, converterValor } from "./chart-domain"

interface Leitura {
  id: number
  sensorId: number
  valor: string | null
  unidade: string | null
  lidaEm: Date | null
  lidaRealEm?: Date | null
  topicoMqtt: string | null
}

interface SensorInfo {
  id: number
  nome: string
  edificacaoId: number
  tipoSensor: string | null
  unidade: string | null
}

interface EdificacaoInfo {
  id: number
  nome: string
}

const cores = ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6", "#ec4899"]

function urlComFiltros(
  edificacaoParam: string,
  tipo: string | null,
  intervaloMinutos: number
) {
  const params = new URLSearchParams()
  params.set("edificacao_id", edificacaoParam)
  if (tipo) params.set("tipo_sensor", tipo)
  if (intervaloMinutos && intervaloMinutos !== 1) {
    params.set("intervalo", String(intervaloMinutos))
  }
  return `/dashboard?${params.toString()}`
}

function formatarDataHora(data: Date) {
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    // Blocos sao alinhados a America/Sao_Paulo; exibimos no mesmo fuso.
    timeZone: "America/Sao_Paulo",
  })
}

export function ReadingsChart({
  data,
  sensorNomes,
  sensores,
  edificacoes,
  edificacaoId,
  tipoSensor,
  intervaloMinutos,
  rotuloIntervalo,
}: {
  data: Leitura[]
  sensorNomes: Record<number, string>
  sensores: SensorInfo[]
  edificacoes: EdificacaoInfo[]
  edificacaoId: number | null
  tipoSensor: string | null
  intervaloMinutos: number
  rotuloIntervalo: string
}) {
  const router = useRouter()
  const [modalSensorId, setModalSensorId] = useState<number | null>(null)

  const edificacaoParam = edificacaoId ? String(edificacaoId) : "0"

  const dados = useMemo(() => {
    return data.map((d) => ({
      ...d,
      lidaEm: d.lidaEm ? new Date(d.lidaEm) : null,
      lidaRealEm: d.lidaRealEm ? new Date(d.lidaRealEm) : null,
    }))
  }, [data])

  const sensoresPorId = useMemo(() => {
    const mapa = new Map<number, SensorInfo>()
    for (const sensor of sensores) mapa.set(sensor.id, sensor)
    return mapa
  }, [sensores])

  const todosSensorIds = useMemo(() => {
    const ids = new Set(dados.map((d) => d.sensorId))
    return Array.from(ids)
  }, [dados])

  const sensorIdsDaEdificacao = useMemo(() => {
    if (!edificacaoId) return todosSensorIds
    const idsNaEdificacao = new Set(
      sensores.filter((s) => s.edificacaoId === edificacaoId).map((s) => s.id)
    )
    return todosSensorIds.filter((id) => idsNaEdificacao.has(id))
  }, [edificacaoId, todosSensorIds, sensores])

  const tiposDisponiveis = useMemo(() => {
    const tipos = new Set<string>()
    for (const id of sensorIdsDaEdificacao) {
      const tipo = sensoresPorId.get(id)?.tipoSensor
      if (tipo) tipos.add(tipo)
    }
    return Array.from(tipos).sort((a, b) => a.localeCompare(b, "pt-BR"))
  }, [sensorIdsDaEdificacao, sensoresPorId])

  const sensorIdsVisiveis = useMemo(() => {
    if (!tipoSensor) return sensorIdsDaEdificacao
    return sensorIdsDaEdificacao.filter(
      (id) => sensoresPorId.get(id)?.tipoSensor === tipoSensor
    )
  }, [tipoSensor, sensorIdsDaEdificacao, sensoresPorId])

  const sensorModal = modalSensorId ? sensoresPorId.get(modalSensorId) : undefined

  const chartData = useMemo(() => {
    if (sensorIdsVisiveis.length === 0) return []
    const ordenadas = [...dados]
      .filter((d) => sensorIdsVisiveis.includes(d.sensorId))
      .sort((a, b) => (a.lidaEm?.getTime() ?? 0) - (b.lidaEm?.getTime() ?? 0))

    const agrupadas: Record<string, any> = {}
    for (const d of ordenadas) {
      const chave = d.lidaEm ? d.lidaEm.toISOString() : ""
      if (!agrupadas[chave]) {
        agrupadas[chave] = {
          time: d.lidaEm ? formatarDataHora(d.lidaEm) : "",
          bucketEm: chave,
        }
        for (const sid of sensorIdsVisiveis) agrupadas[chave][`v${sid}`] = null
      }
      agrupadas[chave][`v${d.sensorId}`] = converterValor(d.valor)
      agrupadas[chave][`real${d.sensorId}`] = d.lidaRealEm
        ? d.lidaRealEm.toISOString()
        : null
    }
    return Object.values(agrupadas)
  }, [dados, sensorIdsVisiveis])

  const tiposVisiveis = useMemo(() => {
    const tipos = new Set<string>()
    for (const id of sensorIdsVisiveis) {
      const tipo = sensoresPorId.get(id)?.tipoSensor
      if (tipo) tipos.add(tipo)
    }
    return Array.from(tipos)
  }, [sensorIdsVisiveis, sensoresPorId])

  const unidadesVisiveis = useMemo(() => {
    const unidades = new Set<string>()
    for (const id of sensorIdsVisiveis) {
      const unidade = sensoresPorId.get(id)?.unidade
      if (unidade) unidades.add(unidade)
    }
    return Array.from(unidades)
  }, [sensorIdsVisiveis, sensoresPorId])

  const tipoEfetivo = tipoSensor ?? (tiposVisiveis.length === 1 ? tiposVisiveis[0] : null)
  const unidadeEfetiva = unidadesVisiveis.length === 1 ? unidadesVisiveis[0] : null

  const valoresGrafico = useMemo(() => {
    const valores: number[] = []
    for (const linha of chartData) {
      for (const sid of sensorIdsVisiveis) {
        const valor = linha[`v${sid}`]
        if (typeof valor === "number" && Number.isFinite(valor)) valores.push(valor)
      }
    }
    return valores
  }, [chartData, sensorIdsVisiveis])

  const dominioY = useMemo(
    () => calcularDominioY(valoresGrafico, tipoEfetivo, unidadeEfetiva),
    [valoresGrafico, tipoEfetivo, unidadeEfetiva]
  )

  const modalChartData = useMemo(() => {
    if (!modalSensorId) return []
    const ordenadas = dados
      .filter((d) => d.sensorId === modalSensorId)
      .sort((a, b) => (a.lidaEm?.getTime() ?? 0) - (b.lidaEm?.getTime() ?? 0))

    const agrupadas: Record<string, any> = {}
    for (const d of ordenadas) {
      const chave = d.lidaEm ? d.lidaEm.toISOString() : ""
      const valor = converterValor(d.valor)
      if (!agrupadas[chave]) {
        agrupadas[chave] = {
          time: d.lidaEm ? formatarDataHora(d.lidaEm) : "",
          bucketEm: chave,
          lidaRealEm: d.lidaRealEm ? d.lidaRealEm.toISOString() : null,
          valor,
        }
      }
    }
    return Object.values(agrupadas)
  }, [modalSensorId, dados])

  const valoresModal = useMemo(
    () =>
      modalChartData
        .map((linha) => linha.valor)
        .filter((valor): valor is number => typeof valor === "number" && Number.isFinite(valor)),
    [modalChartData]
  )

  const dominioModal = useMemo(
    () => calcularDominioY(valoresModal, sensorModal?.tipoSensor ?? null, sensorModal?.unidade ?? null),
    [valoresModal, sensorModal]
  )

  return (
    <>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-[var(--text-secondary)]">
              Leituras ao Longo do Tempo
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Mostrando {sensorIdsVisiveis.length} sensor(es) · {chartData.length} ponto(s)
              {tipoSensor ? ` · tipo: ${tipoSensor}` : ""}
              {intervaloMinutos > 1 ? ` · intervalo: ${rotuloIntervalo}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar por edificação"
              value={edificacaoParam}
              onChange={(e) => {
                router.push(
                  urlComFiltros(e.target.value || "0", tipoSensor, intervaloMinutos)
                )
              }}
              className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900"
            >
              <option value="0">Todas as edificações</option>
              {edificacoes.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.nome}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por tipo de sensor"
              value={tipoSensor ?? ""}
              onChange={(e) => {
                router.push(
                  urlComFiltros(edificacaoParam, e.target.value || null, intervaloMinutos)
                )
              }}
              className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900"
            >
              <option value="">Todos os tipos</option>
              {tipoSensor && !tiposDisponiveis.includes(tipoSensor) && (
                <option value={tipoSensor}>{tipoSensor}</option>
              )}
              {tiposDisponiveis.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {tipo}
                </option>
              ))}
            </select>
            <select
              aria-label="Intervalo de agregação do gráfico"
              value={String(intervaloMinutos)}
              onChange={(e) => {
                router.push(
                  urlComFiltros(edificacaoParam, tipoSensor, Number(e.target.value) || 1)
                )
              }}
              className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-900"
            >
              {INTERVALOS_GRAFICO.map((item) => (
                <option key={item.minutos} value={item.minutos}>
                  {item.rotulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        {dados.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] text-center py-8">
            Nenhuma leitura registrada ainda
          </p>
        ) : sensorIdsDaEdificacao.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] text-center py-8">
            Nenhum sensor encontrado para esta edificação
          </p>
        ) : sensorIdsVisiveis.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] text-center py-8">
            Nenhum sensor do tipo &quot;{tipoSensor}&quot; com leituras nesta edificação
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#6b7280" }} stroke="#d1d5db" />
              <YAxis
                tick={{ fontSize: 12, fill: "#6b7280" }}
                stroke="#d1d5db"
                domain={dominioY ?? undefined}
              />
              <Tooltip
                contentStyle={{
                  background: "#fff",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                labelFormatter={(label: string, payload: any[]) => {
                  if (intervaloMinutos <= 1) return label
                  const iso = payload?.[0]?.payload?.bucketEm
                  if (!iso) return label
                  const inicio = new Date(iso)
                  const fim = new Date(inicio.getTime() + intervaloMinutos * 60000 - 60000)
                  return `${formatarDataHora(inicio)} – ${formatarDataHora(fim)}`
                }}
                formatter={(value: number, name: string, item: any) => {
                  const id = Number(String(name).replace(/^v/, ""))
                  const info = sensoresPorId.get(id)
                  const unidade = info?.unidade ? ` ${info.unidade}` : ""
                  let rotuloSerie = info?.nome ?? name
                  if (intervaloMinutos > 1) {
                    const iso = item?.payload?.[`real${id}`]
                    if (iso) {
                      rotuloSerie = `${rotuloSerie} · última leitura ${new Date(iso).toLocaleTimeString(
                        "pt-BR",
                        { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }
                      )}`
                    }
                  }
                  return [`${value}${unidade}`, rotuloSerie]
                }}
              />
              <Legend
                formatter={(value: string) => {
                  const id = Number(String(value).replace(/^v/, ""))
                  const info = sensoresPorId.get(id)
                  return info
                    ? `${info.nome}${info.unidade ? ` (${info.unidade})` : ""}`
                    : value
                }}
                wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
              />
              {sensorIdsVisiveis.map((sid, i) => (
                <Line
                  key={sid}
                  type="monotone"
                  dataKey={`v${sid}`}
                  stroke={cores[i % cores.length]}
                  strokeWidth={2}
                  dot={(props: any) => {
                    const { cx, cy } = props
                    return (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={cx != null ? 4 : 0}
                        fill={cores[i % cores.length]}
                        style={{ cursor: "pointer" }}
                        onClick={() => setModalSensorId(sid)}
                      />
                    )
                  }}
                  connectNulls={true}
                  name={String(sid)}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <Modal
        open={modalSensorId !== null}
        onClose={() => setModalSensorId(null)}
        title={
          sensorModal
            ? `${sensorModal.nome}${sensorModal.unidade ? ` (${sensorModal.unidade})` : ""}`
            : modalSensorId
              ? `Sensor #${modalSensorId}`
              : ""
        }
      >
        {modalSensorId && (
          <div>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              {intervaloMinutos > 1
                ? `Cada ponto é a última leitura do bloco de ${rotuloIntervalo}`
                : "Leituras individuais do sensor"}
              {sensorModal?.tipoSensor ? ` · ${sensorModal.tipoSensor}` : ""}
            </p>
            {modalChartData.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                Nenhuma leitura para este sensor
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={modalChartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" />
                  <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#6b7280" }} stroke="#d1d5db" />
                  <YAxis
                    tick={{ fontSize: 12, fill: "#6b7280" }}
                    stroke="#d1d5db"
                    domain={dominioModal ?? undefined}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#fff",
                      border: "1px solid #e5e7eb",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    labelFormatter={(label: string, payload: any[]) => {
                      if (intervaloMinutos <= 1) return label
                      const iso = payload?.[0]?.payload?.bucketEm
                      if (!iso) return label
                      const inicio = new Date(iso)
                      const fim = new Date(inicio.getTime() + intervaloMinutos * 60000 - 60000)
                      return `${formatarDataHora(inicio)} – ${formatarDataHora(fim)}`
                    }}
                    formatter={(value: number, _name: string, item: any) => {
                      const unidade = sensorModal?.unidade ? ` ${sensorModal.unidade}` : ""
                      const rotuloPartes = [`${value}${unidade}`]
                      if (intervaloMinutos > 1) {
                        const iso = item?.payload?.lidaRealEm
                        if (iso) {
                          rotuloPartes.push(
                            `lida às ${new Date(iso).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "America/Sao_Paulo",
                            })}`
                          )
                        }
                      }
                      return [rotuloPartes.join(" · "), "Valor"]
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="valor"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#10b981" }}
                    connectNulls={true}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        )}
      </Modal>
    </>
  )
}
