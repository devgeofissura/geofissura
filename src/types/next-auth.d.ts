import "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: string
      clienteId: number
      ownedClienteIds: number[]
    }
  }

  interface User {
    clienteId: number
    role: string
    ownedClienteIds: number[]
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    clienteId: number
    role: string
    ownedClienteIds: number[]
  }
}
