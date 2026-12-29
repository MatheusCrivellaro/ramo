-- Denúncias, suspensão que só o Ramo desfaz, imagens que não podem voltar e o registro de cada decisão.
ALTER TABLE page ADD COLUMN suspended_at timestamp;
ALTER TABLE page ADD COLUMN suspended_reason varchar(500);
ALTER TABLE page ADD COLUMN appealed_at timestamp;

-- page_id fica nulo quando a conta é excluída: a denúncia e o que foi decidido continuam registrados.
CREATE TABLE report (
    id             uuid PRIMARY KEY,
    protocol       varchar(12)   NOT NULL,
    page_id        uuid,
    url            varchar(2048) NOT NULL,
    kind           varchar(20)   NOT NULL,
    description    varchar(2000) NOT NULL,
    reporter_name  varchar(80),
    reporter_email varchar(254),
    status         varchar(16)   NOT NULL,
    decision       varchar(1000),
    created_at     timestamp     NOT NULL,
    decided_at     timestamp,
    CONSTRAINT uq_report_protocol UNIQUE (protocol),
    CONSTRAINT fk_report_page FOREIGN KEY (page_id) REFERENCES page (id) ON DELETE SET NULL
);
CREATE INDEX idx_report_status ON report (status, created_at);
CREATE INDEX idx_report_page ON report (page_id);

CREATE TABLE moderation_log (
    id         uuid PRIMARY KEY,
    slug       varchar(30),
    action     varchar(20)   NOT NULL,
    detail     varchar(2000) NOT NULL,
    actor      varchar(80)   NOT NULL,
    protocol   varchar(12),
    created_at timestamp     NOT NULL
);

-- Só as impressões digitais: a imagem removida não fica guardada.
CREATE TABLE blocked_image (
    sha256     varchar(64) PRIMARY KEY,
    look       varchar(64),
    created_at timestamp   NOT NULL
);
