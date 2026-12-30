-- Lock de link (fricção intencional, não segurança): código como SHA-256 com
-- salt = id da página; a URL protegida nunca sai na resposta pública.
alter table link add column lock_code_hash varchar(64);
alter table link add column lock_hint varchar(80);
