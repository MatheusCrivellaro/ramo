-- Ramo initial schema. Written for PostgreSQL syntax; H2 runs in MODE=PostgreSQL.

CREATE TABLE app_user (
    id            uuid PRIMARY KEY,
    email         varchar(254) NOT NULL,
    password_hash varchar(100) NOT NULL,
    display_name  varchar(80)  NOT NULL,
    created_at    timestamp    NOT NULL,
    updated_at    timestamp    NOT NULL,
    CONSTRAINT uq_user_email UNIQUE (email)
);

CREATE TABLE page (
    id                 uuid PRIMARY KEY,
    user_id            uuid         NOT NULL,
    slug               varchar(30)  NOT NULL,
    display_name       varchar(80)  NOT NULL,
    bio                varchar(500),
    avatar_url         varchar(2048),
    published          boolean      NOT NULL DEFAULT false,

    theme_preset       varchar(20)  NOT NULL DEFAULT 'mata',
    theme_accent_color varchar(9)   NOT NULL DEFAULT '#D8517E',
    theme_button_shape varchar(20)  NOT NULL DEFAULT 'arredondado',
    theme_font_pair    varchar(20)  NOT NULL DEFAULT 'organico',
    theme_show_stem    boolean      NOT NULL DEFAULT true,
    theme_living       boolean      NOT NULL DEFAULT true,

    opennow_enabled    boolean      NOT NULL DEFAULT false,
    opennow_timezone   varchar(64)  NOT NULL DEFAULT 'America/Sao_Paulo',

    pix_enabled        boolean      NOT NULL DEFAULT false,
    pix_key_type       varchar(20),
    pix_key            varchar(140),
    pix_merchant_name  varchar(140),

    vcard_enabled      boolean      NOT NULL DEFAULT false,
    vcard_phone        varchar(30),
    vcard_email        varchar(254),

    created_at         timestamp    NOT NULL,
    updated_at         timestamp    NOT NULL,
    CONSTRAINT uq_page_slug UNIQUE (slug),
    CONSTRAINT uq_page_user UNIQUE (user_id),
    CONSTRAINT fk_page_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

CREATE TABLE social_link (
    id        uuid PRIMARY KEY,
    page_id   uuid         NOT NULL,
    platform  varchar(40)  NOT NULL,
    url       varchar(2048) NOT NULL,
    position  integer      NOT NULL,
    CONSTRAINT fk_social_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE
);
CREATE INDEX idx_social_page ON social_link (page_id);

CREATE TABLE business_hours (
    id          uuid PRIMARY KEY,
    page_id     uuid    NOT NULL,
    day_of_week integer NOT NULL,
    opens_at    time    NOT NULL,
    closes_at   time    NOT NULL,
    CONSTRAINT fk_hours_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE
);
CREATE INDEX idx_hours_page ON business_hours (page_id);

CREATE TABLE link_group (
    id          uuid PRIMARY KEY,
    page_id     uuid        NOT NULL,
    title       varchar(80),
    collapsible boolean     NOT NULL DEFAULT false,
    position    integer     NOT NULL,
    CONSTRAINT fk_group_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE
);
CREATE INDEX idx_group_page ON link_group (page_id);

CREATE TABLE link (
    id                        uuid PRIMARY KEY,
    group_id                  uuid          NOT NULL,
    title                     varchar(120)  NOT NULL,
    url                       varchar(2048) NOT NULL,
    emoji                     varchar(16),
    highlighted               boolean       NOT NULL DEFAULT false,
    highlight_only_when_open  boolean       NOT NULL DEFAULT false,
    badge                     varchar(24),
    publish_at                timestamp,
    expire_at                 timestamp,
    position                  integer       NOT NULL,
    health_status             varchar(16)   NOT NULL DEFAULT 'UNCHECKED',
    last_checked_at           timestamp,
    created_at                timestamp     NOT NULL,
    updated_at                timestamp     NOT NULL,
    CONSTRAINT fk_link_group FOREIGN KEY (group_id) REFERENCES link_group (id) ON DELETE CASCADE
);
CREATE INDEX idx_link_group ON link (group_id);

CREATE TABLE refresh_token (
    id          uuid PRIMARY KEY,
    user_id     uuid        NOT NULL,
    token_hash  varchar(64) NOT NULL,
    expires_at  timestamp   NOT NULL,
    revoked     boolean     NOT NULL DEFAULT false,
    replaced_by uuid,
    created_at  timestamp   NOT NULL,
    CONSTRAINT uq_refresh_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_refresh_user ON refresh_token (user_id);

CREATE TABLE view_event (
    id           uuid PRIMARY KEY,
    page_id      uuid        NOT NULL,
    event_day    date        NOT NULL,
    visitor_hash varchar(64) NOT NULL,
    CONSTRAINT uq_view_dedup UNIQUE (page_id, event_day, visitor_hash)
);
CREATE INDEX idx_view_page_day ON view_event (page_id, event_day);

CREATE TABLE click_event (
    id           uuid PRIMARY KEY,
    page_id      uuid        NOT NULL,
    link_id      uuid        NOT NULL,
    event_day    date        NOT NULL,
    visitor_hash varchar(64) NOT NULL,
    CONSTRAINT uq_click_dedup UNIQUE (link_id, event_day, visitor_hash)
);
CREATE INDEX idx_click_page_day ON click_event (page_id, event_day);
