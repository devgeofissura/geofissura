# GeoFissura — Runbook de Infraestrutura Local

> Procedimentos operacionais da estação Windows. Use com a skill/persona de
> infraestrutura e nunca registre senhas nos logs ou neste arquivo.

---

## 1. Checagem diária

```powershell
# Portas
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 5432,1883,9001,5050,8080,28894 } |
  Select-Object LocalAddress,LocalPort,OwningProcess

# Tarefas agendadas
Get-ScheduledTask -TaskName 'MQTT Web Client Local','pgAdmin 4 Local' |
  Select-Object TaskName,State

# Túnel
Get-Process cloudflared -ErrorAction SilentlyContinue
Get-Content 'E:\dev\mqtt-web\cloudflared.err.log' -Tail 20

# Interfaces web
Invoke-WebRequest 'http://127.0.0.1:8080/' -UseBasicParsing | Select-Object StatusCode
Invoke-WebRequest 'http://127.0.0.1:5050/' -UseBasicParsing | Select-Object StatusCode
```

Resultado esperado: HTTP 200 em `8080` e `5050`, tarefas `Running`,
`cloudflared` ativo.

---

## 2. Reiniciar serviços controlados por tarefa

```powershell
Stop-ScheduledTask -TaskName 'MQTT Web Client Local'
Start-ScheduledTask  -TaskName 'MQTT Web Client Local'

Stop-ScheduledTask -TaskName 'pgAdmin 4 Local'
Start-ScheduledTask  -TaskName 'pgAdmin 4 Local'
```

`Stop-ScheduledTask` mata a árvore de processos da tarefa; depois basta
`Start-ScheduledTask`.

---

## 3. Mosquitto (atualmente manual)

Início:

```powershell
$dir  = 'C:\Users\servidor\AppData\Local\Programs\mosquitto'
$conf = "$dir\config\mosquitto.conf"
Start-Process -FilePath "$dir\mosquitto.exe" -ArgumentList "-c `"$conf`"" `
  -WorkingDirectory $dir -WindowStyle Hidden `
  -RedirectStandardOutput "$dir\log\mosquitto-stdout.log" `
  -RedirectStandardError "$dir\log\mosquitto-stderr.log"
```

Parar:

```powershell
Stop-Process -Name mosquitto -Force
```

> ⚠️ Não existe tarefa agendada para o Mosquitto. Se o túnel precisar
> sobreviver a reboot, criar tarefa OnLogon usando o comando acima.

---

## 4. Rotacionar senha do Mosquitto

```powershell
$dir    = 'C:\Users\servidor\AppData\Local\Programs\mosquitto'
$passwd = "$dir\config\passwd"
$nova   = '<SENHA_GERADA_NO_COFRE>'

& "$dir\mosquitto_passwd.exe" -b $passwd laserseg $nova

Stop-Process -Name mosquitto -Force
# reiniciar conforme seção 3

& "$dir\mosquitto_pub.exe" -h 127.0.0.1 -p 1883 `
  -u laserseg -P $nova -t test/rotacao -m ok
```

Depois de rotacionar, atualizar o cofre e o campo de senha no cliente web.
**Nunca** colocar `$nova` em script versionado.

---

## 5. Rotacionar senha do pgAdmin

```powershell
$py  = 'C:\Users\servidor\AppData\Local\Programs\pgAdmin 4\python\python.exe'
$web = 'C:\Users\servidor\AppData\Local\Programs\pgAdmin 4\web'
$env:PATH = 'C:\Users\servidor\AppData\Local\Programs\pgAdmin 4\runtime;' + $env:PATH

Push-Location $web
& $py setup.py add-user admin@local '<NOVA_SENHA_DO_COFRE>' --admin
Pop-Location
```

---

## 6. Túnel Cloudflare

### Quick tunnel (temporário)

```powershell
$cf = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
Start-Process -FilePath $cf `
  -ArgumentList 'tunnel','--url','http://127.0.0.1:8080' `
  -WorkingDirectory 'E:\dev\mqtt-web' -WindowStyle Hidden `
  -RedirectStandardOutput 'E:\dev\mqtt-web\cloudflared.out.log' `
  -RedirectStandardError  'E:\dev\mqtt-web\cloudflared.err.log'

Get-Content 'E:\dev\mqtt-web\cloudflared.err.log' |
  Select-String 'https://.*trycloudflare.com'
```

Parar: `Stop-Process -Name cloudflared -Force`.

A URL muda a cada execução — comunicar a nova URL após reiniciar.

### Túnel nomeado

O domínio é `geofissura.com.br` e o site já está na Vercel: **não alterar**
`@`/`www`. O túnel usa `mqtt.geofissura.com.br` via **Full Setup (Free)** e
túnel nomeado `geofissura-local`.

Ver [cloudflare-tunnel.md](./cloudflare-tunnel.md).

---

## 7. Teste ponta a ponta do MQTT

```powershell
$env:MQTT_TEST_PW = '<senha-do-cofre>'
$env:MQTT_URL = 'wss://<hostname-do-tunel>/mqtt'
Set-Location 'E:\dev\mqtt-web'
node test-tunnel.js
```

Esperado:

```
CONECTADO wss://<hostname>/mqtt
MENSAGEM test/tunnel = ok
```

Se der `TIMEOUT`, rodar `node debug-mqtt.js` e verificar `RECV connack`.

---

## 8. Troubleshooting

| Sintoma | Diagnóstico | Correção |
|---------|-------------|----------|
| `npx` bloqueado no PowerShell | ExecutionPolicy restritiva | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Página `8080` não abre | Tarefa parada | `Start-ScheduledTask 'MQTT Web Client Local'` |
| `5050` não abre | Tarefa parada ou `PATH` sem runtime | Ver `start-pgadmin.ps1` |
| Mosquitto sem escuta | Processo encerrado | Reiniciar conforme seção 3 |
| Browser não conecta no MQTT remoto | Tentando `127.0.0.1:9001` | Usar `wss://<host>/mqtt` (auto-detect) |
| `CONNACK` falha | Senha trocada | Rotacionar/atualizar credencial |
| Túnel sem URL | Log ainda escrevendo | Aguardar ~10 s e reler `cloudflared.err.log` |
| Kit OpenCode desatualizado | Upgrade nonce | `npx opencode-engineering-kit status` |

---

## 9. Observações de segurança

- Nenhuma senha neste runbook; use sempre placeholder e cofre.
- Não expor `28894` (OpenCode), `5050` (pgAdmin) ou `5432` (Postgres).
- Proteger o hostname do túnel com Cloudflare Access.
- Ao terminar um teste com quick tunnel, encerrar o `cloudflared`.

---

## 10. Publicar no fork (Vercel)

O repositório principal é `devgeofissura/geofissura` (`origin`). O deploy
acontece automaticamente após o push na `main` do fork.

```powershell
Set-Location 'E:\dev\geofissura'
git status --short
git push origin main
```

Não usar `devtiagoabreu/geofissura` no fluxo normal, nem "Sync fork", nem
`--force`. Ver [workflow-git-vercel.md](./workflow-git-vercel.md).

---

## Referências

- [Fluxo Git → Vercel](./workflow-git-vercel.md)
- [Infraestrutura local](./infraestrutura-local.md)
- [Cliente MQTT web](./mqtt-cliente-web.md)
- [Cloudflare Tunnel](./cloudflare-tunnel.md)
- [IP público](./rede-ip-publico.md)
