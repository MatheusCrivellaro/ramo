-- Assinaturas, pagamentos, recuperação de senha, imagens, domínio próprio e origem das visitas.

-- user_id fica nulo quando a conta é excluída: o registro financeiro permanece, sem dono.
CREATE TABLE subscription (
    id             uuid PRIMARY KEY,
    user_id        uuid,
    plan           varchar(16)  NOT NULL,
    cycle          varchar(16)  NOT NULL,
    status         varchar(16)  NOT NULL,
    provider       varchar(16)  NOT NULL,
    provider_ref   varchar(80),
    amount_cents   integer      NOT NULL,
    period_end     timestamp,
    activated_at   timestamp,
    canceled_at    timestamp,
    superseded_by  uuid,
    credit_days    integer      NOT NULL DEFAULT 0,
    created_at     timestamp    NOT NULL,
    updated_at     timestamp    NOT NULL,
    CONSTRAINT fk_subscription_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE SET NULL
);
CREATE INDEX idx_subscription_user ON subscription (user_id);
CREATE INDEX idx_subscription_ref ON subscription (provider_ref);

CREATE TABLE payment (
    id                  uuid PRIMARY KEY,
    subscription_id     uuid        NOT NULL,
    provider_payment_id varchar(80) NOT NULL,
    status              varchar(20) NOT NULL,
    method              varchar(40),
    amount_cents        integer     NOT NULL,
    paid_at             timestamp,
    created_at          timestamp   NOT NULL,
    CONSTRAINT uq_payment_provider UNIQUE (provider_payment_id),
    CONSTRAINT fk_payment_subscription FOREIGN KEY (subscription_id) REFERENCES subscription (id) ON DELETE CASCADE
);
CREATE INDEX idx_payment_subscription ON payment (subscription_id);

CREATE TABLE password_reset (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL,
    token_hash varchar(64) NOT NULL,
    expires_at timestamp   NOT NULL,
    used       boolean     NOT NULL DEFAULT false,
    created_at timestamp   NOT NULL,
    CONSTRAINT uq_password_reset_hash UNIQUE (token_hash),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_password_reset_user ON password_reset (user_id);

CREATE TABLE upload (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL,
    file_name  varchar(60) NOT NULL,
    size_bytes integer     NOT NULL,
    created_at timestamp   NOT NULL,
    CONSTRAINT uq_upload_file UNIQUE (file_name),
    CONSTRAINT fk_upload_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_upload_user ON upload (user_id);

CREATE TABLE custom_domain (
    id          uuid PRIMARY KEY,
    page_id     uuid         NOT NULL,
    host        varchar(253) NOT NULL,
    token       varchar(64)  NOT NULL,
    verified    boolean      NOT NULL DEFAULT false,
    created_at  timestamp    NOT NULL,
    CONSTRAINT uq_domain_page UNIQUE (page_id),
    CONSTRAINT fk_domain_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE CASCADE
);
-- Sem UNIQUE: qualquer um pode pedir um host, mas só fica com ele quem provar a posse (registro TXT).
CREATE INDEX idx_domain_host ON custom_domain (host);

ALTER TABLE app_user ADD COLUMN weekly_report boolean NOT NULL DEFAULT true;
ALTER TABLE page ADD COLUMN broken_alert_at timestamp;
ALTER TABLE view_event ADD COLUMN source varchar(16) NOT NULL DEFAULT 'direto';
ALTER TABLE refresh_token ADD COLUMN rotated_at timestamp;
