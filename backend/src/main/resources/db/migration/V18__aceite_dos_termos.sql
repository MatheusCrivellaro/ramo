-- Quem aceitou qual versão dos termos, quando e de onde. É a prova do contrato.
CREATE TABLE legal_acceptance (
    id              uuid PRIMARY KEY,
    user_id         uuid,
    subscription_id uuid,
    occasion        varchar(16) NOT NULL,
    version         varchar(10) NOT NULL,
    ip              varchar(45),
    accepted_at     timestamp   NOT NULL,
    CONSTRAINT fk_acceptance_user FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE SET NULL,
    CONSTRAINT fk_acceptance_subscription FOREIGN KEY (subscription_id) REFERENCES subscription (id) ON DELETE CASCADE
);
CREATE INDEX idx_acceptance_user ON legal_acceptance (user_id);
