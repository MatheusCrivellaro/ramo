-- FKs de analytics (F-013). PostgreSQL; H2 roda em MODE=PostgreSQL.
-- Integridade referencial em view_event/click_event: apagar um link/página passa a
-- limpar os eventos correspondentes (ON DELETE CASCADE) em vez de deixar órfãos.
-- Um ALTER por statement (mesmo padrão do V2; H2 não aceita múltiplos ADD por vírgula).

-- Passo 1 — remover órfãos preexistentes; senão o ADD CONSTRAINT falha ao validar as linhas.
-- page.id / link.id são PK (nunca nulos), então NOT IN é seguro.
DELETE FROM click_event WHERE link_id NOT IN (SELECT id FROM link);
DELETE FROM click_event WHERE page_id NOT IN (SELECT id FROM page);
DELETE FROM view_event  WHERE page_id NOT IN (SELECT id FROM page);

-- Passo 2 — adicionar as FKs com cascade.
ALTER TABLE click_event ADD CONSTRAINT fk_click_link FOREIGN KEY (link_id) REFERENCES link (id) ON DELETE CASCADE;
ALTER TABLE click_event ADD CONSTRAINT fk_click_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE;
ALTER TABLE view_event  ADD CONSTRAINT fk_view_page  FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE;
