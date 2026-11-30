-- Deduplicacao de leituras MQTT por evento_id.
-- Aplicar manualmente no Neon: a Vercel nao executa migrations.
CREATE UNIQUE INDEX IF NOT EXISTS leituras_evento_unico
  ON leituras (sensor_id, (metadata->>'evento_id'))
  WHERE metadata->>'evento_id' IS NOT NULL;
