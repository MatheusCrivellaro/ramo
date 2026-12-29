# Ramo — Painel do dono

Ferramenta de quem está no balcão, com o celular na mão e pouco tempo.

## Princípios

1. **Editar vendo o resultado.** A prévia usa o mesmo `PageRenderer` da página pública e muda a cada tecla. Tocar num pedaço dela abre o lugar onde ele se edita (`PreviewFrame/destino.ts`). No celular ela abre em tela cheia pelo botão "Ver como ficou" e, na aba Visual, acompanha a rolagem em miniatura.
2. **Salvar sozinho.** Um `useAutosave` por seção. "Tudo salvo" aparece uma vez, no alto; a seção só fala quando algo muda.
3. **Nada de item vazio no ar.** WhatsApp, produto, link, como chegar e recado nascem preenchidos, por "Adicionar item". WhatsApp e mapa são links que montamos a partir do número ou da rua.
4. **O plano pago se mostra na hora certa.** O dono experimenta visuais do Pro na prévia. Quando a API responde 402, o `PlanoDialog` diz qual plano libera e quanto custa.
5. **Fechado por padrão.** Item e recurso são uma linha com o essencial e a chave; os campos aparecem no toque, um por vez. O cartão do item continua montado quando fechado, por causa do autosave.
6. **Resolver onde o problema aparece.** Produto sem telefone pede o número ali mesmo, na aba Conteúdo.
7. **Palavras do dono.** Conteúdo, Visual, Perfil, Recursos, seção, Saúde dos links. No código e na API continuam `links`, `aparencia`, `extras`, `group` e `guardian`.
8. **Confirmar no lugar.** Excluir pede dois toques no próprio cartão, sem janela do navegador.

## Navegação

| Tela | Rota |
|---|---|
| Página (Conteúdo, Visual, Perfil, Recursos) | `/painel` |
| Números | `/painel/metricas` |
| Contatos | `/painel/contatos` |
| Divulgar | `/painel/divulgacao` |
| Saúde dos links | `/painel/saude` |
| Plano | `/painel/plano` |
| Desistir ou cancelar | `/painel/plano/desistir` |
| Conta | `/painel/conta` |

No computador, menu lateral. No celular, barra de baixo com as quatro primeiras e "Mais". No alto de todas: se a página está no ar, o endereço e Compartilhar. Tirar do ar fica dentro da plaquinha "No ar", com a consequência explicada.

Os itens mudam de ordem arrastando a alça (`hooks/useArrastar.ts`), com as setas do teclado nela ou com os botões ↑ ↓ do item aberto.

## Compra e desistência

- **Obrigado:** ao voltar do pagamento aprovado, `Festa` toma a tela, com confete uma vez só, o resumo da compra e três primeiros passos. O e-mail leva os mesmos passos.
- **Desistir:** ficar é a escolha em destaque; o mês grátis aparece para quem ainda não usou. Sair continua na mesma tela, com botão legível, valor e prazo, em um clique. Os 7 dias são um direito: não esconder o botão, não pedir motivo, não acrescentar etapas e não usar frases que constranjam.

## Aparência

Identidade em `identidade-visual.md`; tokens `--adm-*` em `styles/admin.css`. Segue o claro/escuro do aparelho, sem relação com o tema da página do dono.

## Fotos

`ImageField` reduz a foto no aparelho (1600 px, JPEG) antes de enviar. Colar um endereço continua possível.

## Letra e forma

O painel usa a letra do site, Figtree (`--rm-letra`): títulos em peso 800, texto em 400 e 600. Campos e botões têm cantos de 12 px (`--adm-raio`), cartões de 20 px (`--adm-raio-cartao`), com sombra leve no claro e contorno no escuro. Azul é a cor de ação; o item ativo do menu fica sobre um azul bem claro (`--adm-ativo`). O contorno dos campos (`--adm-campo`) passa de 3:1 nos dois modos. A tela Plano usa os cartazes de oferta (`Planos.css`, `PrecoCartaz`).

## De onde vieram as ideias

Prévia sempre à vista e no alto do editor no celular ([Linktree](https://linktr.ee/help/articles/af29e4df-preview-publish-changes)), editar tocando na própria loja ([Shopify](https://changelog.shopify.com/posts/online-store-editor-with-sidekick-on-mobile)) e tela vazia que oferece o primeiro passo ([NN/g](https://nngroup.com/articles/empty-state-interface-design)).
