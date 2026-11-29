# GeoFissura — Registro da Sessão de Infraestrutura (28–29/11/2026)

> Decisões, comandos e validações da sessão que preparou o acesso remoto ao
> cliente MQTT local. **Nenhuma senha é registrada aqui.**

---

## 1. Objetito original

Permitir acesso remoto seguro ao broker MQTT local, começando pelo cliente web
na porta `8080`, com o menor impacto de segurança possível.

| Restrição | Decisão |
|-----------|---------|
| Servidor | estação própria, sem depender de demo externa (HiveMQ) |
| PowerShell | `CurrentUser = RemoteSigned`, **nunca `Bypass`** |
| Primeiro serviço exposto | cliente MQTT web (`8080`) |
| Não expor | OpenCode UI (`:28894`), pgAdmin (`:5050`), Postgres (`:5432`) |
| Autenticação Cloudflare | OAuth no browser, sem API key |
| Domínio | `geofissura.com.br` (site já na Vercel) |

---

## 2. Correções de domínio durante a sessão

| Ordem | Valor considerado | Situação |
|-------|-------------------|----------|
| 1 | `entrelinhasdocódigo.com.br` | ❌ com acento — exigiria punycode |
| 2 | `entrelinhasdocodigo.com.br` | ❌ domínio errado para este projeto |
| 3 | `entrelinhasdocodigo.com.br` | ❌ corrigido pelo usuário |
| 4 | **`geofissura.com.br`** | ✅ definitivo — registrado no registro.br, site já na Vercel |

Consequência arquitetural: **não migrar DNS para a Cloudflare**. Usar
**Partial Setup (CNAME setup)** e criar apenas `mqtt.geofissura.com.br`.

---

## 3. Inventário e preparação

| Ação | Resultado |
|------|-----------|
| Upgrade global do kit | branch `main`, 1298 arquivos, 231 skills, 108 agents, 7 commands; CLI `v0.1.1` |
| `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force` | `npx --version` → `11.20.0` |
| Inventário de portas | Postgres `5432`, Mosquitto `1883`/`9001`, OpenCode `28894` |
| pgAdmin 4 v9.19 via winget | `127.0.0.1:5050`, auto-start OnLogon |
| Mosquitto 2.1.4 | usuário `laserseg` com senha rotacionada; auth validada em TCP e WebSocket |
| Cliente MQTT web | `E:\dev\mqtt-web`, `127.0.0.1:8080`, MQTT.js local (sem CDN) |
| Tarefas agendadas | `MQTT Web Client Local` e `pgAdmin 4 Local`, OnLogon, `Limited`, `IgnoreNew` |
| `npm install ws` | `ws@8.23.1`; `package.json` com `mqtt@^5.16.1` e `ws@^8.23.1` |
| cloudflared | `2026.11.2`, instalado via winget; `wrangler` não instalado |
| MCP Cloudflare | `opencode mcp add cloudflare-api --global --url https://mcp.cloudflare.com/mcp` → `pending` (falta `/mcps`) |

---

## 4. Rede

| Item | Valor |
|------|-------|
| IP público | `187.183.40.254` |
| IPv6 | `2804:14c:3bad:10cd:648e:e36c:84dc:3f47` |
| ISP | Claro NXT / Virtua, Americana-SP (AS28573) |
| PTR | `bbb728fe.virtua.com.br` |
| IP local | `192.168.0.111`; gateway `192.168.0.1` |
| IP fixo? | ❌ não confirmado — monitor criado |

Monitor de IP: `aut_2232ae7bf001K1f7pPgmihsLPN`, a cada 6 horas, avisa se mudar.

---

## 5. Implementação do cliente MQTT

Problema identificado: sem proxy, um browser remoto tentaria
`ws://127.0.0.1:9001/mqtt`, apontando para **o próprio computador do visitante**.

Solução aplicada:

| Arquivo | Mudança |
|---------|---------|
| `E:\dev\mqtt-web\server.js` | proxy WebSocket `/mqtt` → `ws://127.0.0.1:9001/mqtt` com subprotocolo `mqtt`, fila de mensagens pendentes e encerramento cruzado dos sockets |
| `E:\dev\mqtt-web\public\index.html` | detecção de origem remota: troca `ws`→`wss`, host→`location.hostname`, porta→`443`, path→`/mqtt`; hint atualizado via `#connHint` |
| `E:\dev\mqtt-web\test-tunnel.js` | teste ponta a ponta CONNECT + pub/sub em `test/tunnel` |
| `E:\dev\mqtt-web\probe-ws.js` | teste de handshake WebSocket |
| `E:\dev\mqtt-web\debug-mqtt.js` | log de packets MQTT para diagnóstico |

Após reiniciar `MQTT Web Client Local`:

```text
CONECTADO ws://127.0.0.1:8080/mqtt
MENSAGEM test/tunnel = ok
```

---

## 6. Quick tunnel e validação

O `cloudflared` não estava no `PATH` do shell; localizado em:
`C:\Program Files (x86)\cloudflared\cloudflared.exe`.

```powershell
Start-Process -FilePath 'C:\Program Files (x86)\cloudflared\cloudflared.exe' `
  -ArgumentList 'tunnel','--url','http://127.0.0.1:8080' `
  -WorkingDirectory 'E:\dev\mqtt-web' -WindowStyle Hidden `
  -RedirectStandardOutput 'E:\dev\mqtt-web\cloudflared.out.log' `
  -RedirectStandardError 'E:\dev\mqtt-web\cloudflared.err.log'
```

| Verificação | Resultado |
|-------------|-----------|
| URL capturada | `https://allen-cure-lot-demands.trycloudflare.com` |
| Página pelo túnel | HTTP 200, `<title>Cliente MQTT - Mosquitto local` |
| Handshake `wss://<host>/mqtt` | ✅ `OPEN`, subprotocolo `mqtt` |
| MQTT pelo túnel | ✅ `CONNECT OK` e `RECV connack` (com MQTT.js) |

Nota: o primeiro `test-tunnel.js` deu `TIMEOUT` por um pacote CONNECT artesanal
malformado no diagnóstico, **não** por falha do broker. O log de packets
confirmou a autenticação pelo túnel.

---

## 7. Documentação produzida

| Arquivo | Conteúdo |
|---------|----------|
| `infraestrutura-local.md` | serviços, portas, binds, tarefas, caminhos, credenciais sem valores |
| `mqtt-cliente-web.md` | arquitetura do cliente, proxy, uso local/remoto, QoS, troubleshooting |
| `cloudflare-tunnel.md` | quick tunnel, MCP, Partial Setup, hostname fixo, Access |
| `rede-ip-publico.md` | medições, conclusão sobre IP dinâmico, monitor |
| `runbook-infraestrutura.md` | checagem, restart, rotação de senha, túnel, E2E |
| `sessao-infraestrutura-2026-11.md` | este registro |

---

## 8. Pendências

| Item | Próxima ação |
|------|--------------|
| MCP `cloudflare-api` | usuário autenticar via `/mcps` no OpenCode |
| Hostname fixo | criar túnel nomeado + Public Hostname + CNAME `mqtt` no DNS atual |
| Access | proteger `mqtt.geofissura.com.br` com One-time PIN |
| Persistência | tarefa OnLogon para Mosquitto e para o túnel nomeado |
| Encerrar teste | parar `cloudflared` do quick tunnel ao terminar a validação |

---

## Referências

- [Infraestrutura local](./infraestrutura-local.md)
- [Cloudflare Tunnel](./cloudflare-tunnel.md)
- [Runbook](./runbook-infraestrutura.md)
