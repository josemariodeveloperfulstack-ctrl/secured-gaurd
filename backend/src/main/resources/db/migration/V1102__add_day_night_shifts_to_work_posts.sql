-- Adiciona horários opcionais de turno Diurno e Noturno na tabela work_posts
ALTER TABLE work_posts
    ADD COLUMN IF NOT EXISTS day_shift_start TIME,
    ADD COLUMN IF NOT EXISTS day_shift_end TIME,
    ADD COLUMN IF NOT EXISTS night_shift_start TIME,
    ADD COLUMN IF NOT EXISTS night_shift_end TIME;
