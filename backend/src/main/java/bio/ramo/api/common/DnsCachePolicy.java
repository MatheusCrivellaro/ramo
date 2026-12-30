package bio.ramo.api.common;

import java.security.Security;

/**
 * Fixa o TTL de cache DNS positivo da JVM (mitigação de DNS rebinding — F-004).
 *
 * <p>O {@code SsrfGuard} resolve e valida o host, e o {@code HttpClient} resolve de novo
 * no fetch. Com um TTL positivo curto e fixo (30s, alinhado ao default do OpenJDK), as
 * duas resoluções — feitas com milissegundos de diferença dentro do mesmo check — batem
 * na mesma entrada de cache e retornam o mesmo IP, fechando a janela em que um servidor
 * DNS malicioso com TTL 0 devolveria um IP público na 1ª e privado na 2ª resolução.
 *
 * <p><b>Nunca</b> configure {@code networkaddress.cache.ttl=0} em produção. O pinning real
 * (resolver → validar → conectar ao mesmo IP) exigiria trocar a camada HTTP (Apache
 * HttpClient 5 com DnsResolver custom) e fica registrado como spike futuro.
 */
public final class DnsCachePolicy {

    private DnsCachePolicy() {}

    /** Aplica o TTL de cache DNS. Chamar cedo no boot, antes da 1ª resolução de nome. */
    public static void apply() {
        // Security property (não system property): lida na primeira resolução de nome.
        Security.setProperty("networkaddress.cache.ttl", "30");
        Security.setProperty("networkaddress.cache.negative.ttl", "0");
    }
}
