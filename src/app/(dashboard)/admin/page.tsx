"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Plus, Trash2, Shield, ShieldCheck, Building2, Pencil, Check, ArrowLeft, Users, KeyRound, Cpu, HardDrive } from "lucide-react"
import { useSession } from "next-auth/react"
import { toast } from "sonner"

interface Usuario {
  id: number
  nome: string
  email: string
  role: string
  clienteId: number
  createdAt: string | null
}

interface Cliente {
  id: number
  nome: string
  slug: string
  ativo: string
  createdAt: string | null
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
        active ? "bg-[var(--brand)] text-white" : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
      }`}
    >
      {children}
    </button>
  )
}

interface UserListProps {
  clienteId: number
  back?: () => void
  clienteNome: string
}

function UserList({ clienteId, back, clienteNome }: UserListProps) {
  const { data: session } = useSession()
  const isSuper = session?.user?.role === "SUPER"
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editForm, setEditForm] = useState<Partial<Usuario>>({})
  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null)
  const [resetPasswordValue, setResetPasswordValue] = useState("")
  const [resettingPassword, setResettingPassword] = useState(false)

  function load() {
    setLoading(true)
    fetch("/api/usuarios")
      .then((r) => r.json())
      .then((data) => setUsuarios(data.filter((u: Usuario) => u.clienteId === clienteId)))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [clienteId])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true)
    const form = new FormData(e.currentTarget)
    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: form.get("nome"), email: form.get("email"), password: form.get("password"), role: form.get("role"), clienteId }),
      })
      if (!res.ok) throw new Error()
      toast.success("Usuário criado"); setShowForm(false); load()
    } catch { toast.error("Erro ao criar") }
    finally { setSaving(false) }
  }

  async function handleEditSave(id: number) {
    try {
      const body: Record<string, unknown> = {}
      if (editForm.nome) body.nome = editForm.nome
      if (editForm.email) body.email = editForm.email
      if (editForm.role) body.role = editForm.role
      const res = await fetch(`/api/usuarios/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      if (!res.ok) throw new Error()
      toast.success("Atualizado"); setEditingId(null); load()
    } catch { toast.error("Erro ao atualizar") }
  }

  async function handleDelete(id: number, nome: string) {
    if (!confirm(`Excluir "${nome}"?`)) return
    try {
      const res = await fetch(`/api/usuarios/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error()
      toast.success("Excluído"); load()
    } catch { toast.error("Erro ao excluir") }
  }

  async function handleResetPassword(id: number) {
    if (!resetPasswordValue || resetPasswordValue.length < 6) {
      toast.error("Senha deve ter no mínimo 6 caracteres")
      return
    }
    setResettingPassword(true)
    try {
      const res = await fetch(`/api/usuarios/${id}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      })
      if (!res.ok) { const err = await res.json(); toast.error(err.error || "Erro"); return }
      toast.success("Senha redefinida")
      setResetPasswordId(null)
      setResetPasswordValue("")
    } catch { toast.error("Erro ao redefinir senha") }
    finally { setResettingPassword(false) }
  }

  return (
    <div className="space-y-4">
      {back && (
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={back}><ArrowLeft className="h-4 w-4" /></Button>
          <div className="flex-1">
            <h2 className="text-lg font-semibold">{clienteNome}</h2>
            <p className="text-sm text-[var(--text-secondary)]">Usuários do cliente</p>
          </div>
          <Button onClick={() => setShowForm(!showForm)} size="sm"><Plus className="mr-1 h-4 w-4" />Novo Usuário</Button>
        </div>
      )}

      {!back && (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Usuários</h2>
            <p className="text-sm text-[var(--text-secondary)]">{clienteNome}</p>
          </div>
          <Button onClick={() => setShowForm(!showForm)} size="sm"><Plus className="mr-1 h-4 w-4" />Novo Usuário</Button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm space-y-4">
          <h3 className="font-semibold">Cadastrar Usuário</h3>
          <div className="space-y-2"><Label>Nome</Label><Input name="nome" required /></div>
          <div className="space-y-2"><Label>Email</Label><Input name="email" type="email" required /></div>
          <div className="space-y-2"><Label>Senha</Label><Input name="password" type="password" required /></div>
          <div className="space-y-2">
            <Label>Papel</Label>
            <select name="role" className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 text-sm" defaultValue="USER">
              <option value="VIEWER">Visualizador</option>
              <option value="USER">Gestor / Engenheiro (Usuário)</option>
              {isSuper && <option value="ADMIN">Administrador</option>}
            </select>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--brand)]" /></div>
        ) : usuarios.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">Nenhum usuário neste cliente</div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {usuarios.map((u) => (
              <div key={u.id} className="flex items-center justify-between p-4">
                {editingId === u.id ? (
                  <div className="flex-1 grid grid-cols-3 gap-3">
                    <div>
                      <Label className="text-xs">Nome</Label>
                      <input defaultValue={u.nome} onChange={(e) => setEditForm((f) => ({ ...f, nome: e.target.value }))}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]" />
                    </div>
                    <div>
                      <Label className="text-xs">Email</Label>
                      <input defaultValue={u.email} onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]" />
                    </div>
                    <div>
                      <Label className="text-xs">Papel</Label>
                      <select defaultValue={u.role} onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-primary)] px-2 py-1 text-sm">
                        <option value="VIEWER">Viewer</option>
                        <option value="USER">Gestor / Engenheiro (User)</option>
                        {isSuper && <option value="ADMIN">Admin</option>}
                      </select>
                    </div>
                    <div className="col-span-3 flex gap-1 justify-end">
                      <Button size="sm" onClick={() => handleEditSave(u.id)}><Check className="h-3 w-3 mr-1" />Salvar</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancelar</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-[var(--brand)]/10 flex items-center justify-center text-xs font-bold text-[var(--brand)] shrink-0">
                        {u.nome.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate text-[var(--text-primary)]">{u.nome}</p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">{u.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {resetPasswordId === u.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="password"
                            placeholder="Nova senha"
                            value={resetPasswordValue}
                            onChange={(e) => setResetPasswordValue(e.target.value)}
                            className="w-32 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]"
                            autoFocus
                          />
                          <Button size="sm" onClick={() => handleResetPassword(u.id)} disabled={resettingPassword}>
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => { setResetPasswordId(null); setResetPasswordValue("") }}>
                            Cancelar
                          </Button>
                        </div>
                      ) : (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => { setResetPasswordId(u.id); setResetPasswordValue("") }} title="Redefinir senha">
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => { setEditingId(u.id); setEditForm({ nome: u.nome, email: u.email, role: u.role }) }}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      <span className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                        u.role === "ADMIN" || u.role === "SUPER" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                      }`}>
                        {u.role === "ADMIN" || u.role === "SUPER" ? <ShieldCheck className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                        {u.role}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(u.id, u.nome)} className="text-red-500 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ClientesTab() {
  const router = useRouter()
  const { data: session } = useSession()
  const isSuper = session?.user?.role === "SUPER"
  const clienteId = (session?.user as any)?.clienteId as number | undefined
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [allUsers, setAllUsers] = useState<Usuario[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editForm, setEditForm] = useState<Partial<Cliente>>({})
  const [selectedCliente, setSelectedCliente] = useState<{ id: number; nome: string } | null>(null)

  function load() {
    setLoading(true)
    Promise.all([
      fetch("/api/clientes").then((r) => r.json()),
      fetch("/api/usuarios").then((r) => r.json()),
    ]).then(([t, u]) => {
      setClientes(t)
      setAllUsers(u)
    }).catch(() => router.push("/dashboard"))
    .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSaving(true)
    const form = new FormData(e.currentTarget)
    try {
      const res = await fetch("/api/clientes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome: form.get("nome"), slug: form.get("slug") }) })
      if (!res.ok) throw new Error(); toast.success("Cliente criado!"); setShowForm(false); load()
    } catch { toast.error("Erro ao criar") }
    finally { setSaving(false) }
  }

  async function handleEditSave(id: number) {
    try {
      const res = await fetch(`/api/clientes/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editForm) })
      if (!res.ok) throw new Error(); toast.success("Cliente atualizado"); setEditingId(null); load()
    } catch { toast.error("Erro ao atualizar") }
  }

  async function handleDelete(id: number, nome: string) {
    if (!confirm(`Excluir "${nome}"? Todas as edificações, sensores e usuários serão removidos.`)) return
    try { await fetch(`/api/clientes/${id}`, { method: "DELETE" }); toast.success("Excluído"); load() }
    catch { toast.error("Erro ao excluir") }
  }

  if (selectedCliente) {
    return <UserList clienteId={selectedCliente.id} clienteNome={selectedCliente.nome} back={() => setSelectedCliente(null)} />
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--text-secondary)]">
          {isSuper ? "Clientes cadastrados no sistema" : "Clientes cadastrados por você"}
        </p>
        <Button onClick={() => setShowForm(!showForm)} size="sm"><Plus className="mr-1 h-4 w-4" />Novo Cliente</Button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm space-y-4">
          <h2 className="font-semibold">Cadastrar Cliente</h2>
          <div className="space-y-2"><Label>Nome</Label><Input name="nome" required placeholder="Ex: Construtora XYZ" /></div>
          <div className="space-y-2"><Label>Slug</Label><Input name="slug" required placeholder="Ex: construtora-xyz" /></div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--brand)]" /></div>
        ) : clientes.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">Nenhum cliente</div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {clientes.map((t) => {
              const userCount = allUsers.filter((u) => u.clienteId === t.id).length
              return (
                <div key={t.id} className="flex items-center justify-between p-4">
                  {editingId === t.id ? (
                    <div className="flex-1 grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs">Nome</Label>
                        <input defaultValue={t.nome} onChange={(e) => setEditForm((f) => ({ ...f, nome: e.target.value }))}
                          className="w-full rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]" />
                      </div>
                      <div>
                        <Label className="text-xs">Slug</Label>
                        <input defaultValue={t.slug} onChange={(e) => setEditForm((f) => ({ ...f, slug: e.target.value }))}
                          className="w-full rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]" />
                      </div>
                      <div className="col-span-2 flex gap-1 justify-end">
                        <Button size="sm" onClick={() => handleEditSave(t.id)}><Check className="h-3 w-3 mr-1" />Salvar</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancelar</Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => setSelectedCliente({ id: t.id, nome: t.nome })} className="flex items-center gap-3 min-w-0 flex-1 text-left">
                        <div className="h-9 w-9 rounded-full bg-[var(--brand)]/10 flex items-center justify-center shrink-0">
                          <Building2 className="h-4 w-4 text-[var(--brand)]" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate text-[var(--text-primary)]">{t.nome}</p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">{t.slug}</p>
                        </div>
                      </button>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <Users className="h-3 w-3" />
                          {userCount}
                        </span>
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditingId(t.id); setEditForm({ nome: t.nome, slug: t.slug }) }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {(isSuper || t.id !== clienteId) && (
                          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDelete(t.id, t.nome) }} className="text-red-500 hover:text-red-700">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default function AdminPage() {
  const [tab, setTab] = useState<"usuarios" | "clientes" | "tipos" | "equipamentos">("clientes")
  const router = useRouter()
  const { data: session } = useSession()
  const role = session?.user?.role ?? ""
  const ownedClienteIds = session?.user?.ownedClienteIds ?? []
  const isSuper = role === "SUPER"
  const canManageClientes = isSuper || (role === "ADMIN" && ownedClienteIds.length > 0)
  const clienteId = (session?.user as any)?.clienteId as number | undefined
  const [clienteNome, setClienteNome] = useState("")

  useEffect(() => {
    if (!isSuper && (role === "ADMIN" || role === "USER" || role === "VIEWER") && clienteId) {
      fetch(`/api/clientes/${clienteId}`)
        .then((r) => r.ok ? r.json() : null)
        .then((c) => { if (c) setClienteNome(c.nome) })
        .catch(() => {})
    }
  }, [isSuper, role, clienteId])

  useEffect(() => {
    if (session && !isSuper && role !== "ADMIN") router.push("/dashboard")
  }, [session, isSuper, role, router])

  if (!session || (!isSuper && role !== "ADMIN")) {
    return null
  }

  if (!canManageClientes) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Administração</h1>
          <p className="text-sm text-[var(--text-secondary)]">Gerenciar usuários</p>
        </div>
        <UserList clienteId={clienteId!} clienteNome={clienteNome || "Carregando..."} />
      </div>
    )
  }

  const abas = isSuper
    ? [
        { key: "clientes" as const, label: "Clientes" },
        { key: "usuarios" as const, label: "Todos Usuários" },
        { key: "tipos" as const, label: "Tipos de Sensor" },
        { key: "equipamentos" as const, label: "Tipos de Equipamento" },
      ]
    : [{ key: "clientes" as const, label: "Meus Clientes" }]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Administração</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {isSuper ? "Configurações do sistema" : "Meus clientes e usuários"}
        </p>
      </div>
      <div className="flex gap-2 border-b border-[var(--border)] pb-2">
        {abas.map((aba) => (
          <TabButton key={aba.key} active={tab === aba.key} onClick={() => setTab(aba.key)}>
            {aba.label}
          </TabButton>
        ))}
      </div>
      {tab === "clientes" && <ClientesTab />}
      {isSuper && tab === "usuarios" && <UsuariosGlobalTab />}
      {isSuper && tab === "tipos" && <TiposSensorTab />}
      {isSuper && tab === "equipamentos" && <TiposEquipamentoTab />}
    </div>
  )
}

function UsuariosGlobalTab() {
  const router = useRouter()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [loading, setLoading] = useState(true)
  const [resetPasswordId, setResetPasswordId] = useState<number | null>(null)
  const [resetPasswordValue, setResetPasswordValue] = useState("")
  const [resettingPassword, setResettingPassword] = useState(false)
  const { data: session } = useSession()
  const isSuper = session?.user?.role === "SUPER"

  function load() {
    setLoading(true)
    fetch("/api/usuarios")
      .then((r) => { if (r.status === 401) throw new Error(); return r.json() })
      .then((data) => setUsuarios(data))
      .catch(() => router.push("/dashboard"))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function handleResetPassword(id: number) {
    if (!resetPasswordValue || resetPasswordValue.length < 6) {
      toast.error("Senha deve ter no mínimo 6 caracteres")
      return
    }
    setResettingPassword(true)
    try {
      const res = await fetch(`/api/usuarios/${id}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordValue }),
      })
      if (!res.ok) { const err = await res.json(); toast.error(err.error || "Erro"); return }
      toast.success("Senha redefinida")
      setResetPasswordId(null)
      setResetPasswordValue("")
    } catch { toast.error("Erro ao redefinir senha") }
    finally { setResettingPassword(false) }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
      {loading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--brand)]" /></div>
      ) : usuarios.length === 0 ? (
        <div className="p-6 text-center text-sm text-[var(--text-secondary)]">Nenhum usuário</div>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {usuarios.map((u) => (
            <div key={u.id} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-full bg-[var(--brand)]/10 flex items-center justify-center text-xs font-bold text-[var(--brand)] shrink-0">
                  {u.nome.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-medium truncate text-[var(--text-primary)]">{u.nome}</p>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{u.email}</p>
                  {isSuper && (u as any).clienteNome && <p className="text-xs text-[var(--brand)] truncate">{(u as any).clienteNome}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {resetPasswordId === u.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      type="password"
                      placeholder="Nova senha"
                      value={resetPasswordValue}
                      onChange={(e) => setResetPasswordValue(e.target.value)}
                      className="w-32 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 py-1 text-sm text-[var(--text-primary)]"
                      autoFocus
                    />
                    <Button size="sm" onClick={() => handleResetPassword(u.id)} disabled={resettingPassword}>
                      <Check className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setResetPasswordId(null); setResetPasswordValue("") }}>
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => { setResetPasswordId(u.id); setResetPasswordValue("") }} title="Redefinir senha">
                    <KeyRound className="h-4 w-4" />
                  </Button>
                )}
                <span className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                  u.role === "ADMIN" || u.role === "SUPER" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                }`}>
                  {u.role === "ADMIN" || u.role === "SUPER" ? <ShieldCheck className="h-3 w-3" /> : <Shield className="h-3 w-3" />}
                  {u.role}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface TipoSensor {
  id: number
  nome: string
  descricao: string | null
  createdAt: string | null
}

function TiposSensorTab() {
  const [tipos, setTipos] = useState<TipoSensor[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editNome, setEditNome] = useState("")
  const [editDescricao, setEditDescricao] = useState("")

  function load() {
    setLoading(true)
    fetch("/api/tipos-sensor")
      .then((r) => r.json())
      .then(setTipos)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    const form = new FormData(e.currentTarget)
    try {
      const res = await fetch("/api/tipos-sensor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: form.get("nome"), descricao: form.get("descricao") }),
      })
      if (!res.ok) throw new Error()
      toast.success("Tipo criado")
      setShowForm(false)
      load()
    } catch {
      toast.error("Erro ao criar")
    } finally {
      setSaving(false)
    }
  }

  async function handleEditSave(id: number) {
    try {
      const res = await fetch(`/api/tipos-sensor/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: editNome, descricao: editDescricao }),
      })
      if (!res.ok) throw new Error()
      toast.success("Tipo atualizado")
      setEditingId(null)
      load()
    } catch {
      toast.error("Erro ao atualizar")
    }
  }

  async function handleDelete(id: number, nome: string) {
    if (!confirm(`Excluir tipo "${nome}"?`)) return
    try {
      await fetch(`/api/tipos-sensor/${id}`, { method: "DELETE" })
      toast.success("Tipo excluído")
      load()
    } catch {
      toast.error("Erro ao excluir")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--text-secondary)]">Tipos de sensor cadastrados</p>
        <Button onClick={() => setShowForm(!showForm)} size="sm"><Plus className="mr-1 h-4 w-4" />Novo Tipo</Button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm space-y-4">
          <h3 className="font-semibold">Cadastrar Tipo de Sensor</h3>
          <div className="space-y-2">
            <Label>Nome</Label>
            <Input name="nome" required placeholder="Ex: inclinometro" />
          </div>
          <div className="space-y-2">
            <Label>Descrição</Label>
            <Input name="descricao" placeholder="Descrição opcional" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--brand)]" /></div>
        ) : tipos.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">Nenhum tipo cadastrado</div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {tipos.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-4">
                {editingId === t.id ? (
                  <div className="flex-1 grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Nome</Label>
                      <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">Descrição</Label>
                      <Input value={editDescricao} onChange={(e) => setEditDescricao(e.target.value)} />
                    </div>
                    <div className="col-span-2 flex gap-1 justify-end">
                      <Button size="sm" onClick={() => handleEditSave(t.id)}><Check className="h-3 w-3 mr-1" />Salvar</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancelar</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-[var(--brand)]/10 flex items-center justify-center shrink-0">
                        <Cpu className="h-4 w-4 text-[var(--brand)]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate text-[var(--text-primary)]">{t.nome}</p>
                        {t.descricao && <p className="text-xs text-[var(--text-secondary)] truncate">{t.descricao}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => { setEditingId(t.id); setEditNome(t.nome); setEditDescricao(t.descricao ?? "") }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(t.id, t.nome)} className="text-red-500 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function TiposEquipamentoTab() {
  const [tipos, setTipos] = useState<{ id: number; nome: string; descricao: string | null }[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editNome, setEditNome] = useState("")
  const [editDescricao, setEditDescricao] = useState("")

  function load() {
    setLoading(true)
    fetch("/api/tipos-equipamento")
      .then((r) => r.json())
      .then(setTipos)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    const form = new FormData(e.currentTarget)
    try {
      const res = await fetch("/api/tipos-equipamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: form.get("nome"), descricao: form.get("descricao") }),
      })
      if (!res.ok) throw new Error()
      toast.success("Tipo criado")
      setShowForm(false)
      load()
    } catch {
      toast.error("Erro ao criar")
    } finally {
      setSaving(false)
    }
  }

  async function handleEditSave(id: number) {
    try {
      const res = await fetch(`/api/tipos-equipamento/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: editNome, descricao: editDescricao }),
      })
      if (!res.ok) throw new Error()
      toast.success("Tipo atualizado")
      setEditingId(null)
      load()
    } catch {
      toast.error("Erro ao atualizar")
    }
  }

  async function handleDelete(id: number, nome: string) {
    if (!confirm(`Excluir tipo "${nome}"?`)) return
    try {
      await fetch(`/api/tipos-equipamento/${id}`, { method: "DELETE" })
      toast.success("Tipo excluído")
      load()
    } catch {
      toast.error("Erro ao excluir")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--text-secondary)]">Tipos de equipamento cadastrados</p>
        <Button onClick={() => setShowForm(!showForm)} size="sm"><Plus className="mr-1 h-4 w-4" />Novo Tipo</Button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 shadow-sm space-y-4">
          <h3 className="font-semibold">Cadastrar Tipo de Equipamento</h3>
          <div className="space-y-2">
            <Label>Nome</Label>
            <Input name="nome" required placeholder="Ex: Módulo WiFi" />
          </div>
          <div className="space-y-2">
            <Label>Descrição</Label>
            <Input name="descricao" placeholder="Descrição opcional" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--brand)]" /></div>
        ) : tipos.length === 0 ? (
          <div className="p-6 text-center text-sm text-[var(--text-secondary)]">Nenhum tipo cadastrado</div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {tipos.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-4">
                {editingId === t.id ? (
                  <div className="flex-1 grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Nome</Label>
                      <Input value={editNome} onChange={(e) => setEditNome(e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">Descrição</Label>
                      <Input value={editDescricao} onChange={(e) => setEditDescricao(e.target.value)} />
                    </div>
                    <div className="col-span-2 flex gap-1 justify-end">
                      <Button size="sm" onClick={() => handleEditSave(t.id)}><Check className="h-3 w-3 mr-1" />Salvar</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancelar</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-[var(--brand)]/10 flex items-center justify-center shrink-0">
                        <HardDrive className="h-4 w-4 text-[var(--brand)]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate text-[var(--text-primary)]">{t.nome}</p>
                        {t.descricao && <p className="text-xs text-[var(--text-secondary)] truncate">{t.descricao}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => { setEditingId(t.id); setEditNome(t.nome); setEditDescricao(t.descricao ?? "") }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(t.id, t.nome)} className="text-red-500 hover:text-red-700">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
