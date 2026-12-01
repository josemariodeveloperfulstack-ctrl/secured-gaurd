-- Adiciona suporte a exclusão lógica (soft delete) em employees
-- Preserva histórico de movimentações no banco e oculta o funcionário em todos os módulos

ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted_by UUID;

CREATE INDEX IF NOT EXISTS idx_employees_not_deleted ON employees (deleted) WHERE deleted = FALSE;
