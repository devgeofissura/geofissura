# GeoFissura — MQTT de sensores e writer local

> Registrado em 30/11/2026. ESP32 MSA publica via WSS protegida; o writer
> local persiste as leituras direto no Neon. O GeoFissura apenas lê.

---

## Arquitetura

```
ESP32 MSA
  |  wss://mqtt.geofissura.com.br/device/mqtt
  |  headers do service token + usuario/senha MQTT
  v
Cloudflare Access (app path-scoped /device/mqtt)
  v
tunnel geofissura-local -> 127.0.0.1:8080
  v
server.js (proxy WebSocket /mqtt e /device/mqtt)
  v
Mosquitto 127.0.0.1:9001 (ACL por tenant)
  |
  +-- browser operador: wss://.../mqtt (One-time PIN)
  |
  +-- sensor-writer.js: assina geofissura/+/sensors/+ e grava no Neon
```

Portas expostas: **somente 8080**. Nunca expor `:28894`, `:5050` ou `:5432`.

---

## Paths e autenticação

| Path | Público | Autenticação na borda |
|------|---------|-----------------------|
| `/mqtt` | pessoas/browser | Cloudflare Access com One-time PIN |
| `/device/mqtt` | ESP32 e writer | Cloudflare Access service token (`non_identity`) |

A conta usa `strict_service_token_auth: true`; por isso o service token fica em
uma política `non_identity` separada, anexada somente ao app `/device/mqtt`.

O Access valida o service token; o Mosquitto valida usuário/senha MQTT e a ACL.
As duas camadas são independentes.

---

## Tópico e payload

Tópico:

```
geofissura/<clienteSlug>/sensors/<sensorUuid>
```

Payload publicado pelo ESP32 (sem campo `datahora` no topo; a hora do
equipamento vem dentro de `metadata` e a hora do banco é `lida_em`):

```json
{
  "valor": 12.3456,
  "unidade": "mm",
  "evento_id": "msa-<uptime>-<seq>-<campo>",
  "metadata": {
    "origem": "msa",
    "campo": "pressao",
    "uptimeMs": 12345,
    "hora_dispositivo": "2026-11-30T10:45:12-03:00",
    "hora_dispositivo_utc": "2026-11-30T13:45:12Z",
    "epoch_ms": "1796035112000"
  }
}
```

| Campo | Regra |
|-------|-------|
| `valor` | número finito; obrigatório |
| `evento_id` | string não vazia; chave de dedupe |
| `unidade` | opcional; até 20 caracteres |
| `metadata.campo` | `pressao`, `temperatura` ou `umidade` |
| `datahora` | **não enviar** — o banco usa `now()` |
| `metadata.hora_dispositivo` | hora local do ESP32 via NTP, `America/Sao_Paulo` (UTC-3) |
| `metadata.hora_dispositivo_utc` | a mesma instantânea em UTC (`Z`) |
| `metadata.epoch_ms` | epoch Unix em ms, para comparação precisa |

O `cliente_id` **nunca** vem do ESP32. O writer resolve `uuid` no banco,
valida o slug do tópico e daí obtém `sensor_id` + `cliente_id`.

O writer preserva `metadata` e grava `leituras.lida_em = now()` (UTC do Neon).
Assim cada leitura tem **duas horas**: `hora_dispositivo` (quem mediu, em
Brasília) e `lida_em` (quando o banco ingestou, em UTC).

---

## Deduplicação

Migration `0015_leituras_dedupe.sql` (aplicada manualmente no Neon):

```sql
CREATE UNIQUE INDEX IF NOT EXISTS leituras_evento_unico
  ON leituras (sensor_id, (metadata->>'evento_id'))
  WHERE metadata->>'evento_id' IS NOT NULL;
```

O INSERT usa `ON CONFLICT (sensor_id, (metadata->>'evento_id')) ... DO NOTHING`.
Eventos repetidos são descartados sem erro.

---

## Sensores lógicos do MSA (cliente Área Reversa)

| Sensor | ID | UUID | Campo | Unidade |
|--------|----|------|-------|---------|
| MSA - Pressao | 38 | `8aed3df0-0443-4af3-ab37-5a0c9863d1c7` | `pressao` | `mm` |
| MSA - Temperatura | 39 | `2e9370c0-3aca-4a76-9913-908ca3c88890` | `temperatura` | `°C` |
| MSA - Umidade | 40 | `082b346f-d45c-4859-8bb3-af909e886900` | `umidade` | `%` |

Config em `sensores.dados.mqtt` (jsonb, sem migration adicional):

```json
{
  "mqtt": {
    "ativo": true,
    "topico": "geofissura/area-reversa/sensors/<uuid>",
    "campo": "pressao",
    "unidade": "mm"
  }
}
```

Cadastro/edição de sensor expõem esses campos. `PUT /api/sensores/[id]`
faz merge de `dados` e aceita somente `SUPER`/`ADMIN` como escritores.

---

## ACL do Mosquitto

Arquivo: `C:\Users\servidor\AppData\Local\Programs\mosquitto\config\acl`

```
user gf-device
topic readwrite geofissura/area-reversa/sensors/#

user gf-writer
topic read geofissura/#
```

- `gf-device`: ESP32; não consegue publicar em outro tenant.
- `gf-writer`: somente leitura; não publica.

---

## Writer local

| Item | Valor |
|------|-------|
| Script | `E:\dev\mqtt-web\sensor-writer.js` |
| Start | `E:\dev\mqtt-web\start-sensor-writer.ps1` |
| Tarefa | `MQTT Sensor Writer` (OnLogon, restart em 1 min) |
| Log | `E:\dev\mqtt-web\sensor-writer.log` |
| Fila | `E:\dev\mqtt-web\data\sensor-writer-queue.jsonl` |
| URL default | `wss://mqtt.geofissura.com.br/device/mqtt` |

O writer envia os headers do service token no handshake WSS. Para operar sem
túnel, defina `MQTT_WRITER_URL=mqtt://127.0.0.1:1883`.

Falha de inserção gera uma linha JSONL na fila; na próxima inicialização a fila
é reprocessada e apenas mensagens com erro permanecem.

Comandos:

```powershell
Start-ScheduledTask -TaskName 'MQTT Sensor Writer'
Stop-ScheduledTask  -TaskName 'MQTT Sensor Writer'
Get-Content 'E:\dev\mqtt-web\sensor-writer.log' -Tail 20
```

---

## Validações executadas em 30/11/2026

| Verificação | Evidência |
|-------------|-----------|
| Build Next.js | `npm run build` → `Compiled successfully` |
| Migration 0015 | `indexFound: true` no Neon |
| Spike WSS com token | `CONECTADO`, `publish qos1 ok` |
| Spike WSS sem token | `TIMEOUT` (Access bloqueia) |
| GET `/device/mqtt` sem token | HTTP 403 (página do Access) |
| GET `/device/mqtt` com token | HTTP 404 do servidor local (Access liberou) |
| GET `/mqtt` com token | HTTP 403 (app de pessoas exige PIN) |
| Writer conectado | log `conectado` em `/device/mqtt` |
| Insert real | leitura id 3545, `evento_id=e2e-writer-...` |
| Dedupe | 2 publicações do mesmo `evento_id` → `inserted` + `duplicate` |
| Sensor desconhecido | `skipped: sensor nao cadastrado` |
| Campo divergente | `skipped: campo divergente da config` |
| Limpeza | 2 linhas de teste removidas; `leituras` vazio para o sensor 38 |
| Tarefa agendada | `MQTT Sensor Writer` → `Running`, node ativo |
| Firmware MSA | `arduino-cli compile` OK (1299792 bytes, 99% flash) |
| NTP no payload | `hora_dispositivo=10:45:12-03:00` x `lida_em=14:00:30Z` |
| Dedupe com NTP | 2 publicações com o mesmo `evento_id` → `inserted` + `duplicate` |
| Limpeza NTP | leitura de teste removida (`metadata->>'evento_id' LIKE 'teste-rtc-%'`) |

---

## Segurança

- Nenhum segredo é imprimido ou commitado. `.env` de `mqtt-web` contém
  service token, senhas MQTT e `DATABASE_URL`; nunca versionar.
- Migration não roda na Vercel; aplicar manualmente no Neon.
- Commit/push somente em `devgeofissura/geofissura` (`origin main`, sem `--force`).

---

## Referências

- [Cliente MQTT web](./mqtt-cliente-web.md)
- [Infraestrutura local](./infraestrutura-local.md)
- [Cloudflare Tunnel](./cloudflare-tunnel.md)
- [Runbook](./runbook-infraestrutura.md)
