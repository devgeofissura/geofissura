"use client"

import { useState } from "react"
import Link from "next/link"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Building2, Loader2 } from "lucide-react"
import { toast } from "sonner"

function slugify(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export default function RegisterPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [slug, setSlug] = useState("")

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const form = new FormData(e.currentTarget)
    const email = form.get("email") as string
    const password = form.get("password") as string

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeCliente: form.get("nomeCliente"),
          slug: form.get("slug"),
          nome: form.get("nome"),
          email,
          password,
        }),
      })

      if (!res.ok) {
        const erro = await res.json().catch(() => ({}))
        toast.error(erro.error ?? "Erro ao criar conta")
        setLoading(false)
        return
      }

      const login = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (login?.error) {
        toast.success("Conta criada! Entre com seu email e senha.")
        router.push("/login")
        return
      }

      toast.success("Conta criada! Bem-vindo ao GeoFissura.")
      router.push("/dashboard")
    } catch {
      toast.error("Erro ao criar conta")
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-secondary)] px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-8 shadow-sm">
        <div className="space-y-2 text-center">
          <div className="flex justify-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--brand)]">
              <Building2 className="h-6 w-6 text-white" />
            </div>
          </div>
          <h1 className="text-2xl font-bold">Criar conta</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Seu cadastro cria uma empresa e você vira o administrador dela.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nomeCliente">Nome da empresa</Label>
            <Input
              id="nomeCliente"
              name="nomeCliente"
              placeholder="Ex: Área Reversa"
              required
              onChange={(e) => setSlug(slugify(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">Slug da empresa</Label>
            <Input
              id="slug"
              name="slug"
              value={slug}
              placeholder="area-reversa"
              required
              onChange={(e) => setSlug(slugify(e.target.value))}
            />
            <p className="text-xs text-[var(--text-secondary)]">
              Identificador único usado para separar seus dados.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="nome">Seu nome</Label>
            <Input id="nome" name="nome" placeholder="Nome do administrador" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="seu@email.com" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" name="password" type="password" placeholder="Mínimo 6 caracteres" minLength={6} required />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar empresa e conta
          </Button>
        </form>

        <p className="text-center text-sm text-[var(--text-secondary)]">
          Já tem conta? <Link href="/login" className="text-[var(--brand)] hover:underline">Entrar</Link>
        </p>
      </div>
    </div>
  )
}
