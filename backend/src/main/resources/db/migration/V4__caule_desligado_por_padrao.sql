-- O Caule passa a vir desligado por padrão em páginas novas.
-- Páginas existentes mantêm o valor que o dono já escolheu.
ALTER TABLE page ALTER COLUMN theme_show_stem SET DEFAULT false;
