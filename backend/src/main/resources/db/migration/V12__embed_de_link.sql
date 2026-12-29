-- Embed sob demanda (YouTube/Maps): opt-in do dono por link.
alter table link add column embed_enabled boolean not null default false;
