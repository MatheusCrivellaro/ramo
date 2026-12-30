-- Painel de admin: quem administra, contas bloqueadas, planos cedidos, grupos de contas e o registro do que foi feito.
ALTER TABLE app_user ADD COLUMN admin_since timestamp;
ALTER TABLE app_user ADD COLUMN blocked_at timestamp;
ALTER TABLE app_user ADD COLUMN blocked_reason varchar(500);

-- Um código por admin. `failures` soma os erros seguidos entre um código e outro: é o que barra a tentativa e erro.
CREATE TABLE admin_code (
    user_id    uuid PRIMARY KEY,
    code_hash  varchar(64) NOT NULL,
    expires_at timestamp   NOT NULL,
    attempts   integer     NOT NULL DEFAULT 0,
    failures   integer     NOT NULL DEFAULT 0,
    created_at timestamp   NOT NULL,
    CONSTRAINT fk_admin_code_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);

CREATE TABLE admin_session (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL,
    token_hash varchar(64) NOT NULL,
    expires_at timestamp   NOT NULL,
    created_at timestamp   NOT NULL,
    CONSTRAINT uq_admin_session_hash UNIQUE (token_hash),
    CONSTRAINT fk_admin_session_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_admin_session_user ON admin_session (user_id);

-- Plano dado de graça, separado das assinaturas: não vira crédito, não renova e não tem o que devolver.
-- ends_at nulo: sem prazo.
CREATE TABLE plan_grant (
    id         uuid PRIMARY KEY,
    user_id    uuid         NOT NULL,
    plan       varchar(16)  NOT NULL,
    ends_at    timestamp,
    reason     varchar(200),
    granted_by varchar(254) NOT NULL,
    created_at timestamp    NOT NULL,
    revoked_at timestamp,
    CONSTRAINT fk_grant_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_grant_user ON plan_grant (user_id);

CREATE TABLE account_group (
    id         uuid PRIMARY KEY,
    name       varchar(60) NOT NULL,
    created_at timestamp   NOT NULL,
    CONSTRAINT uq_account_group_name UNIQUE (name)
);

CREATE TABLE account_group_member (
    group_id uuid NOT NULL,
    user_id  uuid NOT NULL,
    CONSTRAINT pk_account_group_member PRIMARY KEY (group_id, user_id),
    CONSTRAINT fk_member_group FOREIGN KEY (group_id) REFERENCES account_group (id) ON DELETE CASCADE,
    CONSTRAINT fk_member_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE
);
CREATE INDEX idx_member_user ON account_group_member (user_id);

-- user_id fica nulo quando a conta é excluída. O detalhe diz quais campos mudaram, nunca os valores.
CREATE TABLE admin_log (
    id          uuid PRIMARY KEY,
    admin_email varchar(254) NOT NULL,
    user_id     uuid,
    action      varchar(40)  NOT NULL,
    detail      varchar(500),
    created_at  timestamp    NOT NULL,
    CONSTRAINT fk_admin_log_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE SET NULL
);
CREATE INDEX idx_admin_log_user ON admin_log (user_id, created_at);
CREATE INDEX idx_admin_log_created ON admin_log (created_at);
