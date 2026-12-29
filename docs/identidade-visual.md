# Ramo — Identidade visual

O Ramo tem duas camadas: o **site e as telas de entrada**, que vendem e explicam, e o **painel**, que é ferramenta. As duas dividem cores, logo e voz. (As identidades anteriores, "Ipê Cartaz" e o site desenhado como rua de lojas, estão no histórico do git.)

## Logo

O **r** já é um ramo: uma haste e uma folha. O símbolo é a primeira letra da palavra, então não há ícone ao lado do nome; o que sobra é "amo".

- **Letra** desenhada para a marca, em curvas (`components/Logo/Logo.tsx`): haste de 44 em altura-x de 176. O canto vivo da folha volta no "a" e no ombro do "m".
- **Cores**: haste e letras em `#141a3a` (ou branco no escuro), folha em `#ff4d2e`. Em uma cor só, tudo preto ou tudo branco.
- **Uso**: respiro mínimo de uma folha em volta. Palavra a partir de 16 px de altura; abaixo disso, o ícone. Nunca a folha verde (é a cor da categoria), nunca sobre o azul de botão com a folha vermelha: ali, use a versão branca.
- **Arquivos** em `docs/marca/`. Falta a busca de anterioridade no INPI antes de registrar.

## Site e telas de entrada

Quem chega não sabe o que é "link da bio". A página explica em ordem: o que é, como o cliente usa, o que resolve, como fica, quanto custa. Uma ação só, repetida: **Criar minha página grátis**.

- **Fotos de verdade** do trabalho (`public/fotos/`, licenças em `creditos-fotos.md`), com a página do Ramo por cima, no celular (`components/marketing/Fone.tsx`, que usa o `PageRenderer`). As pessoas são modelos: nunca viram depoimento.
- **Letra**: Figtree variável, título em peso 750 e largura normal. É definida trocando `--rm-letra` em `.mk` e `.auth`.
- **Forma**: cantos de 12 a 28 px, sombra suave, fundo branco. Azul só no que se clica e no plano Pro.
- **Seções** em `pages/marketing/home/`, uma por arquivo; estilo em `HomePage.css`, sempre preso às classes `.lp-*`, para nada vazar para dentro do celular.
- **Movimento**, em dois tipos. `usePonteiro` ainda inclina as peças com o mouse.
  - **Segue a rolagem** (`hooks/useCena.ts`, escreve o avanço em `--p`, de 0 a 1): só quando rolar faz a história andar ou gira algo que se quer ver por vários lados. São a abertura, a história do pedido, o celular de Personalizar e a roda de negócios.
  - **Toca sozinho ao aparecer** (`hooks/useEntrada.ts`, escreve `--e`, 0 ou 1, e o `transition` do CSS dá o ritmo): todo o resto. Uma vez só. Na dúvida, é este.
- **Cenas**:
  - história do pedido: seção presa, com o celular em volume (`Fone3D`) que vira de costas para trocar de tela;
  - negócios: roda de cartões em profundidade, com pausa no centro e o fundo na cor do negócio;
  - números: painel deitado que se levanta, com colunas de três faces; tocar num dia conta a história dele. Abaixo, `Cuidados` mostra cada recurso acontecendo, em vez de só descrever;
  - títulos (`Frase`), cartas, passos, planos e fecho;
  - conversa dentro do celular: a virada segue a rolagem, as mensagens chegam sozinhas.
- **Regra das cenas**: todo `var(--p, …)` e `var(--e, 1)` tem o valor final como reserva. Com `prefers-reduced-motion` nada se liga e a página aparece pronta; as duas seções presas viram grade. No teclado, o foco leva a rolagem até o cartão.
- **Referências**: Cash App (celular fixo com peças que saem da tela), AirPods Pro (textos por etapa), Codrops "On-Scroll 3D Carousel" e "3D Infinite Carousel with Reactive Background", Addy Osmani "Cover Flow".
- Negócios de exemplo e números de demonstração são sempre avisados como tal.

## Painel e páginas públicas

- **Toldo** (`components/marketing/Toldo.tsx`): aparece no painel, na comparação de planos. Nas páginas dos negócios é um tipo de banner, opcional e desligado por padrão.
- **Plaquinha** (`OpenNowBadge`): "Aberto · fecha às 19h".
- **Cartaz de oferta** (`Planos.css`, `PrecoCartaz`): preços no painel.
- **Mensal primeiro**: em todo seletor e texto de preço, o mensal vem antes e já escolhido; o anual é o apoio, com a economia calculada em `data/plans.ts`. Exceção: quem já tem o anual abre a tela Plano no anual.
- No painel, cantos de 12 px nos controles e 20 px nos cartões, e uma linha por item (detalhes em `painel-design.md`).

## E-mails

Modelo único em `backend-py/ramo/mail.py`: ilustração com a logo no topo, título, um parágrafo, blocos (destaque, passos, valores, números, itens), um botão só e uma observação. A versão em texto sai dos mesmos dados.

- **Ilustração** por assunto, em `ramo/artes_email/`, desenhada em `ferramentas/artes_email.html` e gerada por `ferramentas/artes_email.py`. Vai dentro do e-mail, então não depende do site nem de "exibir imagens".
- Fundo da ilustração: azul para boas-vindas, tinta para senha, rosa para link parado, menta para a semana, sol para recibo, linha para pagamento recusado.
- Letra: Figtree só onde ela existir; o comum é Helvetica ou Arial. Tema escuro nos programas que aceitam.

## Cores (`styles/tokens.css`)

| Token | Valor | Uso |
|---|---|---|
| `--rm-ink` | `#141a3a` | texto, letreiros, rodapé |
| `--rm-blue` | `#2340e0` | ação, links |
| `--rm-tomato` | `#ff5a3c` | porta de aço, destaque; texto sobre ele é sempre tinta |
| `--rm-sun` | `#ffc933` | avisos, cartaz do Pro |
| `--rm-pink` `--rm-mint` `--rm-haze` | `#ffc2cf` `#bfe6d3` `#eef0fb` | fundos de cartão |
| `--rm-muted` `--rm-line` | `#4a5078` `#d9dcef` | texto secundário, linhas |

## Letras

**Figtree** no site, nas telas de entrada e no painel (`--rm-letra`). **Gabarito** e **Instrument Sans** ficam para as páginas públicas, no par padrão. As fontes são servidas por nós (`@fontsource`), sem chamada a terceiros. As dos temas dos donos só baixam quando a página usa.

## Página pública

O dono escolhe uma **fachada pronta** (`data/themeCatalog.ts`) e muda o que quiser. Cores de base: Vitrine (padrão), Lousa, Bala, Mata, Noite, Areia e Ipê, em `styles/themes.css`. Toda combinação passa pelo teste de contraste AA, inclusive no Tema Vivo.

O **Caule**, a linha que ligava os links na identidade antiga, continua como opção, desligado por padrão.

## Voz

Fala de balcão: curta, concreta e no presente. "Pôr no ar", "Não tem ninguém neste endereço".

- Dizer o que acontece e, se deu errado, o que fazer.
- Nada de emoji na interface, exclamação ou superlativo.
- O site não cita concorrentes nem compara o Ramo com outras ferramentas (ver `comparativo-fontes.md`).

## Página do negócio

- **Pedido** (`components/Sacola/`): cada produto tem "Pedir", que vira contador. Com algo escolhido, uma barra fixa mostra o total e "Enviar pedido" abre o WhatsApp com todos os itens, o total e a observação numa mensagem só. Sem telefone no Cartão de contato, o produto mostra só o preço. Nada fica guardado: entrega e pagamento se combinam na conversa.
- **Grade de produtos**: foto quadrada, nome e preço embaixo, "+" no canto da foto. Links em grade continuam com o título sobre a foto.
- **Atalhos** (`components/Atalhos/`): com três ou mais seções com título, uma barra leva a cada uma.
- **Compartilhar** no canto, só na página de verdade.
- **Computador** (a partir de 900 px, só em `.pagina-aberta`): com cinco itens ou algum produto, apresentação à esquerda e itens à direita (`.ramo-page--larga`). O Caule precisa da coluna única. As prévias continuam sendo celulares.
