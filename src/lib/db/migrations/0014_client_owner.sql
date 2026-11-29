-- Hierarquia leve: um cliente pode ser "dono" de outros clientes.
-- ADMIN com owner_user_id = seu id gerencia os clientes que cadastrou.
-- SUPER continua vendo e gerenciando todos os clientes.
ALTER TABLE clientes
  ADD COLUMN IF NOT EXISTS owner_user_id integer
  REFERENCES usuarios(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_clientes_owner_user_id
  ON clientes(owner_user_id);
