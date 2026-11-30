-- Vínculo manual entre proprietário e inquilino, sem precisar de contrato.
-- O imóvel é opcional (o inquilino pode ser ligado ao proprietário em geral ou a um imóvel específico).
CREATE TABLE IF NOT EXISTS vinculos_clientes (
  id              SERIAL PRIMARY KEY,
  proprietario_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  inquilino_id    INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  imovel_id       INTEGER REFERENCES imoveis(id) ON DELETE SET NULL,
  observacao      VARCHAR(500),
  criado_por      VARCHAR(100),
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT vinculos_clientes_distintos_ck CHECK (proprietario_id <> inquilino_id)
);

-- Mesma pessoa não é ligada duas vezes ao mesmo proprietário (e imóvel).
CREATE UNIQUE INDEX IF NOT EXISTS vinculos_clientes_uk
  ON vinculos_clientes (proprietario_id, inquilino_id, coalesce(imovel_id, 0));
CREATE INDEX IF NOT EXISTS vinculos_clientes_inquilino_idx ON vinculos_clientes (inquilino_id);
