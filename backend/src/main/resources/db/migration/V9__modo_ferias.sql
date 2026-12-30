-- V9__modo_ferias.sql
-- Modo férias: aviso no topo da página sem despublicar. Um ALTER por statement (H2).
ALTER TABLE page ADD COLUMN pause_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE page ADD COLUMN pause_message VARCHAR(200);
ALTER TABLE page ADD COLUMN pause_until DATE;
