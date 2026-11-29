import { auth } from "./auth"
import { db } from "./db"
import { clientes } from "./db/schema/clientes"
import { usuarios } from "./db/schema/usuarios"
import { eq, inArray, type SQL } from "drizzle-orm"

export async function getSession() {
  const session = await auth()
  const role = session?.user?.role
  const clienteId = session?.user?.clienteId
  const isSuper = role === "SUPER"
  return { session, clienteId, role, isSuper }
}

export type Access = Awaited<ReturnType<typeof getSession>> & {
  userId: number | null
  isAdmin: boolean
  ownedClienteIds: number[]
  /** null = todos os clientes (SUPER) */
  visibleClienteIds: number[] | null
  canManageClientes: boolean
  canManageUsuarios: boolean
  canAccessCliente: (id: number) => boolean
}

/**
 * Resolve a identidade e o escopo de tenants em um único lugar.
 * Nenhuma rota deve confiar apenas no cliente_id do body.
 */
export async function getAccess(): Promise<Access> {
  const base = await getSession()
  const { session, clienteId, role, isSuper } = base
  const userId = session?.user?.id ? Number(session.user.id) : null
  const isAdmin = role === "ADMIN"

  let ownedClienteIds: number[] = []
  if (session && userId && !isSuper) {
    ownedClienteIds = (
      await db
        .select({ id: clientes.id })
        .from(clientes)
        .where(eq(clientes.ownerUserId, userId))
    ).map((c) => c.id)
  }

  const visible = isSuper
    ? null
    : Array.from(
        new Set(
          [clienteId, ...ownedClienteIds].filter(
            (id): id is number => typeof id === "number" && Number.isFinite(id),
          ),
        ),
      )

  const canManageClientes = isSuper || (isAdmin && (visible?.length ?? 0) > 0)
  const canManageUsuarios = isSuper || isAdmin

  return {
    ...base,
    userId,
    isAdmin,
    ownedClienteIds,
    visibleClienteIds: visible,
    canManageClientes,
    canManageUsuarios,
    canAccessCliente(id: number) {
      if (isSuper) return true
      return (visible ?? []).includes(id)
    },
  }
}

/** Condição reutilizável para filtrar clientes na própria query. */
export function clientesScope(access: Access): SQL | undefined {
  if (access.visibleClienteIds === null) return undefined
  const ids = access.visibleClienteIds
  return inArray(clientes.id, ids.length ? ids : [-1])
}

/** Condição reutilizável para filtrar usuários na própria query. */
export function usuariosScope(access: Access): SQL | undefined {
  if (access.visibleClienteIds === null) return undefined
  const ids = access.visibleClienteIds
  return inArray(usuarios.clienteId, ids.length ? ids : [-1])
}
