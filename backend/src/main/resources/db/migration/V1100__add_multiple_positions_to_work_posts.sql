-- Um setor de trabalho (posto) pode ter varios cargos.
-- O primeiro (position_order = 0) e o cargo principal, espelhado em
-- work_posts.primary_position_id para manter compatibilidade.

CREATE TABLE IF NOT EXISTS work_post_positions (
    work_post_id UUID NOT NULL,
    position_id UUID NOT NULL,
    position_order INT NOT NULL DEFAULT 0,
    PRIMARY KEY (work_post_id, position_order),
    CONSTRAINT fk_work_post_positions_work_post
        FOREIGN KEY (work_post_id) REFERENCES work_posts(id) ON DELETE CASCADE,
    CONSTRAINT fk_work_post_positions_position
        FOREIGN KEY (position_id) REFERENCES positions(id)
);

CREATE INDEX IF NOT EXISTS idx_work_post_positions_position_id
    ON work_post_positions(position_id);

-- Backfill: todo posto que ja tem cargo principal passa a tê-lo tambem na lista
INSERT INTO work_post_positions (work_post_id, position_id, position_order)
SELECT wp.id, wp.primary_position_id, 0
FROM work_posts wp
WHERE wp.primary_position_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM work_post_positions wpp
      WHERE wpp.work_post_id = wp.id
        AND wpp.position_id = wp.primary_position_id
  );
