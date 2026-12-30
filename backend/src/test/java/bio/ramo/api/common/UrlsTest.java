package bio.ramo.api.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class UrlsTest {

    @Test
    void acceptsHttpAndHttps() {
        assertThat(Urls.isSafeHttpUrl("http://example.com")).isTrue();
        assertThat(Urls.isSafeHttpUrl("https://cafejardim.com.br/cardapio")).isTrue();
    }

    @Test
    void rejectsDangerousSchemes() {
        assertThat(Urls.isSafeHttpUrl("javascript:alert(1)")).isFalse();
        assertThat(Urls.isSafeHttpUrl("data:text/html;base64,PHNjcmlwdD4=")).isFalse();
        assertThat(Urls.isSafeHttpUrl("file:///etc/passwd")).isFalse();
        assertThat(Urls.isSafeHttpUrl("mailto:oi@cafejardim.com.br")).isFalse();
    }

    @Test
    void rejectsMalformedOrRelative() {
        assertThat(Urls.isSafeHttpUrl("/relative/path")).isFalse();
        assertThat(Urls.isSafeHttpUrl("not a url")).isFalse();
        assertThat(Urls.isSafeHttpUrl("http://")).isFalse();
        assertThat(Urls.isSafeHttpUrl("")).isFalse();
        assertThat(Urls.isSafeHttpUrl(null)).isFalse();
    }
}
