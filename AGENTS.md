# GeoFissura — Session State

> Última atualização: 2026-11-29

## Orange Pi — Acesso SSH

| Campo | Valor |
|---|---|
| Host | `192.168.0.189` |
| User | `geofissura` |
| Repo path | `/home/geofissura/dev/vision-platform-local` |
| Serviço systemd | `vision-local` |

**Senha**: consulte o usuário — NUNCA committar.

**Workflow de deploy**: SSH direto via `ssh geofissura@192.168.0.189` (chave ed25519 configurada). Sudo sem senha para systemctl/journalctl. Sempre dar `git pull` e `sudo systemctl restart vision-local` via SSH.

## Câmera de teste

| Campo | Valor |
|---|---|
| Modelo | Intelbras VIPC-1230-B-G2 |
| Serial | DYO0011617671 |
| MAC | 54-ba-d9-d3-ed-26 |
| Hostname DNS | geofissuracam01 |
| Nome no sistema | GeoFissura_CAM_000001 |
| Porta HTTP | 80 |
| Porta RTSP | 554 |
| Porta ONVIF | 8080 |
| Formato de vídeo | NTSC |
| Stream Principal | `subtype=0` (resolução máxima, ex: 1920×1080) |
| Stream Extra | `subtype=1` (resolução reduzida) |
| Usuário padrão | admin |
| Senha padrão | {Alohomor4} |
| RTSP URL | `rtsp://admin:{Alohomor4}@geofissuracam01:554/cam/realmonitor?channel=1&subtype=0` |

**Regra:** Sempre usar **Stream Principal (`subtype=0`)** para captura de imagens.

**Naming convention:** `GeoFissura_CAM_XXXXXX` — o número sequencial é o identificador da câmera no GeoFissura.

## Visão Geral do Ecossistema

Três repositórios de aplicação + documentação integrada:

| Repositório | Linguagem | Caminho | Status |
|---|---|---|---|
| `geofissura` | Next.js/TypeScript | `D:\Tiago\dev\geofissura` | ✅ Documentado |
| `vision-platform-local` | Python/FastAPI | `D:\Tiago\dev\vision-platform-local` | ✅ MVP funcional |
| `vision-platform-central` | Python/FastAPI | `D:\Tiago\dev\vision-platform-central` | ✅ MVP funcional |

## O que foi feito (sessões anteriores + esta)

### 1. Documentação completa do geofissura
- Criados 9 arquivos em `.agent/docs/`: overview, architecture, database, api, authentication, frontend, integrations, deployment, vision-platform-roadmap
- Documentação consolidada em `vision_platform_integrada.md` (seção 16 = MVP briefing)
- Commits: `f74a510`

### 2. OpenCode Engineering Kit
- Instalado globalmente e nos 3 repos
- 150 skills, 103 agents, 4 commands, 18 context

### 3. vision-platform-local — MVP funcional
- **ORM:** `Observation` + `DeliveryLog` com ForeignKey (`src/storage/models.py`)
- **Capture Worker:** captura frame → valida qualidade → salva imagem → salva no DB (`src/camera/capture_worker.py`)
- **Delivery Queue:** entrega via httpx com 5 retries, exponential backoff [5s, 15s, 60s, 300s, 900s] (`src/storage/delivery_queue.py`)
- **ONVIF Discovery:** WS-Discovery (UDP 239.255.255.250:3702) para encontrar câmera na rede, fallback DNS (`src/camera/discovery.py`)
- **Naming convention:** `GeoFissura_CAM_XXXXXX` — identificador único da câmera
- **Stream types:** Main (`subtype=0`) para captura, Sub (`subtype=1`) para preview
- **API completa:**
  - `GET /health` — status com queue_pending
  - `GET /api/v1/status` — uptime, CPU, memória
  - `GET /api/v1/cameras` — lista de câmeras
  - `GET /api/v1/observations` — cursor pagination, filtro por status
  - `POST /api/v1/observations/{id}/ack` — confirma entrega
  - `POST /api/v1/delivery/flush` — processa fila manualmente
- **Background task:** delivery loop no lifespan da FastAPI
- **Alembic:** migration `001_initial.py` com tabelas `observations` + `delivery_logs`
- **Config:** `.env.example` com todas as variáveis
- **Commits:** `fabbbe6`, `1a90fdf`, `55e5026`, `ba80a10`

### 4. vision-platform-central — MVP funcional
- **ORM:** `ObservationRecord` + `LocalRecord` (`src/storage/database.py`)
- **Collector:** `sync.py` coleta do local com dedup e ack
- **Local Client:** HTTP client para o local (`src/collector/local_client.py`)
- **API completa:**
  - `GET /health` — queue_pending, locals_count
  - `GET /api/v1/status` — central_id, versão
  - `GET /api/v1/locals` — lista de locais
  - `POST /api/v1/locals` — registra/atualiza local
  - `POST /api/v1/observations` — recebe observação do local
  - `GET /api/v1/observations` — filtro por status e local_id
  - `GET /api/v1/cameras` — lista de câmeras distintas com contagem
  - `POST /api/v1/collector/poll` — trigger manual de coleta
- **Background task:** polling loop no lifespan da FastAPI
- **Alembic:** migration `001_initial.py` com tabelas `image_observations` + `locals`
- **Commits:** `71c416e`, `e79ba09`, `df1f070`

### 5. Suite de testes completa (170 testes)

**vision-platform-local — 105 testes:**

| Arquivo | Testes | Módulo |
|---------|--------|--------|
| `test_frame_validator.py` | 10 | scoring, dimensões, brightness, frozen frame, boundary |
| `test_rtsp_client.py` | 8 | connect, capture, release, redact URL |
| `test_delivery_queue.py` | 10 | pending queries, deliver, retry, max-fail, logs |
| `test_capture_worker.py` | 8 | connect, capture, save to DB, status, ROI |
| `test_health.py` | 16 | health, status, cameras, pagination, ack, flush |
| `test_discovery.py` | 16 | WS-Discovery, hostname prefix, MAC, DNS fallback, stream URLs |
| `test_auth.py` | 3 | password hash/verify, wrong password, different hashes |
| `test_dashboard_auth.py` | 10 | login page, valid/wrong/nonexistent credentials, redirect, logout, auth-protected pages |
| `test_devices.py` | 12 | device CRUD, page render, upsert, task types, auth |
| `test_e2e.py` | 12 | full delivery flow, retry, failure, idempotent, batch, ack, health, flush |

**vision-platform-central — 65 testes:**

| Arquivo | Testes | Módulo |
|---------|--------|--------|
| `test_local_client.py` | 7 | health, list observations, ack (mocked) |
| `test_sync.py` | 7 | collect, duplicates, ack failure, missing IDs |
| `test_health.py` | 22 | health counts, locals CRUD, observations filters, receive, poll |
| `test_auth.py` | 3 | password hash/verify, wrong password, different hashes |
| `test_dashboard_auth.py` | 10 | login page, valid/wrong/nonexistent credentials, redirect, logout, auth-protected pages |
| `test_devices.py` | 8 | device page render, task types, multiple locals, status |
| `test_e2e.py` | 8 | receive + query, duplicate idempotent, poll, locals CRUD, filters |

### 6. Web Dashboards com login (commits `2ddd7a2` local, `141a178` central)
- **Auth module** (`src/auth/`): password.py (bcrypt), dependencies.py (JWT), router.py (login/logout)
- **User ORM model**: criado em ambos repos (admin/admin padrão)
- **Templates Jinja2 + HTMX + Tailwind CSS**: login, base, dashboard, cameras, observations, etc.
- **Dashboard routes** (`src/api/dashboard_routes.py`): todas rotas `/dashboard/*` protegidas por JWT
- **JWT via HTTP-only cookie**, httponly, samesite=lax, 24h expiry
- **Dependências**: jinja2, python-multipart, passlib[bcrypt], pyjwt

### 7. Multi-device management (commits `bc1d01c` local, `e3da907` central)
- **Device ORM model** (`Device` no local, `DeviceRecord` no central): device_id, name, device_type, task_type, connection_type/connection_config
- **Alembic migration 002_devices** (local) e **002_device_records** (central)
- **Dashboard CRUD** (local): página completa com HTMX para criar/editar/excluir devices
- **Dashboard view** (central): visualização read-only dos devices sincronizados dos locais
- **4 task types**: `fissure`, `ppe`, `fabric_quality`, `structural`
- **3 device types**: `camera`, `sensor`, `other`
- **4 connection types** (local): `rtsp`, `mqtt`, `http`, `serial`
- **Auto-seed**: device câmera criada automaticamente a partir das variáveis `CAMERA_*` no .env
- **Sidebar**: renomeado de "Câmera" para "Devices" em ambos repos

### 8. Auto-capture, monitoring capture, camera config completo (commit `6a939a3`)
- **Auto-capture por device**: `auto_capture_enabled`, `auto_capture_interval_minutes`, `last_auto_capture_at` no modelo Device
- **Alembic migration 003_auto_capture**: adiciona 3 colunas à tabela devices
- **Monitoring capture endpoint**: `POST /dashboard/monitoring/capture` com CaptureWorker
- **Config completa da câmera no add/edit modal**: IP, hostname, username, password, channel, stream type, transport, manufacturer, model, JPEG quality, resolution
- **Evidence dir**: alterado de `/var/lib/...` para `./evidence` (dentro do projeto)
- **Device.to_dict()**: inclui `last_auto_capture_at` para serialização Jinja2
- **134 testes passando**, ruff lint clean

### 9. Arquitetura de processamento de visão computacional (documento)
- **Pesquisa completa** de repositórios open-source para 6 categorias:
  - Fissuras/rachaduras (Crack-Seg, Crack500, DeepCrack)
  - Identificação de pessoas e rastreamento (ByteTrack, OSNet ReID)
  - EPI (SH17, Construction-Safety, zone polygon enforcement)
  - Placas de veículos (fast-alpr, openalpr, HMAC hashing)
  - Contagem de objetos (Ultralytics ObjectCounter/RegionCounter)
  - Defeitos em tecidos (YOLOv8m-seg, MVTec AD, classical CV fallback)
- **Schema proposto**: `processing_results`, `tracking_sessions`, `zone_configs`
- **Decisão**: Ultralytics YOLO unificado para todos os módulos, ONNX Runtime para edge
- **Documento**: `.agent/docs/vision-platform-processing-architecture.md`

### 10. Vision pipeline completo + dashboard (commit `e6cf3f6`)
- **ORM models**: ProcessingResult, TrackingSession, ZoneConfig
- **Alembic migrations**: 004-007 (processing_results, tracking_sessions, zone_configs, observation processing_status)
- **src/vision/**: BaseDetector ABC + 6 detectores (fissure, person, PPE, plate, counter, fabric)
- **VisionPipeline**: orquestrador com routing por task_type
- **Background processing loop**: `_processing_loop()` no lifespan da FastAPI
- **Dashboard pages**: processing (list/detail), zones (CRUD com HTMX)
- **API endpoints**: processing/results, processing/status, zones CRUD
- **Bugfixes**: PlateDetector null config, _detect_alpr None guard, CONNECTION_TYPES missing
- **213 testes passando**, ruff lint clean

### 11. Deploy no Orange Pi + Setup service (commit `f6ecb87`)
- **deploy/setup-service.sh**: script one-shot (migrations + systemd + enable + start)
- **systemd service**: vision-local.service criado e rodando
- **SSH key-based auth**: ed25519 configurado, acesso direto ao Orange Pi
- **Sudo sem senha**: systemctl + journalctl via sudoers.d
- **Streaming ao vivo funcionando**: 1920x1080, JPEG score 1.0
- **Captura manual funcionando**: POST /dashboard/monitoring/capture retorna 200 OK em ~1.6s

### 12. Fix captura + Console logs (commit `bd452e4`)
- **asyncio.to_thread**: CaptureWorker rodando em thread separada para não bloquear event loop
- **Browser console logs**: JavaScript intercepta form, loga `[CAPTURE]` no F12 Console
- **Todos endpoints dashboard**: 200 OK verificados via curl

## Próximos passos (MVP Intelbras)

### Fase 1 — Deploy no hardware (CONCLUÍDA ✅)
1. ~~Confirmar modelo exato da câmera Intelbras e topologia de rede~~
2. ~~Clonar repos no Orange Pi e configurar .env~~
3. ~~Rodar Alembic migrations~~
4. ~~Testar RTSP manualmente no Orange Pi~~
5. ~~Criar serviço persistente (systemd)~~
6. ~~Validar: captura → save → delivery → central receive~~

### Fase 2 — Resiliência (próximo)
7. Validar reboot automático
8. Validar perda de rede → reconexão
9. Validar perda da câmera → retry
10. Testar delivery_queue sob carga

### Fase 3 — Settings Global + MQTT + Sensores (APROVADO — em andamento)
**Plano completo**: `.agent/docs/plan-settings-mqtt.md`

11. ~~**SystemSettings ORM + migration 008** — tabela key-value para configurações globais~~ ✅ `19df42e`
12. ~~**global_settings.py** — get_setting(), set_setting(), seed defaults, cache, getters tipados~~ ✅ `4a9dbe2` (29 testes, total 242)
13. ~~**Dashboard settings completo** — todas seções (Geral, Captura, Câmera, Delivery, MQTT, Processamento)~~ ✅ `7a82a79` (grava no SystemSettings, sem restart)
14. ~~**device_config.py** — fallback device.connection_config → SystemSettings → .env~~ ✅ `a27f8a5`
15. ~~**Atualizar CaptureWorker** — usar resolve_device_config()~~ ✅ `a27f8a5` (273 testes, total; deploy validado no Orange Pi)
16. ~~**SensorReading ORM + migration 009** — tabela para dados de sensores~~ ✅ `fa87098` (6 testes, total 279)
17. ~~**Mosquitto install** — deploy/setup-mqtt.sh~~ ✅ `fcef430` (+ .gitattributes LF); instalado no Pi 16/08/26, usuário `vision`, senha em SystemSettings
18. ~~**MQTT client + sensor_handler** — paho-mqtt, subscribe geofissura/+/sensors~~ ✅ `507e762` (34 testes, total 313; aguardando sync do fork p/ deploy)
19. ~~**Dashboard sensores** — página com leituras em tempo real~~ ✅ `bef71ff` (16 testes, total 329)
20. ~~**Testes** — API settings + reconnect MQTT~~ ✅ `b105ddc` (345 testes no total)

### Fase 3 — CONCLUÍDA ✅ (100% em produção no Pi: Mosquitto instalado/configurado, MQTT conectado, E2E sensor validado em 16/08/26; script corrigido em `b0c2ca6`; acesso SSH externo via `94550ac37bb5.sn.mynetname.net`)

### 13. Captura agendada por horários do dia (commit `e4c7877`, 24/08/26)
- **src/camera/schedule.py**: `parse_schedule()` + `should_capture()` com catch-up (slot vencido captura 1x pelo mais recente) e timezone da setting (`America/Sao_Paulo` default)
- **Nova setting** `capture_schedule` (default `07:00,12:00,23:00`); vazia = modo intervalo antigo
- **_auto_capture_loop**: escolhe agenda vs intervalo, worker em `asyncio.to_thread` (não bloqueia event loop), sleep 30s
- **settings.html**: campo Agenda diária
- **Testes**: test_camera_schedule.py (17), total **362 passando**, ruff clean
- **Deploy validado no Pi em 24/08/26** ✅ (via git bundle; ver nota abaixo)

## ⚠️ GitHub SSH pela porta 443 no Orange Pi (descoberto 24/08/26)

A rede do Pi **intercepta SSH na porta 22** para github.com — host keys apresentados NÃO batem com os oficiais (`uNiVzt...` RSA / `+DiY3wv...` Ed25519, conferidos via api.github.com/meta por TLS). DNS resolve para IP legítimo do GitHub (4.228.31.150), então é proxy transparente do provedor/router, não MITM direcionado.

**Fix aplicado** em `~/.ssh/config` do Pi:
```
Host github.com
    HostName ssh.github.com
    Port 443
    User git
```
Via 443 os fingerprints batem 100%. **Nunca reverter para porta 22.**

**Fork pendente de sync**: local pusha em `devtiagoabreu/*` (fork); o Pi puxa de `devgeofissura/*` (org). Sem permissão de push na org — sincronizar pelo botão "Sync fork" no GitHub antes do próximo deploy git pull. Deploy do `e4c7877` foi feito via `git bundle` + scp + fetch/merge ff-only.

### Fase 4 — Visão computacional (em andamento)
- [Documento completo](.agent/docs/vision-platform-processing-architecture.md)
21. Criar migrations: `processing_results`, `tracking_sessions`, `zone_configs` ✅
22. Implementar `VisionPipeline` + módulos de detecção ✅
23. Treinar modelos: FissureDetector (Crack-Seg), PPEDetector (SH17), PlateDetector (fast-alpr)
24. ~~Deploy ONNX Runtime no Orange Pi~~ ✅ (commit `83f7218`, ort 1.29.0 no venv do Pi; modelo via scp, `models/` gitignored)
25. ~~Benchmark FPS no Orange Pi~~ ✅ (~964 ms/frame ≈ 1 FPS @1080p; PPE = 2 passes ONNX ~1.3s; adequado p/ captura agendada)
26. ~~Testar pipeline completo: captura → processamento → fila → central~~ ✅ (25/08/26, E2E validado no Pi)

### 15. Central co-localizada no Pi + pipeline E2E completo (25/08/26)
- **vision-platform-central instalado no Pi**: clone do fork `devtiagoabreu/vision-platform-central` em `~/dev/vision-platform-central`, venv py3.13, DB `vision_central` (role superuser `geofissura` via peer auth; role `vision` não tem CREATEDB), migrations 001+002 aplicadas
- **Serviço systemd `vision-platform-central.service`** (porta 8081, User=geofissura) — unit versionado em `deploy/unit/` do repo central; sudoers só libera systemctl/journalctl sem senha
- **Tokens**: local valida incoming com `LOCAL_API_TOKEN`; central valida delivery com `CENTRAL_API_TOKEN` — local `.env` agora aponta `CENTRAL_API_BASE_URL=http://localhost:8081`
- **Bug de design corrigido (commit `8305ca8`)**: observações nasciam `processing_status="none"` e o loop só processa `"pending"` — nada fazia a transição. Fix: capture_worker seta `"pending"` quando settings `processing_enabled=true` + `processing_auto_on_capture=true` (3 testes novos, total **379**)
- **Fix central (`331716f`)**: psutil adicionado ao pyproject (faltava como dependência)
- **E2E validado no Pi**: captura 1920×1080 → auto-processamento completed (fissure classical-cv conf 1.0) → delivery delivered:1 → central received → collector ack. Obs antigas (15) drenadas na subida da central
- **Deploy via git bundle** novamente (fork pendente de sync: local `8305ca8`, central `331716f`)
- **Quirk descoberto**: heredoc do PowerShell manda CRLF pelo stdin ssh — sanitizar com `tr -d '\r' | bash`; `.env` com `(` no valor não pode ser `source`ado pelo bash

### 14. Backend ONNX Runtime para visão (commit `83f7218`, 24/08/26)
- **src/vision/onnx_backend.py**: `OnnxYoloDetector` — letterbox 640/pad 114, ORT CPUExecutionProvider, decode `(1,84,8400)`→transpose automático, NMS via cv2.dnn.NMSBoxes, mapeamento inverso de coords, session lazy + cache
- **Fallback chain nos detectores** (`_load_model`): ultralytics YOLO → OnnxYoloDetector → clássico (fissure/fabric); person/counter/ppe usam COCO `models/yolo11n.onnx`
- **Export local**: torch 2.13.0+cpu + ultralytics 8.4.127 instalados no Windows; `yolo11n.pt` exportado opset 17 imgsz 640 simplify → `models/yolo11n.onnx` (10.2 MB)
- **Validação**: bus.jpg (Ultralytics) detecta **4 pessoas** conf 0.90/0.85/0.83/0.40 via backend ONNX próprio
- **Testes**: tests/test_onnx_backend.py (14) — letterbox math, transpose layouts, NMS conf/class/suppress, integração com modelo real (skip se ausente); total **376 passando**, ruff clean
- **Deploy no Pi**: onnxruntime 1.29.0 no venv, modelo scp'd, serviço reiniciado e saudável; pipeline E2E validado por task_type (ppe=ONNX×2, structural=ONNX, fissure=clássico)
- **Limitações conhecidas**: ObjectCounter sem tracking IDs no modo ONNX (contagem per-frame); PPEDetector com COCO não tem classes PPE reais (aguarda item 23); fissure usa fallback clássico até modelo crack treinado

### 16. Módulo de treinamento de fissuras — dashboard web (commit `3a7559f`, 26/08/26)
- **Spec completa**: `.agent/docs/crack-monitoring-module.md` (2052 linhas) — etiqueta física com 6 marcadores (L1-L3, R1-R3), círculo grande, linhas AB/CD, tarja azul
- **src/vision/crack_label_processor.py** (534 linhas): `CrackLabelProcessor` — detecção de cantos (Harris), marcadores (contornos coloridos), círculo (Hough), linhas (HoughP), interseção, distâncias, ângulos, overlay verde com cv2
- **ORM models**: `CrackInstallation` + `CrackReference` em `src/storage/models.py`
- **Migration 010_crack_installations**: tabelas `crack_installations` e `crack_references` (JSON fields para geometria)
- **Dashboard routes** (6 endpoints):
  - `GET /dashboard/crack` — treinamento com streamer ao vivo
  - `POST /dashboard/crack/capture` — captura via CaptureWorker (retorna JSON)
  - `POST /dashboard/crack/process` — processamento geométrico (retorna overlay base64)
  - `POST /dashboard/crack/reference` — salva referência no DB
  - `GET /dashboard/crack/installations` — lista de instalações
  - `POST /dashboard/crack/installations` — cria instalação (HTMX)
  - `DELETE /dashboard/crack/installations/{id}` — exclui (HTMX)
- **Templates**: `crack_training.html` (streamer + overlay + save ref), `crack_installations.html` (CRUD com HTMX)
- **Sidebar**: link "Fissura" adicionado em `base_local.html`
- **384 testes passando**, ruff clean

### 17. Seletor de visão por slot + fluxo de treinamento de tecido (commit `e87e627`, 28/08/26)
- **`/api/v1/stream/{camera_id}/vision`** (routes.py): stream MJPEG que roda qualquer `task_type` de `LIVE_TASK_TYPES = ["person_tracking", "fabric_quality", "fissure", "ppe", "plate"]`; cada slot/câmera escolhe sua própria detecção. `/tracked` mantido como alias backward-compat para `person_tracking`. Token via `?token=` ou `X-Api-Token` (401), task_type inválido → 400.
- **`monitoring_multi.html`**: seletor "Visão" por slot que troca o stream `/vision?task_type=...`; label de contagem dinâmico por tipo (pessoas/defeitos/fissuras/ocorrências/placas).
- **Fluxo de treinamento/anotação de tecido**:
  - **ORM `FabricAnnotation`** + **migration `012_fabric_annotations`** (tabela `fabric_annotations`: annotation_id, observation_id, camera_id, defect_type, severity, bbox JSON, confidence, source, is_active).
  - **`overlay.py`** (`draw_detection_results`) — overlay genérico de boxes tipados usado pelo stream ao vivo e pelo fabric detect.
  - **Dashboard `/dashboard/fabric`**: página com streamer, capture, detect (overlay base64), form de anotação e lista (HTMX).
- **Fix status code (dashboard routes)**: `crack/process`, `crack/reference`, `fabric/capture`, `fabric/detect` retornavam tuplas `(dict, int)` SEM anotação de retorno — o FastAPI serializava a tupla como body (lista) com status 200, e 400/401/404/500 nunca eram aplicados. Corrigido para `JSONResponse(status_code=...)` explícito (bug latente pré-existente nos crack routes).
- **Testes**: `test_overlay.py` (16), `test_fabric_training.py` (15), `test_vision_stream.py` (7). Total **491 passando**, ruff clean. Deploy de bundle validado no Pi em 28/08/26 (migration 012 aplicada, `/dashboard/fabric` 200).

### 18. Métricas de inspeção de tecido — 4-Point System (commit `6a6becd`, 28/08/26)
- **`src/vision/fabric_metrics.py`** (novo módulo, 210 linhas):
  - **`FabricCalibrator`** — calibração px↔cm a partir da largura do tecido (selvedge a selvedge); `calibrated` quando `fabric_width_cm>0` e `fabric_width_px>0`; `px_per_cm`, `px_to_cm`, `area_px_to_cm2`. Sem calibração = fallback em pixels.
  - **`score_defect(defect_type, length_mm)`** — **Sistema de 4 Pontos (ASTM D5430)**: 1pt ≤75mm, 2pt 75–150mm, 3pt 150–230mm, 4pt >230mm; **`hole`/`tear` sempre 4pt** (máx 4pt/defeito). `MAX_POINTS_PER_DEFECT=4.0`, `POINT_THRESHOLDS_MM=(75,150,230)`.
  - **`measure_defects(detections, calibrator, frame_width_px)`** → `list[DefectMeasurement]` (defect_type, confidence, bbox_px, length_cm, width_cm, area_cm2, points, severity).
  - **`points_per_100m2(total_points, inspected_meters, fabric_width_cm)`** — fórmula ASTM `(pts×100000)/(metros×largura_mm)`; 0.0 em inputs inválidos.
  - **`RollMeterageEstimator`** — metragem estimada por `feed_rate_m_min` (m/min × elapsed) com fallback `meter_per_frame; `advance`/`estimate_meters`/`reset`.
- **`FabricDefectDetector`** (`fabric_defect_detector.py`):
  - Classes trocadas para o modelo open-source **`mashaalzulfikar/Edge-Inference-Textile-Anomaly-Localisation-System`** (97% mAP@0.5): `stain (0)`, `abrasion (1)`, `tear (2)`, `hole (3)` — substituiu `hole/stain/line/knot`.
  - Fallback clássico: `line`→`tear` (aspect > 8), `hole`, `stain`.
  - Novo **`_attach_measurements(results, frame)`** — anexa `length_cm`/`width_cm`/`area_cm2`/`points` (via `FabricCalibrator` + `measure_defects`) ao `result_data` de cada detecção; try/except silencioso; `detect()` chama ao final.
- **`src/config/global_settings.py`** — 4 novas settings: `fabric_width_cm` (default `150`), `fabric_feed_rate_m_min` (default `20`), `fabric_pass_meters` (default `100`), `fabric_point_threshold` (default `24`).
- **`settings.html`** — nova seção "🧵 Inspeção de Tecido" (largura, velocidade, lote, limite ASTM).
- **`/dashboard/fabric/detect`** — agora retorna métricas completas: `detections` (com length_cm/width_cm/area_cm2/points), `total_points`, `points_per_100m2`, `threshold`, `pass_meters`, **`accepted`** (pts_per_100 ≤ threshold → veredito), `calibrated`, `fabric_width_cm`. `SETTING_FORM_KEYS` inclui as 4 novas chaves.
- **Testes**: `test_fabric_metrics.py` (25) + integração `test_fabric_training.py` (16, inclui veredito accepted e severidade hole=high). Total **517 passando**, ruff clean.
- ✅ **Deploy no Pi CONCLUÍDO (28/08/26)**: commit `6a6becd` pusheado no fork `devtiagoabreu` (origin). Deploy via git bundle em `deploy-branch` (`e87e627c → 6a6becda`), serviço `vision-local` active, health ok, `fabric_metrics` validado.
- ⚠️ **Acesso SSH externo ao Pi**: usar **porta 22** com o hostname `94550ac37bb5.sn.mynetname.net` — `ssh geofissura@94550ac37bb5.sn.mynetname.net` (porta 443 deu timeout). A máquina local em rede `192.168.15.x` NÃO tem rota para a LAN `192.168.0.x` do Pi; usar SEMPRE o hostname externo.



### vision-platform-local
- ~~Conectar `capture_worker.py` ao banco de dados~~ ✅
- ~~Implementar fila `delivery_queue` com retry~~ ✅
- ~~Rodar migrations com Alembic~~ ✅
- ~~Configurar `.env` com credenciais reais da câmera~~ ✅ Orange Pi
- ~~Testar RTSP contra a câmera Intelbras física~~ ✅ Orange Pi
- ~~Configurar systemd service~~ ✅ Orange Pi
- ~~SystemSettings ORM + global_settings~~ ✅ commits `19df42e`, `4a9dbe2`
- ~~Dashboard settings completo~~ ✅ commit `7a82a79`
- ~~device_config.py fallback + CaptureWorker~~ ✅ commit `a27f8a5`
- **MQTT client + Mosquitto** ← Fase 3 (próximo)
- **SensorReading ORM** ← Fase 3

### vision-platform-central
- ~~Implementar polling periódico do local~~ ✅
- ~~Implementar endpoints de observações com query real~~ ✅
- ~~Rodar migrations com Alembic~~ ✅
- **Configurar `.env` com URL do local** ← servidor central
- **Configurar systemd service** ← servidor central

### geofissura
- **Reservar namespace `/api/v1/vision`** para eventos futuros
- **Não alterar fluxo principal** de sensores/alertas

## Checklist de deploy (Orange Pi)

### vision-platform-local
```bash
# 1. Clonar
cd /opt
git clone git@github.com:devtiagoabreu/vision-platform-local.git
cd vision-platform-local

# 2. Dependências
python3 -m venv venv
source venv/bin/activate
pip install -e ".[dev]"

# 3. Configurar
cp .env.example .env
# Editar .env com:
#   LOCAL_ID=LOCAL-001
#   CAMERA_RTSP_URL=rtsp://admin:senha@192.168.x.x:554/stream1
#   CENTRAL_API_BASE_URL=http://IP_CENTRAL:8081
#   CENTRAL_API_TOKEN=token-definido

# 4. Banco de dados
alembic upgrade head

# 5. Testar
pytest
uvicorn src.main:app --host 0.0.0.0 --port 8080

# 6. Serviço (production)
sudo cp deploy/vision-local.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vision-local
```

### vision-platform-central
```bash
# 1. Clonar
cd /opt
git clone git@github.com:devtiagoabreu/vision-platform-central.git
cd vision-platform-central

# 2. Dependências
python3 -m venv venv
source venv/bin/activate
pip install -e ".[dev]"

# 3. Configurar
cp .env.example .env
# Editar .env com:
#   CENTRAL_ID=CENTRAL-001
#   LOCAL_API_BASE_URL=http://IP_ORANGE_PI:8080
#   LOCAL_API_TOKEN=token-definido

# 4. Banco de dados
alembic upgrade head

# 5. Testar
pytest
uvicorn src.main:app --host 0.0.0.0 --port 8081

# 6. Serviço (production)
sudo cp deploy/central.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vision-central
```

## Arquitetura de referência

- Documento principal: `.agent/docs/vision_platform_integrada.md`
- Roadmap: `.agent/docs/vision-platform-roadmap.md`
- Seção 16 = MVP briefing detalhado com requisitos, API, validação, testes de aceite

## Infraestrutura local — acesso remoto ao MQTT (29/11/2026)

- Cliente MQTT próprio em `E:\dev\mqtt-web` (`127.0.0.1:8080`), MQTT.js local e
  proxy WebSocket `/mqtt` → Mosquitto `127.0.0.1:9001`.
- `cloudflared` 2026.11.2 em `C:\Program Files (x86)\cloudflared\cloudflared.exe`.
  **Quick tunnel encerrado**; túnel nomeado `geofissura-local` ativo com 4
  conexões. URL pública: **`https://mqtt.geofissura.com.br`** (protegida por
  Cloudflare Access — One-time PIN para `geofissuramto@gmail.com`).
- **Domínio correto: `geofissura.com.br`** — site permanece na Vercel, mas a
  autoridade DNS agora é a **Cloudflare** (Full Setup, plano Free). NS
  `coby.ns.cloudflare.com` / `gail.ns.cloudflare.com` já delegados no
  registro.br; zona `active`, `DS_COUNT=0`, site `200`. Partial Setup foi
  descartado (exige Business/Enterprise). CNAME definitivo:
  `mqtt → e77b96a5-0dc3-4f5e-bb32-4c3e9799f307.cfargotunnel.com`.
- Túnel: UUID `e77b96a5-0dc3-4f5e-bb32-4c3e9799f307`; ingress exclusivo
  `mqtt.geofissura.com.br → http://127.0.0.1:8080` + catch-all `404`.
- Scripts em `E:\dev\mqtt-web\`: `setup-cloudflare-tunnel.ps1` (idempotente),
  `start-cloudflared.ps1` (usa `tunnel run`, não `run <nome>`),
  `start-mosquitto.ps1`, `validate-tunnel.ps1` (E2E sem Access, restaura estado)
  e `test-tunnel.js`.
- MCP `cloudflare-api` conectado via OAuth (`https://mcp.cloudflare.com/mcp`).
  Zona `58f3a87f5e842756ad1c902354fad2ca`; app Access `GeoFissura MQTT`
  (`19c5c627-d795-4663-9517-c56e1f1f0c6e`) e política
  `GeoFissura MQTT Operators` (`4ad197a2-1e07-49ce-9133-4639b565e464`)
  criados via MCP. `cert.pem` gerado por `cloudflared tunnel login`.
- **Validação E2E em 29/11/2026:** `CONECTADO` + `MENSAGEM test/tunnel = ok`
  por `wss`, com usuário temporário removido ao final. Access redireciona
  clientes sem cookie (inclusive `/mqtt`).
- **Nunca expor** `:28894` (OpenCode), `:5050` (pgAdmin) ou `:5432` (Postgres).
- Documentação: `.agent/docs/infraestrutura-local.md`,
  `mqtt-cliente-web.md`, `cloudflare-tunnel.md`, `runbook-infraestrutura.md`.

## Fluxo Git → Vercel (29/11/2026)

- **Repositório principal: `devgeofissura/geofissura` (fork)** — é nele que
  commitamos e fazemos push (`origin`, branch `main`); a Vercel deploia daqui.
- `devtiagoabreu/geofissura` é apenas a origem histórica/referência. Em
  29/11/2026 fork e original estavam idênticos em `b1e46ab` (28/08); a partir
  do primeiro push o fork fica à frente — isso é normal, sem "Sync fork".
- Regra: nunca commitar segredos; nunca pushar no `devtiagoabreu` no fluxo
  normal; nunca `--force` na `main`. Ver
  `.agent/docs/workflow-git-vercel.md`.

## Multi-tenant — ADMIN proprietário (29/11/2026)

- Cadastro público em `/register` cria a **empresa (cliente)** e o email/senha
  usados viram `ADMIN` dela (`clientes.owner_user_id = usuario.id`).
- Papéis: `SUPER` (tudo), `ADMIN` (cliente principal + filiais que cadastrou),
  `USER` (gestor/engenheiro), `VIEWER` (leitura). Sem novos roles.
- `areareversa@gmail.com` = usuário 10, `ADMIN` do cliente matriz
  `Área Reversa` (`id=4`, slug `area-reversa`); senha já definida e conferida.
- Migration `0014_client_owner.sql` aplicada no Neon; a Vercel não aplica
  migrations. Não usar `scripts/migrate.js` em produção (reexecuta `0008`).
- Escopo centralizado em `src/lib/cliente.ts`; `session.user.id` vem de
  `token.sub` e é essencial para o ADMIN enxergar/criar suas filiais.
- Depois de trocar role no banco, o usuário precisa fazer login novamente.
- Validação E2E local: 24/24 checagens, dados temporários removidos.
  Documentação: `.agent/docs/multi-tenant-admin.md`.

## Comandos úteis

```bash
# geofissura
cd D:\Tiago\dev\geofissura
npm run dev

# vision-platform-local
cd D:\Tiago\dev\vision-platform-local
pip install -e ".[dev]"
ruff check src/ tests/
pytest
uvicorn src.main:app --reload --port 8080

# vision-platform-central
cd D:\Tiago\dev\vision-platform-central
pip install -e ".[dev]"
ruff check src/ tests/
pytest
uvicorn src.main:app --reload --port 8081
```
