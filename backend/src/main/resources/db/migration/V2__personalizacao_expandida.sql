-- Personalização expandida (fase 2). PostgreSQL; H2 roda em MODE=PostgreSQL.
-- Todas as colunas nullable (exceto avatar_frame, com DEFAULT) => ausência preserva o comportamento anterior.
-- Nota: um ADD COLUMN por ALTER TABLE — H2 não aceita múltiplas cláusulas
-- "ADD COLUMN a, ADD COLUMN b" separadas por vírgula no mesmo ALTER TABLE
-- (só aceita essa forma agrupada entre parênteses, que por sua vez o PostgreSQL
-- não aceita); a forma de coluna única é válida em ambos.
ALTER TABLE page ADD COLUMN theme_button_style    varchar(16);
ALTER TABLE page ADD COLUMN theme_button_hover    varchar(16);
ALTER TABLE page ADD COLUMN theme_button_size     varchar(16);
ALTER TABLE page ADD COLUMN theme_accent_color_2  varchar(9);
ALTER TABLE page ADD COLUMN theme_card_color      varchar(9);
ALTER TABLE page ADD COLUMN theme_card_text_color varchar(9);
ALTER TABLE page ADD COLUMN theme_text_color      varchar(9);
ALTER TABLE page ADD COLUMN theme_avatar_shape    varchar(16);
ALTER TABLE page ADD COLUMN theme_avatar_frame    boolean NOT NULL DEFAULT false;
ALTER TABLE page ADD COLUMN theme_named_theme     varchar(32);
ALTER TABLE page ADD COLUMN theme_stem_style      varchar(16);
ALTER TABLE page ADD COLUMN theme_background      json;
ALTER TABLE page ADD COLUMN theme_cover           json;

ALTER TABLE link ADD COLUMN image_url  varchar(2048);
ALTER TABLE link ADD COLUMN appearance varchar(16);

ALTER TABLE link_group ADD COLUMN layout varchar(16);
