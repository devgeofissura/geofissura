import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { usuarios } from "@/lib/db/schema/usuarios"
import { getAccess, usuariosScope } from "@/lib/cliente"
import { and, eq, type SQL } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import bcrypt from "bcryptjs"
import { z } from "zod"

const TrocarSenha = z.object({
  newPassword: z.string().min(6, "Nova senha deve ter no mínimo 6 caracteres").max(200),
  currentPassword: z.string().optional(),
})

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const targetId = Number(params.id)
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 })
    }

    const parsed = TrocarSenha.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }

    const [target] = await db.select().from(usuarios).where(eq(usuarios.id, targetId))
    if (!target) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
    }

    const isSelf = target.id === access.userId
    if (!isSelf && !access.canManageUsuarios) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }
    if (!access.canAccessCliente(target.clienteId)) {
      return NextResponse.json({ error: "Sem permissão neste cliente" }, { status: 403 })
    }

    // O próprio usuário (exceto SUPER) precisa confirmar a senha atual.
    if (isSelf && !access.isSuper) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json({ error: "Senha atual é obrigatória" }, { status: 400 })
      }
      if (!bcrypt.compareSync(parsed.data.currentPassword, target.password)) {
        return NextResponse.json({ error: "Senha atual incorreta" }, { status: 403 })
      }
    }

    const hashedPassword = bcrypt.hashSync(parsed.data.newPassword, 10)
    const escopo = usuariosScope(access)
    const condicoes: (SQL | undefined)[] = [eq(usuarios.id, targetId), escopo]
    await db
      .update(usuarios)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(and(...condicoes))

    return NextResponse.json({ ok: true })
  } catch (err) {
    return apiError(err)
  }
}
