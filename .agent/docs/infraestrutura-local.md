# GeoFissura — Infraestrutura Local (estação Windows)

> Inventário dos serviços rodando na máquina de desenvolvimento, portas, bind,
> inicialização automática e caminhos. Registrado em 29/11/2026.

---

## Escopo

Esta máquina é a **estação de desenvolvimento/operador** do ecossistema
GeoFissura. Ela concentra:

- o código do Next.js (`E:\dev\geofissura`) e o OpenCode;
- PostgreSQL e Mosquitto locais;
- pgAdmin e um cliente web MQTT próprio;
- o túnel Cloudflare que expõe o cliente MQTT para a internet.

O site `geofissura.com.br` já está publicado na **Vercel**; os **serviços
locais** são publicados via **Cloudflare Tunnel**, sem alterar o DNS do site
(Partial Setup — ver [cloudflare-tunnel.md](./cloudflare-tunnel.md)).

---

## Topologia

```
Internet
   |
   | https://<hostname>.trycloudflare.com  (ou mqtt.geofissura.com.br)
   v
Cloudflare Edge  ── túnel ──> cloudflared (127.0.0.1:8080)
                                  |
                                  | /mqtt (proxy WebSocket)
                                  v
                          Mosquitto 127.0.0.1:9001 (ws)
                                  |
                                  v
                          MQTT TCP 0.0.0.0:1883
```

---

## Serviços

| Serviço | Versão | Porta | Bind | Protocolo | Finalidade |
|---------|--------|-------|------|-----------|------------|
| PostgreSQL | 18.7 | `5432` | `0.0.0.0` | TCP | Banco local (serviço Windows `postgresql`) |
| Mosquitto | 2.1.4 | `1883` | `0.0.0.0` | MQTT TCP | Clientes nativos (paho, CLI, devices) |
| Mosquitto | 2.1.4 | `9001` | `127.0.0.1` | WebSocket | Clientes browser |
| pgAdmin 4 | 9.19 | `5050` | `127.0.0.1` | HTTP | UI web do PostgreSQL |
| Cliente MQTT web | local | `8080` | `127.0.0.1` | HTTP + WS | UI web + proxy `/mqtt` |
| OpenCode Web UI | — | `28894` | `127.0.0.1` | HTTP | Interface do agente (não expor) |
| cloudflared | 2026.11.2 | — | saída | QUIC/HTTP2 | Túnel temporário ativo |

> A porta `1883` **não abre no browser**. A porta `9001` é WebSocket puro,
> sem página própria — use o cliente em `8080`.

---

## Inicialização automática

Tarefas do Agendador de Tarefas do Windows (gatilho **OnLogon**, usuário
`servidor`, `RunLevel = Limited`, `MultipleInstances = IgnoreNew`):

| Tarefa | Comando | Serviço |
|--------|---------|---------|
| `MQTT Web Client Local` | `powershell -File E:\dev\mqtt-web\start.ps1` | `127.0.0.1:8080` |
| `pgAdmin 4 Local` | `powershell -File "...\pgAdmin 4\start-pgadmin.ps1"` | `127.0.0.1:5050` |

Scripts e logs:

| Arquivo | Função |
|---------|--------|
| `E:\dev\mqtt-web\start.ps1` | Sobe o servidor do cliente MQTT |
| `E:\dev\mqtt-web\server.log` | Log do cliente MQTT |
| `C:\Users\servidor\AppData\Local\Programs\pgAdmin 4\start-pgadmin.ps1` | Sobe o pgAdmin com o `runtime` no `PATH` |
| `%APPDATA%\pgAdmin\pgadmin-stdout.log` | Log do pgAdmin |
| `E:\dev\mqtt-web\cloudflared.err.log` | Log do túnel (contém a URL temporária) |

---

## Caminhos importantes

| Item | Caminho |
|------|---------|
| Cliente MQTT web | `E:\dev\mqtt-web` |
| Mosquitto (instalação) | `C:\Users\servidor\AppData\Local\Programs\mosquitto` |
| Mosquitto (config ativa) | `...\mosquitto\config\mosquitto.conf` |
| Mosquitto (senhas) | `...\mosquitto\config\passwd` — **não versionar/não divulgar** |
| Mosquitto (log) | `...\mosquitto\log\mosquitto.log` |
| pgAdmin | `C:\Users\servidor\AppData\Local\Programs\pgAdmin 4` |
| Config pgAdmin | `...\pgAdmin 4\web\config_local.py` |
| cloudflared | `C:\Program Files (x86)\cloudflared\cloudflared.exe` |
| Config OpenCode global | `C:\Users\servidor\.config\opencode\opencode.json` |

---

## Credenciais — política

**Nenhuma senha é registrada nesta documentação.** As credenciais locais
foram geradas/rotacionadas durante a sessão de 28/11/2026 e devem ser mantidas
em cofre de senhas, nunca em arquivos versionados.

| Credencial | Usuário | Observação |
|------------|---------|------------|
| Mosquitto | `laserseg` | Senha rotacionada em 28/11/2026; autenticação obrigatória |
| pgAdmin | `admin@local` | Senha gerada em 28/11/2026; é o login da UI, não do Postgres |
| PostgreSQL | `postgres` | Senha definida na instalação anterior; não alterada |

Ao rodar `cloudflared` com túnel nomeado, use **Cloudflare Access** na frente
do hostname — o cliente MQTT web não possui autenticação própria de página
(apenas a senha do broker no formulário).

---

## Estado atual e pendências

| Item | Situação |
|------|----------|
| Cliente MQTT web | ✅ Rodando e com proxy WebSocket funcional |
| pgAdmin | ✅ Rodando, auto-start configurado |
| PostgreSQL | ✅ Serviço Windows, auto-start nativo |
| Mosquitto | ⚠️ Rodando, mas **sem tarefa de auto-start** — iniciado manualmente |
| Túnel Cloudflare | ✅ Quick tunnel ativo (URL temporária) |
| Domínio | ⚠️ `geofissura.com.br` registrado no registro.br, site já na Vercel; túnel nomeado ainda não criado (Partial Setup) |

**Pendência prioritária:** criar tarefa agendada para o Mosquitto, caso o túnel
precise sobreviver a reboot sem intervenção.

---

## Verificação rápida

```powershell
# Portas em escuta
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 5432,1883,9001,5050,8080,28894 }

# Tarefas agendadas
Get-ScheduledTask -TaskName 'MQTT Web Client Local','pgAdmin 4 Local' |
  Select-Object TaskName,State

# Túnel
Get-Process cloudflared
Get-Content 'E:\dev\mqtt-web\cloudflared.err.log' -Tail 20
```

---

## Referências

- [Cliente MQTT web](./mqtt-cliente-web.md)
- [Cloudflare Tunnel e domínio](./cloudflare-tunnel.md)
- [IP público](./rede-ip-publico.md)
- [Runbook](./runbook-infraestrutura.md)
- [Registro da sessão](./sessao-infraestrutura-2026-11.md)
