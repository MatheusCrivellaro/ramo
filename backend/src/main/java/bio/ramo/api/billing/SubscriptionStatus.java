package bio.ramo.api.billing;

public enum SubscriptionStatus {
    /** Checkout aberto, nada pago. */
    PENDENTE,
    ATIVA,
    /** Renovação mensal recusada; vale até o fim da tolerância. */
    ATRASADA,
    /** Não renova; vale até period_end. */
    CANCELADA,
    REEMBOLSADA,
    /** Trocada por um plano maior. */
    SUBSTITUIDA
}
