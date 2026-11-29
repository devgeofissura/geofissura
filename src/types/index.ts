export type Role = "SUPER" | "ADMIN" | "USER" | "VIEWER"

export interface NavItem {
  titulo: string
  href: string
  icon: string
  roles: Role[]
  children?: NavItem[]
}
