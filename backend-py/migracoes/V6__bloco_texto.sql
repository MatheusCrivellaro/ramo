-- V6__bloco_texto.sql
-- Bloco de texto: item de grupo sem URL. kind distingue; body carrega o texto.
ALTER TABLE link ALTER COLUMN url DROP NOT NULL;
ALTER TABLE link ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'link';
ALTER TABLE link ADD COLUMN body VARCHAR(500);
