-- Um mês grátis para quem ia desistir. Vale uma vez por pessoa, mesmo que ela exclua a conta e volte:
-- por isso guardamos só códigos embaralhados do e-mail e da conta pagadora, nunca os dados em si.
ALTER TABLE subscription ADD COLUMN gift_at timestamp;
ALTER TABLE payment ADD COLUMN payer_hash varchar(64);

CREATE TABLE retention_gift (
    id                  uuid PRIMARY KEY,
    subscription_id     uuid        NOT NULL,
    provider_payment_id varchar(80),
    email_hash          varchar(64) NOT NULL,
    payer_hash          varchar(64),
    created_at          timestamp   NOT NULL,
    CONSTRAINT uq_gift_email UNIQUE (email_hash),
    CONSTRAINT uq_gift_payer UNIQUE (payer_hash),
    CONSTRAINT fk_gift_subscription FOREIGN KEY (subscription_id) REFERENCES subscription (id) ON DELETE CASCADE
);
