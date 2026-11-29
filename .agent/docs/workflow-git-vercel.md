# GeoFissura — Fluxo Git → Vercel

> Como o código é publicado: trabalhamos **direto no fork**.
> Decisão registrada em 29/11/2026.

---

## Decisão

| Item | Definição |
|------|-----------|
| Repositório principal | `devgeofissura/geofissura` (fork) |
| Remote usado no dia a dia | `origin` → `git@github.com:devgeofissura/geofissura.git` |
| Repositório de origem | `devtiagoabreu/geofissura` — apenas referência histórica |
| Branch de deploy | `main` do fork |
| Deploy | Vercel (auto-deploy) |
| URL pública | `https://geofissura.com.br` / `https://www.geofissura.com.br` |

> Até 28/11/2026 o fluxo era "push no `devtiagoabreu` + Sync fork".
> Isso foi **descontinuado**. O fork agora é a fonte operacional.

---

## Checagem inicial (29/11/2026)

Antes de mudar o fluxo, fork e original foram comparados pela API do GitHub:

| Comparação | Resultado |
|---|---|
| `devtiagoabreu:main...devgeofissura:main` | `identical` — `ahead_by=0`, `behind_by=0` |
| `devgeofissura:main...devtiagoabreu:main` | `identical` — `ahead_by=0`, `behind_by=0` |
| HEAD de ambos | `b1e46ab` — `docs: record Orange Pi deploy done + external SSH on port 22` (28/08/2026) |

Não havia divergência. A partir do primeiro push no fork, ele passa a ficar
à frente do original — isso é **esperado** e não exige "Sync fork".

---

## Fluxo de trabalho

```text
E:\dev\geofissura  (branch main)
        │  git commit
        ▼
git push origin main  →  devgeofissura/geofissura
        │
        ▼  auto-deploy na main
Vercel  →  geofissura.com.br
        │
        ▼
validar HTTPS (navegador ou Invoke-WebRequest)
```

### Comandos

```powershell
# 1. conferir o que será publicado
git -C 'E:\dev\geofissura' status --short
git -C 'E:\dev\geofissura' log --oneline origin/main..HEAD

# 2. commitar (se houver alterações)
git -C 'E:\dev\geofissura' add -A
git -C 'E:\dev\geofissura' commit -m "tipo: descrição"

# 3. publicar no fork
git -C 'E:\dev\geofissura' push origin main

# 4. validar o deploy (pode levar alguns segundos)
try {
  (Invoke-WebRequest 'https://www.geofissura.com.br/' -UseBasicParsing).StatusCode
} catch { $_.Exception.Message }
```

---

## Regras

- **Nunca** commitar senhas, tokens, `.env` ou credenciais — os runbooks usam
  apenas placeholders.
- **Não** configurar nem pushar em `devtiagoabreu/geofissura` no fluxo normal;
  ele é somente referência.
- **Não** é mais necessário usar "Sync fork" no GitHub. A sincronização com o
  original só acontece se decidirmos explicitamente levar algo para lá.
- Sempre conferir `git status --short` antes do push.
- Nunca usar `git push --force` na `main`.

---

## Troubleshooting

| Sintoma | Ação |
|---|---|
| `push` rejeitado (`non-fast-forward`) | `git fetch origin`, conferir `git log --oneline HEAD..origin/main` e decidir com o usuário antes de rebase/merge |
| Site não atualizou após o push | conferir na Vercel se a `main` de `devgeofissura/geofissura` é a branch monitorada; verificar o status do deployment |
| HEAD do fork diferente do local | `git fetch origin` + `git status -sb` antes de qualquer push |
| Comparar com o original | `git fetch https://github.com/devtiagoabreu/geofissura.git main` e `git log --oneline FETCH_HEAD..HEAD` (somente leitura) |

---

## Referências

- [Deploy e Operação](./deployment.md)
- [Runbook de Infraestrutura](./runbook-infraestrutura.md)
- [Cloudflare Tunnel e domínio](./cloudflare-tunnel.md)
- GitHub: https://github.com/devgeofissura/geofissura
