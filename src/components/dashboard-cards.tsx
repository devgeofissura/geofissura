"use client"

import { useMemo, useState } from "react"
import { Building2, Cpu, Activity, AlertTriangle, ExternalLink, ChevronRight } from "lucide-react"
import { Modal } from "@/components/ui/modal"
import Link from "next/link"

/** Formata datas no fuso usado pelo sistema (America/Sao_Paulo). */
function formatarDataHora(valor: string | Date | null | undefined) {
  if (!valor) return ""
  const data = valor instanceof Date ? valor : new Date(valor)
  if (Number.isNaN(data.getTime())) return ""
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })
}

function tempoDaLeitura(item: any): number {
  const iso = item?.ultimaLeitura?.lidaEm ?? item?.lidaEm ?? item?.createdAt
  if (!iso) return Number.NEGATIVE_INFINITY
  const data = new Date(iso)
  return Number.isNaN(data.getTime()) ? Number.NEGATIVE_INFINITY : data.getTime()
}

interface CardConfig {
  label: string
  icon: any
  color: string
  apiPath: string
  basePath: string
  linkKey: string
}

const cardsConfig: CardConfig[] = [
  { label: "Edificações", icon: Building2, color: "text-emerald-500", apiPath: "/api/edificacoes", basePath: "/edificacoes", linkKey: "id" },
  { label: "Sensores", icon: Cpu, color: "text-blue-500", apiPath: "/api/sensores", basePath: "/sensores", linkKey: "id" },
  { label: "Leituras", icon: Activity, color: "text-violet-500", apiPath: "/api/leituras", basePath: "/leituras", linkKey: "sensorId" },
  { label: "Alertas", icon: AlertTriangle, color: "text-amber-500", apiPath: "/api/notificacoes", basePath: "/notificacoes", linkKey: "id" },
]

export function DashboardCards({ counts }: { counts: Record<string, number> }) {
  const [loadingCard, setLoadingCard] = useState<string | null>(null)
  const [modalCard, setModalCard] = useState<CardConfig | null>(null)
  const [items, setItems] = useState<any[]>([])

  /**
   * Ordena a listagem do modal sempre do registro mais recente para o mais
   * antigo: leituras por `lidaEm`, sensores pela ultima leitura e alertas por
   * `createdAt`. Itens sem data vao para o fim.
   */
  const itemsOrdenados = useMemo(() => {
    const lista = [...items]
    if (!modalCard) return lista

    switch (modalCard.label) {
      case "Leituras":
      case "Sensores":
        return lista.sort((a, b) => {
          const diferenca = tempoDaLeitura(b) - tempoDaLeitura(a)
          if (diferenca !== 0) return diferenca
          return String(a.nome ?? "").localeCompare(String(b.nome ?? ""), "pt-BR")
        })
      case "Alertas":
        return lista.sort((a, b) => tempoDaLeitura(b) - tempoDaLeitura(a))
      case "Edificações":
        return lista.sort((a, b) =>
          String(a.nome ?? "").localeCompare(String(b.nome ?? ""), "pt-BR")
        )
      default:
        return lista
    }
  }, [items, modalCard])

  async function handleCardClick(card: CardConfig) {
    setLoadingCard(card.label)
    try {
      const res = await fetch(card.apiPath)
      const data = await res.json()
      setItems(Array.isArray(data) ? data : [])
      setModalCard(card)
    } catch {
      setItems([])
      setModalCard(card)
    } finally {
      setLoadingCard(null)
    }
  }

  return (
    <>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {cardsConfig.map((card) => {
          const Icon = card.icon
          const count = counts[card.label] ?? 0
          return (
            <button
              key={card.label}
              onClick={() => handleCardClick(card)}
              disabled={loadingCard !== null}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm text-left transition-colors hover:bg-[var(--bg-secondary)] cursor-pointer disabled:opacity-70"
            >
              <div className="flex items-center gap-3">
                <div className={card.color}>
                  <Icon className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-sm text-[var(--text-secondary)]">{card.label}</p>
                  <p className="text-3xl font-bold">{count}</p>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <Modal
        open={modalCard !== null}
        onClose={() => { setModalCard(null); setItems([]) }}
        title={modalCard?.label ?? ""}
      >
        {modalCard && (
          <div className="space-y-2">
            {items.length > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                Mais recentes primeiro
              </p>
            )}
            {items.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">Nenhum item encontrado</p>
            ) : (
              itemsOrdenados.map((item: any) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  card={modalCard}
                  onClose={() => { setModalCard(null); setItems([]) }}
                />
              ))
            )}
          </div>
        )}
      </Modal>
    </>
  )
}

function ItemRow({ item, card, onClose }: { item: any; card: CardConfig; onClose: () => void }) {
  const href = card.linkKey === "sensorId"
    ? `/sensores/${item.sensorId}`
    : `${card.basePath}/${item.id}`

  const body = (
    <div className="rounded-lg border border-[var(--border)] p-3 text-sm transition-colors hover:bg-[var(--bg-secondary)]">
      {card.label === "Edificações" && (
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">{item.nome}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{item.clienteNome}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-[var(--text-secondary)] shrink-0" />
        </div>
      )}
      {card.label === "Sensores" && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium truncate">{item.nome}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              {item.edificacaoNome} &middot; {item.clienteNome}
            </p>
          </div>
          <div className="text-right shrink-0">
            {item.ultimaLeitura ? (
              <>
                <p className="font-bold text-sm">
                  {String(item.ultimaLeitura.valor)}
                  {item.ultimaLeitura.unidade ? ` ${item.ultimaLeitura.unidade}` : ""}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {formatarDataHora(item.ultimaLeitura.lidaEm)}
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">Sem leitura</p>
            )}
          </div>
          <span className="shrink-0 rounded bg-[var(--brand)]/10 px-2 py-0.5 text-xs font-medium text-[var(--brand)]">
            {item.tipoSensor}
          </span>
        </div>
      )}
      {card.label === "Leituras" && (
        <Link href={`/sensores/${item.sensorId}`} onClick={onClose} className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-medium truncate">{item.sensorNome ?? `Sensor #${item.sensorId}`}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              {item.clienteNome}{item.edificacaoNome ? ` \u00b7 ${item.edificacaoNome}` : ""}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-bold text-sm">
              {String(item.valor)} {item.unidade}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {formatarDataHora(item.lidaEm)}
            </p>
          </div>
        </Link>
      )}
      {card.label === "Alertas" && (
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="font-medium truncate">{item.titulo}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{item.mensagem ?? ""}</p>
          </div>
          <span className="shrink-0 text-xs text-[var(--text-secondary)] ml-2">
            {formatarDataHora(item.createdAt)}
          </span>
        </div>
      )}
    </div>
  )

  if (card.label === "Leituras") return body

  return (
    <Link href={href} onClick={onClose} className="block">
      {body}
    </Link>
  )
}
