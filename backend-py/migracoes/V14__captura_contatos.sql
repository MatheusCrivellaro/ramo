-- Captura de contatos (LGPD): consentimento explícito com timestamp,
-- IP nunca armazenado. Dedupe por page+email/telefone fica no service
-- (H2 não suporta índice único parcial).
alter table page add column contact_capture_enabled boolean not null default false;

create table contact (
    id            uuid          primary key,
    page_id       uuid          not null references page (id) on delete cascade,
    name          varchar(80)   not null,
    email         varchar(254),
    phone         varchar(20),
    consent_text  varchar(200)  not null,
    created_at    timestamp     not null
);

create index idx_contact_page_created on contact (page_id, created_at);
