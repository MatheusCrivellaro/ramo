-- O que ainda falta o provedor confirmar. As duas marcas só saem quando ele confirma.
ALTER TABLE subscription ADD COLUMN cancel_pending boolean NOT NULL DEFAULT false;
ALTER TABLE payment ADD COLUMN refund_pending boolean NOT NULL DEFAULT false;
