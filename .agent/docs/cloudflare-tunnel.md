# GeoFissura — Cloudflare Tunnel, MCP e Domínio

> Publicação dos serviços locais sem IP fixo e sem abrir portas no roteador.
> Atualizado em 29/11/2026 para o domínio `geofissura.com.br`.

---

## Objetivo

| Item | Definição |
|------|-----------|
| Site | `geofissura.com.br` → **Vercel (hosting inalterado)** |
| Serviços | estação local → **Cloudflare Tunnel** |
| Registrador | registro.br |
| Autoridade DNS | **Cloudflare** (Full Setup, plano Free) — após a migração |
| Modo Cloudflare | **Full Setup / primary zone** |
| Hostname do túnel | `mqtt.geofissura.com.br` |

> O site continua hospedado na Vercel. O que muda é apenas a **autoridade DNS**:
> sai da Vercel e vai para a Cloudflare. `@` e `www` são recriados com os
> mesmos IPs antes da troca de nameservers.

---

## Decisão tomada em 29/11/2026

| Plano | Preço | Partial Setup | Uso |
|-------|-------|---------------|-----|
| **Free** | **$0** | ❌ | ✅ **escolhido — Full Setup** |
| Pro | $20/mês anual ou $25 mensal | ❌ | não usar |
| Business | $200/mês anual ou $250 mensal | ✅ | descartado (custo alto) |
| Enterprise | sob consulta | ✅ | descartado |

Preços consultados em https://www.cloudflare.com/plans/ em 29/11/2026.

### Por que não Partial Setup

O CNAME que foi criado na Vercel
(`mqtt.geofissura.com.br.cdn.cloudflare.net`) segue a doc de **Partial Setup**,
disponível somente em Business/Enterprise. No plano Free ele não ativa o
hostname. Para **usar o túnel sem pagar**, o caminho é Full Setup: a Cloudflare
passa a ser a autoridade DNS e o `cloudflared` cria o registro correto
(`<UUID>.cfargotunnel.com`).

Alternativas consideradas: manter o quick tunnel (grátis, mas URL muda) e
domínio separado para serviços (~US$10/ano). Full Setup gratuito foi escolhido.

---

## Registros atuais — copiar ANTES de trocar os nameservers

Fonte: painel da Vercel + resolução pública via `1.1.1.1` em 29/11/2026.
**Confira no painel da Vercel antes de migrar** — os IPs podem variar.

| Name | Type | Valores observados | Proxy ao migrar |
|------|------|--------------------|-----------------|
| `@`  | A    | `216.198.79.1`, `64.29.17.1`, `64.29.17.65` | `DNS only` (nuvem cinza) |
| `www` | A   | `216.198.79.1`, `64.29.17.1`, `64.29.17.65` | `DNS only` (nuvem cinza) |
| `@`  | CAA  | `pki.goog`, `sectigo.com`, `letsencrypt.org`, `ssl.com` | — |

Não havia registros `MX`, `TXT`, `AAAA` nem CNAME em `www` na consulta pública.
Confirme também no painel da Vercel, que é a fonte autoritativa atual.

> Marcar `@`/`www` como `DNS only` na migração preserva o comportamento atual
> (Vercel responde direto). Depois que o site estiver estável, é possível
> ativar o proxy laranja se desejar.

### ⚠️ Registro `mqtt` da Vercel

O registro criado para o teste de Partial Setup deve ser **removido ou
substituído** na Cloudflare:

| Antigo (Vercel / Partial) | Novo (Cloudflare / Full) |
|---------------------------|--------------------------|
| `mqtt → mqtt.geofissura.com.br.cdn.cloudflare.net` | `mqtt → <UUID-do-tunel>.cfargotunnel.com` (proxied) |

O script `setup-cloudflare-tunnel.ps1` usa `--overwrite-dns` e cria o registro
correto automaticamente. Se o scan da Cloudflare importar o CNAME antigo, não
é problema — ele será sobrescrito.

---

## Checklist de execução (sem custo)

### Fase A — CONCLUÍDA via MCP em 29/11/2026 (antes de mexer no registro.br)

A zona foi criada pela API oficial do MCP `cloudflare-api` (OAuth no browser,
**sem API key**). O comando equivalente foi
`POST /zones` com `{ name: "geofissura.com.br", type: "full" }`.

| Item | Valor |
|------|-------|
| Account ID | `86d5fe740776ee6fc44386e31faf4104` |
| Zone ID | `58f3a87f5e842756ad1c902354fad2ca` |
| Status | `active` (ativada em 29/11/2026 13:47 UTC) |
| Type | `full` (Free, sem custo) |
| Nameservers | `coby.ns.cloudflare.com`, `gail.ns.cloudflare.com` |
| NS originais | `ns1.vercel-dns.com`, `ns2.vercel-dns.com` |

O Quick Scan automático **não importou nada** (zona ainda pendente), então os
registros foram recriados manualmente pela API e conferidos com
`GET /zones/{zone_id}/dns_records`:

| Name | Type | Content | Proxy |
|------|------|---------|-------|
| `@` | A | `216.198.79.1` | DNS only |
| `@` | A | `216.198.79.65` | DNS only |
| `www` | A | `216.198.79.1` | DNS only |
| `www` | A | `64.29.17.65` | DNS only |
| `@` | CAA | `0 issue "pki.goog"` | — |
| `@` | CAA | `0 issue "sectigo.com"` | — |
| `@` | CAA | `0 issue "letsencrypt.org"` | — |
| `@` | CAA | `0 issue "ssl.com"` | — |

> Os IPs acima são os efetivamente publicados pela Vercel em 29/11/2026.
> A documentação anterior listava `64.29.17.1`, que **não apareceu** na
> resolução pública; por isso não foi adicionado.

A Cloudflare injeta automaticamente as CAA de seus CAs quando existem CAA
próprios na zona (Universal SSL), então os quatro valores acima preservam a
Vercel e permitem o certificado do túnel. O CNAME antigo do Partial Setup não
foi importado; o registro definitivo de `mqtt` foi criado pelo próprio
`cloudflared` apontando para `<UUID>.cfargotunnel.com`.

### Fase B — CONCLUÍDA: trocar a delegação no registro.br

1. Verificar se DNSSEC está desligado no registro.br. Se houver DS ativo,
   desligar **antes** de trocar os nameservers.
2. Em `geofissura.com.br` → **Nameservers**: remover
   `ns1.vercel-dns.com` e `ns2.vercel-dns.com`; adicionar **exatamente** os dois
   nameservers fornecidos pela Cloudflare.
3. Aguardar o domínio ficar **Active** na Cloudflare (há e-mail de confirmação;
   pode levar até 24 h, normalmente minutos).
4. Validar antes de seguir:

```powershell
Resolve-DnsName geofissura.com.br -Type NS -Server 1.1.1.1 |
  Select-Object NameHost
Invoke-WebRequest 'https://www.geofissura.com.br/' -UseBasicParsing |
  Select-Object StatusCode
```

Esperado: nameservers `*.ns.cloudflare.com` e `StatusCode 200`, título
`GeoFissura`. Se o site falhar, conferir os A de `@`/`www` no painel Cloudflare.

Resultado em 29/11/2026: NS `coby`/`gail.ns.cloudflare.com`, `DS_COUNT=0`,
site `200`.

### Fase C — CONCLUÍDA: autenticar e criar o túnel nomeado

1. OAuth do daemon (abre o browser; não usa API key):

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel login
```

Selecionar `geofissura.com.br`. Isso gera
`C:\Users\servidor\.cloudflared\cert.pem`.

2. MCP da API **já autenticado** via OAuth (29/11/2026). Ele configurou a
   zona e o DNS; ainda assim não substitui o `cloudflared tunnel login`, que
   autentica o daemon na estação.

3. Executar o script de setup (também cria as tarefas OnLogon):

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned `
  -File 'E:\dev\mqtt-web\setup-cloudflare-tunnel.ps1'
```

O script:

- cria o túnel `geofissura-local`;
- lê o UUID de `cloudflared tunnel list --output json`;
- escreve `C:\Users\servidor\.cloudflared\config.yml`;
- roda `cloudflared tunnel route dns --overwrite-dns geofissura-local
  mqtt.geofissura.com.br`;
- registra as tarefas `Mosquitto Local` e `Cloudflare Tunnel - MQTT`;
- encerra o quick tunnel e sobe o túnel nomeado.

Resultado em 29/11/2026: túnel `geofissura-local`, UUID
`e77b96a5-0dc3-4f5e-bb32-4c3e9799f307`, 4 conexões registradas (gru11/gru13/
gru17/gru22) e CNAME `mqtt → <UUID>.cfargotunnel.com` (proxied).

> ⚠️ Nesta versão do cloudflared (2026.11.2), o comando é **`tunnel run`**.
> `run <nome>` imprime `use cloudflared tunnel run ...` e encerra. O `config.yml`
> já contém o UUID, então o nome não é passado na linha de comando.
> O script usa UTF-8 **sem BOM** e isola a saída stderr (o cloudflared escreve
> logs informativos lá; com `$ErrorActionPreference='Stop'` isso virava erro).

Comandos manuais equivalentes:

```powershell
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
& $cf tunnel create geofissura-local
& $cf tunnel list --output json
& $cf tunnel route dns --overwrite-dns geofissura-local mqtt.geofissura.com.br
& $cf --config "$env:USERPROFILE\.cloudflared\config.yml" tunnel run
```

### Fase D — validar

```powershell
Resolve-DnsName mqtt.geofissura.com.br -Server 1.1.1.1 |
  Select-Object Type,IPAddress

Invoke-WebRequest 'https://mqtt.geofissura.com.br/' -UseBasicParsing |
  Select-Object StatusCode
```

Esperado: IP da Cloudflare e redirecionamento para o domínio de login do
**Cloudflare Access** (`*.cloudflareaccess.com`), não um `404` do túnel.
Isso confirma que o DNS, o certificado e o túnel estão funcionando.

> ⚠️ **O Access protege também `/mqtt`**: um cliente `wss` sem cookie recebe
> `302` para o login. No navegador, depois do One-time PIN, a página carrega
> o cookie e o WebSocket usa o mesmo host — funciona normalmente.
> Para validar o MQTT por API sem cookie, use `validate-tunnel.ps1`
> (hostname temporário sem Access + usuário MQTT temporário com senha
> aleatória, ambos removidos ao final):

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned `
  -File 'E:\dev\mqtt-web\validate-tunnel.ps1'
```

Resultado em 29/11/2026:

```
CONECTADO wss://mqtt-test.geofissura.com.br/mqtt
MENSAGEM test/tunnel = ok
E2E_EXIT=0
Estado restaurado: ingress temporario removido, usuario temporario removido.
```

O registro DNS temporário `mqtt-test` e o ingress temporário foram removidos;
o estado final só tem `mqtt.geofissura.com.br → 127.0.0.1:8080` e catch-all
`http_status:404`.

---

## Configuração local resultante

`C:\Users\servidor\.cloudflared\config.yml`:

```yaml
tunnel: e77b96a5-0dc3-4f5e-bb32-4c3e9799f307
credentials-file: C:\Users\servidor\.cloudflared\e77b96a5-0dc3-4f5e-bb32-4c3e9799f307.json

ingress:
  - hostname: mqtt.geofissura.com.br
    service: http://127.0.0.1:8080
  - service: http_status:404
```

Apenas `:8080` é alcançável. Nenhuma rota para `:28894`, `:5050` ou `:5432`.

Tarefas agendadas (OnLogon, usuário `servidor`, `RemoteSigned`):

| Tarefa | Script |
|--------|--------|
| `MQTT Web Client Local` | `E:\dev\mqtt-web\start.ps1` |
| `Mosquitto Local` | `E:\dev\mqtt-web\start-mosquitto.ps1` |
| `Cloudflare Tunnel - MQTT` | `E:\dev\mqtt-web\start-cloudflared.ps1` |
| `pgAdmin 4 Local` | `...\pgAdmin 4\start-pgadmin.ps1` |

Scripts criados em `E:\dev\mqtt-web\`:

| Arquivo | Função |
|---------|--------|
| `setup-cloudflare-tunnel.ps1` | cria túnel, rota DNS e tarefas (idempotente) |
| `start-cloudflared.ps1` | inicia o túnel nomeado com `tunnel run` |
| `start-mosquitto.ps1` | garante o broker local |
| `test-tunnel.js` | valida CONNECT + pub/sub por `wss` |
| `validate-tunnel.ps1` | valida o ingress sem Access e restaura o estado |

---

## Proteger com Cloudflare Access

Depois que o hostname estiver funcionando:

| Campo | Valor |
|-------|-------|
| Application | `mqtt.geofissura.com.br` |
| Policy name | `GeoFissura MQTT Operators` |
| Include | `geofissuramto@gmail.com` |
| Auth method | One-time PIN (ou provedor corporativo) |
| Session | `24h` |

Sem isso, qualquer pessoa com a URL pode carregar a página e tentar
autenticar no broker. A senha do Mosquitto continua obrigatória.

### Access criado via MCP em 29/11/2026

O Access foi habilitado no painel (Get started → Free → team domain). A API
não habilita o Access sozinha; feito isso, app e política foram criados por
MCP e conferidos com `GET`:

| Item | Valor |
|------|-------|
| Policy ID | `4ad197a2-1e07-49ce-9133-4639b565e464` |
| Policy | `GeoFissura MQTT Operators` — `allow`, e-mail `geofissuramto@gmail.com`, `24h` |
| App ID | `19c5c627-d795-4663-9517-c56e1f1f0c6e` |
| App | `GeoFissura MQTT` — self-hosted, `mqtt.geofissura.com.br` |
| AUD | `e8c3b3ca4e056c7a0a054a1f5eca5b2180e54d57ee20c4b73c91dce3b99aa030` |
| IdP disponível | `cloudflare` (One-time PIN) |

A política aparece corretamente em
`GET /accounts/{account_id}/access/apps/{app_id}/policies`.

O Access cobre **todos os paths**, inclusive `/mqtt`. Isso é desejado: um
cliente não autenticado recebe `302` para o login. A página, após o login,
envia o cookie de sessão no handshake WebSocket. Se for preciso permitir
clientes MQTT externos (que não são browsers), use um **service token** do
Access em vez de tornar `/mqtt` público.

> Nota operacional: as ferramentas de `get/update/delete` de aplicativo do
> MCP tinham um problema de schema em `app_id` (`string | string`) em
> 29/11/2026. Para alterar o app, usar o painel ou a API HTTP diretamente.

---

## Situação atual (registrada em 29/11/2026)

### Zona já criada na Cloudflare (via MCP)

| Verificação | Evidência | Resultado |
|-------------|-----------|-----------|
| Conta autenticada | `accounts_list` | `Geofissuramto@gmail.com's Account` |
| Zona | `zones_get(58f3a87…fad2ca)` | `active`, `type=full` ✅ |
| Nameservers | `zones_get` / `Resolve-DnsName` | `coby/gail.ns.cloudflare.com` ✅ |
| Registros | `dns_records_list` | 4 A + 4 CAA (`DNS only`) + 1 CNAME `mqtt` (proxied) ✅ |
| DNSSEC no registro.br | `Resolve-DnsName -Type DS` | `DS_COUNT=0` ✅ |
| Site | `Invoke-WebRequest https://www.geofissura.com.br/` | `200`, título `GeoFissura` ✅ |
| Túnel | `cloudflared.err.log` | 4 conexões registradas ✅ |
| Access | `Invoke-WebRequest https://mqtt.geofissura.com.br/` | `302` → `*.cloudflareaccess.com` ✅ |
| MQTT E2E | `validate-tunnel.ps1` | `CONECTADO` + `MENSAGEM test/tunnel = ok` ✅ |

### DNS antes da migração

| Consulta | Resultado | Interpretação |
|----------|-----------|---------------|
| `NS geofissura.com.br` | `ns1.vercel-dns.com`, `ns2.vercel-dns.com` | delegação na Vercel |
| `A geofissura.com.br` | `216.198.79.1`, `64.29.17.1`, `64.29.17.65` | Vercel |
| `A www.geofissura.com.br` | `216.198.79.1`, `64.29.17.1`, `64.29.17.65` | Vercel |
| `https://geofissura.com.br/` | `308` → `https://www.geofissura.com.br/` | redirecionamento esperado |
| `https://www.geofissura.com.br/` | `200`, título `GeoFissura` | site no ar ✅ |
| `CNAME mqtt...` via `1.1.1.1`/`8.8.8.8` | `mqtt.geofissura.com.br.cdn.cloudflare.net`, TTL 60 | criado na Vercel; será substituído |

### Quick tunnel (ENCERRADO em 29/11/2026 após a validação)

| Item | Valor |
|------|-------|
| Comando | `cloudflared tunnel --url http://127.0.0.1:8080` |
| URL | `https://allen-cure-lot-demands.trycloudflare.com` |
| Log | `E:\dev\mqtt-web\cloudflared.err.log` |
| Autenticação | ❌ não exigida (URL aleatória) |
| Persistência | ⚠️ URL muda a cada execução |

Validação já feita: página HTTP 200 e MQTT `CONNECT OK` / `CONNACK` por `wss`.

### CLI e MCP

```powershell
winget install --id Cloudflare.cloudflared -e
cloudflared --version
# cloudflared version 2026.11.2 (built 2026-11-23T03:41 UTC)
```

Executável: `C:\Program Files (x86)\cloudflared\cloudflared.exe`.

MCP oficial adicionado globalmente:

```powershell
opencode mcp add cloudflare-api --global --url https://mcp.cloudflare.com/mcp
opencode mcp list
# ✔ cloudflare-api conectado via OAuth (29/11/2026)
```

| Aspecto | Detalhe |
|---------|--------|
| Endpoint | `https://mcp.cloudflare.com/mcp` |
| Auth | OAuth no browser — **não usar API key** |
| Como autenticar | `/mcps` → `cloudflare-api` → sign-in |
| Cobertura | Cloudflare API inteira (Zero Trust, DNS, etc.) |

O MCP **não substitui o `cloudflared`**: ele configura a conta, enquanto o
daemon roda na estação e estabelece a conexão. `cloudflared tunnel login` é
uma autenticação separada, específica do daemon.

---

## WebSocket

Cloudflare Tunnel tem **suporte completo a WebSocket**. Página e WebSocket
usam o mesmo host, com `/mqtt` no path. O `server.js` local faz o proxy para
`ws://127.0.0.1:9001/mqtt` (Mosquitto). O E2E por `wss` foi confirmado em
29/11/2026 via hostname temporário sem Access; em produção o navegador
autentica no Access e reusa o cookie no WebSocket.

---

## Segurança

| Risco | Medida |
|-------|--------|
| Expor OpenCode Web UI (`:28894`) | ❌ **Nunca** — dá acesso ao agente e ao filesystem |
| Expor pgAdmin (`:5050`) | ❌ Não expor; usar somente `127.0.0.1` |
| Expor PostgreSQL (`:5432`) | ❌ Não expor; túnel TCP só se isolado por Access |
| Página MQTT sem login | Cloudflare Access + senha forte do broker |
| URL de quick tunnel | Aleatória, mas pública —— **encerrada** após a validação |
| Túnel nomeado | Apenas `mqtt.geofissura.com.br → 127.0.0.1:8080`; catch-all `404` |
| Usuário temporário de teste | Criado com senha aleatória e removido ao final |
| Troca de nameservers | Só após conferir `@`/`www` na Cloudflare |
| DNSSEC ativo no registro.br | Verificado: sem DS ativo |

Rollback rápido: voltar os nameservers no registro.br para
`ns1.vercel-dns.com` / `ns2.vercel-dns.com`. Os registros da Vercel continuam
lá até você removê-los. O quick tunnel pode ser retomado com:

```powershell
& 'C:\Program Files (x86)\cloudflared\cloudflared.exe' tunnel --url http://127.0.0.1:8080
```

---

## Referências

- [Infraestrutura local](./infraestrutura-local.md)
- [Cliente MQTT web](./mqtt-cliente-web.md)
- [IP público](./rede-ip-publico.md)
- [Runbook](./runbook-infraestrutura.md)
- [Registro da sessão](./sessao-infraestrutura-2026-11.md)
- Full Setup (Free/Pro):
  https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/
- Cloudflare Tunnels FAQ — Partial DNS (Business/Enterprise):
  https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/
- Preços: https://www.cloudflare.com/plans/
- MCP oficial: https://mcp.cloudflare.com/mcp
