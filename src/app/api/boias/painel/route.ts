import { NextRequest, NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { carregarPainelBoias } from "@/lib/boias-dados"

export const dynamic = "force-dynamic"

/**
 * Estado completo do painel de boias para atualizacao automatica.
 * O escopo de clientes e resolvido no DAL; nenhuma credencial do broker
 * (ou do banco) sai do servidor.
 */
export async function GET(req: NextRequest) {
  try {
    const param = req.nextUrl.searchParams.get("edificacao_id")
    const numero = Number(param)
    const edificacaoId =
      param && Number.isFinite(numero) && numero > 0 ? Math.trunc(numero) : null

    const painel = await carregarPainelBoias({
      edificacaoId,
      intervalo: req.nextUrl.searchParams.get("intervalo"),
    })

    return NextResponse.json(painel, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (err) {
    return apiError(err)
  }
}
