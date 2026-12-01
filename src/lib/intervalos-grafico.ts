/**
 * Intervalos de agregacao do grafico do dashboard.
 * Modulo puro (sem banco) para poder ser usado tambem no cliente.
 */
export const INTERVALOS_GRAFICO = [
  { minutos: 1, rotulo: "1 minuto" },
  { minutos: 15, rotulo: "15 minutos" },
  { minutos: 30, rotulo: "30 minutos" },
  { minutos: 60, rotulo: "1 hora" },
  { minutos: 360, rotulo: "6 horas" },
  { minutos: 720, rotulo: "12 horas" },
  { minutos: 1440, rotulo: "24 horas" },
] as const

export type IntervaloGrafico = (typeof INTERVALOS_GRAFICO)[number]["minutos"]

/** Quantos blocos de tempo compoem a janela de historico do grafico. */
export const BLOCOS_POR_JANELA = 60

export const INTERVALO_PADRAO: IntervaloGrafico = 1

export function normalizarIntervalo(valor?: string | null): IntervaloGrafico {
  const numero = Number(valor)
  const encontrado = INTERVALOS_GRAFICO.find((item) => item.minutos === numero)
  return encontrado ? encontrado.minutos : INTERVALO_PADRAO
}

export function rotuloIntervalo(intervaloMinutos: number) {
  const encontrado = INTERVALOS_GRAFICO.find((item) => item.minutos === intervaloMinutos)
  return encontrado?.rotulo ?? `${intervaloMinutos} minutos`
}
