-- V8__pix_brcode.sql
-- Sugestões de valor do PIX (até 3, CSV normalizado "10.00,25.00,50.00").
ALTER TABLE page ADD COLUMN pix_suggested_amounts VARCHAR(60);
