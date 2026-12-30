# Ramo — Produto e Diferenciais

Árvore de links (categoria do Linktree) focada no mercado brasileiro: criadores **e estabelecimentos físicos**. Os diferenciais atacam dores reais de quem usa link-in-bio hoje.

## Diferenciais (v1)

1. **Aberto agora** — o dono cadastra horário de funcionamento (com timezone). A página pública mostra o badge "Aberto · fecha às 18h" / "Fechado · abre às 8h" e pode **destacar automaticamente** um link (ex.: WhatsApp/delivery) apenas durante o horário aberto. *Dor: cliente clica no delivery às 2h da manhã e ninguém responde.*

2. **Botão PIX** — bloco especial que copia a chave PIX com um toque e mostra QR. *Dor: estabelecimento cola a chave PIX na bio como texto solto.*

3. **Salvar contato (vCard)** — botão que baixa um `.vcf` com nome, telefone, e-mail e URL da página. *Dor: cliente quer o zap do estabelecimento nos contatos, não decorar número.*

4. **Links com agenda** — cada link pode ter `publicarEm` e `expirarEm`. Promoções aparecem e somem sozinhas. *Dor: link de promo de Black Friday vivo em março.*

5. **Guardião de links** — job no backend checa periodicamente os links (HEAD request) e marca os quebrados; o dono vê o aviso no painel. Links quebrados NUNCA são exibidos como quebrados ao visitante — só o dono vê. *Dor: link morto na bio por semanas sem ninguém perceber.*

6. **Analytics sem cookies (LGPD-friendly)** — contagem de views e cliques por dia via hash irreversível de (IP + User-Agent + salt diário), sem cookie, sem armazenar IP. *Dor: banner de cookies em página de bio; métricas invasivas.*

7. **Destaque inteligente** — um link pode ser marcado como destaque (pulso sutil + posição especial). Combinável com "Aberto agora" e agenda.

8. **Grupos dobráveis** — links organizados em grupos com título, expansíveis. Página longa continua limpa.

9. **Tema Vivo** — a página muda de clima sutilmente conforme a hora local do visitante (ver identidade visual).

10. **QR pronto para imprimir** — endpoint que gera QR code da página em SVG/PNG para balcão e vitrine.

## Escopo do v1

- **Backend (Spring Boot)**: sistema completo — auth, CRUD de página/links/grupos, recursos acima, endpoint público, analytics, segurança de produção.
- **Frontend (React+Vite+TS)**: SOMENTE a página pública personalizada (`/:slug`) + a fundação do design system (tokens) que depois permeará o site todo. Painel admin fica para v2.
- Frontend renderiza a partir do contrato em `docs/api-contrato.md`, com **dados mock embutidos** de um perfil-exemplo ("Café Jardim") como fallback quando a API não responde — a página deve ser demonstrável sozinha.

## Nome e domínio

**Ramo** (`ramo.bio` como referência). Slugs de usuário: `ramo.bio/{slug}`.
