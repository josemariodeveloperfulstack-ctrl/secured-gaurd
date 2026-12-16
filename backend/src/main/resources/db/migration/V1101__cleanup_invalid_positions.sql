-- Remove registros órfãos que não são cargos reais (nomes de pessoas, cor/raça e estado civil)
-- criados acidentalmente na tabela positions por importações antigas com colunas deslocadas.
-- Só remove registros sem nenhum vínculo em employees, work_posts, work_post_positions ou position_risks.

DELETE FROM positions p
WHERE (
    UPPER(TRIM(p.name)) IN (
        'BRANCA', 'PRETA', 'PARDA', 'AMARELA', 'INDIGENA',
        'SOLTEIRO', 'SOLTEIRA', 'CASADO', 'CASADA', 'DIVORCIADO', 'DIVORCIADA', 'VIUVO', 'VIUVA',
        'BELONICE MARIA DE JESUS',
        'BENEDITA FERREIRA CARDOSO',
        'CARLOTA GOMES PEREIRA',
        'CONCEICAO LEANDRO ROQUE',
        'ENEDINA GERALDA DE JESUS',
        'GENEROSA FERREIRA DA CRUZ',
        'IVA DA CRUZ DE JESUS',
        'JECI SILVA MORAIS',
        'MARCIANA REIS MENDONCA',
        'MARIA DE FATIMA FERREIRA DE SOUZA',
        'MARIA DE LOURDES FERREIRA GOMES',
        'MARIA DO ROSARIO DA SILVA',
        'MARIA JOSE DE JESUS SOARES',
        'MARIA TEREZINHA DUARTE DOS SANTOS',
        'MARLY ARAUJO DE OLIVEIRA',
        'ROSA AMELIA FREITAS MENDES',
        'SERAFINA ROCHA GUIMARAES',
        'WILMA RICARDINA DE OLIVEIRA LEMOS'
    )
    OR EXISTS (
        SELECT 1 FROM employees e
        WHERE UPPER(TRIM(e.name)) = UPPER(TRIM(p.name))
    )
)
AND NOT EXISTS (SELECT 1 FROM employees e WHERE e.position_id = p.id)
AND NOT EXISTS (SELECT 1 FROM work_posts wp WHERE wp.primary_position_id = p.id)
AND NOT EXISTS (SELECT 1 FROM work_post_positions wpp WHERE wpp.position_id = p.id)
AND NOT EXISTS (SELECT 1 FROM position_risks pr WHERE pr.position_id = p.id);
