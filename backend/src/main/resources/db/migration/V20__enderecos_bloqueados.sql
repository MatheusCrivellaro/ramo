-- Endereço de página suspensa cuja conta foi excluída: ninguém o usa de novo até a moderação liberar.
CREATE TABLE blocked_slug (
    slug       varchar(30) PRIMARY KEY,
    created_at timestamp   NOT NULL
);
