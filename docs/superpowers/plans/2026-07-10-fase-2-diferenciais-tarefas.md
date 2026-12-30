# Fase 2 — Novos Diferenciais: Plano de Tarefas

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** implementar os diferenciais decididos no portão de reavaliação de 2026-07-10: PIX BR Code com valor, modo férias, construtor wa.me, kit de divulgação impresso, catálogo "Pedir no WhatsApp" e avaliações do Google (versão manual). Relatório semanal ADIADO (sem e-mail transacional).

**Architecture:** backend Spring Boot (migrations V8–V11, embeddables na `page`, `kind='produto'` na `link`, novo `PixBrCodeService` EMV+CRC16, endpoint público de BR Code) + frontend React (blocos novos no PageRenderer com tokens do tema do dono, cards novos na ExtrasSection com useAutosave, rota `/painel/divulgacao` com CSS de impressão).

**Tech Stack:** Java 21 · Spring Boot 3.5 · Flyway · H2/PostgreSQL · React 19 · Vite · TypeScript · Vitest + Testing Library.

**Branch:** `feat/fase-2-diferenciais` (criada na Task 1 a partir do main local `890092e`).

## Decisões do portão de reavaliação (2026-07-10, registradas)

1. **PIX BR Code:** MVP completo — valor livre digitado pelo visitante + até 3 sugestões do dono; payload EMV no backend; validação da chave por tipo (fecha finding F). `// PLAN-GATE: Pro` no valor; copiar chave continua grátis.
2. **Modo férias:** aviso + links visíveis; data de retorno opcional; expira sozinho. `// PLAN-GATE: Pro`.
3. **wa.me:** helper de UI (zero schema); telefone pré-preenchido do vCard. Grátis.
4. **Kit impresso:** HTML de impressão (`@media print`), layout neutro com acento do dono. `// PLAN-GATE: Pro`.
5. **Catálogo:** lançar com foto por URL + nota "upload em breve"; modelagem `kind='produto'` + `price_cents int` (o `kind='texto'` da Fase 1 escalou bem); telefone de pedido vem do vCard (botão só aparece com vCard habilitado e telefone preenchido); um catálogo por página (grupo `grade-2`). `// PLAN-GATE: Pro (até 50 itens)`.
6. **Google:** versão manual (nota + link do perfil), sem Places API. `// PLAN-GATE: Pro`.
7. **Relatório semanal:** ADIADO — registrar em `docs/proximos-passos.md` como bloqueado pela fundação de e-mail.

Decisões de detalhe tomadas ao planejar (derivadas do código):
- Cidade do BR Code (campo EMV 60, obrigatório): constante `"BRASIL"` — valor genérico aceito pelos apps de banco; campo próprio fica para quando houver demanda (YAGNI).
- `keyType` canônico no backend: `CPF | CNPJ | EMAIL | TELEFONE | ALEATORIA` (canonicaliza entrada legada `Email`/`Telefone`/`Aleatória`).
- Sugestões de valor persistem como CSV `varchar(60)` (`"10.00,25.00"`), expostas como `List<String>` no JSON.
- Cliques de produto CONTAM no analytics (ajuste no `registerClick`: item sem URL só é ignorado quando não é produto).
- `pause_until` e `google_rating` usam `JsonNullable` no PATCH (omitido=mantém, null=limpa) — mesmo padrão de background/cover.

## Global Constraints

- Todo texto de UI, erros de API e docs em **pt-BR**; erros RFC 9457 Problem Details (via `ApiException` / handler global).
- Commits com prefixo convencional em pt-BR; **commits sempre com pathspec** (`git add <arquivos>` explícitos, nunca `git add -A`).
- **NÃO fazer push** — o main local está à frente do origin.
- Docs são fonte de verdade: toda mudança de endpoint atualiza `docs/api-contrato.md` (público) e/ou `docs/api-painel.md` (painel) NA MESMA TAREFA.
- Schema só via migration Flyway nova, sintaxe PostgreSQL compatível com H2 `MODE=PostgreSQL`; **um ALTER por statement** (H2 rejeita multi-cláusula); `day` é palavra reservada — nunca usar como coluna.
- Segurança: sanitização de URL em dupla camada (`@SafeUrl` + `validateUrl` no service); 404 idênticos para recurso alheio/inexistente; nada de dados pessoais em analytics; não enfraquecer o SSRF guard do Guardião.
- Backend: testes `@SpringBootTest + @AutoConfigureMockMvc + @ActiveProfiles("test")`; classes que fazem register/login usam `@TestInstance(PER_CLASS)` + `@BeforeAll` + IP dedicado via `request.setRemoteAddr(...)`. **IPs livres a partir de `10.77.0.6`** (até .5 já usados). Rodar `.\mvnw.cmd verify` em `backend/`.
- Frontend: `npm test` (vitest; testes de componente com pragma `// @vitest-environment jsdom` por arquivo + `afterEach(cleanup)`; sem `globals`) e `npm run build` (type check) em `frontend/`.
- Um renderer só: página pública é SEMPRE `src/components/PageRenderer/`; preview passa por `adminPreviewMapper.ts`.
- Página pública: blocos novos consomem tokens semânticos do tema do dono (`--color-bg-elevated`, `--color-border`, `--radius-link`, `--card-text` com fallback `--color-text`, `--color-accent`, `--color-accent-contrast`) — padrão do `PixButton`/`page-text-block`. Painel: classes `adm-*`, confirmação inline em duas etapas, `useAutosave` por seção, todo campo com nome acessível. `prefers-reduced-motion` respeitado (nenhuma animação nova neste plano).
- **`mockCafeJardim.ts` é INTOCÁVEL** (régua de regressão + fonte do PhoneMockup do marketing). Todos os campos novos de tipos públicos são OPCIONAIS (`?:`) para os mocks continuarem compilando.
- Records Java: adicionar componentes SEMPRE no FIM do record e atualizar TODOS os sites de construção (listados em cada tarefa).
- Recursos pagos nascem livres com comentário `// PLAN-GATE: Pro` no ponto de entrada.

## Mapa de arquivos (visão geral)

Backend (`backend/src/main/java/bio/ramo/api/`):
- Create: `page/Crc16.java`, `page/PixBrCodeService.java`, `page/PauseInfo.java`, `page/GoogleReviewInfo.java`
- Create migrations: `db/migration/V8__pix_brcode.sql`, `V9__modo_ferias.sql`, `V10__catalogo_produto.sql`, `V11__avaliacoes_google.sql`
- Modify: `page/PixInfo.java`, `page/Page.java`, `page/PageService.java`, `page/PublicPageService.java`, `page/PublicController.java`, `page/dto/UpdatePageRequest.java`, `page/dto/MyPageResponse.java`, `page/dto/PublicPageResponse.java`, `link/Link.java`, `link/LinkService.java`, `link/dto/LinkRequests.java`, `link/dto/LinkResponse.java`, `config/DevDataSeeder.java`

Frontend (`frontend/src/`):
- Create: `utils/waMe.ts`, `utils/money.ts`, `utils/pausePreview.ts`, `components/PauseBanner/` , `components/GoogleRatingBadge/`, `pages/admin/DivulgacaoPage.tsx` + `.css`
- Modify: `types/page.ts`, `types/admin.ts`, `api/client.ts`, `api/adminClient.ts`, `components/PixButton/PixButton.tsx` + `.css`, `components/PageRenderer/PageRenderer.tsx`, `components/LinkCard/LinkCard.tsx` + `.css`, `components/GradeLinks/GradeLinks.tsx` + `.css`, `components/LinksColumn/LinksColumn.tsx`, `components/admin/sections/ExtrasSection.tsx`, `LinksSection.tsx`, `LinkEditorCard.tsx`, `sections.css`, `pages/admin/EditorPage.tsx`, `utils/adminPreviewMapper.ts`, `App.tsx`, `components/admin/AppShell/AppShell.tsx`

Docs: `docs/api-contrato.md`, `docs/api-painel.md`, `docs/proximos-passos.md`.

**Ordem de execução = ordem das tarefas (1→15).** Dependências: T3 depende de T1+T2; T5 de T3+T4; T7 de T6; T12 de T8+T10+T11; T14 de T13.

---

### Task 1: PixBrCodeService — payload EMV + CRC16 (backend puro)

**Files:**
- Create: `backend/src/main/java/bio/ramo/api/page/Crc16.java`
- Create: `backend/src/main/java/bio/ramo/api/page/PixBrCodeService.java`
- Test: `backend/src/test/java/bio/ramo/api/page/Crc16Test.java`
- Test: `backend/src/test/java/bio/ramo/api/page/PixBrCodeServiceTest.java`

**Interfaces:**
- Consumes: nada (classes puras, sem dependência nova).
- Produces: `Crc16.hex(String data) -> String` (4 hex maiúsculos); `PixBrCodeService.payload(String keyType, String key, String merchantName, BigDecimal amount) -> String` (`@Service`, amount pode ser null). A Task 3 injeta `PixBrCodeService` no `PublicController`.

- [ ] **Step 0: Criar a branch**

```bash
cd C:\dev\arvore-links
git checkout -b feat/fase-2-diferenciais
```

- [ ] **Step 1: Escrever os testes que falham**

`backend/src/test/java/bio/ramo/api/page/Crc16Test.java`:

```java
package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class Crc16Test {

    /** Vetor oficial do manual do BR Code (Banco Central): o exemplo canônico termina em 6304 1D3D. */
    @Test
    void computesOfficialBrCodeExampleChecksum() {
        String body = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000"
                + "5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304";
        assertThat(Crc16.hex(body)).isEqualTo("1D3D");
    }

    @Test
    void returnsFourUppercaseHexDigits() {
        assertThat(Crc16.hex("ramo")).matches("[0-9A-F]{4}");
    }
}
```

> Se este vetor falhar com uma implementação que você confere estar CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF, sem reflexão, sem XOR final), NÃO ajuste o valor esperado às cegas: valide contra um segundo gerador de BR Code conhecido e reporte no summary.

`backend/src/test/java/bio/ramo/api/page/PixBrCodeServiceTest.java`:

```java
package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class PixBrCodeServiceTest {

    private final PixBrCodeService service = new PixBrCodeService();

    @Test
    void buildsStaticPayloadWithoutAmount() {
        String p = service.payload("EMAIL", "oi@cafejardim.com.br", "Café Jardim LTDA", null);
        assertThat(p).startsWith("000201");
        assertThat(p).contains("0014br.gov.bcb.pix");
        assertThat(p).contains("0120oi@cafejardim.com.br"); // subcampo 01, len 20
        assertThat(p).contains("52040000").contains("5802BR");
        // Sem valor, o campo 58 vem imediatamente após o 53 (não existe campo 54):
        assertThat(p).contains("53039865802BR");
        assertThat(p).contains("62070503***");
        // CRC autoconsistente: os 4 últimos dígitos conferem com o corpo até "6304".
        String bodyComPrefixo = p.substring(0, p.length() - 4);
        assertThat(bodyComPrefixo).endsWith("6304");
        assertThat(p).endsWith(Crc16.hex(bodyComPrefixo));
    }

    @Test
    void includesAmountFieldWhenGiven() {
        String p = service.payload("EMAIL", "oi@cafejardim.com.br", "Café Jardim", new BigDecimal("12.5"));
        assertThat(p).contains("540512.50"); // campo 54, len 05, "12.50"
    }

    @Test
    void normalizesMerchantNameToAsciiMax25() {
        String p = service.payload("EMAIL", "oi@x.com", "Açougue São João da Esquina do Bairro", null);
        // "Acougue Sao Joao da Esqui" = 25 chars sem acento
        assertThat(p).contains("5925Acougue Sao Joao da Esqui");
    }

    @Test
    void fallsBackWhenMerchantNameEmpty() {
        String p = service.payload("EMAIL", "oi@x.com", "  ", null);
        assertThat(p).contains("5904RAMO");
    }

    @Test
    void includesFixedCityBrasil() {
        String p = service.payload("EMAIL", "oi@x.com", "Loja", null);
        assertThat(p).contains("6006BRASIL");
    }

    @Test
    void stripsPunctuationFromCpfCnpjKeys() {
        String p = service.payload("CNPJ", "12.345.678/0001-90", "Loja", null);
        assertThat(p).contains("011412345678000190"); // subcampo 01, len 14, só dígitos
    }

    @Test
    void prefixesPhoneKeysWithPlus55() {
        String p = service.payload("TELEFONE", "(11) 99999-0000", "Loja", null);
        assertThat(p).contains("0114+5511999990000");
    }

    @Test
    void keepsAlreadyInternationalPhone() {
        String p = service.payload("TELEFONE", "+5511999990000", "Loja", null);
        assertThat(p).contains("0114+5511999990000");
    }
}
```

- [ ] **Step 2: Rodar e ver falhar**

```bash
cd backend
.\mvnw.cmd test -Dtest=Crc16Test,PixBrCodeServiceTest
```

Expected: FAIL (classes não existem / não compilam).

- [ ] **Step 3: Implementar**

`backend/src/main/java/bio/ramo/api/page/Crc16.java`:

```java
package bio.ramo.api.page;

import java.nio.charset.StandardCharsets;

/** CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — checksum do BR Code PIX (campo EMV 63). */
final class Crc16 {

    private Crc16() {}

    static String hex(String data) {
        int crc = 0xFFFF;
        for (byte b : data.getBytes(StandardCharsets.UTF_8)) {
            crc ^= (b & 0xFF) << 8;
            for (int i = 0; i < 8; i++) {
                crc = (crc & 0x8000) != 0 ? (crc << 1) ^ 0x1021 : crc << 1;
                crc &= 0xFFFF;
            }
        }
        return String.format("%04X", crc);
    }
}
```

`backend/src/main/java/bio/ramo/api/page/PixBrCodeService.java`:

```java
package bio.ramo.api.page;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * Gera o payload EMV do "PIX Copia e Cola" (BR Code estático, padrão Banco Central).
 * Estrutura TLV: id (2 dígitos) + tamanho (2 dígitos) + valor.
 */
@Service
public class PixBrCodeService {

    /** Campo 60 (cidade) é obrigatório no BR Code; valor genérico aceito pelos apps de banco. */
    private static final String CITY = "BRASIL";
    private static final int MAX_NAME = 25;

    public String payload(String keyType, String key, String merchantName, BigDecimal amount) {
        String accountInfo = tlv("00", "br.gov.bcb.pix") + tlv("01", normalizeKey(keyType, key));
        StringBuilder sb = new StringBuilder();
        sb.append(tlv("00", "01"));
        sb.append(tlv("26", accountInfo));
        sb.append(tlv("52", "0000"));
        sb.append(tlv("53", "986"));
        if (amount != null) {
            sb.append(tlv("54", amount.setScale(2, RoundingMode.HALF_UP).toPlainString()));
        }
        sb.append(tlv("58", "BR"));
        sb.append(tlv("59", normalizeName(merchantName)));
        sb.append(tlv("60", CITY));
        sb.append(tlv("62", tlv("05", "***")));
        sb.append("6304");
        sb.append(Crc16.hex(sb.toString()));
        return sb.toString();
    }

    private static String tlv(String id, String value) {
        return id + String.format("%02d", value.length()) + value;
    }

    /** Nome do recebedor: ASCII sem acentos, máx. 25 chars (limite EMV do campo 59). */
    private static String normalizeName(String name) {
        if (name == null || name.isBlank()) {
            return "RAMO";
        }
        String ascii = Normalizer.normalize(name.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^\\x20-\\x7E]", "");
        if (ascii.isBlank()) {
            return "RAMO";
        }
        return ascii.length() > MAX_NAME ? ascii.substring(0, MAX_NAME).trim() : ascii;
    }

    /** Chave no formato do DICT: CPF/CNPJ só dígitos; telefone +55DDDNÚMERO; demais como estão. */
    private static String normalizeKey(String keyType, String key) {
        String type = keyType == null ? "" : keyType.toUpperCase(Locale.ROOT);
        String trimmed = key.trim();
        return switch (type) {
            case "CPF", "CNPJ" -> trimmed.replaceAll("\\D", "");
            case "TELEFONE" -> {
                String digits = trimmed.replaceAll("\\D", "");
                yield digits.startsWith("55") && digits.length() >= 12 ? "+" + digits : "+55" + digits;
            }
            case "EMAIL" -> trimmed.toLowerCase(Locale.ROOT);
            default -> trimmed;
        };
    }
}
```

- [ ] **Step 4: Rodar e ver passar**

```bash
.\mvnw.cmd test -Dtest=Crc16Test,PixBrCodeServiceTest
```

Expected: PASS (10 testes).

- [ ] **Step 5: Commit**

```bash
git add src/main/java/bio/ramo/api/page/Crc16.java src/main/java/bio/ramo/api/page/PixBrCodeService.java src/test/java/bio/ramo/api/page/Crc16Test.java src/test/java/bio/ramo/api/page/PixBrCodeServiceTest.java
git commit -m "feat: gerador de payload PIX BR Code (EMV + CRC16)"
```

---

### Task 2: Validação da chave PIX + sugestões de valor (migration V8, PATCH, DTOs, docs)

**Files:**
- Create: `backend/src/main/resources/db/migration/V8__pix_brcode.sql`
- Modify: `backend/src/main/java/bio/ramo/api/page/PixInfo.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java` (PixInput)
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java` (applyPix + toResponse)
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java` (toPixDto)
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java` (PixDto)
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java` (PixDto)
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/page/PixKeyValidationIntegrationTest.java`

**Interfaces:**
- Consumes: padrão PATCH null=não muda de `PageService`; `blankToNull` existente.
- Produces: `PixInfo.getSuggestedAmounts()/setSuggestedAmounts(String csv)` e `PixInfo.suggestedAmountsList() -> List<String>`; keyType canônico persistido (`CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA`); `MyPageResponse.PixDto` e `PublicPageResponse.PixDto` ganham `List<String> suggestedAmounts` como ÚLTIMO componente. A Task 3 usa a chave já validada; a Task 4/5 consomem `suggestedAmounts` no JSON.

- [ ] **Step 1: Migration V8**

`backend/src/main/resources/db/migration/V8__pix_brcode.sql`:

```sql
-- V8__pix_brcode.sql
-- Sugestões de valor do PIX (até 3, CSV normalizado "10.00,25.00,50.00").
ALTER TABLE page ADD COLUMN pix_suggested_amounts VARCHAR(60);
```

- [ ] **Step 2: Escrever o teste de integração que falha**

`backend/src/test/java/bio/ramo/api/page/PixKeyValidationIntegrationTest.java` — copie o esqueleto EXATO do `PageSeoIntegrationTest` (mesmos imports/anotações), com IP dedicado **`10.77.0.6`**, e-mail `pixtester@exemplo.com`, senha `senhaforte123`, slug `pixtester`, displayName `Pix`:

```java
package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

// Validação da chave PIX + sugestões de valor: register+login uma vez em @BeforeAll,
// IP dedicado 10.77.0.6 => bucket próprio de rate-limit de auth.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PixKeyValidationIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    private static org.springframework.test.web.servlet.request.RequestPostProcessor clientIp() {
        return request -> { request.setRemoteAddr("10.77.0.6"); return request; };
    }

    @BeforeAll
    void setup() throws Exception {
        String email = "pixtester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"pixtester","displayName":"Pix"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").with(clientIp()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private org.springframework.test.web.servlet.ResultActions patchPix(String pixJson) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pix\":" + pixJson + "}"));
    }

    @Test
    void aceitaCnpjComPontuacaoECanonicalizaTipo() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"cnpj","key":"12.345.678/0001-90","merchantName":"Loja Teste"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.keyType").value("CNPJ"))
                .andExpect(jsonPath("$.pix.key").value("12.345.678/0001-90"));
    }

    @Test
    void canonicalizaTipoLegadoComAcento() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"Aleatória","key":"123e4567-e12b-12d1-a456-426655440000"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.keyType").value("ALEATORIA"));
    }

    @Test
    void rejeitaChaveQueNaoConfereComTipo() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"nao-e-um-email"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A chave PIX não confere com o tipo selecionado."));
    }

    @Test
    void rejeitaHabilitarSemChave() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"CPF","key":""}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Informe o tipo e a chave PIX para habilitar o PIX."));
    }

    @Test
    void rejeitaTipoDesconhecido() throws Exception {
        patchPix("""
                {"keyType":"PASSAPORTE"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Tipo de chave PIX inválido."));
    }

    @Test
    void persisteSugestoesNormalizadasERoundTrip() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"oi@loja.com","suggestedAmounts":["10","25.5","50.00"]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts[0]").value("10.00"))
                .andExpect(jsonPath("$.pix.suggestedAmounts[1]").value("25.50"))
                .andExpect(jsonPath("$.pix.suggestedAmounts[2]").value("50.00"));

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts.length()").value(3));
    }

    @Test
    void listaVaziaLimpaSugestoes() throws Exception {
        patchPix("""
                {"suggestedAmounts":[]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts.length()").value(0));
    }

    @Test
    void rejeitaSugestaoInvalida() throws Exception {
        patchPix("""
                {"suggestedAmounts":["abc"]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Sugestão de valor inválida. Use números como 10.00."));
    }

    @Test
    void rejeitaMaisDeTresSugestoes() throws Exception {
        patchPix("""
                {"suggestedAmounts":["1.00","2.00","3.00","4.00"]}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void paginaPublicaExpoeSugestoes() throws Exception {
        patchPix("""
                {"enabled":true,"keyType":"EMAIL","key":"oi@loja.com","suggestedAmounts":["10.00"]}""")
                .andExpect(status().isOk());
        mvc.perform(patch("/api/v1/my/page").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pixtester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pix.suggestedAmounts[0]").value("10.00"));
    }
}
```

Atenção à ordem: testes desta classe mutam a MESMA página (estado compartilhado PER_CLASS). Os asserts acima são independentes de ordem porque cada teste faz o PATCH do estado de que precisa antes de ler — mantenha essa propriedade se adicionar casos.

- [ ] **Step 3: Rodar e ver falhar**

```bash
.\mvnw.cmd test -Dtest=PixKeyValidationIntegrationTest
```

Expected: FAIL (campo `suggestedAmounts` desconhecido / validações inexistentes).

- [ ] **Step 4: Implementar**

4a. `PixInfo.java` — adicionar ao final dos campos:

```java
    /** CSV normalizado "10.00,25.00" (até 3 sugestões de valor do BR Code). */
    @Column(name = "pix_suggested_amounts", length = 60)
    private String suggestedAmounts;
```

getters/setters no padrão do arquivo, mais o helper:

```java
    public String getSuggestedAmounts() { return suggestedAmounts; }

    public void setSuggestedAmounts(String suggestedAmounts) { this.suggestedAmounts = suggestedAmounts; }

    public java.util.List<String> suggestedAmountsList() {
        return suggestedAmounts == null || suggestedAmounts.isBlank()
                ? java.util.List.of()
                : java.util.List.of(suggestedAmounts.split(","));
    }
```

4b. `UpdatePageRequest.PixInput` — substituir por:

```java
    public record PixInput(
            Boolean enabled,
            @Size(max = 20) String keyType,
            @Size(max = 140) String key,
            @Size(max = 140) String merchantName,
            @Size(max = 3, message = "aceita no máximo 3 sugestões") List<String> suggestedAmounts) {}
```

(adicionar `import java.util.List;` se ainda não houver.)

4c. `PageService.java` — substituir `applyPix` e adicionar helpers privados (imports: `java.math.BigDecimal`, `java.math.RoundingMode`, `java.text.Normalizer`, `java.util.List`, `java.util.Locale`, `java.util.Set`, `java.util.regex.Pattern`, `java.util.stream.Collectors`, e `bio.ramo.api.common.ApiException` se ainda não houver):

```java
    private static final Set<String> PIX_KEY_TYPES = Set.of("CPF", "CNPJ", "EMAIL", "TELEFONE", "ALEATORIA");
    private static final Pattern PIX_AMOUNT = Pattern.compile("\\d{1,7}(\\.\\d{1,2})?");
    private static final Pattern PIX_UUID =
            Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private static final Pattern PIX_EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");

    private void applyPix(Page page, UpdatePageRequest.PixInput p) {
        if (p == null) return;
        PixInfo pix = page.getPix();
        if (p.enabled() != null) pix.setEnabled(p.enabled());
        if (p.keyType() != null) pix.setKeyType(canonicalPixKeyType(p.keyType()));
        if (p.key() != null) pix.setKey(blankToNull(p.key().trim()));
        if (p.merchantName() != null) pix.setMerchantName(blankToNull(p.merchantName()));
        if (p.suggestedAmounts() != null) pix.setSuggestedAmounts(toAmountsCsv(p.suggestedAmounts()));
        if (pix.isEnabled()) validatePixKey(pix.getKeyType(), pix.getKey());
    }

    /** Canonicaliza para CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA (aceita legado "Aleatória", "Email"...). */
    private static String canonicalPixKeyType(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String canonical = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toUpperCase(Locale.ROOT);
        if (!PIX_KEY_TYPES.contains(canonical)) {
            throw ApiException.badRequest("Tipo de chave PIX inválido.");
        }
        return canonical;
    }

    /** Chave é validada contra o tipo sempre que o PIX fica/permanece habilitado (finding F da auditoria). */
    private static void validatePixKey(String keyType, String key) {
        if (keyType == null || key == null || key.isBlank()) {
            throw ApiException.badRequest("Informe o tipo e a chave PIX para habilitar o PIX.");
        }
        String canonical = canonicalPixKeyType(keyType);
        String digits = key.replaceAll("\\D", "");
        boolean ok = switch (canonical) {
            case "CPF" -> digits.length() == 11;
            case "CNPJ" -> digits.length() == 14;
            case "TELEFONE" -> digits.length() >= 10 && digits.length() <= 13;
            case "EMAIL" -> PIX_EMAIL.matcher(key.trim()).matches();
            case "ALEATORIA" -> PIX_UUID.matcher(key.trim()).matches();
            default -> false;
        };
        if (!ok) {
            throw ApiException.badRequest("A chave PIX não confere com o tipo selecionado.");
        }
    }

    /** Normaliza sugestões para CSV "10.00,25.50"; lista vazia limpa (null). */
    private static String toAmountsCsv(List<String> amounts) {
        List<String> cleaned = amounts.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .toList();
        if (cleaned.isEmpty()) return null;
        return cleaned.stream()
                .map(s -> {
                    if (!PIX_AMOUNT.matcher(s).matches() || new BigDecimal(s).signum() <= 0) {
                        throw ApiException.badRequest("Sugestão de valor inválida. Use números como 10.00.");
                    }
                    return new BigDecimal(s).setScale(2, RoundingMode.HALF_UP).toPlainString();
                })
                .collect(Collectors.joining(","));
    }
```

Se `PageService` já importa/usa algum desses nomes, reaproveite — não duplique `blankToNull`.

4d. DTOs — `MyPageResponse.PixDto` e `PublicPageResponse.PixDto` viram:

```java
    public record PixDto(boolean enabled, String keyType, String key, String merchantName,
            java.util.List<String> suggestedAmounts) {}
```

Sites de construção a atualizar (TODOS — procure `new PixDto(` nos dois services):
- `PageService.toResponse`: `new MyPageResponse.PixDto(pix.isEnabled(), pix.getKeyType(), pix.getKey(), pix.getMerchantName(), pix.suggestedAmountsList())`
- `PublicPageService.toPixDto`: desabilitado → `new PixDto(false, null, null, null, java.util.List.of())`; habilitado → `new PixDto(true, pix.getKeyType(), pix.getKey(), pix.getMerchantName(), pix.suggestedAmountsList())`

- [ ] **Step 5: Rodar e ver passar (suíte inteira — protege regressões de record)**

```bash
.\mvnw.cmd verify
```

Expected: PASS. Se algum teste existente construir `PixDto` posicionalmente, atualize-o com `List.of()`.

- [ ] **Step 6: Atualizar docs**

- `docs/api-painel.md`: no PATCH `/my/page`, documentar `pix.suggestedAmounts` (array de strings decimais, máx. 3, `[]` limpa, omitido mantém), a canonicalização de `pix.keyType` (`CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA`, aceita variações com acento/minúsculas) e os erros 400 novos (chave não confere com o tipo; tipo inválido; habilitar sem chave; sugestão inválida). Mencionar que a validação roda sempre que `pix.enabled` fica/permanece `true`.
- `docs/api-contrato.md`: `pix.suggestedAmounts` na resposta pública (lista vazia quando não configurado ou pix desligado).

- [ ] **Step 7: Commit**

```bash
git add src/main/resources/db/migration/V8__pix_brcode.sql src/main/java/bio/ramo/api/page/PixInfo.java src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java src/main/java/bio/ramo/api/page/PageService.java src/main/java/bio/ramo/api/page/PublicPageService.java src/main/java/bio/ramo/api/page/dto/MyPageResponse.java src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java src/test/java/bio/ramo/api/page/PixKeyValidationIntegrationTest.java ../docs/api-painel.md ../docs/api-contrato.md
git commit -m "feat: validacao da chave PIX por tipo e sugestoes de valor (V8)"
```

---

### Task 3: Endpoint público do BR Code — `GET /public/pages/{slug}/pix/brcode`

**Files:**
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicController.java`
- Modify: `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/page/PixBrCodeEndpointIntegrationTest.java`

**Interfaces:**
- Consumes: `PixBrCodeService.payload(keyType, key, merchantName, amount)` (Task 1); `QrService.svg(String)`; `PublicPageService.requirePublishedPage(slug)`; chave já validada no PATCH (Task 2).
- Produces: `GET /api/v1/public/pages/{slug}/pix/brcode?valor=12.50` → `200 {"payload": "...", "qrSvg": "<svg.../>"}`; `valor` opcional; 404 (idêntico ao de página inexistente) quando pix desligado/sem chave; 400 `"Valor inválido."` para valor malformado, ≤ 0 ou > 99999.99. O frontend (Task 5) consome esse shape.

- [ ] **Step 1: Escrever o teste que falha**

`backend/src/test/java/bio/ramo/api/page/PixBrCodeEndpointIntegrationTest.java` — endpoint público, sem auth: seed direto por repositórios, como `PublicPageIntegrationTest` (sem IP dedicado):

```java
package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PixBrCodeEndpointIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired PageRepository pages;

    @BeforeEach
    @Transactional
    void seed() {
        if (!pages.existsBySlug("lojapix")) {
            User u1 = users.save(new User("dono@lojapix.com", "x", "Loja Pix"));
            Page comPix = new Page(u1.getId(), "lojapix", "Loja Pix");
            comPix.setPublished(true);
            comPix.getPix().setEnabled(true);
            comPix.getPix().setKeyType("EMAIL");
            comPix.getPix().setKey("oi@lojapix.com");
            comPix.getPix().setMerchantName("Loja Pix LTDA");
            pages.save(comPix);
        }
        if (!pages.existsBySlug("sempix")) {
            User u2 = users.save(new User("dono@sempix.com", "x", "Sem Pix"));
            Page semPix = new Page(u2.getId(), "sempix", "Sem Pix");
            semPix.setPublished(true);
            pages.save(semPix);
        }
    }

    @Test
    void retornaPayloadEQrSvg() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payload", Matchers.startsWith("000201")))
                .andExpect(jsonPath("$.payload", Matchers.containsString("br.gov.bcb.pix")))
                .andExpect(jsonPath("$.qrSvg", Matchers.startsWith("<svg")));
    }

    @Test
    void incluiValorNoPayload() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "12.5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.payload", Matchers.containsString("540512.50")));
    }

    @Test
    void rejeitaValorInvalido() throws Exception {
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Valor inválido."));
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "0"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "-5"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/public/pages/lojapix/pix/brcode").param("valor", "100000"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void paginaSemPixRetorna404IgualAInexistente() throws Exception {
        var semPix = mvc.perform(get("/api/v1/public/pages/sempix/pix/brcode"))
                .andExpect(status().isNotFound()).andReturn();
        var inexistente = mvc.perform(get("/api/v1/public/pages/nao-existe/pix/brcode"))
                .andExpect(status().isNotFound()).andReturn();
        org.assertj.core.api.Assertions.assertThat(semPix.getResponse().getContentAsString())
                .isEqualTo(inexistente.getResponse().getContentAsString()
                        .replace("/nao-existe/", "/sempix/"));
    }
}
```

Nota sobre o último assert: Problem Details inclui `instance` com a URI — por isso o `replace` no caminho. Se o corpo divergir em outro campo, iguale as mensagens no controller (o objetivo é: nenhuma diferença observável entre "página sem pix" e "página inexistente").

- [ ] **Step 2: Rodar e ver falhar**

```bash
.\mvnw.cmd test -Dtest=PixBrCodeEndpointIntegrationTest
```

Expected: FAIL 404 em tudo (rota não existe).

- [ ] **Step 3: Implementar no `PublicController`**

Injetar `PixBrCodeService` (campo final + parâmetro do construtor, ao lado de `QrService`). Adicionar o record de resposta e o handler (imports: `java.math.BigDecimal`):

```java
    /** Resposta do BR Code: o "copia e cola" e o QR pronto para exibir. */
    public record PixBrCodeResponse(String payload, String qrSvg) {}

    // PLAN-GATE: Pro (QR com valor); copiar a chave PIX continua livre.
    @GetMapping("/{slug}/pix/brcode")
    public PixBrCodeResponse pixBrCode(@PathVariable String slug,
                                       @RequestParam(required = false) String valor) {
        Page page = publicPageService.requirePublishedPage(slug);
        PixInfo pix = page.getPix();
        if (!pix.isEnabled() || pix.getKey() == null || pix.getKey().isBlank()) {
            // Indistinguível de página inexistente: não revela se a página tem PIX.
            throw ApiException.notFound("Página não encontrada.");
        }
        BigDecimal amount = parseAmount(valor);
        String merchant = pix.getMerchantName() != null && !pix.getMerchantName().isBlank()
                ? pix.getMerchantName()
                : page.getDisplayName();
        String payload = pixBrCodeService.payload(pix.getKeyType(), pix.getKey(), merchant, amount);
        return new PixBrCodeResponse(payload, qrService.svg(payload));
    }

    private static BigDecimal parseAmount(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        BigDecimal amount;
        try {
            amount = new BigDecimal(valor.trim().replace(',', '.'));
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("Valor inválido.");
        }
        if (amount.signum() <= 0 || amount.compareTo(new BigDecimal("99999.99")) > 0) {
            throw ApiException.badRequest("Valor inválido.");
        }
        return amount;
    }
```

IMPORTANTE: confira a mensagem exata do 404 usado por `requirePublishedPage`/vcard (grep `notFound(` no pacote) e use A MESMA string — o teste de indistinguibilidade depende disso.

- [ ] **Step 4: Rodar e ver passar**

```bash
.\mvnw.cmd test -Dtest=PixBrCodeEndpointIntegrationTest
```

Expected: PASS (4 testes). Depois `.\mvnw.cmd verify` inteiro.

- [ ] **Step 5: Atualizar docs**

`docs/api-contrato.md`: seção nova do endpoint `GET /public/pages/{slug}/pix/brcode` — parâmetro `valor` opcional (decimal com ponto ou vírgula, 0 < v ≤ 99999.99), resposta `{payload, qrSvg}`, 404 idêntico ao de página inexistente quando não há PIX, 400 `Valor inválido.`, payload segue o BR Code estático do Banco Central (cidade fixa `BRASIL`, txid `***`).

- [ ] **Step 6: Commit**

```bash
git add src/main/java/bio/ramo/api/page/PublicController.java src/test/java/bio/ramo/api/page/PixBrCodeEndpointIntegrationTest.java ../docs/api-contrato.md
git commit -m "feat: endpoint publico do PIX copia e cola com QR (brcode)"
```

---

### Task 4: Painel — tipos de chave canônicos + sugestões de valor no card PIX

**Files:**
- Modify: `frontend/src/types/admin.ts` (MyPix, UpdatePageRequest)
- Modify: `frontend/src/types/page.ts` (PixInfo)
- Modify: `frontend/src/components/admin/sections/ExtrasSection.tsx` (PixSlice + card PIX)
- Modify: `frontend/src/pages/admin/EditorPage.tsx` (DEFAULT_PIX + pixSlice)
- Modify: `frontend/src/utils/adminPreviewMapper.ts`
- Test: `frontend/src/components/admin/sections/ExtrasSection.test.tsx` (novo)

**Interfaces:**
- Consumes: contrato da Task 2 (`pix.suggestedAmounts: string[]` no PATCH e nas respostas; keyType canônico `CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA`).
- Produces: `PixSlice` ganha `suggestedAmounts: string[]` (sempre 3 posições no estado do form, vazias = sem sugestão); `PixInfo` (público) ganha `suggestedAmounts?: string[]` — a Task 5 lê esse campo no `PixButton`.

- [ ] **Step 1: Tipos**

`frontend/src/types/page.ts` — em `PixInfo`, adicionar campo opcional (mocks continuam compilando):

```ts
export interface PixInfo {
  enabled: boolean;
  keyType: PixKeyType | string;
  key: string;
  merchantName: string;
  /** Sugestões de valor do BR Code ("10.00"), até 3. Ausente em páginas sem o recurso. */
  suggestedAmounts?: string[];
}
```

`frontend/src/types/admin.ts`:

```ts
export interface MyPix {
  enabled: boolean;
  keyType: string | null;
  key: string | null;
  merchantName: string | null;
  suggestedAmounts: string[];
}
```

e em `UpdatePageRequest`:

```ts
  pix?: { enabled?: boolean; keyType?: string; key?: string; merchantName?: string; suggestedAmounts?: string[] };
```

- [ ] **Step 2: Escrever o teste que falha**

`frontend/src/components/admin/sections/ExtrasSection.test.tsx`:

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExtrasSection, type PixSlice, type VCardSlice } from './ExtrasSection';

afterEach(() => {
  cleanup();
});

const noop = () => {};
const basePix: PixSlice = {
  enabled: true,
  keyType: 'EMAIL',
  key: 'oi@loja.com',
  merchantName: 'Loja',
  suggestedAmounts: ['10.00', '', ''],
};
const baseVCard: VCardSlice = { enabled: false, phone: '', email: '' };

function renderExtras(pix: PixSlice, onPixChange: (patch: Partial<PixSlice>) => void = noop) {
  return render(
    <ExtrasSection
      openNowEnabled={false}
      timezone="America/Sao_Paulo"
      hours={[]}
      onOpenNowSettingsChange={noop}
      onHoursChange={noop}
      openNowStatus="idle"
      onRetryOpenNow={noop}
      pix={pix}
      onPixChange={onPixChange}
      pixStatus="idle"
      onRetryPix={noop}
      vcard={baseVCard}
      onVCardChange={noop}
      vcardStatus="idle"
      onRetryVCard={noop}
      social={[]}
      onSocialChange={noop}
      socialStatus="idle"
      onRetrySocial={noop}
    />,
  );
}

describe('ExtrasSection — PIX com sugestões de valor', () => {
  it('usa os tipos de chave canônicos no select', () => {
    renderExtras(basePix);
    const select = screen.getByLabelText(/tipo de chave/i) as HTMLSelectElement;
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual(['CPF', 'CNPJ', 'EMAIL', 'TELEFONE', 'ALEATORIA']);
  });

  it('mostra os três campos de sugestão com os valores em reais', () => {
    renderExtras(basePix);
    expect(screen.getByLabelText('Sugestão de valor 1')).toHaveValue('10.00');
    expect(screen.getByLabelText('Sugestão de valor 2')).toHaveValue('');
    expect(screen.getByLabelText('Sugestão de valor 3')).toHaveValue('');
  });

  it('propaga a edição de uma sugestão preservando as demais posições', () => {
    const onPixChange = vi.fn();
    renderExtras(basePix, onPixChange);
    fireEvent.change(screen.getByLabelText('Sugestão de valor 2'), { target: { value: '25,50' } });
    expect(onPixChange).toHaveBeenCalledWith({ suggestedAmounts: ['10.00', '25,50', ''] });
  });
});
```

Nota: se `ExtrasSection` não exporta `PixSlice`/`VCardSlice` hoje, exporte (já são `export interface` segundo o código atual — confirme).

- [ ] **Step 3: Rodar e ver falhar**

```bash
cd frontend
npm test
```

Expected: FAIL (campos de sugestão não existem; select com valores antigos `Email`/`Telefone`/`Aleatória`).

- [ ] **Step 4: Implementar**

4a. `ExtrasSection.tsx` — `PixSlice` ganha o campo:

```ts
export interface PixSlice {
  enabled: boolean;
  keyType: string;
  key: string;
  merchantName: string;
  /** Sempre 3 posições no form; vazias = sem sugestão. */
  suggestedAmounts: string[];
}
```

No card PIX: trocar as `<option>` do select de tipo de chave pelos valores canônicos (label em pt-BR, value canônico):

```tsx
<option value="CPF">CPF</option>
<option value="CNPJ">CNPJ</option>
<option value="EMAIL">E-mail</option>
<option value="TELEFONE">Telefone</option>
<option value="ALEATORIA">Aleatória</option>
```

e, depois dos campos existentes (dentro do bloco `enabled`), o grupo de sugestões:

```tsx
<fieldset className="adm-field pix-suggestions">
  <legend className="adm-label">Sugestões de valor (opcional, até 3)</legend>
  <p className="adm-help">Aparecem como atalhos no QR de pagamento. Use números como 10.00.</p>
  <div className="pix-suggestions__row">
    {[0, 1, 2].map((i) => (
      <input
        key={i}
        className="adm-input adm-input--mono"
        aria-label={`Sugestão de valor ${i + 1}`}
        placeholder="10.00"
        maxLength={10}
        value={props.pix.suggestedAmounts[i] ?? ''}
        onChange={(e) => {
          const next = [...props.pix.suggestedAmounts];
          next[i] = e.target.value;
          props.onPixChange({ suggestedAmounts: next });
        }}
      />
    ))}
  </div>
</fieldset>
```

CSS em `sections.css`:

```css
.pix-suggestions__row {
  display: flex;
  gap: 8px;
}

.pix-suggestions__row .adm-input {
  max-width: 110px;
}
```

4b. `EditorPage.tsx` — `DEFAULT_PIX` e `pixSlice` ganham as sugestões (3 posições fixas, para o baseline do autosave ser estável):

```ts
const DEFAULT_PIX: PixSlice = { enabled: false, keyType: 'CPF', key: '', merchantName: '', suggestedAmounts: ['', '', ''] };
```

```ts
function toSuggestionSlots(list: string[] | undefined): string[] {
  return [list?.[0] ?? '', list?.[1] ?? '', list?.[2] ?? ''];
}

const pixSlice: PixSlice = page
  ? {
      enabled: page.pix.enabled,
      keyType: page.pix.keyType ?? 'CPF',
      key: page.pix.key ?? '',
      merchantName: page.pix.merchantName ?? '',
      suggestedAmounts: toSuggestionSlots(page.pix.suggestedAmounts),
    }
  : DEFAULT_PIX;
```

No save do pix, enviar só as posições preenchidas, com vírgula normalizada para ponto:

```ts
const pixSave = useAutosave(pixSlice, async (v) => {
  const updated = await api.patchMyPage({
    pix: {
      ...v,
      suggestedAmounts: v.suggestedAmounts
        .map((s) => s.trim().replace(',', '.'))
        .filter((s) => s !== ''),
    },
  });
  setPage((p) => (p ? { ...p, pix: updated.pix } : updated));
}, { enabled: ready });
```

ATENÇÃO (loop de autosave): a resposta do servidor traz a lista normalizada/filtrada; `toSuggestionSlots` reexpande para 3 posições. Se o dono digitou `10` e o servidor devolve `10.00`, o slice muda e dispara UM segundo PATCH idempotente — aceitável (mesmo padrão do restante do editor). Verifique no browser que não há loop infinito (o segundo PATCH devolve o mesmo valor e o baseline estabiliza).

4c. `adminPreviewMapper.ts` — repassar as sugestões ao preview:

```ts
pix: {
  enabled: page.pix.enabled,
  keyType: page.pix.keyType ?? '',
  key: page.pix.key ?? '',
  merchantName: page.pix.merchantName ?? '',
  suggestedAmounts: page.pix.suggestedAmounts ?? [],
},
```

- [ ] **Step 5: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS / build verde / sem warnings novos.

- [ ] **Step 6: Commit**

```bash
git add src/types/page.ts src/types/admin.ts src/components/admin/sections/ExtrasSection.tsx src/components/admin/sections/ExtrasSection.test.tsx src/components/admin/sections/sections.css src/pages/admin/EditorPage.tsx src/utils/adminPreviewMapper.ts
git commit -m "feat: tipos de chave PIX canonicos e sugestoes de valor no painel"
```

---

### Task 5: Página pública — QR de pagamento no bloco PIX

**Files:**
- Modify: `frontend/src/api/client.ts` (fetchPixBrCode)
- Modify: `frontend/src/components/PixButton/PixButton.tsx` + `PixButton.css`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx` (prop slug para o PixButton)
- Test: `frontend/src/components/PixButton/PixButton.test.tsx` (novo)

**Interfaces:**
- Consumes: `GET /public/pages/{slug}/pix/brcode?valor=` (Task 3, shape `{payload, qrSvg}`); `PixInfo.suggestedAmounts?` (Task 4); tokens do tema do dono.
- Produces: `fetchPixBrCode(slug: string, valor?: string) -> Promise<{ payload: string; qrSvg: string }>` (lança em erro HTTP/rede); `PixButton` passa a receber `{ pix: PixInfo; slug: string }`.

- [ ] **Step 1: Escrever o teste que falha**

`frontend/src/components/PixButton/PixButton.test.tsx`:

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PixButton } from './PixButton';
import type { PixInfo } from '../../types/page';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const pix: PixInfo = {
  enabled: true,
  keyType: 'EMAIL',
  key: 'oi@cafejardim.com.br',
  merchantName: 'Café Jardim',
  suggestedAmounts: ['10.00', '25.00'],
};

describe('PixButton — QR de pagamento', () => {
  it('mantém o botão de copiar a chave e mostra o gerador de QR', () => {
    render(<PixButton pix={pix} slug="cafejardim" />);
    expect(screen.getByRole('button', { name: 'Copiar chave PIX' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar QR PIX' })).toBeInTheDocument();
    expect(screen.getByLabelText('Valor (opcional)')).toBeInTheDocument();
  });

  it('mostra as sugestões de valor como atalhos e preenche o campo ao tocar', () => {
    render(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.click(screen.getByRole('button', { name: 'R$ 25,00' }));
    expect(screen.getByLabelText('Valor (opcional)')).toHaveValue('25,00');
  });

  it('não mostra atalhos quando não há sugestões', () => {
    render(<PixButton pix={{ ...pix, suggestedAmounts: [] }} slug="cafejardim" />);
    expect(screen.queryByRole('button', { name: /R\$/ })).not.toBeInTheDocument();
  });

  it('busca o BR Code e exibe QR + copia e cola', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ payload: '000201...6304ABCD', qrSvg: '<svg data-testid="qr"></svg>' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    render(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.change(screen.getByLabelText('Valor (opcional)'), { target: { value: '12,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR PIX' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Copiar código PIX' })).toBeInTheDocument();
    });
    expect(fetchMock.mock.calls[0][0]).toContain('/public/pages/cafejardim/pix/brcode?valor=12.50');
  });

  it('mostra mensagem amigável quando a API está indisponível (modo demo)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    render(<PixButton pix={pix} slug="cafejardim" />);
    fireEvent.click(screen.getByRole('button', { name: 'Gerar QR PIX' }));
    await waitFor(() => {
      expect(screen.getByText('Não foi possível gerar o QR agora.')).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL (PixButton não aceita slug nem tem gerador).

- [ ] **Step 3: Implementar**

3a. `client.ts` — adicionar depois de `fetchPublicPage`:

```ts
export interface PixBrCode {
  payload: string;
  qrSvg: string;
}

/** Busca o "PIX copia e cola" + QR. Lança em erro de rede/HTTP (o chamador trata). */
export async function fetchPixBrCode(slug: string, valor?: string): Promise<PixBrCode> {
  const query = valor ? `?valor=${encodeURIComponent(valor)}` : '';
  const res = await fetch(
    `${API_URL}/api/v1/public/pages/${encodeURIComponent(slug)}/pix/brcode${query}`,
    { headers: { Accept: 'application/json' } },
  );
  if (!res.ok) {
    throw new Error(`BR Code indisponível: ${res.status}`);
  }
  return (await res.json()) as PixBrCode;
}
```

3b. `PixButton.tsx` — substituir por (mantém o card de copiar chave; acrescenta o gerador):

```tsx
import { useRef, useState } from 'react';
import type { PixInfo } from '../../types/page';
import { fetchPixBrCode } from '../../api/client';
import './PixButton.css';

interface PixButtonProps {
  pix: PixInfo;
  slug: string;
}

/** Bloco PIX da página pública: copiar chave (livre) + QR de pagamento com valor. */
// PLAN-GATE: Pro (QR com valor); copiar a chave continua livre.
export function PixButton({ pix, slug }: PixButtonProps) {
  const [copied, setCopied] = useState(false);
  const [payloadCopied, setPayloadCopied] = useState(false);
  const [valor, setValor] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [brCode, setBrCode] = useState<{ payload: string; qrSvg: string } | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const payloadTimeoutRef = useRef<number | null>(null);

  async function handleCopyKey() {
    try {
      await navigator.clipboard.writeText(pix.key);
    } catch {
      return;
    }
    setCopied(true);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setCopied(false), 2200);
  }

  async function handleCopyPayload() {
    if (!brCode) return;
    try {
      await navigator.clipboard.writeText(brCode.payload);
    } catch {
      return;
    }
    setPayloadCopied(true);
    if (payloadTimeoutRef.current) window.clearTimeout(payloadTimeoutRef.current);
    payloadTimeoutRef.current = window.setTimeout(() => setPayloadCopied(false), 2200);
  }

  async function handleGenerate() {
    setLoading(true);
    setErro(null);
    try {
      const normalizado = valor.trim().replace(',', '.');
      const result = await fetchPixBrCode(slug, normalizado === '' ? undefined : normalizado);
      setBrCode(result);
    } catch {
      setBrCode(null);
      setErro('Não foi possível gerar o QR agora.');
    } finally {
      setLoading(false);
    }
  }

  const sugestoes = (pix.suggestedAmounts ?? []).filter((s) => s !== '');

  return (
    <div className="pix-card pix-card--expandido">
      <div className="pix-card__row">
        <div className="pix-card__info">
          <span className="pix-card__eyebrow">Chave PIX · {pix.keyType}</span>
          <span className="pix-card__key">{pix.key}</span>
        </div>
        <button type="button" className="pix-card__button" onClick={handleCopyKey}>
          {copied ? 'Chave copiada' : 'Copiar chave PIX'}
        </button>
      </div>

      <div className="pix-card__pagar">
        {sugestoes.length > 0 ? (
          <div className="pix-card__sugestoes">
            {sugestoes.map((s) => (
              <button
                key={s}
                type="button"
                className="pix-card__sugestao"
                onClick={() => setValor(s.replace('.', ','))}
              >
                {`R$ ${s.replace('.', ',')}`}
              </button>
            ))}
          </div>
        ) : null}
        <div className="pix-card__valor-row">
          <label className="pix-card__valor-label">
            <span className="pix-card__eyebrow">Valor (opcional)</span>
            <input
              className="pix-card__valor-input"
              aria-label="Valor (opcional)"
              inputMode="decimal"
              placeholder="0,00"
              maxLength={9}
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </label>
          <button type="button" className="pix-card__button" disabled={loading} onClick={handleGenerate}>
            {loading ? 'Gerando…' : 'Gerar QR PIX'}
          </button>
        </div>
        {erro ? <p className="pix-card__erro" role="alert">{erro}</p> : null}
        {brCode ? (
          <div className="pix-card__qr">
            {/* SVG vem da nossa própria API (QrService) — conteúdo confiável. */}
            <div
              className="pix-card__qr-svg"
              role="img"
              aria-label="QR Code de pagamento PIX"
              dangerouslySetInnerHTML={{ __html: brCode.qrSvg }}
            />
            <button type="button" className="pix-card__button" onClick={handleCopyPayload}>
              {payloadCopied ? 'Código copiado' : 'Copiar código PIX'}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
```

3c. `PixButton.css` — o card vira coluna quando expandido; QR sempre sobre fundo claro (contraste do QR não pode depender do tema):

```css
.pix-card--expandido {
  flex-direction: column;
  align-items: stretch;
}

.pix-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.pix-card__pagar {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  border-top: 1px dashed var(--color-border);
  padding-top: var(--space-3);
  margin-top: var(--space-3);
}

.pix-card__sugestoes {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.pix-card__sugestao {
  padding: 6px 12px;
  border-radius: var(--radius-badge);
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--card-text, var(--color-text));
  font-size: 0.8125rem;
  cursor: pointer;
}

.pix-card__sugestao:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.pix-card__valor-row {
  display: flex;
  align-items: flex-end;
  gap: var(--space-3);
}

.pix-card__valor-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.pix-card__valor-input {
  font-family: var(--font-mono);
  font-size: 0.9rem;
  padding: 8px 10px;
  border-radius: var(--radius-link);
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--card-text, var(--color-text));
  width: 100%;
}

.pix-card__erro {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--card-text, var(--color-text));
}

.pix-card__qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

/* O QR precisa de contraste de leitura: sempre módulos escuros sobre branco,
   independente do tema do dono (o SVG da API já vem assim — só limitamos o tamanho). */
.pix-card__qr-svg {
  background: #ffffff;
  border-radius: 12px;
  padding: 8px;
  line-height: 0;
}

.pix-card__qr-svg svg {
  width: 180px;
  height: 180px;
  display: block;
}
```

3d. `PageRenderer.tsx` — passar o slug:

```tsx
{data.pix.enabled ? <PixButton pix={data.pix} slug={data.slug} /> : null}
```

- [ ] **Step 4: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS. O teste existente do PageRenderer não muda (PixButton continua condicionado a `pix.enabled`).

- [ ] **Step 5: Verificação manual (com backend de pé)**

`cd backend && .\mvnw.cmd spring-boot:run` + `npm run dev`; abrir `http://localhost:5173/cafejardim`, gerar QR sem valor e com valor `12,50`, copiar o código e conferir que começa com `000201`. Registrar no summary.

- [ ] **Step 6: Commit**

```bash
git add src/api/client.ts src/components/PixButton/PixButton.tsx src/components/PixButton/PixButton.css src/components/PixButton/PixButton.test.tsx src/components/PageRenderer/PageRenderer.tsx
git commit -m "feat: QR de pagamento PIX com valor na pagina publica"
```

---

### Task 6: Backend — modo férias (migration V9, PATCH, exposição pública computada)

**Files:**
- Create: `backend/src/main/resources/db/migration/V9__modo_ferias.sql`
- Create: `backend/src/main/java/bio/ramo/api/page/PauseInfo.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/Page.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java`, `dto/PublicPageResponse.java`
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/page/PauseModeIntegrationTest.java`

**Interfaces:**
- Consumes: padrão `JsonNullable` já configurado (JacksonConfig + ValueExtractor); `blankToNull`.
- Produces: `Page.getPause() -> PauseInfo` (`isEnabled/getMessage/getUntil(LocalDate)`); `MyPageResponse.PauseDto(boolean enabled, String message, LocalDate until)` e `PublicPageResponse.PauseDto(boolean active, String message, LocalDate until)`, ambos como ÚLTIMO componente do record pai, campo `pause`. No público, `active` é COMPUTADO (enabled && hoje ≤ until no fuso da página); quando inativo vem `{active:false, message:null, until:null}`. A Task 7 consome esse shape.

- [ ] **Step 1: Migration V9**

`backend/src/main/resources/db/migration/V9__modo_ferias.sql`:

```sql
-- V9__modo_ferias.sql
-- Modo férias: aviso no topo da página sem despublicar. Um ALTER por statement (H2).
ALTER TABLE page ADD COLUMN pause_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE page ADD COLUMN pause_message VARCHAR(200);
ALTER TABLE page ADD COLUMN pause_until DATE;
```

- [ ] **Step 2: Escrever o teste que falha**

`backend/src/test/java/bio/ramo/api/page/PauseModeIntegrationTest.java` — MESMO esqueleto do `PixKeyValidationIntegrationTest` da Task 2 (PER_CLASS, `@BeforeAll` register+login, helper `clientIp()`), com IP **`10.77.0.7`**, e-mail `pausetester@exemplo.com`, slug `pausetester`, displayName `Pausa`. Corpo dos testes:

```java
    private org.springframework.test.web.servlet.ResultActions patchPage(String json) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    @Test
    void pausaComDataFuturaFicaAtivaNaPublica() throws Exception {
        String until = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(5).toString();
        patchPage("""
                {"published":true,"pause":{"enabled":true,"message":"Voltamos logo 🌿","until":"%s"}}"""
                .formatted(until))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.enabled").value(true))
                .andExpect(jsonPath("$.pause.message").value("Voltamos logo 🌿"))
                .andExpect(jsonPath("$.pause.until").value(until));

        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.active").value(true))
                .andExpect(jsonPath("$.pause.message").value("Voltamos logo 🌿"))
                .andExpect(jsonPath("$.pause.until").value(until));
    }

    @Test
    void dataPassadaDesativaSozinha() throws Exception {
        String ontem = java.time.LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).minusDays(1).toString();
        patchPage("""
                {"published":true,"pause":{"enabled":true,"until":"%s"}}""".formatted(ontem))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.active").value(false))
                .andExpect(jsonPath("$.pause.message").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void nullExplicitoLimpaAData() throws Exception {
        patchPage("""
                {"published":true,"pause":{"enabled":true,"until":null}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pause.until").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(jsonPath("$.pause.active").value(true));
    }

    @Test
    void desligadaNaoVazaMensagem() throws Exception {
        patchPage("""
                {"published":true,"pause":{"enabled":false,"message":"segredo"}}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/pausetester"))
                .andExpect(jsonPath("$.pause.active").value(false))
                .andExpect(jsonPath("$.pause.message").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void mensagemLongaDemaisRetorna400() throws Exception {
        patchPage("{\"pause\":{\"message\":\"" + "a".repeat(201) + "\"}}")
                .andExpect(status().isBadRequest());
    }
```

- [ ] **Step 3: Rodar e ver falhar**

```bash
.\mvnw.cmd test -Dtest=PauseModeIntegrationTest
```

Expected: FAIL (campo `pause` desconhecido no PATCH).

- [ ] **Step 4: Implementar**

4a. `backend/src/main/java/bio/ramo/api/page/PauseInfo.java` (padrão do `PixInfo`):

```java
package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.time.LocalDate;

/** Modo férias: aviso no topo da página pública, sem despublicar. */
@Embeddable
public class PauseInfo {

    @Column(name = "pause_enabled", nullable = false)
    private boolean enabled = false;

    @Column(name = "pause_message", length = 200)
    private String message;

    @Column(name = "pause_until")
    private LocalDate until;

    public boolean isEnabled() { return enabled; }

    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public String getMessage() { return message; }

    public void setMessage(String message) { this.message = message; }

    public LocalDate getUntil() { return until; }

    public void setUntil(LocalDate until) { this.until = until; }
}
```

(Formate getters/setters em linhas separadas se for o estilo de `PixInfo.java` — siga o arquivo vizinho.)

4b. `Page.java` — ao lado dos embeddables existentes:

```java
    @Embedded
    private PauseInfo pause = new PauseInfo();

    public PauseInfo getPause() { return pause; }
```

4c. `UpdatePageRequest` — componente novo NO FIM do record principal: `@Valid PauseInput pause`, e o record aninhado (import `org.openapitools.jackson.nullable.JsonNullable` e `java.time.LocalDate` — confira o pacote exato do JsonNullable usado em ThemeInput):

```java
    public record PauseInput(
            Boolean enabled,
            @Size(max = 200, message = "é longa demais") String message,
            JsonNullable<LocalDate> until) {}
```

4d. `PageService` — chamada `applyPause(page, req.pause());` junto das outras `apply*`, e:

```java
    // PLAN-GATE: Pro (modo férias)
    private void applyPause(Page page, UpdatePageRequest.PauseInput p) {
        if (p == null) return;
        PauseInfo pause = page.getPause();
        if (p.enabled() != null) pause.setEnabled(p.enabled());
        if (p.message() != null) pause.setMessage(blankToNull(p.message()));
        // JsonNullable: omitido mantém; null explícito limpa; valor substitui.
        if (p.until() != null && p.until().isPresent()) pause.setUntil(p.until().get());
    }
```

`toResponse` passa `new MyPageResponse.PauseDto(pause.isEnabled(), pause.getMessage(), pause.getUntil())`.

4e. DTOs — `MyPageResponse`: componente `PauseDto pause` NO FIM + `public record PauseDto(boolean enabled, String message, java.time.LocalDate until) {}`. `PublicPageResponse`: componente `PauseDto pause` NO FIM + `public record PauseDto(boolean active, String message, java.time.LocalDate until) {}`.

4f. `PublicPageService` — montar o dto computado (helper privado; use o mesmo fallback de fuso do `OpenNowService` — copie a lógica de resolução segura de `ZoneId` que já existe lá):

```java
    private PublicPageResponse.PauseDto toPauseDto(Page page) {
        PauseInfo pause = page.getPause();
        if (!pause.isEnabled()) {
            return new PublicPageResponse.PauseDto(false, null, null);
        }
        java.time.ZoneId zone;
        try {
            zone = java.time.ZoneId.of(page.getOpenNow().getTimezone());
        } catch (Exception e) {
            zone = java.time.ZoneId.of("America/Sao_Paulo");
        }
        java.time.LocalDate today = java.time.LocalDate.now(zone);
        boolean active = pause.getUntil() == null || !today.isAfter(pause.getUntil());
        if (!active) {
            return new PublicPageResponse.PauseDto(false, null, null);
        }
        return new PublicPageResponse.PauseDto(true, pause.getMessage(), pause.getUntil());
    }
```

Atualizar TODOS os sites `new PublicPageResponse(...)` / `new MyPageResponse(...)` com o argumento novo no fim.

- [ ] **Step 5: Rodar e ver passar**

```bash
.\mvnw.cmd verify
```

Expected: PASS (incluindo suíte inteira — records mudaram).

- [ ] **Step 6: Atualizar docs**

- `docs/api-painel.md`: `pause` no PATCH (`enabled`, `message` ≤200 com branco=limpa, `until` data ISO com null=limpa/omitido=mantém) e na resposta.
- `docs/api-contrato.md`: `pause` na resposta pública (`active` computado no fuso da página; quando inativo, `message`/`until` vêm null).

- [ ] **Step 7: Commit**

```bash
git add src/main/resources/db/migration/V9__modo_ferias.sql src/main/java/bio/ramo/api/page/PauseInfo.java src/main/java/bio/ramo/api/page/Page.java src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java src/main/java/bio/ramo/api/page/PageService.java src/main/java/bio/ramo/api/page/PublicPageService.java src/main/java/bio/ramo/api/page/dto/MyPageResponse.java src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java src/test/java/bio/ramo/api/page/PauseModeIntegrationTest.java ../docs/api-painel.md ../docs/api-contrato.md
git commit -m "feat: modo ferias no backend (V9, PATCH e exposicao publica)"
```

---

### Task 7: Frontend — modo férias (card no painel + banner na página pública)

**Files:**
- Create: `frontend/src/components/PauseBanner/PauseBanner.tsx` + `PauseBanner.css`
- Create: `frontend/src/utils/pausePreview.ts`
- Modify: `frontend/src/types/page.ts`, `frontend/src/types/admin.ts`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/components/admin/sections/ExtrasSection.tsx`
- Modify: `frontend/src/pages/admin/EditorPage.tsx`
- Modify: `frontend/src/utils/adminPreviewMapper.ts`
- Test: `frontend/src/components/PauseBanner/PauseBanner.test.tsx`, `frontend/src/utils/pausePreview.test.ts`

**Interfaces:**
- Consumes: shape da Task 6 (`pause` público `{active, message, until}`; My `{enabled, message, until}`; PATCH `pause.until: string | null`).
- Produces: `PauseBanner({ pause: PausePublic })`; `computePausePreview(timezone: string, enabled: boolean, until: string | null) -> boolean`; `PauseSlice { enabled: boolean; message: string; until: string }` na ExtrasSection.

- [ ] **Step 1: Tipos**

`types/page.ts`:

```ts
export interface PausePublic {
  active: boolean;
  message: string | null;
  until: string | null; // ISO "2026-07-20"
}
```

e em `PublicPageData`: `pause?: PausePublic;` (opcional — mocks intocados).

`types/admin.ts`:

```ts
export interface MyPause { enabled: boolean; message: string | null; until: string | null; }
```

`MyPageResponse` ganha `pause: MyPause;` e `UpdatePageRequest` ganha:

```ts
  pause?: { enabled?: boolean; message?: string; until?: string | null };
```

- [ ] **Step 2: Escrever os testes que falham**

`frontend/src/utils/pausePreview.test.ts` (env node, sem pragma):

```ts
import { describe, expect, it } from 'vitest';
import { computePausePreview } from './pausePreview';

function isoDaysFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

describe('computePausePreview', () => {
  it('desligado nunca está ativo', () => {
    expect(computePausePreview('America/Sao_Paulo', false, null)).toBe(false);
  });
  it('ligado sem data fica ativo', () => {
    expect(computePausePreview('America/Sao_Paulo', true, null)).toBe(true);
  });
  it('data futura mantém ativo; data passada desativa', () => {
    expect(computePausePreview('America/Sao_Paulo', true, isoDaysFromNow(3))).toBe(true);
    expect(computePausePreview('America/Sao_Paulo', true, isoDaysFromNow(-2))).toBe(false);
  });
  it('fuso inválido não explode (usa o fuso local)', () => {
    expect(computePausePreview('Fuso/Invalido', true, isoDaysFromNow(3))).toBe(true);
  });
});
```

`frontend/src/components/PauseBanner/PauseBanner.test.tsx`:

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PauseBanner } from './PauseBanner';

afterEach(() => {
  cleanup();
});

describe('PauseBanner', () => {
  it('mostra a mensagem do dono e a data de retorno', () => {
    render(<PauseBanner pause={{ active: true, message: 'Fomos respirar mato.', until: '2026-07-20' }} />);
    expect(screen.getByText('Fomos respirar mato.')).toBeInTheDocument();
    expect(screen.getByText('Voltamos em 20/07')).toBeInTheDocument();
  });

  it('usa a mensagem padrão quando o dono não escreveu e omite a linha de data sem until', () => {
    render(<PauseBanner pause={{ active: true, message: null, until: null }} />);
    expect(screen.getByText('Estamos em uma pausa. Voltamos em breve.')).toBeInTheDocument();
    expect(screen.queryByText(/^Voltamos em/)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL (módulos não existem).

- [ ] **Step 4: Implementar**

4a. `frontend/src/utils/pausePreview.ts`:

```ts
/** Espelho client-side do cálculo do backend: pausa ativa = ligada e hoje ≤ data de retorno. */
export function computePausePreview(timezone: string, enabled: boolean, until: string | null): boolean {
  if (!enabled) return false;
  if (!until) return true;
  let todayIso: string;
  try {
    // en-CA formata como YYYY-MM-DD — comparável com o ISO do backend.
    todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  } catch {
    todayIso = new Intl.DateTimeFormat('en-CA').format(new Date());
  }
  return todayIso <= until;
}
```

4b. `frontend/src/components/PauseBanner/PauseBanner.tsx`:

```tsx
import type { PausePublic } from '../../types/page';
import './PauseBanner.css';

const DEFAULT_MESSAGE = 'Estamos em uma pausa. Voltamos em breve.';

/** Aviso do modo férias: destaque discreto no topo — é um recado, não um erro. */
export function PauseBanner({ pause }: { pause: PausePublic }) {
  const untilLabel = pause.until ? `Voltamos em ${pause.until.slice(8, 10)}/${pause.until.slice(5, 7)}` : null;
  return (
    <div className="pause-banner" role="status">
      <span className="pause-banner__leaf" aria-hidden="true">🌿</span>
      <div className="pause-banner__text">
        <p className="pause-banner__message">{pause.message?.trim() || DEFAULT_MESSAGE}</p>
        {untilLabel ? <p className="pause-banner__until">{untilLabel}</p> : null}
      </div>
    </div>
  );
}
```

`PauseBanner.css` (tokens do tema do dono, como o PixButton):

```css
.pause-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: 12px 16px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--color-accent);
  border-radius: var(--radius-link);
}

.pause-banner__leaf {
  font-size: 1.1rem;
  line-height: 1.4;
}

.pause-banner__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pause-banner__message {
  margin: 0;
  font-size: 0.9375rem;
  color: var(--card-text, var(--color-text));
  white-space: pre-line;
}

.pause-banner__until {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--card-text, var(--color-text)) 72%, transparent);
}
```

4c. `PageRenderer.tsx` — logo após o `<ProfileHeader ... />` e antes do badge de aberto agora:

```tsx
{data.pause?.active ? <PauseBanner pause={data.pause} /> : null}
```

(import `{ PauseBanner } from '../PauseBanner/PauseBanner';`)

4d. `ExtrasSection.tsx` — card novo "Modo férias" (PRIMEIRO card da seção, acima do Aberto agora), com props novas no padrão dos outros extras:

```ts
export interface PauseSlice { enabled: boolean; message: string; until: string; }
```

props adicionais: `pause: PauseSlice; onPauseChange: (patch: Partial<PauseSlice>) => void; pauseStatus: SaveStatus; onRetryPause: () => void;`

JSX do card (mesmo esqueleto dos vizinhos — `adm-card adm-panel`, `section-header`, `SaveIndicator`, `adm-toggle`):

```tsx
<div className="adm-card adm-panel">
  <div className="section-header">
    <div>
      <h3 className="adm-section-title">Modo férias</h3>
      <p className="adm-section-help">
        Pausa a página com um aviso no topo — os links continuam visíveis e nada é despublicado.
      </p>
    </div>
    <SaveIndicator status={props.pauseStatus} onRetry={props.onRetryPause} />
  </div>
  <label className="adm-toggle">
    <input
      type="checkbox"
      checked={props.pause.enabled}
      onChange={(e) => props.onPauseChange({ enabled: e.target.checked })}
    />
    <span>Página em pausa</span>
  </label>
  {props.pause.enabled ? (
    <div className="section-grid section-grid--2">
      <div className="adm-field">
        <label className="adm-label" htmlFor="pause-message">Mensagem do aviso</label>
        <input
          id="pause-message"
          className="adm-input"
          placeholder="Voltamos em 20/07 🌿"
          maxLength={200}
          value={props.pause.message}
          onChange={(e) => props.onPauseChange({ message: e.target.value })}
        />
      </div>
      <div className="adm-field">
        <label className="adm-label" htmlFor="pause-until">Volta em (opcional)</label>
        <input
          id="pause-until"
          className="adm-input"
          type="date"
          value={props.pause.until}
          onChange={(e) => props.onPauseChange({ until: e.target.value })}
        />
        <p className="adm-help">Depois dessa data o aviso some sozinho.</p>
      </div>
    </div>
  ) : null}
</div>
```

4e. `EditorPage.tsx` — slice + save + wiring (padrão idêntico ao pix):

```ts
const DEFAULT_PAUSE: PauseSlice = { enabled: false, message: '', until: '' };

const pauseSlice: PauseSlice = page
  ? {
      enabled: page.pause.enabled,
      message: page.pause.message ?? '',
      until: page.pause.until ?? '',
    }
  : DEFAULT_PAUSE;

const pauseSave = useAutosave(pauseSlice, async (v) => {
  const updated = await api.patchMyPage({
    pause: { enabled: v.enabled, message: v.message, until: v.until === '' ? null : v.until },
  });
  setPage((p) => (p ? { ...p, pause: updated.pause } : updated));
}, { enabled: ready });

function updatePause(patch: Partial<PauseSlice>) {
  if (!page) return;
  setPage({ ...page, pause: { ...page.pause, ...patch } });
}
```

Incluir `pauseSave.status` no `combineStatus(...)` geral e `pauseSave.retry` no `retryAll()`; passar `pause={pauseSlice} onPauseChange={updatePause} pauseStatus={pauseSave.status} onRetryPause={pauseSave.retry}` à `ExtrasSection`.

4f. `adminPreviewMapper.ts` — preview computa `active` no cliente:

```ts
import { computePausePreview } from './pausePreview';
// ... no objeto retornado:
pause: {
  active: computePausePreview(page.openNow.timezone, page.pause.enabled, page.pause.until),
  message: page.pause.message,
  until: page.pause.until,
},
```

- [ ] **Step 5: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS. Nota: o `ExtrasSection.test.tsx` da Task 4 ganha as props novas obrigatórias — atualize o helper `renderExtras` com `pause={{ enabled: false, message: '', until: '' }} onPauseChange={noop} pauseStatus="idle" onRetryPause={noop}`.

- [ ] **Step 6: Commit**

```bash
git add src/types/page.ts src/types/admin.ts src/utils/pausePreview.ts src/utils/pausePreview.test.ts src/components/PauseBanner src/components/PageRenderer/PageRenderer.tsx src/components/admin/sections/ExtrasSection.tsx src/components/admin/sections/ExtrasSection.test.tsx src/pages/admin/EditorPage.tsx src/utils/adminPreviewMapper.ts
git commit -m "feat: modo ferias no painel e banner na pagina publica"
```

---

### Task 8: Construtor de link wa.me com mensagem pronta (só frontend)

**Files:**
- Create: `frontend/src/utils/waMe.ts`
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Modify: `frontend/src/components/admin/sections/LinksSection.tsx` (prop `defaultWhatsPhone`)
- Modify: `frontend/src/pages/admin/EditorPage.tsx` (passa o telefone do vCard)
- Modify: `frontend/src/components/admin/sections/sections.css`
- Test: `frontend/src/utils/waMe.test.ts`, casos novos em `frontend/src/components/admin/sections/LinkEditorCard.test.tsx`

**Interfaces:**
- Consumes: campo `url` existente do link (o helper só PREENCHE o campo — zero mudança de schema, decisão do portão); `page.vcard.phone` para pré-preencher.
- Produces: `normalizeBrPhone(raw: string) -> string | null` (retorna `55DDDNÚMERO` só dígitos, ou null se inválido) e `buildWaMeUrl(phone: string, text?: string) -> string | null`. A Task 12 (catálogo) REUSA `buildWaMeUrl` na página pública.

- [ ] **Step 1: Escrever os testes que falham**

`frontend/src/utils/waMe.test.ts` (env node):

```ts
import { describe, expect, it } from 'vitest';
import { buildWaMeUrl, normalizeBrPhone } from './waMe';

describe('normalizeBrPhone', () => {
  it('aceita celular BR com máscara e adiciona o 55', () => {
    expect(normalizeBrPhone('(11) 99999-0000')).toBe('5511999990000');
  });
  it('aceita fixo BR (10 dígitos)', () => {
    expect(normalizeBrPhone('11 3333-4444')).toBe('551133334444');
  });
  it('aceita número já com 55 (com ou sem +)', () => {
    expect(normalizeBrPhone('+55 11 99999-0000')).toBe('5511999990000');
    expect(normalizeBrPhone('5511999990000')).toBe('5511999990000');
  });
  it('rejeita números curtos ou longos demais', () => {
    expect(normalizeBrPhone('9999')).toBeNull();
    expect(normalizeBrPhone('551199999000012')).toBeNull();
    expect(normalizeBrPhone('')).toBeNull();
  });
});

describe('buildWaMeUrl', () => {
  it('monta a URL sem mensagem', () => {
    expect(buildWaMeUrl('(11) 99999-0000')).toBe('https://wa.me/5511999990000');
  });
  it('monta a URL com a mensagem URL-encoded', () => {
    expect(buildWaMeUrl('11999990000', 'Olá! Vi seu Ramo 🌿')).toBe(
      'https://wa.me/5511999990000?text=Ol%C3%A1!%20Vi%20seu%20Ramo%20%F0%9F%8C%BF',
    );
  });
  it('ignora mensagem em branco', () => {
    expect(buildWaMeUrl('11999990000', '   ')).toBe('https://wa.me/5511999990000');
  });
  it('devolve null para telefone inválido', () => {
    expect(buildWaMeUrl('123', 'oi')).toBeNull();
  });
});
```

Atenção ao encoding esperado: `encodeURIComponent` NÃO escapa `!` — o literal acima está correto (`Ol%C3%A1!%20...`).

Casos novos no `LinkEditorCard.test.tsx` (acrescentar ao arquivo existente, sem tocar nos casos atuais):

```tsx
describe('LinkEditorCard — gerador de link do WhatsApp', () => {
  it('abre o mini-form com o telefone pré-preenchido e escreve a URL no campo', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={baseLink}
        defaultWhatsPhone="+5511999990000"
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /gerar link do whatsapp/i }));
    expect(screen.getByLabelText('Telefone (com DDD)')).toHaveValue('+5511999990000');
    fireEvent.change(screen.getByLabelText('Mensagem pronta (opcional)'), {
      target: { value: 'Olá! Quero agendar.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /usar este link/i }));
    expect(onChangeLocal).toHaveBeenCalledWith({
      url: 'https://wa.me/5511999990000?text=Ol%C3%A1!%20Quero%20agendar.',
    });
  });

  it('mostra erro claro para telefone inválido e não escreve a URL', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={baseLink}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /gerar link do whatsapp/i }));
    fireEvent.change(screen.getByLabelText('Telefone (com DDD)'), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /usar este link/i }));
    expect(screen.getByText('Confira o DDD e o número — ex.: (11) 99999-0000.')).toBeInTheDocument();
    expect(onChangeLocal).not.toHaveBeenCalled();
  });

  it('não mostra o gerador em blocos de texto', () => {
    renderCard({ ...baseLink, id: 't9', title: 'Aviso', url: null, kind: 'texto', body: 'x' });
    expect(screen.queryByRole('button', { name: /gerar link do whatsapp/i })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL.

- [ ] **Step 3: Implementar**

3a. `frontend/src/utils/waMe.ts`:

```ts
/**
 * Normaliza telefone brasileiro para o formato do wa.me: 55 + DDD + número, só dígitos.
 * Aceita máscara, +55 e número já internacionalizado. Retorna null se não parecer BR válido.
 */
export function normalizeBrPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const national = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (national.length < 10 || national.length > 11) return null;
  return `55${national}`;
}

/** Monta https://wa.me/55...?text=... com a mensagem URL-encoded. */
export function buildWaMeUrl(phone: string, text?: string): string | null {
  const normalized = normalizeBrPhone(phone);
  if (!normalized) return null;
  const message = text?.trim();
  return message
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${normalized}`;
}
```

3b. `LinkEditorCard.tsx` — prop nova opcional `defaultWhatsPhone?: string` na interface. Estado local:

```tsx
const [waOpen, setWaOpen] = useState(false);
const [waPhone, setWaPhone] = useState('');
const [waText, setWaText] = useState('');
const [waErro, setWaErro] = useState<string | null>(null);
```

Botão de abrir (junto ao campo de URL, só quando `!isTexto` — na Task 11 também ficará fora do produto):

```tsx
<button
  type="button"
  className="adm-btn adm-btn--ghost adm-btn--sm"
  onClick={() => {
    setWaOpen((v) => {
      const next = !v;
      if (next && waPhone === '') setWaPhone(defaultWhatsPhone ?? '');
      return next;
    });
    setWaErro(null);
  }}
>
  Gerar link do WhatsApp
</button>
```

Mini-form inline (renderizado logo abaixo do campo de URL quando `waOpen`; padrão visual do form de excluir — inline, sem modal):

```tsx
{waOpen ? (
  <div className="wa-builder">
    <div className="adm-field">
      <label className="adm-label" htmlFor={`wa-phone-${link.id}`}>Telefone (com DDD)</label>
      <input
        id={`wa-phone-${link.id}`}
        className="adm-input adm-input--mono"
        placeholder="(11) 99999-0000"
        maxLength={20}
        value={waPhone}
        onChange={(e) => setWaPhone(e.target.value)}
      />
    </div>
    <div className="adm-field">
      <label className="adm-label" htmlFor={`wa-text-${link.id}`}>Mensagem pronta (opcional)</label>
      <textarea
        id={`wa-text-${link.id}`}
        className="adm-textarea"
        rows={2}
        maxLength={300}
        placeholder="Olá! Vim pelo seu Ramo e quero agendar um horário."
        value={waText}
        onChange={(e) => setWaText(e.target.value)}
      />
    </div>
    {waErro ? <p className="adm-error-text">{waErro}</p> : null}
    <div className="wa-builder__actions">
      <button
        type="button"
        className="adm-btn adm-btn--primary adm-btn--sm"
        onClick={() => {
          const url = buildWaMeUrl(waPhone, waText);
          if (!url) {
            setWaErro('Confira o DDD e o número — ex.: (11) 99999-0000.');
            return;
          }
          onChangeLocal({ url });
          setWaOpen(false);
          setWaErro(null);
        }}
      >
        Usar este link
      </button>
      <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => setWaOpen(false)}>
        Cancelar
      </button>
    </div>
  </div>
) : null}
```

(import `{ buildWaMeUrl } from '../../../utils/waMe';`.) IMPORTANTE: `onChangeLocal({ url })` alimenta o slice do autosave existente — o PATCH parte do fluxo normal; nada novo de API.

3c. `sections.css`:

```css
.wa-builder {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px dashed var(--adm-border);
  border-radius: 8px;
  margin-top: 8px;
}

.wa-builder__actions {
  display: flex;
  gap: 8px;
}
```

3d. `LinksSection.tsx` — prop nova `defaultWhatsPhone?: string` na interface; repassar `defaultWhatsPhone={defaultWhatsPhone}` no `<LinkEditorCard ...>`. `EditorPage.tsx`: `<LinksSection groups={...} setGroups={...} defaultWhatsPhone={page?.vcard.phone ?? ''} />`.

- [ ] **Step 4: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/utils/waMe.ts src/utils/waMe.test.ts src/components/admin/sections/LinkEditorCard.tsx src/components/admin/sections/LinkEditorCard.test.tsx src/components/admin/sections/LinksSection.tsx src/components/admin/sections/sections.css src/pages/admin/EditorPage.tsx
git commit -m "feat: construtor de link do WhatsApp com mensagem pronta no editor"
```

---

### Task 9: Kit de divulgação impresso — `/painel/divulgacao`

**Files:**
- Create: `frontend/src/pages/admin/DivulgacaoPage.tsx` + `DivulgacaoPage.css`
- Modify: `frontend/src/App.tsx` (rota)
- Modify: `frontend/src/components/admin/AppShell/AppShell.tsx` (item de nav)
- Test: `frontend/src/pages/admin/DivulgacaoPage.test.tsx`

**Interfaces:**
- Consumes: `api.getMyPage()`, `api.qrCodeUrl(slug, 'svg')`, `api.publicPageUrl(slug)` (todos existentes em `adminClient.ts`).
- Produces: rota `/painel/divulgacao` sob `AppShell`; nenhum backend novo. Decisão do portão: HTML de impressão, layout neutro de alta legibilidade com a cor de acento do dono como detalhe.

- [ ] **Step 1: Escrever o teste que falha**

`frontend/src/pages/admin/DivulgacaoPage.test.tsx`:

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MyPageResponse } from '../../types/admin';

const basePage = {
  slug: 'cafejardim',
  displayName: 'Café Jardim',
  bio: '',
  avatarUrl: null,
  published: true,
  seoTitle: null,
  seoDescription: null,
  theme: {
    preset: 'mata',
    accentColor: '#D8517E',
    buttonShape: 'arredondado',
    fontPair: 'organico',
    showStem: false,
    livingTheme: true,
  },
  openNow: { enabled: false, timezone: 'America/Sao_Paulo' },
  pix: { enabled: false, keyType: null, key: null, merchantName: null, suggestedAmounts: [] },
  vcard: { enabled: false, phone: null, email: null },
  social: [],
  hours: [],
  pause: { enabled: false, message: null, until: null },
} as unknown as MyPageResponse;

vi.mock('../../api/adminClient', async () => {
  const real = await vi.importActual<typeof import('../../api/adminClient')>('../../api/adminClient');
  return { ...real, getMyPage: vi.fn(async () => basePage) };
});

import * as api from '../../api/adminClient';
import { DivulgacaoPage } from './DivulgacaoPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DivulgacaoPage', () => {
  it('renderiza os três formatos de impressão com QR e endereço da página', async () => {
    render(<DivulgacaoPage />);
    await waitFor(() => {
      expect(screen.getAllByRole('img', { name: /qr code da sua página/i })).toHaveLength(3);
    });
    expect(document.querySelectorAll('.print-sheet')).toHaveLength(3);
    expect(screen.getAllByText(/cafejardim/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeInTheDocument();
  });

  it('avisa quando a página não está publicada (o QR exige página publicada)', async () => {
    vi.mocked(api.getMyPage).mockResolvedValueOnce({ ...basePage, published: false } as MyPageResponse);
    render(<DivulgacaoPage />);
    await waitFor(() => {
      expect(screen.getByText(/publique sua página para gerar o qr/i)).toBeInTheDocument();
    });
    expect(document.querySelectorAll('.print-sheet')).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL (página não existe).

- [ ] **Step 3: Implementar**

3a. `frontend/src/pages/admin/DivulgacaoPage.tsx`:

```tsx
import { useEffect, useState } from 'react';
import * as api from '../../api/adminClient';
import type { MyPageResponse } from '../../types/admin';
import './DivulgacaoPage.css';

interface SheetSpec {
  id: 'a6' | 'a5' | 'a4';
  nome: string;
  uso: string;
}

const SHEETS: SheetSpec[] = [
  { id: 'a6', nome: 'A6', uso: 'para a mesa' },
  { id: 'a5', nome: 'A5', uso: 'para o balcão' },
  { id: 'a4', nome: 'A4', uso: 'para a vitrine' },
];

/** Kit de divulgação: QR da página pronto para imprimir em 3 formatos.
 * Layout neutro de alta legibilidade — só a cor de acento do dono como detalhe
 * (material impresso precisa funcionar em papel branco e impressora ruim). */
// PLAN-GATE: Pro (kit de divulgação)
export function DivulgacaoPage() {
  const [page, setPage] = useState<MyPageResponse | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .getMyPage()
      .then((p) => {
        if (alive) setPage(p);
      })
      .catch(() => {
        if (alive) setErro(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (erro) return <p className="adm-empty">Não foi possível carregar sua página. Recarregue e tente de novo.</p>;
  if (!page) return <p className="adm-empty">Carregando…</p>;

  const endereco = `${window.location.host}/${page.slug}`;

  return (
    <div className="adm-panel divulgacao">
      <header className="adm-page-header divulgacao__intro">
        <div>
          <h2 className="adm-screen-title">Divulgação</h2>
          <p className="adm-section-help">
            Imprima o QR da sua página e deixe na mesa, no balcão ou na vitrine. O navegador gera o
            PDF: use “Salvar como PDF” na janela de impressão.
          </p>
        </div>
        {page.published ? (
          <button type="button" className="adm-btn adm-btn--primary" onClick={() => window.print()}>
            Imprimir
          </button>
        ) : null}
      </header>

      {!page.published ? (
        <p className="adm-empty">Publique sua página para gerar o QR — o kit usa o endereço público.</p>
      ) : (
        <div className="divulgacao__sheets">
          {SHEETS.map((sheet) => (
            <section
              key={sheet.id}
              className={`print-sheet print-sheet--${sheet.id}`}
              aria-label={`Cartaz ${sheet.nome} ${sheet.uso}`}
            >
              <p className="print-sheet__formato" aria-hidden="true">
                {sheet.nome} · {sheet.uso}
              </p>
              <div className="print-sheet__inner" style={{ borderColor: page.theme.accentColor }}>
                <h3 className="print-sheet__nome">{page.displayName}</h3>
                <img
                  className="print-sheet__qr"
                  src={api.qrCodeUrl(page.slug, 'svg')}
                  alt="QR Code da sua página"
                />
                <p className="print-sheet__instrucao">Aponte a câmera do celular</p>
                <p className="print-sheet__slug" style={{ color: page.theme.accentColor }}>
                  {endereco}
                </p>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
```

3b. `DivulgacaoPage.css` — preview na tela + `@media print` (esconde o chrome do painel; uma folha por página):

```css
.divulgacao__sheets {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}

.print-sheet {
  background: #ffffff;
  color: #1a1a1a;
  box-shadow: var(--adm-shadow);
  border-radius: 4px;
  padding: 16px;
}

.print-sheet__formato {
  margin: 0 0 8px;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--adm-text-muted);
}

.print-sheet__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  border: 3px solid #1a1a1a; /* sobrescrito inline pela cor de acento do dono */
  border-radius: 12px;
  padding: 24px 20px;
}

.print-sheet__nome {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #1a1a1a;
}

.print-sheet__qr {
  width: 100%;
  max-width: 220px;
  height: auto;
}

.print-sheet__instrucao {
  margin: 0;
  font-size: 0.9rem;
  color: #1a1a1a;
}

.print-sheet__slug {
  margin: 0;
  font-family: var(--adm-font-mono, monospace);
  font-weight: 600;
  font-size: 1rem;
  word-break: break-all;
}

/* Tamanhos aproximados de preview na tela (escala reduzida) */
.print-sheet--a6 { width: 210px; }
.print-sheet--a5 { width: 280px; }
.print-sheet--a4 { width: 380px; }

@media print {
  /* Só as folhas imprimem — o chrome do painel some. */
  .adm-sidebar,
  .adm-topbar,
  .adm-bottomnav,
  .divulgacao__intro,
  .print-sheet__formato {
    display: none !important;
  }

  .divulgacao__sheets {
    display: block;
  }

  .print-sheet {
    box-shadow: none;
    border-radius: 0;
    padding: 0;
    page-break-after: always;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Dimensões reais de papel; margens ficam por conta do @page. */
  .print-sheet--a6 { width: 105mm; height: 148mm; }
  .print-sheet--a5 { width: 148mm; height: 210mm; }
  .print-sheet--a4 { width: 210mm; height: 297mm; }

  .print-sheet--a4 .print-sheet__qr { max-width: 120mm; }
  .print-sheet--a5 .print-sheet__qr { max-width: 90mm; }
  .print-sheet--a6 .print-sheet__qr { max-width: 65mm; }
  .print-sheet--a4 .print-sheet__nome { font-size: 28pt; }
  .print-sheet--a5 .print-sheet__nome { font-size: 20pt; }
  .print-sheet--a4 .print-sheet__slug { font-size: 16pt; }
}

@page {
  margin: 10mm;
}
```

IMPORTANTE: confira os nomes reais das classes do chrome do AppShell (`adm-sidebar`, `adm-topbar`, `adm-bottomnav`) em `AppShell.tsx`/`admin.css` e ajuste os seletores do `@media print` para os nomes exatos.

3c. `App.tsx` — dentro do bloco `/painel`:

```tsx
<Route path="divulgacao" element={<DivulgacaoPage />} />
```

3d. `AppShell.tsx` — item novo em `NAV_ITEMS` (depois de Saúde), com ícone no padrão dos vizinhos (stroke, viewBox 24):

```tsx
{ to: '/painel/divulgacao', label: 'Divulgação', icon: MegaphoneIcon, end: false },
```

```tsx
function MegaphoneIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
      <path d="M14 8.5a4 4 0 0 1 0 7" />
      <path d="M17 6a8 8 0 0 1 0 12" />
    </svg>
  );
}
```

(Confira a assinatura exata dos ícones vizinhos — se recebem props, espelhe.)

- [ ] **Step 4: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS.

- [ ] **Step 5: Verificação manual de impressão**

Com backend + frontend de pé, logar com a conta demo, abrir `/painel/divulgacao`, `Ctrl+P` e conferir no preview do Chrome: 3 páginas, uma folha por página, nada cortado nas margens, QR grande e nítido. (O teste físico de escaneabilidade a 1 m fica para o dono do produto — registrar no summary.)

- [ ] **Step 6: Commit**

```bash
git add src/pages/admin/DivulgacaoPage.tsx src/pages/admin/DivulgacaoPage.css src/pages/admin/DivulgacaoPage.test.tsx src/App.tsx src/components/admin/AppShell/AppShell.tsx
git commit -m "feat: kit de divulgacao impresso em /painel/divulgacao"
```

---

### Task 10: Backend — produto no catálogo (migration V10, kind='produto', preço em centavos)

**Files:**
- Create: `backend/src/main/resources/db/migration/V10__catalogo_produto.sql`
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java` (LinkDto)
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java` (site do LinkDto)
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicController.java` (registerClick conta produto)
- Modify: `backend/src/main/java/bio/ramo/api/config/DevDataSeeder.java` (catálogo demo)
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/link/CatalogoProdutoIntegrationTest.java`

**Interfaces:**
- Consumes: padrão `kind` da Fase 1 (`texto`); `validateUrl`; factory `Link.textBlock` como modelo.
- Produces: `kind='produto'` com `priceCents` (centavos, `Integer`, `@Min(1)`); `LinkResponse` e `PublicPageResponse.LinkDto` ganham `Integer priceCents` como ÚLTIMO componente; `Link.product(LinkGroup, String title, int priceCents, int position)`; cliques de produto CONTAM no analytics. Tasks 11–12 consomem `priceCents` e `kind:'produto'` no JSON.

- [ ] **Step 1: Migration V10**

`backend/src/main/resources/db/migration/V10__catalogo_produto.sql`:

```sql
-- V10__catalogo_produto.sql
-- Item de catálogo: link com kind='produto'. Preço SEMPRE em centavos (int) — nunca float. BRL fixo.
ALTER TABLE link ADD COLUMN price_cents INTEGER;
```

- [ ] **Step 2: Escrever o teste que falha**

`backend/src/test/java/bio/ramo/api/link/CatalogoProdutoIntegrationTest.java` — MESMO esqueleto PER_CLASS + `@BeforeAll` register/login das Tasks 2/6, IP **`10.77.0.8`**, e-mail `produtotester@exemplo.com`, slug `produtotester`, displayName `Produto`. Além do `token`, guarde `groupId` criado no `@BeforeAll`:

```java
    private String token;
    private String groupId;

    @BeforeAll
    void setup() throws Exception {
        // ... register + login como nas outras classes (IP 10.77.0.8) ...
        var group = mvc.perform(post("/api/v1/my/groups")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andReturn();
        groupId = mapper.readTree(group.getResponse().getContentAsString()).get("id").asText();
    }
```

Testes:

```java
    @Test
    void criaProdutoComPrecoSemUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Bolo de fubá","kind":"produto","priceCents":1800}"""
                                .formatted(groupId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kind").value("produto"))
                .andExpect(jsonPath("$.priceCents").value(1800))
                .andExpect(jsonPath("$.url").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void produtoSemPrecoRetorna400() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Sem preço","kind":"produto"}""".formatted(groupId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("O preço do produto é obrigatório."));
    }

    @Test
    void precoZeroOuNegativoRetorna400() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Grátis?","kind":"produto","priceCents":0}"""
                                .formatted(groupId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void atualizaPrecoDeProdutoEIgnoraPrecoEmLinkComum() throws Exception {
        String produtoId = criarProduto("Café 250g", 3200);
        mvc.perform(patch("/api/v1/my/links/" + produtoId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priceCents\":3500}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceCents").value(3500));

        var comum = mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Site","url":"https://exemplo.com"}""".formatted(groupId)))
                .andReturn();
        String comumId = mapper.readTree(comum.getResponse().getContentAsString()).get("id").asText();
        mvc.perform(patch("/api/v1/my/links/" + comumId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"priceCents\":9900}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceCents").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void paginaPublicaExpoeProdutoEPrecoECliqueConta() throws Exception {
        String produtoId = criarProduto("Trufa", 900);
        mvc.perform(patch("/api/v1/my/page")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/public/pages/produtotester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.groups[0].links[?(@.id == '%s')].priceCents".formatted(produtoId))
                        .value(org.hamcrest.Matchers.contains(900)));

        // Clique em produto conta (produto não tem URL, mas o destino wa.me é real).
        mvc.perform(post("/api/v1/public/pages/produtotester/links/" + produtoId + "/clicks"))
                .andExpect(status().isAccepted());
        String hoje = java.time.LocalDate.now().toString();
        mvc.perform(get("/api/v1/my/analytics").param("from", hoje).param("to", hoje)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clicks[?(@.linkId == '%s')].count".formatted(produtoId))
                        .value(org.hamcrest.Matchers.contains(1)));
    }

    private String criarProduto(String title, int priceCents) throws Exception {
        var res = mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"%s","kind":"produto","priceCents":%d}"""
                                .formatted(groupId, title, priceCents)))
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("id").asText();
    }
```

Confira os status codes reais dos endpoints existentes (POST /my/links pode responder 200 ou 201 — espelhe o que `TextBlockIntegrationTest` espera) e o shape exato de `/my/analytics` (campo `clicks[].linkId/count`) antes de rodar; ajuste os matchers se necessário SEM afrouxar a asserção.

- [ ] **Step 3: Rodar e ver falhar**

```bash
.\mvnw.cmd test -Dtest=CatalogoProdutoIntegrationTest
```

Expected: FAIL (`kind` produto rejeitado pelo @Pattern; `priceCents` desconhecido).

- [ ] **Step 4: Implementar**

4a. `Link.java` — campo + factory (ao lado de `textBlock`):

```java
    /** Preço em centavos (BRL). Só para kind='produto'. */
    @Column(name = "price_cents")
    private Integer priceCents;
```

```java
    /** Item de catálogo: produto com preço, sem URL — o botão de pedido monta o wa.me no cliente. */
    public static Link product(LinkGroup group, String title, int priceCents, int position) {
        Link l = new Link(group, title, null, position);
        l.kind = "produto";
        l.priceCents = priceCents;
        return l;
    }

    public Integer getPriceCents() { return priceCents; }

    public void setPriceCents(Integer priceCents) { this.priceCents = priceCents; }
```

4b. `LinkRequests.java` — em `CreateLink`: trocar o pattern do kind para `"link|texto|produto"` e adicionar NO FIM:

```java
        @Min(value = 1, message = "deve ser maior que zero")
        @Max(value = 99_999_999, message = "é alto demais")
        Integer priceCents
```

Em `UpdateLink`: adicionar NO FIM o mesmo `priceCents` com as mesmas anotações. (imports `jakarta.validation.constraints.Min/Max`.)

4c. `LinkService.createLink` — o branch de kind vira três casos (mantendo os dois existentes intactos):

```java
        String kind = (req.kind() == null || req.kind().isBlank()) ? "link" : req.kind();
        if (kind.equals("texto")) {
            if (req.body() == null || req.body().isBlank()) {
                throw ApiException.badRequest("O texto do bloco é obrigatório.");
            }
        } else if (kind.equals("produto")) {
            // PLAN-GATE: Pro (catálogo, até 50 itens)
            if (req.priceCents() == null) {
                throw ApiException.badRequest("O preço do produto é obrigatório.");
            }
        } else {
            if (req.url() == null || req.url().isBlank()) {
                throw ApiException.badRequest("A URL é obrigatória.");
            }
            validateUrl(req.url());
        }
```

Construção: `url` só para link comum — `new Link(group, req.title().trim(), kind.equals("link") ? req.url().trim() : null, position)`; depois de `setKind`, `if (kind.equals("produto")) link.setPriceCents(req.priceCents());` (o `body` continua exclusivo de texto). O tratamento existente de `imageUrl` (com `validateUrl` — dupla camada) vale para produto sem mudança.

`LinkService.updateLink` — junto dos guards por kind existentes:

```java
        if (req.priceCents() != null && link.getKind().equals("produto")) {
            link.setPriceCents(req.priceCents());
        }
```

4d. `LinkResponse` — componente `Integer priceCents` NO FIM; atualizar o(s) site(s) de construção (`toResponse` no LinkService — grep `new LinkResponse(`) com `link.getPriceCents()`.

4e. `PublicPageResponse.LinkDto` — componente `Integer priceCents` NO FIM; atualizar o site em `PublicPageService` com `link.getPriceCents()`.

4f. `PublicController.registerClick` — o guard atual ignora qualquer item sem URL; produto não tem URL mas o clique é real (abre o WhatsApp). Trocar a condição:

```java
        // Bloco de texto não tem destino; produto tem (wa.me montado no cliente) — conta.
        boolean semDestino = link.getUrl() == null && !"produto".equals(link.getKind());
        if (!link.isEnabled() || semDestino || !link.isVisibleAt(now)) {
            return ResponseEntity.accepted().build();
        }
```

(Adapte ao retorno exato do método atual — preserve o formato de resposta 202 existente.)

4g. `DevDataSeeder` — catálogo demo depois do grupo Delivery (confira o setter real do layout em `LinkGroup` — coluna `layout` da V2):

```java
        LinkGroup paraLevar = new LinkGroup(page, "Para levar", false, 2);
        paraLevar.setLayout("grade-2");
        groups.save(paraLevar);
        Link bolo = Link.product(paraLevar, "Bolo de fubá", 1800, 0);
        links.save(bolo);
        Link graos = Link.product(paraLevar, "Café em grãos 250g", 3200, 1);
        links.save(graos);
```

- [ ] **Step 5: Rodar e ver passar**

```bash
.\mvnw.cmd verify
```

Expected: PASS (suíte inteira — LinkResponse/LinkDto mudaram; atualize construções posicionais em testes existentes se houver).

- [ ] **Step 6: Atualizar docs**

- `docs/api-painel.md`: `kind` aceita `produto` no POST /my/links (`priceCents` obrigatório ≥1, centavos, BRL; sem `url`; `imageUrl` opcional); PATCH aceita `priceCents` (ignorado fora de produto); `priceCents` no LinkResponse.
- `docs/api-contrato.md`: `kind: "produto"` e `priceCents` nos links públicos; nota de que cliques de produto contam no analytics.

- [ ] **Step 7: Commit**

```bash
git add src/main/resources/db/migration/V10__catalogo_produto.sql src/main/java/bio/ramo/api/link/Link.java src/main/java/bio/ramo/api/link/dto/LinkRequests.java src/main/java/bio/ramo/api/link/dto/LinkResponse.java src/main/java/bio/ramo/api/link/LinkService.java src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java src/main/java/bio/ramo/api/page/PublicPageService.java src/main/java/bio/ramo/api/page/PublicController.java src/main/java/bio/ramo/api/config/DevDataSeeder.java src/test/java/bio/ramo/api/link/CatalogoProdutoIntegrationTest.java ../docs/api-painel.md ../docs/api-contrato.md
git commit -m "feat: item de catalogo kind=produto com preco em centavos (V10)"
```

---

### Task 11: Painel — editor de produto (preço em reais, foto por URL)

**Files:**
- Create: `frontend/src/utils/money.ts`
- Modify: `frontend/src/types/page.ts` (LinkKind), `frontend/src/types/admin.ts` (LinkResponse + requests)
- Modify: `frontend/src/components/admin/sections/LinksSection.tsx` (botão "+ Produto")
- Modify: `frontend/src/components/admin/sections/LinkEditorCard.tsx`
- Test: `frontend/src/utils/money.test.ts`, casos novos em `LinkEditorCard.test.tsx`

**Interfaces:**
- Consumes: contrato da Task 10 (`kind:'produto'`, `priceCents`).
- Produces: `LinkKind = 'link' | 'texto' | 'produto'`; `centsToBRLInput(cents) -> string` (`1800 -> '18,00'`, null -> `''`), `parseBRLToCents(input) -> number | null` (`'18,50' -> 1850`), `formatBRL(cents) -> string` (`'R$ 18,00'` via Intl — separador NBSP). A Task 12 reusa `formatBRL`.

- [ ] **Step 1: Escrever os testes que falham**

`frontend/src/utils/money.test.ts` (env node):

```ts
import { describe, expect, it } from 'vitest';
import { centsToBRLInput, formatBRL, parseBRLToCents } from './money';

describe('parseBRLToCents', () => {
  it('aceita vírgula, ponto e inteiro', () => {
    expect(parseBRLToCents('18,50')).toBe(1850);
    expect(parseBRLToCents('18.5')).toBe(1850);
    expect(parseBRLToCents('18')).toBe(1800);
    expect(parseBRLToCents(' R$ 9,90 ')).toBe(990);
  });
  it('rejeita lixo, negativo e vazio', () => {
    expect(parseBRLToCents('abc')).toBeNull();
    expect(parseBRLToCents('-5')).toBeNull();
    expect(parseBRLToCents('')).toBeNull();
    expect(parseBRLToCents('1,234')).toBeNull();
  });
});

describe('centsToBRLInput', () => {
  it('formata para o campo de edição', () => {
    expect(centsToBRLInput(1850)).toBe('18,50');
    expect(centsToBRLInput(900)).toBe('9,00');
    expect(centsToBRLInput(null)).toBe('');
  });
});

describe('formatBRL', () => {
  it('formata em pt-BR (separador não-quebrável do Intl)', () => {
    expect(formatBRL(1800).replace(' ', ' ')).toBe('R$ 18,00');
  });
});
```

Casos novos no `LinkEditorCard.test.tsx`:

```tsx
describe('LinkEditorCard — produto', () => {
  const produto: LinkResponse = {
    ...baseLink,
    id: 'p1',
    title: 'Bolo de fubá',
    url: null,
    kind: 'produto',
    body: null,
    priceCents: 1800,
  };

  it('mostra o campo de preço e esconde URL, apresentação, compartilhar e gerador de wa.me', () => {
    renderCard(produto);
    expect(screen.getByLabelText('Preço (R$)')).toHaveValue('18,00');
    expect(screen.queryByPlaceholderText('https://…')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /compartilhar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /gerar link do whatsapp/i })).not.toBeInTheDocument();
    expect(screen.getByText(/upload de imagem em breve/i)).toBeInTheDocument();
  });

  it('confirma o preço no blur e propaga em centavos', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={produto}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    const campo = screen.getByLabelText('Preço (R$)');
    fireEvent.change(campo, { target: { value: '25,50' } });
    fireEvent.blur(campo);
    expect(onChangeLocal).toHaveBeenCalledWith({ priceCents: 2550 });
  });

  it('mostra erro para preço inválido e não propaga', () => {
    const onChangeLocal = vi.fn();
    render(
      <LinkEditorCard
        link={produto}
        groupOptions={[{ id: 'g1', label: 'Grupo' }]}
        isFirst
        isLast
        onMoveUp={noop}
        onMoveDown={noop}
        onChangeLocal={onChangeLocal}
        onSaved={noop}
        onMoveGroup={noop}
        onDelete={noop}
      />,
    );
    const campo = screen.getByLabelText('Preço (R$)');
    fireEvent.change(campo, { target: { value: 'abc' } });
    fireEvent.blur(campo);
    expect(screen.getByText('Preço inválido. Use números como 18,00.')).toBeInTheDocument();
    expect(onChangeLocal).not.toHaveBeenCalledWith(expect.objectContaining({ priceCents: expect.anything() }));
  });
});
```

(`baseLink` do arquivo existente ganha `priceCents: null` — o tipo `LinkResponse` agora exige o campo.)

- [ ] **Step 2: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL.

- [ ] **Step 3: Implementar**

3a. `frontend/src/utils/money.ts`:

```ts
/** Dinheiro SEMPRE em centavos (int) no estado e na API — nunca float. Moeda fixa BRL. */

/** '18,50' | '18.5' | 'R$ 9,90' -> centavos; null se não for um preço válido. */
export function parseBRLToCents(input: string): number | null {
  const s = input.trim().replace(/R\$\s*/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** 1850 -> '18,50' (para o campo de edição); null/undefined -> ''. */
export function centsToBRLInput(cents: number | null | undefined): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

/** 1800 -> 'R$ 18,00' (exibição; Intl usa espaço não-quebrável). */
export function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}
```

3b. Tipos — `page.ts`: `export type LinkKind = 'link' | 'texto' | 'produto';` e `LinkItem` ganha `priceCents?: number | null;`. `admin.ts`: `LinkResponse` ganha `priceCents: number | null;`; `CreateLinkRequest` e `UpdateLinkRequest` ganham `priceCents?: number;`.

3c. `LinksSection.tsx` — ao lado de `addTextBlock`:

```ts
  async function addProduct(groupId: string) {
    setBusy(true);
    try {
      await api.createLink({ groupId, title: 'Novo produto', kind: 'produto', priceCents: 1000 });
      await reload();
    } finally {
      setBusy(false);
    }
  }
```

e o botão na `link-editor-group__add-row`, depois de "+ Texto":

```tsx
<button
  type="button"
  className="adm-btn adm-btn--secondary adm-btn--sm"
  disabled={busy}
  onClick={() => addProduct(group.id)}
>
  + Produto
</button>
```

3d. `LinkEditorCard.tsx`:

```tsx
const isProduto = link.kind === 'produto';
const [precoInput, setPrecoInput] = useState(centsToBRLInput(link.priceCents));
const [precoErro, setPrecoErro] = useState(false);
```

Campo de preço no bloco principal (onde `isTexto` mostra a textarea e link comum mostra a URL — terceiro branch):

```tsx
{isProduto ? (
  <div className="adm-field">
    <label className="adm-label" htmlFor={`price-${link.id}`}>Preço (R$)</label>
    <input
      id={`price-${link.id}`}
      className="adm-input adm-input--mono"
      inputMode="decimal"
      placeholder="18,00"
      maxLength={10}
      value={precoInput}
      onChange={(e) => setPrecoInput(e.target.value)}
      onBlur={() => {
        const cents = parseBRLToCents(precoInput);
        if (cents === null) {
          setPrecoErro(true);
          return;
        }
        setPrecoErro(false);
        setPrecoInput(centsToBRLInput(cents));
        onChangeLocal({ priceCents: cents });
      }}
    />
    {precoErro ? <p className="adm-error-text">Preço inválido. Use números como 18,00.</p> : null}
    <p className="adm-help">
      O pedido usa o telefone do Cartão de contato (Extras) — precisa estar ativado. Foto por URL —
      upload de imagem em breve.
    </p>
  </div>
) : null}
```

Regras de exibição por kind (ajustar as condições existentes):
- URL + gerador de wa.me (Task 8): só `kind === 'link'` (`!isTexto && !isProduto`).
- Compartilhar: só `kind === 'link'`.
- Avançado: produto mostra o campo de imagem (foto por URL), mas NÃO os chips de apresentação — condição dos chips vira `!isTexto && !isProduto`; campo de imagem vira `!isTexto`.
- Switch/mover/excluir/badge/emoji/agenda: inalterados para produto.

Slice do autosave ganha `priceCents: link.priceCents` e o corpo do PATCH ganha o branch:

```ts
...(isTexto
  ? { body: v.body }
  : isProduto
    ? { priceCents: v.priceCents ?? undefined, imageUrl: v.imageUrl.trim() }
    : { url: v.url, imageUrl: v.imageUrl.trim(), appearance: v.appearance }),
```

- [ ] **Step 4: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS (incluindo os testes antigos do card — nenhum comportamento de link/texto mudou).

- [ ] **Step 5: Commit**

```bash
git add src/utils/money.ts src/utils/money.test.ts src/types/page.ts src/types/admin.ts src/components/admin/sections/LinksSection.tsx src/components/admin/sections/LinkEditorCard.tsx src/components/admin/sections/LinkEditorCard.test.tsx
git commit -m "feat: editor de produto no painel (preco em reais, foto por URL)"
```

---

### Task 12: Página pública — card de produto com "Pedir no WhatsApp"

**Files:**
- Modify: `frontend/src/components/LinkCard/LinkCard.tsx` + `LinkCard.css`
- Modify: `frontend/src/components/GradeLinks/GradeLinks.tsx` + `GradeLinks.css`
- Modify: `frontend/src/components/LinksColumn/LinksColumn.tsx` (thread da prop)
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/utils/adminPreviewMapper.ts` (priceCents)
- Test: casos novos em `frontend/src/components/PageRenderer/PageRenderer.test.tsx`

**Interfaces:**
- Consumes: `buildWaMeUrl` (Task 8), `formatBRL` (Task 11), `LinkItem.priceCents` (Task 11), `vcard.phone` público (só vem quando vCard habilitado — decisão do portão).
- Produces: prop `orderPhone?: string` em `LinksColumn`/`LinkGroup`/`LinkCard`/`GradeLinks`; mensagem do pedido: `Olá! Quero pedir: {título} — {R$ preço}`.

- [ ] **Step 1: Escrever os testes que falham**

Casos novos em `PageRenderer.test.tsx` (siga o padrão do arquivo: monte um `PublicPageData` completo; copie o objeto-base usado nos testes existentes e ajuste):

```tsx
function comProdutos(vcardPhone: string | null): PublicPageData {
  return {
    ...baseData, // objeto-base já usado nos testes existentes do arquivo
    vcard: { enabled: vcardPhone !== null, phone: vcardPhone ?? '', email: '' },
    groups: [
      {
        id: 'g-cat',
        title: 'Para levar',
        collapsible: false,
        layout: 'grade-2',
        links: [
          {
            id: 'p1',
            title: 'Bolo de fubá',
            url: null,
            highlighted: false,
            highlightOnlyWhenOpen: false,
            kind: 'produto',
            priceCents: 1800,
          },
        ],
      },
      {
        id: 'g-lista',
        title: null,
        collapsible: false,
        links: [
          {
            id: 'p2',
            title: 'Trufa',
            url: null,
            highlighted: false,
            highlightOnlyWhenOpen: false,
            kind: 'produto',
            priceCents: 900,
          },
        ],
      },
    ],
  };
}

describe('PageRenderer — produto', () => {
  it('renderiza preço e botão de pedido quando há telefone do vCard', () => {
    render(<PageRenderer data={comProdutos('11999990000')} />);
    expect(screen.getByText((t) => t.replace(' ', ' ') === 'R$ 9,00')).toBeInTheDocument();
    const pedir = screen.getAllByRole('link', { name: /pedir no whatsapp/i });
    expect(pedir.length).toBeGreaterThanOrEqual(1);
    expect(pedir[0]).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/5511999990000?text='),
    );
    expect(decodeURIComponent(pedir[0].getAttribute('href')!)).toContain('Olá! Quero pedir: Trufa — R$');
  });

  it('sem telefone o produto mostra o preço mas não o botão', () => {
    render(<PageRenderer data={comProdutos(null)} />);
    expect(screen.getByText((t) => t.replace(' ', ' ') === 'R$ 9,00')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /pedir no whatsapp/i })).not.toBeInTheDocument();
  });

  it('produto em grade mostra título e preço na célula', () => {
    render(<PageRenderer data={comProdutos('11999990000')} />);
    expect(screen.getByText('Bolo de fubá')).toBeInTheDocument();
    expect(screen.getByText((t) => t.replace(' ', ' ') === 'R$ 18,00')).toBeInTheDocument();
  });
});
```

(Se o arquivo não tem um `baseData` exportável, crie o objeto completo no teste — copie de um caso existente. Não altere os testes existentes.)

- [ ] **Step 2: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL (produto renderiza como link quebrado/nada).

- [ ] **Step 3: Implementar**

3a. `PageRenderer.tsx` — computar e passar o telefone de pedido:

```tsx
const orderPhone = data.vcard.enabled && data.vcard.phone ? data.vcard.phone : undefined;
```

e repassar `orderPhone={orderPhone}` para `<LinksColumn ... />`.

3b. `LinksColumn.tsx` (e o componente de grupo que ela usa) — aceitar `orderPhone?: string` e repassar para `LinkCard` e `GradeLinks` (mesmo padrão das props existentes como `isOpenNow`).

3c. `LinkCard.tsx` — early-return de produto (logo após o de texto), preservando `ref`, `className="link-card-slot"` e `style` (o Caule mede o slot):

```tsx
if (link.kind === 'produto') {
  const pedirUrl =
    orderPhone && link.priceCents != null
      ? buildWaMeUrl(orderPhone, `Olá! Quero pedir: ${link.title} — ${formatBRL(link.priceCents)}`)
      : null;
  return (
    <div ref={ref} className="link-card-slot" style={style}>
      <div className="page-product-card">
        {link.imageUrl && !imagemFalhou ? (
          <img
            className="page-product-card__foto"
            src={link.imageUrl}
            alt=""
            loading="lazy"
            onError={() => setImagemFalhou(true)}
          />
        ) : null}
        <div className="page-product-card__info">
          <h3 className="page-product-card__nome">
            {link.emoji ? `${link.emoji} ` : ''}
            {link.title}
          </h3>
          {link.priceCents != null ? (
            <p className="page-product-card__preco">{formatBRL(link.priceCents)}</p>
          ) : null}
        </div>
        {pedirUrl ? (
          <a
            className="page-product-card__pedir"
            href={pedirUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen(link)}
          >
            Pedir no WhatsApp
          </a>
        ) : null}
      </div>
    </div>
  );
}
```

Notas de integração: reuse o estado `imagemFalhou` + `useEffect` de reset por `link.imageUrl` que o card já tem (não crie um segundo); `onOpen` é o callback de clique existente do card (confira o nome real — é o que dispara `onOpenLink`/tracking); adicione `orderPhone?: string` às props. Imports: `buildWaMeUrl` de `../../utils/waMe`, `formatBRL` de `../../utils/money`.

`LinkCard.css` (depois das regras do `.page-text-block`; tokens do tema do dono, preço com destaque tipográfico):

```css
.page-product-card {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 12px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
}

.page-product-card__foto {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: calc(var(--radius-link) / 2);
  flex-shrink: 0;
}

.page-product-card__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.page-product-card__nome {
  margin: 0;
  font-family: var(--font-body);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--card-text, var(--color-text));
}

.page-product-card__preco {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-accent);
}

.page-product-card__pedir {
  flex-shrink: 0;
  padding: 10px 14px;
  border-radius: var(--radius-link);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
  text-align: center;
}
```

3d. `GradeLinks.tsx` — branch de produto na `Celula` (antes do return padrão), com props novas `orderPhone` no `GradeLinksProps` e na `Celula`:

```tsx
if (link.kind === 'produto') {
  const pedirUrl =
    orderPhone && link.priceCents != null
      ? buildWaMeUrl(orderPhone, `Olá! Quero pedir: ${link.title} — ${formatBRL(link.priceCents)}`)
      : null;
  const conteudo = (
    <>
      {temImagem ? (
        <img src={link.imageUrl!} alt="" loading="lazy" onError={() => setFalhou(true)} />
      ) : null}
      <span className="grade-links__titulo">{link.title}</span>
      {link.priceCents != null ? (
        <span className="grade-links__preco">{formatBRL(link.priceCents)}</span>
      ) : null}
    </>
  );
  return pedirUrl ? (
    <a
      className="grade-links__celula grade-links__celula--produto"
      href={pedirUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => onOpen(link)}
    >
      {conteudo}
    </a>
  ) : (
    <div className="grade-links__celula grade-links__celula--produto">{conteudo}</div>
  );
}
```

`GradeLinks.css`:

```css
.grade-links__celula--produto {
  display: flex;
  flex-direction: column;
}

.grade-links__preco {
  font-family: var(--font-mono);
  font-weight: 700;
  color: var(--color-accent);
  font-size: 0.875rem;
}
```

(Confira como a célula existente posiciona título/imagem e encaixe o preço no mesmo esquema — a célula de produto deve continuar respeitando `--sem-imagem` quando não há foto.)

3e. `adminPreviewMapper.ts` — no map de links, adicionar `priceCents: l.priceCents,`.

- [ ] **Step 4: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS, incluindo os testes antigos do PageRenderer (links/texto inalterados).

- [ ] **Step 5: Verificação manual do fluxo completo (aceite do item)**

Backend + frontend de pé, banco limpo (seed novo): abrir `/cafejardim`, conferir o grupo "Para levar" em grade com preços; tocar "Pedir no WhatsApp" e conferir que abre `wa.me/5511999990000` com a mensagem "Olá! Quero pedir: Bolo de fubá — R$ 18,00". Conferir também o preview do painel. Registrar no summary.

- [ ] **Step 6: Commit**

```bash
git add src/components/LinkCard/LinkCard.tsx src/components/LinkCard/LinkCard.css src/components/GradeLinks/GradeLinks.tsx src/components/GradeLinks/GradeLinks.css src/components/LinksColumn/LinksColumn.tsx src/components/PageRenderer/PageRenderer.tsx src/components/PageRenderer/PageRenderer.test.tsx src/utils/adminPreviewMapper.ts
git commit -m "feat: card de produto com pedir no whatsapp na pagina publica"
```

---

### Task 13: Backend — avaliações do Google, versão manual (migration V11, PATCH, exposição)

**Files:**
- Create: `backend/src/main/resources/db/migration/V11__avaliacoes_google.sql`
- Create: `backend/src/main/java/bio/ramo/api/page/GoogleReviewInfo.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/Page.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java`, `dto/PublicPageResponse.java`
- Modify: `docs/api-painel.md`, `docs/api-contrato.md`
- Test: `backend/src/test/java/bio/ramo/api/page/GoogleReviewIntegrationTest.java`

**Interfaces:**
- Consumes: padrão dos embeddables/apply da Task 6; `Urls.isSafeHttpUrl`; `@SafeUrl`; `blankToNull`; `JsonNullable`.
- Produces: `Page.getGoogle()` (`isEnabled/getRating(BigDecimal)/getReviewUrl`); `MyPageResponse.GoogleDto(boolean enabled, BigDecimal rating, String reviewUrl)` e `PublicPageResponse.GoogleDto(boolean enabled, BigDecimal rating, String reviewUrl)` — campo `google`, ÚLTIMO componente dos records pai; público mascarado (`false,null,null`) quando desligado. A Task 14 consome esse shape.

- [ ] **Step 1: Migration V11**

`backend/src/main/resources/db/migration/V11__avaliacoes_google.sql`:

```sql
-- V11__avaliacoes_google.sql
-- Avaliações do Google (versão manual): o dono informa a nota e cola o link do perfil.
ALTER TABLE page ADD COLUMN google_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE page ADD COLUMN google_rating NUMERIC(2,1);
ALTER TABLE page ADD COLUMN google_review_url VARCHAR(2048);
```

- [ ] **Step 2: Escrever o teste que falha**

`backend/src/test/java/bio/ramo/api/page/GoogleReviewIntegrationTest.java` — MESMO esqueleto PER_CLASS das Tasks 2/6, IP **`10.77.0.9`**, e-mail `googletester@exemplo.com`, slug `googletester`, displayName `Google`. Com helper `patchPage(String json)` igual ao da Task 6:

```java
    @Test
    void salvaNotaELinkERefleteNaPublica() throws Exception {
        patchPage("""
                {"published":true,"google":{"enabled":true,"rating":4.8,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.enabled").value(true))
                .andExpect(jsonPath("$.google.rating").value(4.8))
                .andExpect(jsonPath("$.google.reviewUrl").value("https://g.page/r/abc/review"));

        mvc.perform(get("/api/v1/public/pages/googletester"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.rating").value(4.8));
    }

    @Test
    void arredondaNotaParaUmaCasa() throws Exception {
        patchPage("""
                {"google":{"enabled":true,"rating":4.75,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.google.rating").value(4.8));
    }

    @Test
    void rejeitaNotaForaDaFaixa() throws Exception {
        patchPage("""
                {"google":{"rating":5.5}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("A nota deve estar entre 0 e 5."));
        patchPage("""
                {"google":{"rating":-1}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejeitaUrlPerigosa() throws Exception {
        patchPage("""
                {"google":{"reviewUrl":"javascript:alert(1)"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void habilitarSemNotaOuLinkRetorna400() throws Exception {
        patchPage("""
                {"google":{"enabled":false,"rating":null,"reviewUrl":""}}""")
                .andExpect(status().isOk());
        patchPage("""
                {"google":{"enabled":true}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Informe a nota e o link do seu perfil no Google."));
    }

    @Test
    void desligadoNaoVazaNaPublica() throws Exception {
        patchPage("""
                {"published":true,"google":{"enabled":true,"rating":4.8,"reviewUrl":"https://g.page/r/abc/review"}}""")
                .andExpect(status().isOk());
        patchPage("""
                {"google":{"enabled":false}}""")
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/public/pages/googletester"))
                .andExpect(jsonPath("$.google.enabled").value(false))
                .andExpect(jsonPath("$.google.rating").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.google.reviewUrl").value(org.hamcrest.Matchers.nullValue()));
    }
```

- [ ] **Step 3: Rodar e ver falhar**

```bash
.\mvnw.cmd test -Dtest=GoogleReviewIntegrationTest
```

Expected: FAIL (campo `google` desconhecido).

- [ ] **Step 4: Implementar**

4a. `GoogleReviewInfo.java` (padrão `PixInfo`/`PauseInfo`):

```java
package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/** Bloco de avaliações do Google (versão manual — sem Places API). */
@Embeddable
public class GoogleReviewInfo {

    @Column(name = "google_enabled", nullable = false)
    private boolean enabled = false;

    /** Nota 0.0–5.0, uma casa decimal. */
    @Column(name = "google_rating", precision = 2, scale = 1)
    private BigDecimal rating;

    @Column(name = "google_review_url", length = 2048)
    private String reviewUrl;

    public boolean isEnabled() { return enabled; }

    public void setEnabled(boolean enabled) { this.enabled = enabled; }

    public BigDecimal getRating() { return rating; }

    public void setRating(BigDecimal rating) { this.rating = rating; }

    public String getReviewUrl() { return reviewUrl; }

    public void setReviewUrl(String reviewUrl) { this.reviewUrl = reviewUrl; }
}
```

4b. `Page.java`: `@Embedded private GoogleReviewInfo google = new GoogleReviewInfo();` + getter `getGoogle()`.

4c. `UpdatePageRequest` — componente `@Valid GoogleInput google` NO FIM do record principal +:

```java
    public record GoogleInput(
            Boolean enabled,
            JsonNullable<BigDecimal> rating,
            @SafeUrl @Size(max = 2048, message = "é longa demais") String reviewUrl) {}
```

(import `java.math.BigDecimal`.)

4d. `PageService` — `applyGoogle(page, req.google());` junto das outras, e:

```java
    // PLAN-GATE: Pro (avaliações do Google)
    private void applyGoogle(Page page, UpdatePageRequest.GoogleInput g) {
        if (g == null) return;
        GoogleReviewInfo google = page.getGoogle();
        if (g.enabled() != null) google.setEnabled(g.enabled());
        if (g.rating() != null && g.rating().isPresent()) {
            google.setRating(normalizeRating(g.rating().get()));
        }
        if (g.reviewUrl() != null) {
            String url = blankToNull(g.reviewUrl());
            // Barreira dupla (invariante do projeto): @SafeUrl no DTO + checagem no service.
            if (url != null && !bio.ramo.api.common.Urls.isSafeHttpUrl(url)) {
                throw ApiException.badRequest("A URL deve começar com http:// ou https://.");
            }
            google.setReviewUrl(url);
        }
        if (google.isEnabled() && (google.getRating() == null || google.getReviewUrl() == null)) {
            throw ApiException.badRequest("Informe a nota e o link do seu perfil no Google.");
        }
    }

    /** Nota 0–5, arredondada para uma casa (espelha o NUMERIC(2,1) do banco). */
    private static java.math.BigDecimal normalizeRating(java.math.BigDecimal rating) {
        if (rating == null) return null;
        if (rating.compareTo(java.math.BigDecimal.ZERO) < 0
                || rating.compareTo(new java.math.BigDecimal("5")) > 0) {
            throw ApiException.badRequest("A nota deve estar entre 0 e 5.");
        }
        return rating.setScale(1, java.math.RoundingMode.HALF_UP);
    }
```

`toResponse`: `new MyPageResponse.GoogleDto(google.isEnabled(), google.getRating(), google.getReviewUrl())`.

4e. DTOs — `MyPageResponse` e `PublicPageResponse` ganham componente `GoogleDto google` NO FIM + `public record GoogleDto(boolean enabled, java.math.BigDecimal rating, String reviewUrl) {}`. `PublicPageService`: desligado → `new GoogleDto(false, null, null)`; ligado → valores reais. Atualizar TODOS os sites de construção dos records pai.

- [ ] **Step 5: Rodar e ver passar**

```bash
.\mvnw.cmd verify
```

Expected: PASS.

- [ ] **Step 6: Atualizar docs**

- `docs/api-painel.md`: `google` no PATCH (`enabled`; `rating` 0–5 com uma casa, null limpa/omitido mantém; `reviewUrl` http/https, branco limpa; habilitar exige nota+link) e na resposta.
- `docs/api-contrato.md`: `google` na resposta pública (mascarado quando desligado); nota de branding: o frontend exibe texto "no Google" sem logo (guidelines do Google).

- [ ] **Step 7: Commit**

```bash
git add src/main/resources/db/migration/V11__avaliacoes_google.sql src/main/java/bio/ramo/api/page/GoogleReviewInfo.java src/main/java/bio/ramo/api/page/Page.java src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java src/main/java/bio/ramo/api/page/PageService.java src/main/java/bio/ramo/api/page/PublicPageService.java src/main/java/bio/ramo/api/page/dto/MyPageResponse.java src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java src/test/java/bio/ramo/api/page/GoogleReviewIntegrationTest.java ../docs/api-painel.md ../docs/api-contrato.md
git commit -m "feat: avaliacoes do google versao manual no backend (V11)"
```

---

### Task 14: Frontend — avaliações do Google (card no painel + selo na página pública)

**Files:**
- Create: `frontend/src/components/GoogleRatingBadge/GoogleRatingBadge.tsx` + `.css`
- Modify: `frontend/src/types/page.ts`, `frontend/src/types/admin.ts`
- Modify: `frontend/src/components/PageRenderer/PageRenderer.tsx`
- Modify: `frontend/src/components/admin/sections/ExtrasSection.tsx`
- Modify: `frontend/src/pages/admin/EditorPage.tsx`
- Modify: `frontend/src/utils/adminPreviewMapper.ts`
- Test: `frontend/src/components/GoogleRatingBadge/GoogleRatingBadge.test.tsx`

**Interfaces:**
- Consumes: shape da Task 13 (`google: {enabled, rating, reviewUrl}` em ambas as respostas; PATCH `google.rating: number | null`).
- Produces: `GoogleRatingBadge({ google: GooglePublic })`; `GoogleSlice { enabled: boolean; rating: string; reviewUrl: string }`.

- [ ] **Step 1: Tipos**

`types/page.ts`:

```ts
export interface GooglePublic {
  enabled: boolean;
  rating: number | null;
  reviewUrl: string | null;
}
```

`PublicPageData` ganha `google?: GooglePublic;`. `types/admin.ts`: `export interface MyGoogle { enabled: boolean; rating: number | null; reviewUrl: string | null; }`; `MyPageResponse` ganha `google: MyGoogle;`; `UpdatePageRequest` ganha `google?: { enabled?: boolean; rating?: number | null; reviewUrl?: string };`.

- [ ] **Step 2: Escrever o teste que falha**

`frontend/src/components/GoogleRatingBadge/GoogleRatingBadge.test.tsx`:

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GoogleRatingBadge } from './GoogleRatingBadge';

afterEach(() => {
  cleanup();
});

describe('GoogleRatingBadge', () => {
  it('mostra a nota com vírgula, as estrelas acessíveis e o botão de avaliar', () => {
    render(
      <GoogleRatingBadge google={{ enabled: true, rating: 4.8, reviewUrl: 'https://g.page/r/x/review' }} />,
    );
    expect(screen.getByText('4,8')).toBeInTheDocument();
    expect(screen.getByText('no Google')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Nota 4,8 de 5' })).toBeInTheDocument();
    const avaliar = screen.getByRole('link', { name: 'Avalie no Google' });
    expect(avaliar).toHaveAttribute('href', 'https://g.page/r/x/review');
    expect(avaliar).toHaveAttribute('target', '_blank');
  });

  it('nota inteira também formata com vírgula', () => {
    render(
      <GoogleRatingBadge google={{ enabled: true, rating: 5, reviewUrl: 'https://g.page/r/x/review' }} />,
    );
    expect(screen.getByText('5,0')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Rodar e ver falhar**

```bash
npm test
```

Expected: FAIL.

- [ ] **Step 4: Implementar**

4a. `GoogleRatingBadge.tsx`:

```tsx
import type { GooglePublic } from '../../types/page';
import './GoogleRatingBadge.css';

/** Selo manual de avaliações: nota + estrelas + "Avalie no Google".
 * Sem logo do Google (branding guidelines) — só texto discreto. */
export function GoogleRatingBadge({ google }: { google: GooglePublic }) {
  const rating = google.rating ?? 0;
  const notaLabel = rating.toFixed(1).replace('.', ',');
  return (
    <div className="google-badge">
      <div className="google-badge__nota-wrap">
        <span className="google-badge__nota">{notaLabel}</span>
        <div className="google-badge__stars" role="img" aria-label={`Nota ${notaLabel} de 5`}>
          <span className="google-badge__stars-bg" aria-hidden="true">★★★★★</span>
          <span
            className="google-badge__stars-fill"
            aria-hidden="true"
            style={{ width: `${(Math.min(rating, 5) / 5) * 100}%` }}
          >
            ★★★★★
          </span>
        </div>
        <span className="google-badge__fonte">no Google</span>
      </div>
      {google.reviewUrl ? (
        <a className="google-badge__cta" href={google.reviewUrl} target="_blank" rel="noopener noreferrer">
          Avalie no Google
        </a>
      ) : null}
    </div>
  );
}
```

4b. `GoogleRatingBadge.css` (estrelas na cor de acento do dono; card no padrão dos utilitários):

```css
.google-badge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 12px 16px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-link);
}

.google-badge__nota-wrap {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  min-width: 0;
}

.google-badge__nota {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--card-text, var(--color-text));
}

.google-badge__stars {
  position: relative;
  display: inline-block;
  font-size: 0.95rem;
  line-height: 1;
  letter-spacing: 2px;
}

.google-badge__stars-bg {
  color: color-mix(in srgb, var(--card-text, var(--color-text)) 25%, transparent);
}

.google-badge__stars-fill {
  position: absolute;
  inset: 0 auto 0 0;
  overflow: hidden;
  white-space: nowrap;
  color: var(--color-accent);
}

.google-badge__fonte {
  font-size: 0.75rem;
  color: color-mix(in srgb, var(--card-text, var(--color-text)) 72%, transparent);
}

.google-badge__cta {
  flex-shrink: 0;
  padding: 10px 14px;
  border-radius: var(--radius-link);
  border: 1px solid var(--color-accent);
  color: var(--color-accent);
  font-size: 0.8125rem;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.google-badge__cta:hover {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}
```

4c. `PageRenderer.tsx` — dentro de `.ramo-column__utilities`, depois do PixButton:

```tsx
{data.google?.enabled && data.google.rating != null ? <GoogleRatingBadge google={data.google} /> : null}
```

4d. `ExtrasSection.tsx` — card "Avaliações do Google" (depois do card PIX), padrão dos vizinhos:

```ts
export interface GoogleSlice { enabled: boolean; rating: string; reviewUrl: string; }
```

props: `google: GoogleSlice; onGoogleChange: (patch: Partial<GoogleSlice>) => void; googleStatus: SaveStatus; onRetryGoogle: () => void;`

Ids acessíveis no padrão do arquivo (`useId()`, como os vizinhos — NÃO usar ids fixos): `const googleRatingId = useId();` e `const googleUrlId = useId();` junto aos outros.

```tsx
<div className="adm-card adm-panel">
  <div className="section-header">
    <div>
      <h2 className="adm-section-title">Avaliações do Google</h2>
      <p className="adm-section-help">
        Mostre sua nota do Google e convide visitantes a avaliar. Copie o link de avaliação do seu
        Perfil da Empresa no Google.
      </p>
    </div>
    <SaveIndicator status={props.googleStatus} onRetry={props.onRetryGoogle} />
  </div>
  <label className="adm-toggle">
    <input
      type="checkbox"
      checked={props.google.enabled}
      onChange={(e) => props.onGoogleChange({ enabled: e.target.checked })}
    />
    <span>Mostrar nota do Google</span>
  </label>
  {props.google.enabled ? (
    <div className="section-grid section-grid--2">
      <div className="adm-field">
        <label className="adm-label" htmlFor={googleRatingId}>Sua nota (0 a 5)</label>
        <input
          id={googleRatingId}
          className="adm-input"
          type="number"
          min={0}
          max={5}
          step={0.1}
          inputMode="decimal"
          placeholder="4,8"
          value={props.google.rating}
          onChange={(e) => props.onGoogleChange({ rating: e.target.value })}
        />
      </div>
      <div className="adm-field">
        <label className="adm-label" htmlFor={googleUrlId}>Link de avaliação</label>
        <input
          id={googleUrlId}
          className="adm-input adm-input--mono"
          type="url"
          placeholder="https://g.page/r/…/review"
          maxLength={2048}
          value={props.google.reviewUrl}
          onChange={(e) => props.onGoogleChange({ reviewUrl: e.target.value })}
        />
      </div>
    </div>
  ) : null}
</div>
```

4e. `EditorPage.tsx` — slice + save (padrão pix/pause):

```ts
const DEFAULT_GOOGLE: GoogleSlice = { enabled: false, rating: '', reviewUrl: '' };

const googleSlice: GoogleSlice = page
  ? {
      enabled: page.google.enabled,
      rating: page.google.rating != null ? String(page.google.rating) : '',
      reviewUrl: page.google.reviewUrl ?? '',
    }
  : DEFAULT_GOOGLE;

const googleSave = useAutosave(googleSlice, async (v) => {
  const rating = v.rating.trim() === '' ? null : Number(v.rating.replace(',', '.'));
  const updated = await api.patchMyPage({
    google: { enabled: v.enabled, rating, reviewUrl: v.reviewUrl },
  });
  setPage((p) => (p ? { ...p, google: updated.google } : updated));
}, { enabled: ready });

function updateGoogle(patch: Partial<GoogleSlice>) {
  if (!page) return;
  setPage((p) => {
    if (!p) return p;
    const next = { ...p, google: { ...p.google } };
    if (patch.enabled !== undefined) next.google.enabled = patch.enabled;
    if (patch.rating !== undefined) next.google.rating = patch.rating === '' ? null : Number(patch.rating.replace(',', '.'));
    if (patch.reviewUrl !== undefined) next.google.reviewUrl = patch.reviewUrl;
    return next;
  });
}
```

NOTA: como o slice deriva `rating` de `page.google.rating` (number), digitação intermediária tipo `4.` normaliza — aceitável para um campo `type="number"`. Incluir `googleSave.status` no `combineStatus` e `retry` no `retryAll`; passar as props à ExtrasSection. ATENÇÃO ao erro 400 de "habilitar sem nota+link": o SaveIndicator da seção mostra o estado `error` com retry — comportamento padrão, nada especial a fazer.

4f. `adminPreviewMapper.ts`:

```ts
google: { enabled: page.google.enabled, rating: page.google.rating, reviewUrl: page.google.reviewUrl },
```

- [ ] **Step 5: Rodar e ver passar**

```bash
npm test
npm run build
npm run lint
```

Expected: PASS. Atualizar o `renderExtras` do `ExtrasSection.test.tsx` com as props novas (`google={{ enabled: false, rating: '', reviewUrl: '' }} onGoogleChange={noop} googleStatus="idle" onRetryGoogle={noop}`).

- [ ] **Step 6: Commit**

```bash
git add src/components/GoogleRatingBadge src/types/page.ts src/types/admin.ts src/components/PageRenderer/PageRenderer.tsx src/components/admin/sections/ExtrasSection.tsx src/components/admin/sections/ExtrasSection.test.tsx src/pages/admin/EditorPage.tsx src/utils/adminPreviewMapper.ts
git commit -m "feat: selo de avaliacoes do google no painel e na pagina publica"
```

---

### Task 15: Fechamento da fase — docs, verificação completa e adiamento registrado

**Files:**
- Modify: `docs/proximos-passos.md`
- (Verificação: nenhuma mudança de código esperada)

**Interfaces:**
- Consumes: tudo acima.
- Produces: fase documentada; suítes completas verdes; base para a revisão final da branch.

- [ ] **Step 1: Atualizar `docs/proximos-passos.md`**

- Marcar como FEITOS os itens da Fase 2: PIX BR Code (com validação de chave — finding F fechado), modo férias, construtor wa.me, kit de divulgação, catálogo "Pedir no WhatsApp", avaliações do Google (manual).
- Registrar ADIADO: **Relatório semanal por e-mail** — bloqueado pela fundação de e-mail transacional (provedor, domínio, SPF/DKIM); decisão do portão de 2026-07-10.
- Registrar follow-ups da fase: upload de imagem para o catálogo (badge "em breve" no painel); campo próprio de cidade no BR Code se algum app de banco rejeitar `BRASIL`; gate de 50 itens no catálogo quando o billing existir (hoje só `// PLAN-GATE`); Places API por demanda; produto não aparece em contagem do checklist de onboarding (decisão: só `kind='link'` conta — reavaliar).

- [ ] **Step 2: Verificação completa**

```bash
cd backend
.\mvnw.cmd verify
cd ..\frontend
npm test
npm run build
npm run lint
```

Expected: tudo verde. Reportar os números (X/X testes) no summary.

- [ ] **Step 3: Verificação manual de ponta a ponta (conta demo, banco limpo)**

Com `spring-boot:run` (seed novo) + `npm run dev`, logar como `demo@cafejardim.com.br` / `cafejardim123`:
1. PIX: gerar QR com valor na `/cafejardim`; copiar código; sugerir valores no painel.
2. Modo férias: ligar com mensagem e data; conferir banner na pública e no preview; data passada não mostra banner.
3. wa.me: gerar link do WhatsApp num link comum; abrir e conferir mensagem.
4. Kit: `/painel/divulgacao` → Ctrl+P → 3 folhas corretas.
5. Catálogo: grupo "Para levar" na `/cafejardim` com preços; "Pedir no WhatsApp" abre com a mensagem certa; editar preço no painel.
6. Google: preencher nota+link no painel; selo na pública com estrelas e contraste legível nos 4 presets (mata/noite/areia/ipe).

- [ ] **Step 4: Commit final**

```bash
git add docs/proximos-passos.md
git commit -m "docs: fase 2 da analise competitiva concluida (relatorio semanal adiado)"
```

---

## Checklist de fechamento da fase (do plano de escopo)

- [ ] Cada item implementado passou pelo portão de reavaliação com decisão registrada (seção "Decisões" acima).
- [ ] `.\mvnw.cmd verify` + `npm run build && npm test` verdes.
- [ ] `docs/api-contrato.md` / `docs/api-painel.md` refletem todos os endpoints novos (Tasks 2, 3, 6, 10, 13).
- [ ] `docs/proximos-passos.md` atualizado (feitos + relatório semanal adiado com motivo).
- [ ] Verificação manual de ponta a ponta com a conta demo em cada item (Task 15 Step 3).
- [ ] Revisão final da branch + finishing (merge decidido pelo dono; SEM push sem pedido).
