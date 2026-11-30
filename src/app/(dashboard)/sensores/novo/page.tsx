"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

export default function NovoSensorPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [edificacoes, setEdificacoes] = useState<{ id: number; nome: string }[]>([])
  const [tipos, setTipos] = useState<{ id: number; nome: string }[]>([])

  useEffect(() => {
    fetch("/api/edificacoes").then(r => r.json()).then(setEdificacoes).catch(() => {})
    fetch("/api/tipos-sensor").then(r => { if (r.ok) return r.json(); throw new Error() }).then(setTipos).catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const form = new FormData(e.currentTarget)

    try {
      const res = await fetch("/api/sensores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          edificacaoId: Number(form.get("edificacaoId")),
          tipoSensor: form.get("tipoSensor"),
          nome: form.get("nome"),
          descricao: form.get("descricao") || null,
          modelo: form.get("modelo") || null,
          unidade: form.get("unidade") || null,
          fabricante: form.get("fabricante") || null,
          valorMensal: form.get("valorMensal") || "0",
          uuid: form.get("uuid") || null,
          dados: {
            mqtt: {
              ativo: form.get("mqttAtivo") === "on",
              topico: String(form.get("mqttTopico") || "").trim(),
              campo: String(form.get("mqttCampo") || "pressao"),
              unidade: String(form.get("mqttUnidade") || "").trim(),
            },
          },
        }),
      })

      if (!res.ok) throw new Error(await res.text())

      toast.success("Sensor cadastrado com sucesso")
      router.push("/sensores")
    } catch {
      toast.error("Erro ao cadastrar sensor")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-lg">
      <div>
        <h1 className="text-2xl font-bold">Novo Sensor</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Cadastre fissurômetros, inclinômetros, sensores de temperatura, umidade...
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="edificacaoId">Edificação</Label>
          <select id="edificacaoId" name="edificacaoId" required className="flex h-9 w-full rounded-md border border-input bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-1 text-sm shadow-sm transition-colors">
            <option value="" className="bg-[var(--bg-primary)] text-[var(--text-primary)]">Selecione...</option>
            {edificacoes.map((ed) => (
              <option key={ed.id} value={ed.id} className="bg-[var(--bg-primary)] text-[var(--text-primary)]">{ed.nome}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="tipoSensor">Tipo</Label>
          <select id="tipoSensor" name="tipoSensor" required className="flex h-9 w-full rounded-md border border-input bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-1 text-sm shadow-sm transition-colors">
            <option value="" className="bg-[var(--bg-primary)] text-[var(--text-primary)]">Selecione...</option>
            {tipos.map((t) => (
              <option key={t.id} value={t.nome} className="bg-[var(--bg-primary)] text-[var(--text-primary)]">{t.nome}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="nome">Nome</Label>
          <Input id="nome" name="nome" placeholder="Nome do sensor" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="descricao">Descrição</Label>
          <Input id="descricao" name="descricao" placeholder="Descrição opcional" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="uuid">UUID do sensor (ESP32)</Label>
          <Input id="uuid" name="uuid" placeholder="GF-000001" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="modelo">Modelo</Label>
            <Input id="modelo" name="modelo" placeholder="GS-INC" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unidade">Unidade</Label>
            <Input id="unidade" name="unidade" placeholder="mm, °C, graus..." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fabricante">Fabricante</Label>
            <Input id="fabricante" name="fabricante" placeholder="GeoSense" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="valorMensal">Valor mensal (R$)</Label>
            <Input id="valorMensal" name="valorMensal" type="number" step="0.01" min="0" placeholder="0,00" />
          </div>
        </div>
        <div className="space-y-4 rounded-xl border border-[var(--border)] p-4">
          <div className="flex items-center gap-2">
            <input
              id="mqttAtivo"
              name="mqttAtivo"
              type="checkbox"
              className="h-4 w-4 accent-[var(--brand)]"
            />
            <Label htmlFor="mqttAtivo">Publicar leituras via MQTT</Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mqttTopico">Tópico MQTT</Label>
            <Input
              id="mqttTopico"
              name="mqttTopico"
              placeholder="geofissura/area-reversa/sensors/00000000-0000-4000-8000-000000000000"
            />
            <p className="text-xs text-[var(--text-secondary)]">
              Formato: geofissura/&lt;slug-do-cliente&gt;/sensors/&lt;uuid-do-sensor&gt;
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="mqttCampo">Campo enviado pelo ESP32</Label>
              <select
                id="mqttCampo"
                name="mqttCampo"
                defaultValue="pressao"
                className="flex h-9 w-full rounded-md border border-input bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-1 text-sm shadow-sm transition-colors"
              >
                <option value="pressao">Pressão</option>
                <option value="temperatura">Temperatura</option>
                <option value="umidade">Umidade</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="mqttUnidade">Unidade no payload</Label>
              <Input id="mqttUnidade" name="mqttUnidade" placeholder="mm, °C, %..." />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  )
}
