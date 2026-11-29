-- Cria as tabelas do modulo de visao computacional.
-- Schema de referencia: src/lib/db/schema/vision.ts
-- Idempotente: scripts/migrate.js executa todos os arquivos a cada rodada.

CREATE TABLE IF NOT EXISTS vision_devices (
  id                  SERIAL PRIMARY KEY,
  device_id           VARCHAR(64) NOT NULL UNIQUE,
  local_id            VARCHAR(64) NOT NULL,
  name                VARCHAR(128) NOT NULL,
  device_type         VARCHAR(32) NOT NULL DEFAULT 'camera',
  task_type           VARCHAR(32) NOT NULL DEFAULT 'fissure',
  connection_type     VARCHAR(32) NOT NULL DEFAULT 'rtsp',
  connection_config   JSONB NOT NULL DEFAULT '{}',
  capture_interval_ms INTEGER NOT NULL DEFAULT 60000,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at        TIMESTAMP,
  created_at          TIMESTAMP DEFAULT NOW(),
  updated_at          TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vision_observations (
  id                SERIAL PRIMARY KEY,
  observation_id    VARCHAR(128) NOT NULL UNIQUE,
  device_id         VARCHAR(64) NOT NULL,
  local_id          VARCHAR(64) NOT NULL,
  task_type         VARCHAR(32) NOT NULL DEFAULT 'fissure',
  captured_at       TIMESTAMP NOT NULL,
  file_path         TEXT,
  sha256            VARCHAR(64),
  width             INTEGER,
  height            INTEGER,
  quality_score     REAL,
  quality_issues    TEXT,
  algorithm_version VARCHAR(32),
  status            VARCHAR(32) NOT NULL DEFAULT 'received',
  metadata          JSONB NOT NULL DEFAULT '{}',
  created_at        TIMESTAMP DEFAULT NOW(),
  processed_at      TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vision_devices_local
  ON vision_devices(local_id);
CREATE INDEX IF NOT EXISTS idx_vision_observations_device
  ON vision_observations(device_id);
CREATE INDEX IF NOT EXISTS idx_vision_observations_captured
  ON vision_observations(captured_at DESC);
