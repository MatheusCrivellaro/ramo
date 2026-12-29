-- V5__link_ativo.sql
-- Toggle liga/desliga por link. Links existentes continuam visíveis.
ALTER TABLE link ADD COLUMN enabled BOOLEAN NOT NULL DEFAULT TRUE;
