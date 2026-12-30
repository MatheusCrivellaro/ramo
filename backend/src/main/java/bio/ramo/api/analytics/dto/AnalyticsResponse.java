package bio.ramo.api.analytics.dto;

import java.time.LocalDate;
import java.util.List;

/** Aggregated analytics for the owner. */
public record AnalyticsResponse(
        List<ViewPoint> views,
        List<ClickPoint> clicks,
        LocalDate from,
        LocalDate to,
        /** Quantos dias de histórico o plano mostra. */
        int maxDays,
        /** Só nos planos pagos; vazio/nulo no Grátis. */
        List<SourcePoint> sources,
        Totals previous
) {
    public record SourcePoint(String source, long count) {}
    /** Totais do período imediatamente anterior, de mesmo tamanho. */
    public record Totals(long views, long clicks) {}
    public record ViewPoint(LocalDate date, long count) {}
    public record ClickPoint(LocalDate date, String linkId, long count) {}
}
