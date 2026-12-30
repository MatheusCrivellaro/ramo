-- O aviso de link quebrado sai no máximo uma vez por dia. Aqui fica marcado qual link já foi avisado, para o
-- segundo a quebrar no mesmo dia não ficar sem aviso.
ALTER TABLE link ADD COLUMN break_alerted boolean NOT NULL DEFAULT false;
UPDATE link SET break_alerted = true WHERE health_status = 'BROKEN';

-- Último dia da semana já resumida por e-mail: um reinício do servidor não perde nem repete o resumo.
ALTER TABLE app_user ADD COLUMN weekly_sent_until date;
