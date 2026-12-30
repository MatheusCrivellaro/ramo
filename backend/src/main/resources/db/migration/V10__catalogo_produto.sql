-- V10__catalogo_produto.sql
-- Item de catálogo: link com kind='produto'. Preço SEMPRE em centavos (int) — nunca float. BRL fixo.
ALTER TABLE link ADD COLUMN price_cents INTEGER;
