-- Suporte a múltiplas categorias (categorias adicionais) nos itens de estoque
-- Permite que um item (ex.: Sapato Social, Coturno, Botina) pertença à categoria principal (ex.: Uniforme Serviços)
-- e simultaneamente a Calçados e/ou EPI.

CREATE TABLE IF NOT EXISTS stock_item_additional_categories (
    stock_item_id UUID NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    PRIMARY KEY (stock_item_id, category)
);

CREATE INDEX IF NOT EXISTS idx_stock_item_add_cat_category
    ON stock_item_additional_categories (category);

-- Backfill automático 1: associar itens de calçado à categoria CALCADOS
INSERT INTO stock_item_additional_categories (stock_item_id, category)
SELECT id, 'CALCADOS'
FROM stock_items
WHERE category <> 'CALCADOS'
  AND (
      UPPER(COALESCE(name, '')) LIKE '%SAPATO%'
      OR UPPER(COALESCE(name, '')) LIKE '%BOTA%'
      OR UPPER(COALESCE(name, '')) LIKE '%BOTINA%'
      OR UPPER(COALESCE(name, '')) LIKE '%COTURNO%'
      OR UPPER(COALESCE(name, '')) LIKE '%TENIS%'
      OR UPPER(COALESCE(name, '')) LIKE '%TÊNIS%'
      OR UPPER(COALESCE(name, '')) LIKE '%CALCAD%'
      OR UPPER(COALESCE(name, '')) LIKE '%CALÇAD%'
      OR UPPER(COALESCE(name, '')) LIKE '%SANDALIA%'
      OR UPPER(COALESCE(name, '')) LIKE '%SANDÁLIA%'
      OR UPPER(COALESCE(name, '')) LIKE '%CHINELO%'
      OR UPPER(COALESCE(name, '')) LIKE '%MOCASSIM%'
      OR UPPER(COALESCE(name, '')) LIKE '%SCARPIN%'
      OR UPPER(COALESCE(name, '')) LIKE '%GALOCHA%'
  )
ON CONFLICT DO NOTHING;

-- Backfill automático 2: associar itens de EPI (Exige CA, CA preenchido ou classificação NR-6 por nome) à categoria EPI
INSERT INTO stock_item_additional_categories (stock_item_id, category)
SELECT id, 'EPI'
FROM stock_items
WHERE category <> 'EPI'
  AND (
      COALESCE(requires_ca, FALSE) = TRUE
      OR (ca_number IS NOT NULL AND TRIM(ca_number) <> '')
      OR UPPER(COALESCE(name, '')) LIKE '%COLETE BALIST%'
      OR UPPER(COALESCE(name, '')) LIKE '%COLETE BALÍST%'
      OR UPPER(COALESCE(name, '')) LIKE '%CALCAD%'
      OR UPPER(COALESCE(name, '')) LIKE '%CALÇAD%'
      OR UPPER(COALESCE(name, '')) LIKE '%SAPATO%'
      OR UPPER(COALESCE(name, '')) LIKE '%BOTA%'
      OR UPPER(COALESCE(name, '')) LIKE '%BOTINA%'
      OR UPPER(COALESCE(name, '')) LIKE '%COTURNO%'
      OR UPPER(COALESCE(name, '')) LIKE '%CAPA DE CHUVA%'
      OR UPPER(COALESCE(name, '')) LIKE '%OCULOS%'
      OR UPPER(COALESCE(name, '')) LIKE '%ÓCULOS%'
      OR UPPER(COALESCE(name, '')) LIKE '%PROTETOR AURICULAR%'
      OR UPPER(COALESCE(name, '')) LIKE '%ABAFADOR%'
      OR UPPER(COALESCE(name, '')) LIKE '%CAPACETE%'
      OR UPPER(COALESCE(name, '')) LIKE '%LUVA%'
      OR UPPER(COALESCE(name, '')) LIKE '%MASCARA%'
      OR UPPER(COALESCE(name, '')) LIKE '%MÁSCARA%'
      OR UPPER(COALESCE(name, '')) LIKE '%RESPIRADOR%'
      OR UPPER(COALESCE(name, '')) LIKE '%CINTO DE SEGURAN%'
      OR UPPER(COALESCE(name, '')) LIKE '%TALABARTE%'
      OR UPPER(COALESCE(name, '')) LIKE '%PERNEIRA%'
      OR UPPER(COALESCE(name, '')) LIKE '%AVENTAL%'
      OR UPPER(COALESCE(name, '')) LIKE '%PROTETOR FACIAL%'
      OR UPPER(COALESCE(name, '')) LIKE '%PROTETOR SOLAR%'
  )
ON CONFLICT DO NOTHING;
