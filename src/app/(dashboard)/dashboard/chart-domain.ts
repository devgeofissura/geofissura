export type DominioY = [number, number]

function normalizarTexto(valor: string | null | undefined) {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function arredondarParaCima(valor: number) {
  const absoluto = Math.abs(valor)
  if (absoluto >= 100) return Math.ceil(valor)
  if (absoluto >= 10) return Math.ceil(valor * 10) / 10
  return Math.ceil(valor * 100) / 100
}

function arredondarParaBaixo(valor: number) {
  const absoluto = Math.abs(valor)
  if (absoluto >= 100) return Math.floor(valor)
  if (absoluto >= 10) return Math.floor(valor * 10) / 10
  return Math.floor(valor * 100) / 100
}

export function calcularDominioY(
  valores: number[],
  tipoSensor: string | null,
  unidade: string | null
): DominioY | null {
  const numeros = valores.filter((valor) => Number.isFinite(valor))
  if (numeros.length === 0) return null

  const minimo = Math.min(...numeros)
  const maximo = Math.max(...numeros)
  const tipo = normalizarTexto(tipoSensor)
  const unidadeNormalizada = normalizarTexto(unidade)

  const ehTemperatura =
    tipo.includes("temperatura") ||
    unidadeNormalizada === "c" ||
    unidadeNormalizada === "°c" ||
    unidadeNormalizada === "ºc" ||
    unidadeNormalizada.includes("celsius")
  const ehUmidade = tipo.includes("umidade") || unidadeNormalizada === "%"
  const ehPressao =
    tipo.includes("pressao") ||
    unidadeNormalizada.includes("hpa") ||
    unidadeNormalizada.includes("mmhg") ||
    unidadeNormalizada.includes("mbar") ||
    unidadeNormalizada === "pa" ||
    unidadeNormalizada === "bar"

  let folgaTopo: number
  let folgaBase: number
  let teto: number | null = null

  if (ehTemperatura) {
    folgaTopo = 25
    folgaBase = 5
  } else if (ehUmidade) {
    folgaTopo = 10
    folgaBase = 10
    teto = 100
  } else if (ehPressao) {
    folgaTopo = Math.max(1, Math.abs(maximo) * 0.05)
    folgaBase = Math.max(1, Math.abs(maximo) * 0.05)
  } else {
    folgaTopo = Math.max(1, Math.abs(maximo) * 0.1)
    folgaBase = Math.max(1, Math.abs(minimo) * 0.1)
  }

  let topo = arredondarParaCima(maximo + folgaTopo)
  if (teto !== null) {
    topo = Math.min(teto, topo)
    if (topo <= maximo) topo = teto
  } else if (topo <= maximo) {
    topo = arredondarParaCima(maximo + Math.max(0.5, Math.abs(maximo) * 0.01))
  }

  let base = arredondarParaBaixo(minimo - folgaBase)
  if (ehUmidade) base = Math.max(0, base)
  if (!ehTemperatura && minimo >= 0) base = Math.max(0, base)
  if (base >= minimo) {
    base = arredondarParaBaixo(minimo - Math.max(0.5, Math.abs(minimo) * 0.01))
  }

  return [base, topo]
}

export function converterValor(valor: string | null): number | null {
  if (valor === null || valor.trim() === "") return null
  const numero = Number(valor)
  return Number.isFinite(numero) ? numero : null
}
