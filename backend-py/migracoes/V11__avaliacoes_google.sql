-- V11__avaliacoes_google.sql
-- Avaliações do Google (versão manual): o dono informa a nota e cola o link do perfil.
ALTER TABLE page ADD COLUMN google_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE page ADD COLUMN google_rating NUMERIC(2,1);
ALTER TABLE page ADD COLUMN google_review_url VARCHAR(2048);
