# GeoFissura — Multi-tenant: ADMIN proprietário e clientes

> Modelo operacional de tenants após 29/11/2026.
> Cadastro público cria a empresa e quem cadastrou vira o ADMIN dela.

---

## Visão geral

O tenant do GeoFissura é a tabela `clientes` (o schema `tenants.ts` não é usado).
Existem quatro papéis, sem novos roles:

| Role | Escopo | Uso típico |
|------|--------|-----------|
| `SUPER` | Todos os clientes | Operação da plataforma (Tiago) |
| `ADMIN` | Cliente principal + clientes que cadastrou | Dono da empresa (ex.: `areareversa@gmail.com`) |
| `USER` | Somente leitura/escrita operacional no cliente | Gestor/engenheiro indicado pelo ADMIN |
| `VIEWER` | Somente leitura | Consulta |

Regras de ouro:

- `SUPER` vê e altera tudo, inclusive criar/alterar outros `SUPER`.
- `ADMIN` vê e gerencia somente seu cliente principal e os clientes que criou
  (`clientes.owner_user_id = seu id`).
- `ADMIN` **não** pode criar ou promover `SUPER`.
- `USER`/`VIEWER` não escrevem em `/admin`, `/api/clientes` nem `/api/usuarios`.
- Nenhuma rota confia no `clienteId` enviado no body: o escopo vem da sessão.

---

## Cadastro público (`/register`)

Fluxo em `src/app/(auth)/register/page.tsx` + `src/app/api/register/route.ts`:

1. O visitante informa nome da empresa, slug, seu nome, email e senha.
2. Em uma transação, o sistema cria o `cliente` e o `usuario` com `role = ADMIN`
   no `cliente_id` recém-criado.
3. O `cliente.owner_user_id` recebe o id desse ADMIN (cliente matriz).
4. O login é feito automaticamente e o usuário cai em `/dashboard`.

O slug é único; conflito de slug/email retorna `409`.

`/login` tem link para `/register`. `/register` e `/api/register` são rotas
públicas no middleware.

---

## Escopo centralizado

`src/lib/cliente.ts` é a única fonte de autorização das rotas de tenant:

| Função | Papel |
|--------|-------|
| `getSession()` | Lê `auth()` e extrai `role`, `clienteId`, `isSuper` |
| `getAccess()` | Resolve `userId`, `ownedClienteIds`, escopo visível e permissões |
| `clientesScope(access)` | Condição Drizzle para filtrar `clientes` na query |
| `usuariosScope(access)` | Condição Drizzle para filtrar `usuarios` na query |

`visibleClienteIds = null` significa "todos" (`SUPER`). Para os demais, é a
união de `clienteId` (sessão) e `ownedClienteIds` (banco). Fail-closed: sem
sessão ou sem clientes no escopo, a consulta usa `[-1]` e não retorna nada.

A sessão NextAuth carrega `id`, `role`, `clienteId` e `ownedClienteIds`.
O `id` vem de `token.sub` e é obrigatório: sem ele o ADMIN não consegue
atribuir nem enxergar os clientes que cria.

---

## Matriz de permissões das APIs

| Rota | SUPER | ADMIN proprietário | USER/VIEWER |
|------|-------|--------------------|-------------|
| `GET /api/clientes` | todos | matriz + filiais | `403` |
| `POST /api/clientes` | sim (pode definir dono) | sim (dono = ele) | `403` |
| `GET /api/clientes/:id` | qualquer | escopo | escopo |
| `PUT /api/clientes/:id` | qualquer | escopo | `403` |
| `DELETE /api/clientes/:id` | qualquer | filiais; **matriz bloqueada** | `403` |
| `GET /api/usuarios` | todos | usuários do escopo | próprio escopo |
| `POST /api/usuarios` | qualquer cliente/role | escopo, exceto `SUPER` | `403` |
| `PUT /api/usuarios/:id` | qualquer role | escopo, exceto `SUPER` | `403` |
| `DELETE /api/usuarios/:id` | exceto a si mesmo | escopo, exceto a si mesmo | `403` |
| `PUT /api/usuarios/:id/password` | qualquer | próprio/escopo | próprio com senha atual |

Nota: os endpoints de edificações, sensores, leituras etc. são escopados em
outras rotas; esta documentação cobre clientes e usuários.

---

## Migration 0014

Arquivo: `src/lib/db/migrations/0014_client_owner.sql`

```sql
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS owner_user_id integer
  REFERENCES usuarios(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_clientes_owner_user_id
  ON clientes(owner_user_id);
```

O schema Drizzle correspondente está em `src/lib/db/schema/clientes.ts`
(`ownerUserId`). A FK é criada na migration, não no schema, para evitar
import circular com `usuarios.ts`.

A Vercel **não aplica migrations**. Aplique manualmente no Neon antes de
publicar código que dependa da coluna. Não use `node scripts/migrate.js` em
produção: ele reexecuta a `0008` e referencia `precos_sensor`, tabela removida.

---

## Estado atual (29/11/2026)

| Cliente | id | owner | Observação |
|---------|----|-------|-----------|
| Construtora ABC | 1 | — | legado |
| Vertical GeoLab | 2 | — | legado |
| Geométrica Construtora | 3 | — | legado |
| Área Reversa (`area-reversa`) | 4 | usuário 10 | matriz do `areareversa@gmail.com` |

`areareversa@gmail.com` = usuário 10, `role = ADMIN`, `cliente_id = 4`.

Ao trocar o role de um usuário no banco, ele precisa **fazer login novamente**:
o JWT antigo continua com o role e o `ownedClienteIds` da sessão anterior.

---

## Validação E2E

Roteiro executado em 29/11/2026 com servidor local (`npm run start`) e dados
temporários removidos ao final:

1. Cadastro público de dois ADMINs distintos.
2. Login de cada um; verificação de `role` e `ownedClienteIds` na sessão.
3. ADMIN A cria cliente filial; o `owner_user_id` recebe o id dele.
4. ADMIN A vê matriz + filial e não vê a matriz de B.
5. ADMIN A não exclui seu cliente principal (`403`).
6. ADMIN A cria gestor com `role = USER` na filial.
7. ADMIN A não cria/promove `SUPER` (`403`).
8. ADMIN B não edita cliente de A nem cria usuário nele (`403`).
9. Gestor `USER` não cria cliente nem edita usuário (`403`).
10. `SUPER` temporário vê todos os clientes.

Resultado: 24/24 verificações aprovadas; nenhum dado temporário restante.

---

## Arquivos envolvidos

- `src/lib/cliente.ts` — escopo e permissões
- `src/lib/auth.ts` — JWT/sessão com `id` e `ownedClienteIds`
- `src/types/next-auth.d.ts` — tipagem da sessão
- `src/types/index.ts` — `Role` com `SUPER`
- `src/app/api/register/route.ts` — cadastro público transacional
- `src/app/(auth)/register/page.tsx` — formulário
- `src/app/api/clientes/**` e `src/app/api/usuarios/**` — checagem de escopo
- `src/app/(dashboard)/admin/page.tsx` — abas por permissão
- `src/middleware.ts` — `/register` e `/api/register` públicos
