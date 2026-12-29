import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../../config';
import { PRECO_CENTAVOS, reais } from '../../data/plans';

export interface Pergunta {
  id: string;
  tema: 'Começar' | 'Página' | 'Pix e pedidos' | 'Planos e pagamento' | 'Conta e dados';
  q: string;
  a: ReactNode;
}

const { PRO, NEGOCIOS } = PRECO_CENTAVOS;

export const PERGUNTAS: Pergunta[] = [
  { id: 'ramo', tema: 'Começar', q: 'O que é o Ramo?', a: 'O Ramo é um serviço brasileiro que cria a página do link na bio para pequenos negócios. Em um endereço só, o cliente vê os produtos com preço, pede no WhatsApp, paga por Pix e sabe se a loja está aberta.' },
  { id: 'o-que-e', tema: 'Começar', q: 'O que é o link da bio?', a: 'É o único link clicável que o Instagram mostra no alto do seu perfil. Em vez de apontar para uma coisa só, ele leva à sua página do Ramo, onde ficam produtos, WhatsApp, Pix, horário e endereço.' },
  { id: 'site', tema: 'Começar', q: 'Preciso saber fazer site?', a: 'Não. Você preenche campos, como num cadastro, e vê a página pronta ao lado. Dá para fazer tudo pelo celular.' },
  { id: 'demora', tema: 'Começar', q: 'Quanto tempo leva para ficar pronta?', a: 'O tempo de escrever seus links. Ao criar a conta, a página já nasce vestida com o ramo que você escolheu; você põe os links, os horários e publica.' },
  { id: 'gratis', tema: 'Começar', q: 'O plano grátis é grátis mesmo?', a: 'É, e não pede cartão. Links, horário, Pix, até 3 produtos e números dos últimos 7 dias ficam no grátis. A diferença mais visível é o selo "Feito com Ramo" no rodapé.' },
  { id: 'custa', tema: 'Planos e pagamento', q: 'Quanto custa o Ramo?', a: `Dá para usar de graça, sem prazo. O Pro custa R$ ${reais(PRO.MENSAL)} por mês ou R$ ${reais(PRO.ANUAL)} por ano. O Negócios, com domínio próprio, custa R$ ${reais(NEGOCIOS.MENSAL)} por mês ou R$ ${reais(NEGOCIOS.ANUAL)} por ano.` },
  { id: 'instagram', tema: 'Começar', q: 'Como coloco no Instagram?', a: 'No Instagram, abra Editar perfil, depois Links, e cole o endereço da sua página. No painel, a aba Divulgar tem o endereço para copiar e o QR Code para imprimir.' },
  { id: 'aparencia', tema: 'Página', q: 'Posso mudar as cores e o estilo depois?', a: 'Quando quiser. Há fachadas prontas, paletas, 19 letras, banner, fundo e botões para ajustar. A prévia muda na hora, e a página atualiza sozinha.' },
  { id: 'horario', tema: 'Página', q: 'Como funciona o Aberto agora?', a: 'Você preenche a grade de horários em Recursos. A plaquinha da página mostra aberto ou fechado e diz quando você abre. Para folgas e viagens, use o modo férias.' },
  { id: 'dominio', tema: 'Página', q: 'Dá para usar meu próprio domínio?', a: 'Dá, no plano Negócios. Você cadastra o domínio no painel, cria os dois registros que mostramos e nós cuidamos do certificado de segurança. O domínio você compra por fora.' },
  { id: 'pix', tema: 'Pix e pedidos', q: 'O Ramo cobra taxa sobre o Pix?', a: 'Não. O QR Code é gerado com a sua chave, e o dinheiro vai direto do cliente para a sua conta. O Ramo não passa pelo meio nem recebe confirmação: confira o pagamento no app do seu banco.' },
  { id: 'pedido', tema: 'Pix e pedidos', q: 'Como recebo os pedidos?', a: 'Pelo WhatsApp do número que você cadastrar no cartão de contato. O botão abre a conversa com o nome e o preço do produto já escritos.' },
  { id: 'cancelar', tema: 'Planos e pagamento', q: 'E se eu quiser cancelar?', a: 'Cancele pelo painel, em Plano. Nos 7 dias a partir do primeiro pagamento você pode pedir o dinheiro todo de volta. Depois disso, o plano vale até o fim do período pago e nada que você criou é apagado.' },
  { id: 'formas', tema: 'Planos e pagamento', q: 'Como pago?', a: 'Pelo Mercado Pago. O plano mensal é uma assinatura que se renova todo mês, até você cancelar. O anual é um pagamento só e não renova sozinho.' },
  { id: 'volta', tema: 'Planos e pagamento', q: 'O que acontece quando o plano acaba?', a: 'Sua página volta para o grátis e continua no ar no endereço do Ramo; o domínio próprio deixa de funcionar. O que era do plano pago fica guardado e volta a aparecer se você assinar de novo.' },
  { id: 'senha', tema: 'Conta e dados', q: 'Esqueci minha senha', a: <>Vá em <Link to="/esqueci">Esqueci a senha</Link> e digite seu e-mail. Mandamos um link para criar outra.</> },
  { id: 'excluir', tema: 'Conta e dados', q: 'Como excluo minha conta?', a: 'No painel, em Conta. Você pode baixar seus dados antes. A exclusão apaga a página, os links e os contatos, e não tem volta. Nos 7 dias a partir do primeiro pagamento, devolvemos o valor do plano.' },
  { id: 'dados', tema: 'Conta e dados', q: 'Que dados vocês guardam dos visitantes?', a: <>Contagem de visitas e cliques, sem cookies e sem dizer quem é a pessoa. À parte, a lei manda guardar por 6 meses o registro de acesso, com data, hora e IP. Se a pessoa deixar um contato na sua página, guardamos para você o que ela escreveu e o aceite dela. Os detalhes estão na <Link to="/privacidade">política de privacidade</Link>.</> },
  { id: 'denunciar', tema: 'Conta e dados', q: 'Como denuncio uma página?', a: <>Use a página <Link to="/denunciar">Denunciar</Link>. Ela também está no rodapé de cada loja. Você recebe um número de protocolo e, se deixar seu e-mail, a decisão.</> },
  { id: 'falar', tema: 'Conta e dados', q: 'Quero falar com alguém', a: <>Escreva para <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</> },
];

/** Lista de perguntas que abrem no toque. */
export function Perguntas({ ids }: { ids: string[] }) {
  return (
    <div className="mk-perguntas">
      {ids.map((id) => {
        const p = PERGUNTAS.find((x) => x.id === id)!;
        return (
          <details key={id} id={id}>
            <summary>{p.q}</summary>
            <p>{p.a}</p>
          </details>
        );
      })}
    </div>
  );
}
