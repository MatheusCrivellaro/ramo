# Personalização Expandida — Backend (Fase 2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persistir, serializar e validar no backend todos os campos novos de personalização já suportados pelo frontend (tema expandido, `link.imageUrl`/`appearance`, `group.layout`), sem quebrar o comportamento atual.

**Architecture:** O tema é um `@Embeddable Theme` em colunas `theme_*` da tabela `page`. Campos escalares novos viram colunas `String`/`boolean` (padrão existente); `background`/`cover` (forma variável) viram colunas `json` mapeadas por Hibernate 6 nativo (`@JdbcTypeCode(SqlTypes.JSON)`) sobre records de domínio. Validação em duas camadas como os links: Bean Validation (`@Pattern`/`@SafeUrl`) nos DTOs + recheck na camada de serviço. PATCH usa `JsonNullable` só para `background`/`cover` (tri-estado omitido/null/objeto).

**Tech Stack:** Java 21, Spring Boot 3.5.6, Hibernate 6, Flyway, H2 (MODE=PostgreSQL) nos testes, Jackson, `org.openapitools:jackson-databind-nullable`.

## Global Constraints

- Todos os campos novos são **opcionais**; ausência ⇒ comportamento anterior (colunas nullable, exceto `theme_avatar_frame` que tem `DEFAULT false`).
- Nenhum enum Java para tema — modelar como `String` + `@Pattern` (convenção do repo).
- Mensagens de erro em **pt-BR**, via `ApiException.badRequest(...)` (RFC 9457 Problem Details).
- URLs de imagem (`link.imageUrl`, `background.imagemUrl`, `cover.imagemUrl`) passam pela **sanitização dupla**: `@SafeUrl` no DTO + recheck `Urls.isSafeHttpUrl` no serviço (só `http`/`https`).
- Regex hex canônica: `^#[0-9a-fA-F]{6}$`.
- Ids de catálogo congelados (validar contra estas listas, fonte `docs/personalizacao-pagina.md §2`):
  - Degradês: `ipe-ao-sol, mata-funda, madrugada, cerrado, praia, orquidea, ceu-limpo, brasa`
  - Texturas: `pontinhos, grade, listras, ondas, papel`
  - Botânicos: `folhas, raminhos, flores`
  - Animados: `aurora, respira`
- Comandos: `.\mvnw.cmd test -Dtest=NomeDoTeste` (PowerShell) ou `./mvnw test -Dtest=NomeDoTeste` (Git Bash), a partir de `backend/`.
- Commits: conventional-commits, em pt-BR quando descritivo.

## File Structure

**Criar:**
- `backend/src/main/resources/db/migration/V2__personalizacao_expandida.sql` — colunas novas.
- `backend/src/main/java/bio/ramo/api/page/PageBackground.java` — record de domínio (JSON).
- `backend/src/main/java/bio/ramo/api/page/PageCover.java` — record de domínio (JSON).
- `backend/src/main/java/bio/ramo/api/page/ThemeCatalog.java` — ids congelados + helper.
- `backend/src/main/java/bio/ramo/api/config/JacksonConfig.java` — bean `JsonNullableModule`.
- `backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java`
- `backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java`

**Modificar:**
- `page/Theme.java` — campos novos.
- `link/Link.java` — `imageUrl`, `appearance`. `link/LinkGroup.java` — `layout`.
- `pom.xml` — dep `jackson-databind-nullable`.
- `page/dto/UpdatePageRequest.java` — `ThemeInput` + `BackgroundInput`/`CoverInput`.
- `page/dto/PublicPageResponse.java`, `page/dto/MyPageResponse.java` — DTOs de leitura.
- `link/dto/LinkRequests.java`, `link/dto/LinkResponse.java`, `link/dto/GroupRequests.java`, `link/dto/GroupResponse.java`.
- `page/PageService.java`, `page/PublicPageService.java`, `link/LinkService.java` — mapeamento/validação.
- `test/.../page/PublicPageIntegrationTest.java`, `test/.../link/LinkSanitizationIntegrationTest.java` — estender.

---

### Task 1: Migração + entidade `Theme` + records JSON + round-trip

**Files:**
- Create: `backend/src/main/resources/db/migration/V2__personalizacao_expandida.sql`
- Create: `backend/src/main/java/bio/ramo/api/page/PageBackground.java`
- Create: `backend/src/main/java/bio/ramo/api/page/PageCover.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/Theme.java`
- Test: `backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java`

**Interfaces:**
- Produces: `PageBackground(String type, String cor, String estilo, List<String> cores, Object direcao, String imagemUrl, Integer veu)`; `PageCover(String type, String cor, List<String> cores, String imagemUrl)`; `Theme` getters/setters para todos os campos novos (ex.: `getBackground()/setBackground(PageBackground)`, `getCover()/setCover(PageCover)`, `getStemStyle()/setStemStyle(String)`, `isAvatarFrame()/setAvatarFrame(boolean)`, etc.).

- [ ] **Step 1: Escrever o teste que falha**

Criar `backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java`:

```java
package bio.ramo.api.page;

import static org.assertj.core.api.Assertions.assertThat;

import bio.ramo.api.user.User;
import bio.ramo.api.user.UserRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
class ThemeJsonMappingTest {

    @Autowired PageRepository pages;
    @Autowired UserRepository users;
    @Autowired EntityManager em;

    @Test
    @Transactional
    void persistsAndReloadsBackgroundAndCoverAsJson() {
        User u = users.save(new User("jsonmap@teste.com", "x", "JSON Map"));
        Page page = new Page(u.getId(), "jsonmap", "JSON Map");
        Theme theme = page.getTheme();
        theme.setStemStyle("bambu");
        theme.setButtonStyle("vidro");
        theme.setAvatarFrame(true);
        theme.setBackground(new PageBackground(
                "degrade-custom", null, null, List.of("#112233", "#445566"), 180, null, null));
        theme.setCover(new PageCover("imagem", "#e2557b", null, "https://exemplo.com/capa.jpg"));
        pages.save(page);

        UUID id = page.getId();
        em.flush();
        em.clear(); // força releitura do banco => desserializa o JSON

        Page reloaded = pages.findById(id).orElseThrow();
        assertThat(reloaded.getTheme().getStemStyle()).isEqualTo("bambu");
        assertThat(reloaded.getTheme().isAvatarFrame()).isTrue();
        assertThat(reloaded.getTheme().getBackground().cores())
                .containsExactly("#112233", "#445566");
        assertThat(reloaded.getTheme().getBackground().veu()).isNull();
        assertThat(reloaded.getTheme().getCover().imagemUrl())
                .isEqualTo("https://exemplo.com/capa.jpg");
    }
}
```

- [ ] **Step 2: Rodar e confirmar que falha na compilação**

Run: `./mvnw test -Dtest=ThemeJsonMappingTest`
Expected: FALHA de compilação — `PageBackground`, `PageCover`, `setStemStyle` etc. não existem.

- [ ] **Step 3: Criar a migração V2**

`backend/src/main/resources/db/migration/V2__personalizacao_expandida.sql`:

```sql
-- Personalização expandida (fase 2). PostgreSQL; H2 roda em MODE=PostgreSQL.
-- Todas as colunas nullable (exceto avatar_frame, com DEFAULT) => ausência preserva o comportamento anterior.
ALTER TABLE page
  ADD COLUMN theme_button_style    varchar(16),
  ADD COLUMN theme_button_hover    varchar(16),
  ADD COLUMN theme_button_size     varchar(16),
  ADD COLUMN theme_accent_color_2  varchar(9),
  ADD COLUMN theme_card_color      varchar(9),
  ADD COLUMN theme_card_text_color varchar(9),
  ADD COLUMN theme_text_color      varchar(9),
  ADD COLUMN theme_avatar_shape    varchar(16),
  ADD COLUMN theme_avatar_frame    boolean NOT NULL DEFAULT false,
  ADD COLUMN theme_named_theme     varchar(32),
  ADD COLUMN theme_stem_style      varchar(16),
  ADD COLUMN theme_background      json,
  ADD COLUMN theme_cover           json;

ALTER TABLE link
  ADD COLUMN image_url  varchar(2048),
  ADD COLUMN appearance varchar(16);

ALTER TABLE link_group
  ADD COLUMN layout varchar(16);
```

- [ ] **Step 4: Criar os records de domínio**

`backend/src/main/java/bio/ramo/api/page/PageBackground.java`:

```java
package bio.ramo.api.page;

import java.util.List;

/** Fundo da página. Forma variável por {@code type}; persistido como JSON. */
public record PageBackground(
        String type,
        String cor,
        String estilo,
        List<String> cores,
        Object direcao,   // number (ângulo) ou "radial" — Jackson preserva o tipo da união do contrato
        String imagemUrl,
        Integer veu) {}
```

`backend/src/main/java/bio/ramo/api/page/PageCover.java`:

```java
package bio.ramo.api.page;

import java.util.List;

/** Capa atrás do cabeçalho (faixa de 120px). Persistida como JSON. */
public record PageCover(
        String type,
        String cor,
        List<String> cores,
        String imagemUrl) {}
```

- [ ] **Step 5: Adicionar os campos novos em `Theme.java`**

Adicionar os imports no topo de `backend/src/main/java/bio/ramo/api/page/Theme.java`:

```java
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
```

Adicionar os campos logo após `livingTheme` (antes dos getters), dentro da classe:

```java
    @Column(name = "theme_stem_style")
    private String stemStyle;

    @Column(name = "theme_button_style")
    private String buttonStyle;

    @Column(name = "theme_button_hover")
    private String buttonHover;

    @Column(name = "theme_button_size")
    private String buttonSize;

    @Column(name = "theme_accent_color_2")
    private String accentColor2;

    @Column(name = "theme_card_color")
    private String cardColor;

    @Column(name = "theme_card_text_color")
    private String cardTextColor;

    @Column(name = "theme_text_color")
    private String textColor;

    @Column(name = "theme_avatar_shape")
    private String avatarShape;

    @Column(name = "theme_avatar_frame", nullable = false)
    private boolean avatarFrame = false;

    @Column(name = "theme_named_theme")
    private String namedTheme;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "theme_background")
    private PageBackground background;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "theme_cover")
    private PageCover cover;
```

Adicionar os acessadores junto aos existentes (antes do `}` final da classe):

```java
    public String getStemStyle() { return stemStyle; }
    public void setStemStyle(String v) { this.stemStyle = v; }
    public String getButtonStyle() { return buttonStyle; }
    public void setButtonStyle(String v) { this.buttonStyle = v; }
    public String getButtonHover() { return buttonHover; }
    public void setButtonHover(String v) { this.buttonHover = v; }
    public String getButtonSize() { return buttonSize; }
    public void setButtonSize(String v) { this.buttonSize = v; }
    public String getAccentColor2() { return accentColor2; }
    public void setAccentColor2(String v) { this.accentColor2 = v; }
    public String getCardColor() { return cardColor; }
    public void setCardColor(String v) { this.cardColor = v; }
    public String getCardTextColor() { return cardTextColor; }
    public void setCardTextColor(String v) { this.cardTextColor = v; }
    public String getTextColor() { return textColor; }
    public void setTextColor(String v) { this.textColor = v; }
    public String getAvatarShape() { return avatarShape; }
    public void setAvatarShape(String v) { this.avatarShape = v; }
    public boolean isAvatarFrame() { return avatarFrame; }
    public void setAvatarFrame(boolean v) { this.avatarFrame = v; }
    public String getNamedTheme() { return namedTheme; }
    public void setNamedTheme(String v) { this.namedTheme = v; }
    public PageBackground getBackground() { return background; }
    public void setBackground(PageBackground v) { this.background = v; }
    public PageCover getCover() { return cover; }
    public void setCover(PageCover v) { this.cover = v; }
```

- [ ] **Step 6: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=ThemeJsonMappingTest`
Expected: PASS.

**Fallback se falhar no bind do tipo `json` (H2/Hibernate):** trocar a estratégia de mapeamento de `background`/`cover` de `@JdbcTypeCode(SqlTypes.JSON)` para `AttributeConverter` gravando texto:
1. Na migração, trocar `theme_background json` / `theme_cover json` por `theme_background text` / `theme_cover text`.
2. Criar `PageBackgroundConverter`/`PageCoverConverter` (`@Converter`) implementando `AttributeConverter<PageBackground,String>` com um `ObjectMapper` estático (serializa/desserializa; trata `null`).
3. Em `Theme.java`, trocar `@JdbcTypeCode(SqlTypes.JSON)` por `@Convert(converter = PageBackgroundConverter.class)` (e cover). Rodar o teste de novo até passar.

- [ ] **Step 7: Rodar a suíte inteira (nada quebrou)**

Run: `./mvnw test`
Expected: PASS (verde). As colunas novas de `link`/`link_group` ainda não têm mapeamento — inofensivo.

- [ ] **Step 8: Commit**

```bash
git add backend/src/main/resources/db/migration/V2__personalizacao_expandida.sql \
        backend/src/main/java/bio/ramo/api/page/PageBackground.java \
        backend/src/main/java/bio/ramo/api/page/PageCover.java \
        backend/src/main/java/bio/ramo/api/page/Theme.java \
        backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java
git commit -m "feat(backend): migração V2 e campos de tema expandido (background/cover em JSON)"
```

---

### Task 2: Campos novos em `Link` e `LinkGroup`

**Files:**
- Modify: `backend/src/main/java/bio/ramo/api/link/Link.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkGroup.java`
- Test: `backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java` (adicionar um teste) — reutiliza a classe de mapeamento.

**Interfaces:**
- Consumes: (Task 1) migração já criou `link.image_url`, `link.appearance`, `link_group.layout`.
- Produces: `Link.getImageUrl()/setImageUrl(String)`, `Link.getAppearance()/setAppearance(String)`, `LinkGroup.getLayout()/setLayout(String)`.

- [ ] **Step 1: Escrever o teste que falha**

Adicionar em `ThemeJsonMappingTest.java` (novos imports `bio.ramo.api.link.*` e o método):

```java
    @org.junit.jupiter.api.Test
    @org.springframework.transaction.annotation.Transactional
    void persistsLinkImageAppearanceAndGroupLayout() {
        bio.ramo.api.user.User u = users.save(
                new bio.ramo.api.user.User("linkfields@teste.com", "x", "LF"));
        Page page = new Page(u.getId(), "linkfields", "LF");
        pages.save(page);
        bio.ramo.api.link.LinkGroup g =
                new bio.ramo.api.link.LinkGroup(page, "Grupo", false, 0);
        g.setLayout("grade-2");
        em.persist(g);
        bio.ramo.api.link.Link link =
                new bio.ramo.api.link.Link(g, "Título", "https://exemplo.com", 0);
        link.setImageUrl("https://exemplo.com/img.png");
        link.setAppearance("post");
        em.persist(link);

        java.util.UUID gid = g.getId();
        java.util.UUID lid = link.getId();
        em.flush();
        em.clear();

        bio.ramo.api.link.LinkGroup rg = em.find(bio.ramo.api.link.LinkGroup.class, gid);
        bio.ramo.api.link.Link rl = em.find(bio.ramo.api.link.Link.class, lid);
        assertThat(rg.getLayout()).isEqualTo("grade-2");
        assertThat(rl.getImageUrl()).isEqualTo("https://exemplo.com/img.png");
        assertThat(rl.getAppearance()).isEqualTo("post");
    }
```

- [ ] **Step 2: Rodar e confirmar que falha na compilação**

Run: `./mvnw test -Dtest=ThemeJsonMappingTest`
Expected: FALHA de compilação — `setLayout`/`setImageUrl`/`setAppearance` não existem.

- [ ] **Step 3: Adicionar campos em `Link.java`**

Após o campo `badge` (antes de `publishAt`) em `backend/src/main/java/bio/ramo/api/link/Link.java`:

```java
    @Column(name = "image_url", length = 2048)
    private String imageUrl;

    @Column(name = "appearance")
    private String appearance;
```

E os acessadores junto aos existentes (antes do método `isVisibleAt`):

```java
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getAppearance() { return appearance; }
    public void setAppearance(String appearance) { this.appearance = appearance; }
```

- [ ] **Step 4: Adicionar campo em `LinkGroup.java`**

Após o campo `position` (antes de `links`) em `backend/src/main/java/bio/ramo/api/link/LinkGroup.java`:

```java
    @Column(name = "layout")
    private String layout;
```

E os acessadores (após `setPosition`):

```java
    public String getLayout() { return layout; }
    public void setLayout(String layout) { this.layout = layout; }
```

- [ ] **Step 5: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=ThemeJsonMappingTest`
Expected: PASS (os dois métodos).

- [ ] **Step 6: Commit**

```bash
git add backend/src/main/java/bio/ramo/api/link/Link.java \
        backend/src/main/java/bio/ramo/api/link/LinkGroup.java \
        backend/src/test/java/bio/ramo/api/page/ThemeJsonMappingTest.java
git commit -m "feat(backend): imageUrl/appearance no link e layout no grupo"
```

---

### Task 3: Resposta pública (leitura) serializa os campos novos

**Files:**
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PublicPageService.java`
- Test: `backend/src/test/java/bio/ramo/api/page/PublicPageIntegrationTest.java`

**Interfaces:**
- Consumes: (Task 1) `PageBackground`/`PageCover` e getters de `Theme`; (Task 2) getters de `Link`/`LinkGroup`.
- Produces: `PublicPageResponse.ThemeDto` expandido; `LinkDto` com `imageUrl`,`appearance`; `GroupDto` com `layout`.

- [ ] **Step 1: Escrever o teste que falha**

No `seed()` de `PublicPageIntegrationTest.java`, **antes** de `links.save(visible);` e antes de sair do método, enriquecer a página publicada. Adicionar dentro do bloco `if (!pages.existsBySlug(...))`, logo após `LinkGroup group = groups.save(...)`:

```java
        group.setLayout("grade-2");
        bio.ramo.api.page.Theme th = published.getTheme();
        th.setButtonStyle("vidro");
        th.setBackground(new bio.ramo.api.page.PageBackground(
                "degrade", null, "ipe-ao-sol", null, null, null, null));
        th.setCover(new bio.ramo.api.page.PageCover("cor", "#e2557b", null, null));
```

E na criação do link `visible`, **antes** de `links.save(visible);`, setar:

```java
        visible.setImageUrl("https://testecafe.com/capa.png");
        visible.setAppearance("post");
```

Adicionar o método de teste:

```java
    @Test
    void serializesExpandedThemeAndLinkFields() throws Exception {
        mvc.perform(get("/api/v1/public/pages/testecafe"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.buttonStyle").value("vidro"))
                .andExpect(jsonPath("$.theme.background.estilo").value("ipe-ao-sol"))
                .andExpect(jsonPath("$.theme.cover.cor").value("#e2557b"))
                .andExpect(jsonPath("$.groups[0].layout").value("grade-2"))
                .andExpect(jsonPath("$.groups[0].links[0].imageUrl")
                        .value("https://testecafe.com/capa.png"))
                .andExpect(jsonPath("$.groups[0].links[0].appearance").value("post"));
    }
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `./mvnw test -Dtest=PublicPageIntegrationTest`
Expected: FALHA — compilação (setters no seed OK após Task 1/2) e/ou asserções (`$.theme.buttonStyle` inexistente no JSON).

- [ ] **Step 3: Expandir os DTOs em `PublicPageResponse.java`**

Substituir o record `ThemeDto` (linhas 18-25) por:

```java
    public record ThemeDto(
            String preset,
            String accentColor,
            String buttonShape,
            String fontPair,
            boolean showStem,
            boolean livingTheme,
            String stemStyle,
            String buttonStyle,
            String buttonHover,
            String buttonSize,
            String accentColor2,
            String cardColor,
            String cardTextColor,
            String textColor,
            String avatarShape,
            boolean avatarFrame,
            String namedTheme,
            bio.ramo.api.page.PageBackground background,
            bio.ramo.api.page.PageCover cover
    ) {}
```

Substituir `GroupDto` por (adiciona `layout`, mantendo a ordem dos demais):

```java
    public record GroupDto(
            String id,
            String title,
            boolean collapsible,
            String layout,
            List<LinkDto> links
    ) {}
```

Substituir `LinkDto` por (adiciona `imageUrl`,`appearance` no fim):

```java
    public record LinkDto(
            String id,
            String title,
            String url,
            String emoji,
            boolean highlighted,
            boolean highlightOnlyWhenOpen,
            String badge,
            String imageUrl,
            String appearance
    ) {}
```

- [ ] **Step 4: Ajustar a construção em `PublicPageService.java`**

Substituir o `new ThemeDto(...)` (linhas 72-78) por:

```java
                new ThemeDto(
                        page.getTheme().getPreset(),
                        page.getTheme().getAccentColor(),
                        page.getTheme().getButtonShape(),
                        page.getTheme().getFontPair(),
                        page.getTheme().isShowStem(),
                        page.getTheme().isLivingTheme(),
                        page.getTheme().getStemStyle(),
                        page.getTheme().getButtonStyle(),
                        page.getTheme().getButtonHover(),
                        page.getTheme().getButtonSize(),
                        page.getTheme().getAccentColor2(),
                        page.getTheme().getCardColor(),
                        page.getTheme().getCardTextColor(),
                        page.getTheme().getTextColor(),
                        page.getTheme().getAvatarShape(),
                        page.getTheme().isAvatarFrame(),
                        page.getTheme().getNamedTheme(),
                        page.getTheme().getBackground(),
                        page.getTheme().getCover()),
```

Substituir a criação do `GroupDto` (linha 63) por (adiciona `g.getLayout()`):

```java
                groupDtos.add(new GroupDto(g.getId().toString(), g.getTitle(),
                        g.isCollapsible(), g.getLayout(), links));
```

Substituir `toLinkDto` (linhas 86-95) por:

```java
    private LinkDto toLinkDto(Link l) {
        return new LinkDto(
                l.getId().toString(),
                l.getTitle(),
                l.getUrl(),
                l.getEmoji(),
                l.isHighlighted(),
                l.isHighlightOnlyWhenOpen(),
                l.getBadge(),
                l.getImageUrl(),
                l.getAppearance());
    }
```

- [ ] **Step 5: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=PublicPageIntegrationTest`
Expected: PASS (todos os métodos, incl. os antigos).

- [ ] **Step 6: Commit**

```bash
git add backend/src/main/java/bio/ramo/api/page/dto/PublicPageResponse.java \
        backend/src/main/java/bio/ramo/api/page/PublicPageService.java \
        backend/src/test/java/bio/ramo/api/page/PublicPageIntegrationTest.java
git commit -m "feat(backend): resposta pública inclui tema expandido, imageUrl/appearance e layout"
```

---

### Task 4: DTOs de requisição + validação + dependência `JsonNullable`

**Files:**
- Modify: `backend/pom.xml`
- Create: `backend/src/main/java/bio/ramo/api/config/JacksonConfig.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/GroupRequests.java`
- Test: `backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java` (novo — casos de validação 400)

**Interfaces:**
- Produces: `UpdatePageRequest.ThemeInput` com todos os campos; records aninhados `UpdatePageRequest.ThemeInput.BackgroundInput(String type, String cor, String estilo, List<String> cores, Object direcao, String imagemUrl, Integer veu)` e `CoverInput(String type, String cor, List<String> cores, String imagemUrl)`; `background`/`cover` como `JsonNullable<BackgroundInput>`/`JsonNullable<CoverInput>`. `CreateLink`/`UpdateLink` com `imageUrl`,`appearance`. `CreateGroup`/`UpdateGroup` com `layout`.
- Nota de arquitetura: `background`/`cover` **não** levam `@Valid` (o `@Valid` não cascateia de forma confiável através de `JsonNullable`); a validação desses dois é feita inteiramente no serviço (Task 5). Os `@Pattern` internos ficam como documentação/robustez.

- [ ] **Step 1: Escrever o teste que falha**

Criar `backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java`:

```java
package bio.ramo.api.page;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PageThemePatchIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String token;

    @BeforeEach
    void setup() throws Exception {
        String email = "themetester@exemplo.com";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"email":"%s","password":"senhaforte123","slug":"themetester","displayName":"Tema"}"""
                        .formatted(email)));
        var login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"senhaforte123"}""".formatted(email)))
                .andReturn();
        token = mapper.readTree(login.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private org.springframework.test.web.servlet.ResultActions patchTheme(String themeJson) throws Exception {
        return mvc.perform(patch("/api/v1/my/page")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"theme\":" + themeJson + "}"));
    }

    @Test
    void rejectsInvalidButtonShape() throws Exception {
        patchTheme("""
                {"buttonShape":"triangulo"}""").andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidAccentColor2() throws Exception {
        patchTheme("""
                {"accentColor2":"vermelho"}""").andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidStemStyle() throws Exception {
        patchTheme("""
                {"stemStyle":"cipreste"}""").andExpect(status().isBadRequest());
    }

    @Test
    void acceptsNewFontPairValue() throws Exception {
        patchTheme("""
                {"fontPair":"editorial","buttonShape":"pilula"}""").andExpect(status().isOk());
    }
}
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `./mvnw test -Dtest=PageThemePatchIntegrationTest`
Expected: FALHA — `acceptsNewFontPairValue` retorna 400 (regex atual não aceita `editorial`/`pilula`).

- [ ] **Step 3: Adicionar a dependência no `pom.xml`**

Dentro de `<dependencies>` (por exemplo após o bloco `spring-boot-starter-web`):

```xml
		<dependency>
			<groupId>org.openapitools</groupId>
			<artifactId>jackson-databind-nullable</artifactId>
			<version>0.2.6</version>
		</dependency>
```

- [ ] **Step 4: Registrar o módulo Jackson**

Criar `backend/src/main/java/bio/ramo/api/config/JacksonConfig.java`:

```java
package bio.ramo.api.config;

import org.openapitools.jackson.nullable.JsonNullableModule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Registra o suporte a JsonNullable (tri-estado omitido/null/valor) nos PATCH parciais. */
@Configuration
public class JacksonConfig {

    @Bean
    JsonNullableModule jsonNullableModule() {
        return new JsonNullableModule();
    }
}
```

- [ ] **Step 5: Expandir `UpdatePageRequest.ThemeInput`**

Substituir os imports do topo de `backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java` por:

```java
package bio.ramo.api.page.dto;

import bio.ramo.api.common.SafeUrl;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.openapitools.jackson.nullable.JsonNullable;
```

Substituir o record `ThemeInput` (linhas 21-27) por:

```java
    public record ThemeInput(
            @Pattern(regexp = "mata|noite|areia|ipe", message = "preset inválido") String preset,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String accentColor,
            @Pattern(regexp = "arredondado|folha|reto|pilula", message = "forma inválida") String buttonShape,
            @Pattern(regexp = "organico|classico|moderno|editorial|amigavel|impacto|tecnico|elegante",
                    message = "par tipográfico inválido") String fontPair,
            Boolean showStem,
            Boolean livingTheme,
            @Pattern(regexp = "broto|trepadeira|bambu|orvalho", message = "estilo de caule inválido") String stemStyle,
            @Pattern(regexp = "cartao|cheio|contorno|sombra-dura|vidro|flutuante|degrade",
                    message = "estilo de botão inválido") String buttonStyle,
            @Pattern(regexp = "elevar|encher|brilho|pressionar", message = "animação inválida") String buttonHover,
            @Pattern(regexp = "compacto|medio|confortavel", message = "densidade inválida") String buttonSize,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String accentColor2,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cardColor,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cardTextColor,
            @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String textColor,
            @Pattern(regexp = "circulo|quadrado|folha", message = "forma de avatar inválida") String avatarShape,
            Boolean avatarFrame,
            @Size(max = 32) String namedTheme,
            JsonNullable<BackgroundInput> background,
            JsonNullable<CoverInput> cover) {

        public record BackgroundInput(
                @Pattern(regexp = "solido|degrade|degrade-custom|textura|botanico|animado|imagem",
                        message = "tipo de fundo inválido") String type,
                @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cor,
                @Size(max = 32) String estilo,
                List<String> cores,
                Object direcao,
                @SafeUrl String imagemUrl,
                @Min(value = 45, message = "véu fora da faixa")
                @Max(value = 70, message = "véu fora da faixa") Integer veu) {}

        public record CoverInput(
                @Pattern(regexp = "cor|degrade|imagem", message = "tipo de capa inválido") String type,
                @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "cor inválida") String cor,
                List<String> cores,
                @SafeUrl String imagemUrl) {}
    }
```

- [ ] **Step 6: Adicionar `imageUrl`/`appearance` em `LinkRequests.java`**

No topo, garantir o import `import bio.ramo.api.common.SafeUrl;` (já existe) e `import jakarta.validation.constraints.Pattern;` (adicionar).

Substituir `CreateLink` por (novos campos ao fim):

```java
    public record CreateLink(
            @NotNull(message = "é obrigatório") UUID groupId,
            @NotBlank(message = "é obrigatório") @Size(max = 120, message = "é longo demais") String title,
            @NotBlank(message = "é obrigatória") @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance
    ) {}
```

Substituir `UpdateLink` por:

```java
    public record UpdateLink(
            UUID groupId,
            @Size(max = 120, message = "é longo demais") String title,
            @SafeUrl String url,
            @Size(max = 16) String emoji,
            Boolean highlighted,
            Boolean highlightOnlyWhenOpen,
            @Size(max = 24) String badge,
            Instant publishAt,
            Instant expireAt,
            @SafeUrl String imageUrl,
            @Pattern(regexp = "padrao|miniatura|post|destaque", message = "apresentação inválida") String appearance
    ) {}
```

- [ ] **Step 7: Adicionar `layout` em `GroupRequests.java`**

Adicionar import `import jakarta.validation.constraints.Pattern;`. Substituir os records por:

```java
    public record CreateGroup(
            @Size(max = 80, message = "é longo demais") String title,
            Boolean collapsible,
            @Pattern(regexp = "lista|grade-2|grade-3", message = "layout inválido") String layout
    ) {}

    public record UpdateGroup(
            @Size(max = 80, message = "é longo demais") String title,
            Boolean collapsible,
            @Pattern(regexp = "lista|grade-2|grade-3", message = "layout inválido") String layout
    ) {}
```

- [ ] **Step 8: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=PageThemePatchIntegrationTest`
Expected: PASS. Os campos novos ainda não persistem (a `applyTheme` antiga ignora), mas a validação de contorno já funciona e o PATCH válido retorna 200.

- [ ] **Step 9: Rodar a suíte inteira**

Run: `./mvnw test`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add backend/pom.xml \
        backend/src/main/java/bio/ramo/api/config/JacksonConfig.java \
        backend/src/main/java/bio/ramo/api/page/dto/UpdatePageRequest.java \
        backend/src/main/java/bio/ramo/api/link/dto/LinkRequests.java \
        backend/src/main/java/bio/ramo/api/link/dto/GroupRequests.java \
        backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java
git commit -m "feat(backend): DTOs de requisição do tema expandido + validação + JsonNullable"
```

---

### Task 5: Serviço do tema — aplicar campos, validar e ler (round-trip)

**Files:**
- Create: `backend/src/main/java/bio/ramo/api/page/ThemeCatalog.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/page/PageService.java`
- Test: `backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java` (adicionar métodos de round-trip e validação de serviço)

**Interfaces:**
- Consumes: (Task 1) `Theme` getters/setters, `PageBackground`/`PageCover`; (Task 4) `ThemeInput`, `BackgroundInput`, `CoverInput`, `JsonNullable`.
- Produces: `ThemeCatalog.estilosFor(String)`; `MyPageResponse.ThemeDto` expandido (mesma ordem de campos do `PublicPageResponse.ThemeDto`).

- [ ] **Step 1: Escrever os testes que falham**

Adicionar em `PageThemePatchIntegrationTest.java` (novos imports estáticos `get` e `jsonPath`, `org.hamcrest.Matchers.nullValue`):

```java
    // adicionar aos imports estáticos do topo:
    // import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
    // import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

    @Test
    void persistsAndReturnsFullTheme() throws Exception {
        patchTheme("""
                {"stemStyle":"bambu","buttonStyle":"vidro","avatarFrame":true,
                 "background":{"type":"degrade-custom","cores":["#112233","#445566"],"direcao":180},
                 "cover":{"type":"cor","cor":"#e2557b"}}""")
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.theme.stemStyle").value("bambu"))
                .andExpect(jsonPath("$.theme.avatarFrame").value(true))
                .andExpect(jsonPath("$.theme.background.cores[0]").value("#112233"))
                .andExpect(jsonPath("$.theme.background.direcao").value(180))
                .andExpect(jsonPath("$.theme.cover.cor").value("#e2557b"));
    }

    @Test
    void clearsBackgroundWithExplicitNull() throws Exception {
        patchTheme("""
                {"background":{"type":"solido","cor":"#112233"}}""").andExpect(status().isOk());
        patchTheme("""
                {"background":null}""").andExpect(status().isOk());
        mvc.perform(get("/api/v1/my/page").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.theme.background").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void rejectsEstiloOutsideCatalog() throws Exception {
        patchTheme("""
                {"background":{"type":"degrade","estilo":"nao-existe"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidDirecao() throws Exception {
        patchTheme("""
                {"background":{"type":"degrade-custom","cores":["#112233","#445566"],"direcao":999}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsCoverWithWrongColorCount() throws Exception {
        patchTheme("""
                {"cover":{"type":"degrade","cores":["#112233"]}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsJavascriptBackgroundImage() throws Exception {
        patchTheme("""
                {"background":{"type":"imagem","imagemUrl":"javascript:alert(1)"}}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsVeuOutOfRange() throws Exception {
        patchTheme("""
                {"background":{"type":"imagem","imagemUrl":"https://exemplo.com/f.png","veu":99}}""")
                .andExpect(status().isBadRequest());
    }
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `./mvnw test -Dtest=PageThemePatchIntegrationTest`
Expected: FALHA — `persistsAndReturnsFullTheme` (campos não voltam no GET) e os `rejects*` (retornam 200 porque o serviço ainda não valida).

- [ ] **Step 3: Criar `ThemeCatalog.java`**

`backend/src/main/java/bio/ramo/api/page/ThemeCatalog.java`:

```java
package bio.ramo.api.page;

import java.util.Set;

/** Ids congelados do catálogo visual (fonte: docs/personalizacao-pagina.md §2). */
public final class ThemeCatalog {

    private ThemeCatalog() {}

    public static final Set<String> DEGRADES = Set.of(
            "ipe-ao-sol", "mata-funda", "madrugada", "cerrado", "praia", "orquidea", "ceu-limpo", "brasa");
    public static final Set<String> TEXTURAS = Set.of("pontinhos", "grade", "listras", "ondas", "papel");
    public static final Set<String> BOTANICOS = Set.of("folhas", "raminhos", "flores");
    public static final Set<String> ANIMADOS = Set.of("aurora", "respira");

    /** Estilos válidos para um tipo de fundo; null se o tipo não usa estilo de catálogo. */
    public static Set<String> estilosFor(String backgroundType) {
        return switch (backgroundType == null ? "" : backgroundType) {
            case "degrade" -> DEGRADES;
            case "textura" -> TEXTURAS;
            case "botanico" -> BOTANICOS;
            case "animado" -> ANIMADOS;
            default -> null;
        };
    }
}
```

- [ ] **Step 4: Expandir `MyPageResponse.ThemeDto`**

Substituir o record `ThemeDto` (linhas 19-20) de `backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java` por:

```java
    public record ThemeDto(
            String preset, String accentColor, String buttonShape, String fontPair,
            boolean showStem, boolean livingTheme,
            String stemStyle, String buttonStyle, String buttonHover, String buttonSize,
            String accentColor2, String cardColor, String cardTextColor, String textColor,
            String avatarShape, boolean avatarFrame, String namedTheme,
            bio.ramo.api.page.PageBackground background, bio.ramo.api.page.PageCover cover) {}
```

- [ ] **Step 5: Reescrever `applyTheme` e `toResponse` em `PageService.java`**

Adicionar imports no topo:

```java
import bio.ramo.api.common.Urls;
import java.util.Set;
import java.util.regex.Pattern;
```

Substituir o método `applyTheme` (linhas 82-91) por:

```java
    private static final Pattern HEX = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private static final Set<Integer> ANGULOS = Set.of(0, 45, 90, 135, 180, 225, 270, 315);
    private static final Set<String> BG_TYPES =
            Set.of("solido", "degrade", "degrade-custom", "textura", "botanico", "animado", "imagem");
    private static final Set<String> COVER_TYPES = Set.of("cor", "degrade", "imagem");

    private void applyTheme(Page page, UpdatePageRequest.ThemeInput t) {
        if (t == null) return;
        Theme theme = page.getTheme();
        if (t.preset() != null) theme.setPreset(t.preset());
        if (t.accentColor() != null) theme.setAccentColor(t.accentColor());
        if (t.buttonShape() != null) theme.setButtonShape(t.buttonShape());
        if (t.fontPair() != null) theme.setFontPair(t.fontPair());
        if (t.showStem() != null) theme.setShowStem(t.showStem());
        if (t.livingTheme() != null) theme.setLivingTheme(t.livingTheme());
        if (t.stemStyle() != null) theme.setStemStyle(t.stemStyle());
        if (t.buttonStyle() != null) theme.setButtonStyle(t.buttonStyle());
        if (t.buttonHover() != null) theme.setButtonHover(t.buttonHover());
        if (t.buttonSize() != null) theme.setButtonSize(t.buttonSize());
        if (t.accentColor2() != null) theme.setAccentColor2(t.accentColor2());
        if (t.cardColor() != null) theme.setCardColor(t.cardColor());
        if (t.cardTextColor() != null) theme.setCardTextColor(t.cardTextColor());
        if (t.textColor() != null) theme.setTextColor(t.textColor());
        if (t.avatarShape() != null) theme.setAvatarShape(t.avatarShape());
        if (t.avatarFrame() != null) theme.setAvatarFrame(t.avatarFrame());
        if (t.namedTheme() != null) {
            theme.setNamedTheme(t.namedTheme().isBlank() ? null : t.namedTheme().trim());
        }
        // background/cover: JsonNullable => omitido (não presente) deixa inalterado;
        // null explícito limpa; objeto substitui por inteiro (sem merge).
        if (t.background() != null && t.background().isPresent()) {
            theme.setBackground(toBackground(t.background().get()));
        }
        if (t.cover() != null && t.cover().isPresent()) {
            theme.setCover(toCover(t.cover().get()));
        }
    }

    private PageBackground toBackground(UpdatePageRequest.ThemeInput.BackgroundInput b) {
        if (b == null) return null; // JsonNullable.of(null) => limpar
        if (b.type() == null || !BG_TYPES.contains(b.type())) {
            throw ApiException.badRequest("Tipo de fundo inválido.");
        }
        requireHexIfPresent(b.cor());
        requireSafeUrlIfPresent(b.imagemUrl());
        if (b.cores() != null && !b.cores().isEmpty()) {
            if (b.cores().size() < 2 || b.cores().size() > 3) {
                throw ApiException.badRequest("O degradê precisa de 2 ou 3 cores.");
            }
            for (String c : b.cores()) requireHex(c);
        }
        validateDirecao(b.direcao());
        if (b.estilo() != null) {
            Set<String> validos = ThemeCatalog.estilosFor(b.type());
            if (validos == null || !validos.contains(b.estilo())) {
                throw ApiException.badRequest("Estilo de fundo inválido para o tipo selecionado.");
            }
        }
        if (b.veu() != null && (b.veu() < 45 || b.veu() > 70)) {
            throw ApiException.badRequest("O véu deve estar entre 45 e 70.");
        }
        return new PageBackground(b.type(), b.cor(), b.estilo(), b.cores(), b.direcao(),
                b.imagemUrl(), b.veu());
    }

    private PageCover toCover(UpdatePageRequest.ThemeInput.CoverInput c) {
        if (c == null) return null;
        if (c.type() == null || !COVER_TYPES.contains(c.type())) {
            throw ApiException.badRequest("Tipo de capa inválido.");
        }
        requireHexIfPresent(c.cor());
        requireSafeUrlIfPresent(c.imagemUrl());
        if (c.cores() != null && !c.cores().isEmpty()) {
            if (c.cores().size() != 2) {
                throw ApiException.badRequest("A capa em degradê precisa de exatamente 2 cores.");
            }
            for (String x : c.cores()) requireHex(x);
        }
        return new PageCover(c.type(), c.cor(), c.cores(), c.imagemUrl());
    }

    private void validateDirecao(Object direcao) {
        if (direcao == null) return;
        if (direcao instanceof Number n && ANGULOS.contains(n.intValue())) return;
        if ("radial".equals(direcao)) return;
        throw ApiException.badRequest("Direção de degradê inválida.");
    }

    private void requireHex(String c) {
        if (c == null || !HEX.matcher(c).matches()) {
            throw ApiException.badRequest("Cor inválida.");
        }
    }

    private void requireHexIfPresent(String c) {
        if (c != null) requireHex(c);
    }

    private void requireSafeUrlIfPresent(String url) {
        if (url != null && !url.isBlank() && !Urls.isSafeHttpUrl(url)) {
            throw ApiException.badRequest("A URL da imagem deve começar com http:// ou https://.");
        }
    }
```

Substituir a construção do `ThemeDto` em `toResponse` (linhas 136-137) por:

```java
        var themeDto = new ThemeDto(
                t.getPreset(), t.getAccentColor(), t.getButtonShape(), t.getFontPair(),
                t.isShowStem(), t.isLivingTheme(),
                t.getStemStyle(), t.getButtonStyle(), t.getButtonHover(), t.getButtonSize(),
                t.getAccentColor2(), t.getCardColor(), t.getCardTextColor(), t.getTextColor(),
                t.getAvatarShape(), t.isAvatarFrame(), t.getNamedTheme(),
                t.getBackground(), t.getCover());
```

- [ ] **Step 6: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=PageThemePatchIntegrationTest`
Expected: PASS (todos os métodos, incl. os de contorno da Task 4).

- [ ] **Step 7: Commit**

```bash
git add backend/src/main/java/bio/ramo/api/page/ThemeCatalog.java \
        backend/src/main/java/bio/ramo/api/page/dto/MyPageResponse.java \
        backend/src/main/java/bio/ramo/api/page/PageService.java \
        backend/src/test/java/bio/ramo/api/page/PageThemePatchIntegrationTest.java
git commit -m "feat(backend): aplica e valida tema expandido no PATCH do painel (round-trip)"
```

---

### Task 6: Serviço de links/grupos — `imageUrl`/`appearance`/`layout`

**Files:**
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/dto/GroupResponse.java`
- Modify: `backend/src/main/java/bio/ramo/api/link/LinkService.java`
- Test: `backend/src/test/java/bio/ramo/api/link/LinkSanitizationIntegrationTest.java`

**Interfaces:**
- Consumes: (Task 2) setters de `Link`/`LinkGroup`; (Task 4) `CreateLink`/`UpdateLink`/`CreateGroup`/`UpdateGroup` com os campos novos.
- Produces: `LinkResponse` com `imageUrl`,`appearance`; `GroupResponse` com `layout`.

- [ ] **Step 1: Escrever os testes que falham**

Adicionar em `LinkSanitizationIntegrationTest.java` (novos imports estáticos `patch` e `jsonPath` já presente `jsonPath`; adicionar `import static ...MockMvcRequestBuilders.patch;`):

```java
    @Test
    void rejectsJavascriptImageUrl() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Com img","url":"https://exemplo.com","imageUrl":"javascript:alert(1)"}"""
                                .formatted(groupId)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void acceptsImageUrlAndAppearance() throws Exception {
        mvc.perform(post("/api/v1/my/links")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"groupId":"%s","title":"Com img","url":"https://exemplo.com","imageUrl":"https://exemplo.com/f.png","appearance":"post"}"""
                                .formatted(groupId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value("https://exemplo.com/f.png"))
                .andExpect(jsonPath("$.appearance").value("post"));
    }

    @Test
    void groupUpdatePersistsLayout() throws Exception {
        mvc.perform(patch("/api/v1/my/groups/" + groupId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"layout":"grade-2"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.layout").value("grade-2"));
    }
```

- [ ] **Step 2: Rodar e confirmar que falha**

Run: `./mvnw test -Dtest=LinkSanitizationIntegrationTest`
Expected: FALHA — `acceptsImageUrlAndAppearance`/`groupUpdatePersistsLayout` (campos ausentes na resposta); `rejectsJavascriptImageUrl` já pode passar via `@SafeUrl` do DTO (Task 4) — mantém o recheck no serviço para a invariante dupla.

- [ ] **Step 3: Expandir `LinkResponse` e `GroupResponse`**

`backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java` — adicionar dois campos ao fim:

```java
public record LinkResponse(
        String id,
        String groupId,
        String title,
        String url,
        String emoji,
        boolean highlighted,
        boolean highlightOnlyWhenOpen,
        String badge,
        Instant publishAt,
        Instant expireAt,
        int position,
        String healthStatus,
        Instant lastCheckedAt,
        String imageUrl,
        String appearance
) {}
```

`backend/src/main/java/bio/ramo/api/link/dto/GroupResponse.java` — adicionar `layout`:

```java
public record GroupResponse(
        String id,
        String title,
        boolean collapsible,
        String layout,
        int position,
        List<LinkResponse> links
) {}
```

- [ ] **Step 4: Ajustar `LinkService.java`**

Em `createLink` (após `link.setExpireAt(req.expireAt());`, antes de `links.save(link);`):

```java
        if (req.imageUrl() != null && !req.imageUrl().isBlank()) {
            validateUrl(req.imageUrl());
            link.setImageUrl(req.imageUrl().trim());
        }
        if (req.appearance() != null) link.setAppearance(req.appearance());
```

Em `updateLink` (após o bloco do `badge`, antes do cálculo de `publishAt`):

```java
        if (req.imageUrl() != null) {
            if (req.imageUrl().isBlank()) {
                link.setImageUrl(null);
            } else {
                validateUrl(req.imageUrl());
                link.setImageUrl(req.imageUrl().trim());
            }
        }
        if (req.appearance() != null) link.setAppearance(blankToNull(req.appearance()));
```

Em `createGroup` — setar layout após criar o grupo. Substituir o corpo por:

```java
    @Transactional
    public GroupResponse createGroup(UUID userId, CreateGroup req) {
        Page page = requireOwnPage(userId);
        int position = (int) groups.countByPage_Id(page.getId());
        LinkGroup group = new LinkGroup(page, blankToNull(req.title()),
                Boolean.TRUE.equals(req.collapsible()), position);
        if (req.layout() != null) group.setLayout(req.layout());
        groups.save(group);
        return toGroupResponse(group);
    }
```

Em `updateGroup` — adicionar antes do `return`:

```java
        if (req.layout() != null) group.setLayout(blankToNull(req.layout()));
```

Substituir `toGroupResponse` (linhas 171-178) por (adiciona `g.getLayout()`):

```java
    private GroupResponse toGroupResponse(LinkGroup g) {
        List<LinkResponse> linkDtos = g.getLinks().stream()
                .sorted((a, b) -> Integer.compare(a.getPosition(), b.getPosition()))
                .map(this::toLinkResponse)
                .toList();
        return new GroupResponse(g.getId().toString(), g.getTitle(), g.isCollapsible(),
                g.getLayout(), g.getPosition(), linkDtos);
    }
```

Substituir `toLinkResponse` (linhas 180-195) por (adiciona `imageUrl`,`appearance` ao fim):

```java
    private LinkResponse toLinkResponse(Link l) {
        return new LinkResponse(
                l.getId().toString(),
                l.getGroup().getId().toString(),
                l.getTitle(),
                l.getUrl(),
                l.getEmoji(),
                l.isHighlighted(),
                l.isHighlightOnlyWhenOpen(),
                l.getBadge(),
                l.getPublishAt(),
                l.getExpireAt(),
                l.getPosition(),
                l.getHealthStatus().name(),
                l.getLastCheckedAt(),
                l.getImageUrl(),
                l.getAppearance());
    }
```

- [ ] **Step 5: Rodar o teste e confirmar que passa**

Run: `./mvnw test -Dtest=LinkSanitizationIntegrationTest`
Expected: PASS (todos os métodos).

- [ ] **Step 6: Rodar a suíte inteira**

Run: `./mvnw test`
Expected: PASS (verde).

- [ ] **Step 7: Commit**

```bash
git add backend/src/main/java/bio/ramo/api/link/dto/LinkResponse.java \
        backend/src/main/java/bio/ramo/api/link/dto/GroupResponse.java \
        backend/src/main/java/bio/ramo/api/link/LinkService.java \
        backend/src/test/java/bio/ramo/api/link/LinkSanitizationIntegrationTest.java
git commit -m "feat(backend): imageUrl/appearance nos links e layout nos grupos (serviço + resposta)"
```

---

## Verificação final

- [ ] `./mvnw verify` a partir de `backend/` — build + todos os testes verdes.
- [ ] Conferência manual do contrato: os nomes de campo no JSON batem com `frontend/src/types/page.ts` (`PageTheme`, `LinkItem`, `LinkGroupData`).

## Notas de escopo (fora desta fase, por decisão)

- Proxy/cache de imagens e extensão do Guardian para `imageUrl` — não implementar.
- UI do painel (fase 3) — próximo ciclo (spec e plano próprios).
- Seed de demonstração dos campos novos — opcional; não incluído para manter o escopo enxuto.
