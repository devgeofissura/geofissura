import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { usuarios } from "@/lib/db/schema/usuarios"
import { clientes } from "@/lib/db/schema/clientes"
import { getAccess, usuariosScope } from "@/lib/cliente"
import { and, eq, type SQL } from "drizzle-orm"
import { apiError } from "@/lib/api-error"
import bcrypt from "bcryptjs"
import { z } from "zod"

const NovoUsuario = z.object({
  nome: z.string().trim().min(2, "Nome é obrigatório").max(200),
  email: z.string().trim().email("Email inválido").max(255),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres").max(200),
  role: z.enum(["SUPER", "ADMIN", "USER", "VIEWER"]).default("USER"),
  clienteId: z.coerce.number().int().positive().optional(),
})

export async function GET() {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const escopo = usuariosScope(access)
    const condicoes: (SQL | undefined)[] = [escopo]
    const dados = await db
      .select({
        id: usuarios.id,
        clienteId: usuarios.clienteId,
        nome: usuarios.nome,
        email: usuarios.email,
        role: usuarios.role,
        clienteNome: clientes.nome,
        createdAt: usuarios.createdAt,
        updatedAt: usuarios.updatedAt,
      })
      .from(usuarios)
      .where(and(...condicoes))
      .leftJoin(clientes, eq(usuarios.clienteId, clientes.id))

    return NextResponse.json(dados)
  } catch (err) {
    return apiError(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const access = await getAccess()
    if (!access.session) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }
    if (!access.canManageUsuarios) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 })
    }

    const parsed = NovoUsuario.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 },
      )
    }

    if (parsed.data.role === "SUPER" && !access.isSuper) {
      return NextResponse.json({ error: "Somente SUPER pode criar SUPER" }, { status: 403 })
    }

    const targetClienteId = parsed.data.clienteId ?? access.clienteId ?? 0
    if (!targetClienteId) {
      return NextResponse.json({ error: "Informe o cliente" }, { status: 400 })
    }
    if (!access.canAccessCliente(targetClienteId)) {
      return NextResponse.json({ error: "Sem permissão neste cliente" }, { status: 403 })
    }

    const hashedPassword = bcrypt.hashSync(parsed.data.password, 10)
    const [novo] = await db
      .insert(usuarios)
      .values({
        nome: parsed.data.nome,
        email: parsed.data.email,
        password: hashedPassword,
        role: parsed.data.role,
        clienteId: targetClienteId,
      })
      .returning()

    return NextResponse.json(
      {
        id: novo.id,
        nome: novo.nome,
        email: novo.email,
        role: novo.role,
        clienteId: novo.clienteId,
        createdAt: novo.createdAt,
        updatedAt: novo.updatedAt,
      },
      { status: 201 },
    )
  } catch (err) {
    return apiError(err)
  }
}
