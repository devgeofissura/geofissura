/**
 * Dominio do painel de boias.
 *
 * Modulo puro (sem banco e sem React): pode ser usado no servidor e no
 * cliente. Os canais "redundancia" e "sirene" estao reservados para os
 * sensores previstos (laser, regua resistiva e sirene industrial); quando
 * um sensor com o mesmo `dados.mqtt.campo` for cadastrado, o cartao passa
 * a mostrar a leitura real automaticamente.
 */

export type GrupoBoia = "boia" | "redundancia" | "sirene"

export type CanalBoia = {
  campo: string
  titulo: string
  unidade: string
  grupo: GrupoBoia
  descricao: string
  futuro?: boolean
}

export const CANAIS_BOIA: CanalBoia[] = [
  {
    campo: "angulo",
    titulo: "Ângulo da boia",
    unidade: "graus",
    grupo: "boia",
    descricao: "Inclinação medida pelo TX da boia (0–90°).",
  },
  {
    campo: "estado",
    titulo: "Estado da boia",
    unidade: "codigo",
    grupo: "boia",
    descricao: "N=0, A=1, E=2, F=3, U=4 (sem dados).",
  },
  {
    campo: "modo",
    titulo: "Modo de envio",
    unidade: "codigo",
    grupo: "boia",
    descricao: "S=0 (evento) ou M=1 (monitoramento).",
  },
  {
    campo: "periodo",
    titulo: "Período de envio",
    unidade: "s",
    grupo: "boia",
    descricao: "Período anunciado pelo TX da boia.",
  },
  {
    campo: "rssi",
    titulo: "Sinal LoRa",
    unidade: "dBm",
    grupo: "boia",
    descricao: "RSSI do último pacote recebido pelo RX.",
  },
  {
    campo: "nivel_laser",
    titulo: "Nível — laser",
    unidade: "mm",
    grupo: "redundancia",
    descricao: "Distância a laser até a água (redundância da boia).",
    futuro: true,
  },
  {
    campo: "nivel_regua",
    titulo: "Nível — régua resistiva",
    unidade: "ohm",
    grupo: "redundancia",
    descricao: "Régua selada com resistores de 1 Ω e contatos de inox.",
    futuro: true,
  },
  {
    campo: "sirene",
    titulo: "Sirene industrial",
    unidade: "codigo",
    grupo: "sirene",
    descricao: "0=desligada, 1=ligada, 2=falha, 3=teste.",
    futuro: true,
  },
]

export const CAMPOS_BOIA = CANAIS_BOIA.map((canal) => canal.campo)

/** Estados publicados pelo RX no canal `estado`. */
export const ESTADOS_BOIA: Record<
  number,
  { sigla: string; rotulo: string; classe: string; criticidade: "ok" | "atencao" | "critico" }
> = {
  0: { sigla: "N", rotulo: "Normal", classe: "bg-emerald-500", criticidade: "ok" },
  1: { sigla: "A", rotulo: "Atenção", classe: "bg-amber-500", criticidade: "atencao" },
  2: { sigla: "E", rotulo: "Emergência", classe: "bg-red-600", criticidade: "critico" },
  3: { sigla: "F", rotulo: "Falha", classe: "bg-red-700", criticidade: "critico" },
  4: { sigla: "U", rotulo: "Sem dados", classe: "bg-zinc-500", criticidade: "atencao" },
}

export const ESTADOS_SIRENE: Record<number, string> = {
  0: "Desligada",
  1: "Ligada",
  2: "Falha",
  3: "Teste",
}

export type DadosSensor = Record<string, any> | null | undefined

/** Campo logico MQTT gravado em `sensores.dados.mqtt.campo`. */
export function campoDoSensor(dados: DadosSensor): string | null {
  if (!dados || typeof dados !== "object") return null
  const mqtt = dados.mqtt
  if (mqtt && typeof mqtt === "object" && typeof mqtt.campo === "string") {
    return mqtt.campo
  }
  const boia = dados.boia
  if (boia && typeof boia === "object" && typeof boia.campo === "string") {
    return boia.campo
  }
  return null
}

/** Um sensor e considerado da boia pelo tipo ou pelo campo logico. */
export function eSensorBoia(sensor: {
  tipoSensor: string | null
  dados: unknown
}): boolean {
  if (sensor.tipoSensor === "boia") return true
  const campo = campoDoSensor(sensor.dados as DadosSensor)
  return campo !== null && CAMPOS_BOIA.includes(campo)
}

export function formatarValorCanal(campo: string, valor: string | null): string {
  if (valor === null || valor.trim() === "") return "—"
  const numero = Number(valor)
  if (!Number.isFinite(numero)) return valor

  if (campo === "estado") {
    const info = ESTADOS_BOIA[numero]
    return info ? `${info.sigla} · ${info.rotulo}` : String(numero)
  }
  if (campo === "modo") return numero === 1 ? "M · monitoramento" : "S · evento"
  if (campo === "sirene") return ESTADOS_SIRENE[numero] ?? String(numero)
  if (campo === "rssi") return `${numero.toFixed(0)} dBm`
  if (campo === "angulo") return `${numero.toFixed(1)}°`
  return String(numero)
}

export function criticidadeCanal(
  campo: string,
  valor: string | null
): "ok" | "atencao" | "critico" | "neutro" {
  if (valor === null || valor.trim() === "") return "neutro"
  const numero = Number(valor)
  if (!Number.isFinite(numero)) return "neutro"
  if (campo === "estado") return ESTADOS_BOIA[numero]?.criticidade ?? "neutro"
  if (campo === "sirene") {
    if (numero === 2) return "critico"
    if (numero === 1 || numero === 3) return "atencao"
    return "ok"
  }
  if (campo === "rssi" && numero < -110) return "atencao"
  if (campo === "angulo") {
    if (numero <= 20) return "critico"
    if (numero <= 45) return "atencao"
    return "ok"
  }
  return "neutro"
}

export function rotuloGrupo(grupo: GrupoBoia): string {
  if (grupo === "boia") return "Boia (TX/RX LoRa)"
  if (grupo === "redundancia") return "Redundâncias de nível"
  return "Sirene industrial"
}

/** Tipos de dados trafegados entre o servidor e o painel (tudo serializável). */
export type UltimaLeituraBoia = {
  valor: string | null
  unidade: string | null
  lidaEm: string | null
  metadata: Record<string, unknown> | null
}

export type SensorBoia = {
  id: number
  nome: string
  campo: string | null
  titulo: string
  unidade: string | null
  grupo: GrupoBoia | null
  edificacaoId: number
  edificacaoNome: string | null
  clienteId: number
  clienteNome: string | null
  ativo: string | null
  ultimaLeitura: UltimaLeituraBoia | null
}

export type PontoBoia = {
  id: number
  sensorId: number
  valor: string | null
  unidade: string | null
  lidaEm: string | null
  lidaRealEm: string | null
}

export type EventoBoia = {
  id: number
  sensorId: number
  valor: string | null
  unidade: string | null
  lidaEm: string | null
  origem: string | null
}

export type OpcaoBoia = { id: number; nome: string }

export type PainelBoias = {
  sensores: SensorBoia[]
  pontos: PontoBoia[]
  eventos: EventoBoia[]
  edificacoes: OpcaoBoia[]
  clientes: OpcaoBoia[]
  edificacaoId: number | null
  intervaloMinutos: number
  atualizadoEm: string
}
