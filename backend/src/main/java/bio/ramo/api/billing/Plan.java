package bio.ramo.api.billing;

/**
 * Planos e seus limites — fonte única do que cada um libera. A vitrine do site
 * (frontend/src/data/plans.ts) espelha estes números; mudou aqui, muda lá.
 *
 * Regra do produto: nada que o dono criou é apagado por falta de plano. Ao voltar
 * para o Grátis, os recursos pagos param de aparecer, mas ficam guardados.
 */
public enum Plan {
    GRATIS(3, 10, 7),
    PRO(50, 2_000, 365),
    NEGOCIOS(Integer.MAX_VALUE, Integer.MAX_VALUE, 365);

    private final int maxProducts;
    private final int maxContacts;
    private final int metricsDays;

    Plan(int maxProducts, int maxContacts, int metricsDays) {
        this.maxProducts = maxProducts;
        this.maxContacts = maxContacts;
        this.metricsDays = metricsDays;
    }

    public int maxProducts() { return maxProducts; }
    public int maxContacts() { return maxContacts; }
    public int metricsDays() { return metricsDays; }

    /** Sem "Feito com Ramo", fachadas premium, SEO próprio, link com senha, CSV, origem das visitas. */
    public boolean isPaid() { return this != GRATIS; }
    /** Domínio próprio e relatório semanal. */
    public boolean isBusiness() { return this == NEGOCIOS; }

    public String label() {
        return switch (this) {
            case GRATIS -> "Grátis";
            case PRO -> "Pro";
            case NEGOCIOS -> "Negócios";
        };
    }

    public int priceCents(Cycle cycle) {
        return switch (this) {
            case GRATIS -> 0;
            case PRO -> cycle == Cycle.MENSAL ? 490 : 3_900;
            case NEGOCIOS -> cycle == Cycle.MENSAL ? 990 : 7_900;
        };
    }
}
