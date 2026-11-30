# GeoFissura — Cliente MQTT Web Local

> Cliente MQTT próprio, servido na estação, para usar o Mosquitto pelo browser
> sem depender de demos externas. Registrado em 29/11/2026.

---

## Por que existe

O browser **não abre** URLs `mqtt://` e não renderiza `ws://` sozinho:

| Tentativa | Resultado |
|-----------|-----------|
| `mqtt://127.0.0.1:1883` na barra de endereço | ❌ protocolo desconhecido pelo browser |
| `ws://127.0.0.1:9001` na barra de endereço | ❌ handshake abre e fecha, sem página |
| `http://127.0.0.1:9001/` | ❌ listener é somente WebSocket, sem `http_dir` |

A solução é uma página HTML com MQTT.js e um proxy WebSocket no mesmo servidor.

---

## Arquitetura

```
Browser (pessoas)            ESP32 / writer (dispositivos)
   |  WSS /mqtt                 |  WSS /device/mqtt
   v                            v
Cloudflare Access (PIN)     Cloudflare Access (service token)
   \                            /
    \                          /
     v                        v
     Node server.js (127.0.0.1:8080)
     |  proxy /mqtt e /device/mqtt
     v
     Mosquitto (127.0.0.1:9001, protocol websockets)
     |
     +-- sensor-writer.js -> Neon
```

O proxy é necessário porque, ao abrir a página pelo túnel, `127.0.0.1` no
browser significa **o computador do visitante**, não a estação. A página
detecta que veio de outro host e troca automaticamente os campos para
`wss://<mesmo-host>/mqtt`.

---

## Arquivos

| Arquivo | Função |
|---------|--------|
| `E:\dev\mqtt-web\server.js` | Servidor HTTP estático + proxy WebSocket `/mqtt` e `/device/mqtt` |
| `E:\dev\mqtt-web\public\index.html` | UI: conexão, inscrição, publicação, log de mensagens |
| `E:\dev\mqtt-web\public\mqtt.min.js` | MQTT.js bundled localmente (sem CDN) |
| `E:\dev\mqtt-web\sensor-writer.js` | Assina `geofissura/+/sensors/+` e grava em `leituras` no Neon |
| `E:\dev\mqtt-web\start-sensor-writer.ps1` | Inicialização do writer via tarefa agendada |
| `E:\dev\mqtt-web\start.ps1` | Inicialização do servidor via tarefa agendada |
| `E:\dev\mqtt-web\test-tunnel.js` | Teste ponta a ponta (CONNECT + pub/sub) |
| `E:\dev\mqtt-web\probe-ws.js` | Teste de handshake WebSocket |
| `E:\dev\mqtt-web\debug-mqtt.js` | Diagnóstico com log de packets MQTT |

Dependências: `mqtt@5` e `ws@8` (ver `package.json`).

---

## Uso local

```
http://127.0.0.1:8080
```

| Campo | Valor local |
|-------|-------------|
| Host | `127.0.0.1` |
| Porta | `9001` |
| Path | `/mqtt` |
| Protocolo | `ws` |
| Usuário | `laserseg` |
| Senha | senha do Mosquitto (não documentada) |

Depois de conectar:

- **Inscrição:** use `#` para ouvir todos os tópicos; `+` substitui um nível.
- **Publicação:** tópico, payload, QoS e flag `retain`.
- **Log:** mostra timestamp, tipo (`recv`/`pub`/`sub`/`erro`), tópico, QoS e payload.

---

## Uso remoto (via túnel)

```
https://<hostname-do-tunel>/                 # teste temporário
https://mqtt.geofissura.com.br/              # hostname fixo (planejado)
```

A detecção automática preenche:

| Campo | Valor remoto |
|-------|--------------|
| Protocolo | `wss` |
| Host | `location.hostname` |
| Porta | `443` |
| Path | `/mqtt` |

Nenhuma configuração manual é necessária no browser remoto.

---

## Conceitos MQTT aplicados

| QoS | Significado | Uso típico |
|-----|-------------|------------|
| `0` | no máximo uma vez | telemetria de alta frequência |
| `1` | pelo menos uma vez | comandos e alarmas (pode duplicar) |
| `2` | exatamente uma vez | atuação/acontecimento crítico |

- `retain`: o broker guarda o último valor do tópico para novos inscritos.
- `allow_anonymous false`: usuário e senha são obrigatórios no broker.
- Tópicos com `/` hierárquico; evite `/` no início ou no fim.

---

## Sensores MSA: duas horas por leitura

O firmware publica em `geofissura/<slug>/sensors/<uuid>` com `valor`,
`unidade`, `evento_id` e `metadata`. O writer resolve o `uuid` no banco e
obtém `sensor_id` + `cliente_id`, validando o slug do tópico — o ESP32 nunca
envia `cliente_id`.

Cada leitura guarda **duas horas independentes**:

| Campo | Origem | Fuso |
|---|---|---|
| `metadata.hora_dispositivo` | NTP no ESP32 (`TimeService`) | `America/Sao_Paulo`, UTC−3 fixo |
| `metadata.hora_dispositivo_utc` | mesma instantânea do dispositivo | UTC (`Z`) |
| `metadata.epoch_ms` | epoch Unix em ms do dispositivo | UTC |
| `leituras.lida_em` | `now()` do Neon no INSERT | UTC |

O `evento_id` é a chave de dedupe (índice único parcial em
`leituras`); repetir a mensagem não duplica a linha. O campo `datahora` não
é enviado pelo dispositivo — a hora de ingestão é sempre a do banco.

Detalhes do payload, dedupe e configuração: [mqtt-sensores-writer.md](./mqtt-sensores-writer.md).

---

## Validações executadas

| Teste | Resultado |
|-------|-----------|
| Handshake `ws://127.0.0.1:9001/mqtt` | ✅ `OPEN` |
| Auth MQTT TCP (`mosquitto_pub`, porta 1883) | ✅ publicado |
| Auth MQTT WebSocket (porta 9001) | ✅ `CONNACK returnCode=0` |
| Proxy local `ws://127.0.0.1:8080/mqtt` | ✅ conectou e fez round-trip |
| Página via túnel | ✅ HTTP 200, `<title>Cliente MQTT - Mosquitto local` |
| MQTT via túnel `wss://<host>/mqtt` | ✅ `CONNECT OK` + `CONNACK` (verificado com log de packets) |

> O teste inicial deu `timeout` por um pacote CONNECT artesanal malformado no
> script de diagnóstico. Com MQTT.js e o log de packets, a autenticação pelo
> túnel foi confirmada. O broker não estava com falha.

Comandos:

```powershell
$env:MQTT_TEST_PW = '<senha-do-mosquitto>'
$env:MQTT_URL = 'wss://<hostname>/mqtt'
node E:\dev\mqtt-web\test-tunnel.js
```

---

## Troubleshooting

| Sintoma | Causa provável | Ação |
|---------|----------------|------|
| `protocol error` no log do Mosquitto | Cliente MQTT malformado | Usar MQTT.js, não packet artesanal |
| `bad socket read/write` | Cliente HTTP comum na porta WS | Usar cliente WebSocket com subprotocolo `mqtt` |
| Conectou, mas não recebe mensagens | Inscrição não feita ou host errado | Inscrever em `#`; conferir `location.hostname` |
| `TIMEOUT` no browser remoto | Página tentando `127.0.0.1:9001` | Confirmar auto-detecção e proxy `/mqtt` |
| `Mixed content` | Página HTTPS chamando `ws://` | Usar `wss://` pelo túnel (já automático) |
| `CONNACK returnCode != 0` | Usuário/senha inválidos | Rotacionar senha com `mosquitto_passwd` (ver runbook) |

---

## Segurança

- MQTT.js é servido localmente: **sem CDN**, sem dependência externa.
- O cliente web não tem login de página: controle o acesso no túnel
  (Cloudflare Access) e mantenha a senha do broker forte.
- Não exponha a página diretamente na internet sem autenticação na borda.
- A senha do broker não vai para o browser até o usuário digitá-la.

---

## Referências

- [Infraestrutura local](./infraestrutura-local.md)
- [Cloudflare Tunnel](./cloudflare-tunnel.md)
- [Runbook](./runbook-infraestrutura.md)
- Especificação MQTT 3.1.1 (OASIS) e documentação Eclipse Mosquitto
