/**
 * Interpreta timestamps vindos do Postgres.
 *
 * Colunas `timestamp without time zone` guardam wall-clock UTC neste projeto.
 * O driver `postgres-js` devolve essas colunas como string no formato
 * "2026-12-01 21:52:00"; o `new Date()` nativo interpretaria como hora local
 * do servidor. Aqui normalizamos para ISO com fuso explicito (UTC).
 */
export function interpretarDataUtc(
  valor: string | Date | null | undefined
): Date | null {
  if (!valor) return null
  if (valor instanceof Date) return valor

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
