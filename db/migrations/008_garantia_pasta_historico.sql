-- 1) Número da pasta física também no cadastro do cliente.
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS numero_pasta VARCHAR(30);

-- 2) Garantia do contrato de locação (fiador, caução, seguro-fiança...).
ALTER TABLE locacoes ADD COLUMN IF NOT EXISTS garantia_tipo  VARCHAR(30);
ALTER TABLE locacoes ADD COLUMN IF NOT EXISTS garantia_valor NUMERIC(12,2);
ALTER TABLE locacoes ADD COLUMN IF NOT EXISTS fiador_id      INTEGER REFERENCES clientes(id) ON DELETE SET NULL;
ALTER TABLE locacoes ADD COLUMN IF NOT EXISTS garantia_obs   TEXT;
DO $$ BEGIN
  ALTER TABLE locacoes ADD CONSTRAINT locacoes_garantia_tipo_ck
    CHECK (garantia_tipo IS NULL OR garantia_tipo IN ('fiador','caucao','seguro_fianca','titulo_capitalizacao','sem_garantia'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS locacoes_fiador_idx ON locacoes (fiador_id);

-- 3) Histórico de alterações: quem mudou o quê e quando.
-- Campos sensíveis (CPF, RG, nascimento) registram só que mudaram, sem guardar o valor.
CREATE TABLE IF NOT EXISTS historico_alteracoes (
  id          BIGSERIAL PRIMARY KEY,
  entidade    VARCHAR(20) NOT NULL CHECK (entidade IN ('contrato','cliente')),
  entidade_id INTEGER NOT NULL,
  acao        VARCHAR(20) NOT NULL CHECK (acao IN ('criou','alterou','excluiu')),
  usuario     VARCHAR(100) NOT NULL,
  campo       VARCHAR(60),
  antes       TEXT,
  depois      TEXT,
  em          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS historico_entidade_idx ON historico_alteracoes (entidade, entidade_id, em DESC);
