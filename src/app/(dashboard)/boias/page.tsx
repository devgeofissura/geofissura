import { carregarPainelBoias } from "@/lib/boias-dados"
import { PainelBoias } from "./painel-boias"

export const dynamic = "force-dynamic"

export default async function BoiasPage({
  searchParams,
}: {
  searchParams: { edificacao_id?: string; intervalo?: string }
}) {
  const param = searchParams?.edificacao_id
  const numero = Number(param)
  const edificacaoId =
    param && Number.isFinite(numero) && numero > 0 ? Math.trunc(numero) : null

  const painel = await carregarPainelBoias({
    edificacaoId,
    intervalo: searchParams?.intervalo,
  })

  return <PainelBoias initialData={painel} />
}
