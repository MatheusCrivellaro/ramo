import { Link } from 'react-router-dom';
import { LEGAL, SUPPORT_EMAIL } from '../../config';
import { TERMOS_DATA } from '../../data/legal';

/** Termos de uso. Ao mudar algo importante, siga docs/legal/README.md. */
export function TermsPage() {
  const email = <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
  return (
    <article className="mk-largura mk-pagina mk-estreita mk-legal">
      <h1>Termos de uso</h1>
      <p className="mk-lead">As regras do Ramo, em português comum. Em vigor desde {TERMOS_DATA}.</p>

      <h2>Quem somos</h2>
      <p>
        {LEGAL.nome
          ? `O Ramo é oferecido por ${[LEGAL.nome, LEGAL.documento, LEGAL.endereco].filter(Boolean).join(', ')}.`
          : 'O Ramo é um serviço para criar páginas de negócios na internet.'}{' '}
        Para falar com a gente, escreva para {email}.
      </p>

      <h2>Sua conta</h2>
      <p>
        Você precisa ter 18 anos ou mais. Cuide da sua senha e avise se alguém entrar na sua conta sem permissão. O endereço da
        página é de quem chegar primeiro, mas não vale registrar nome ou marca de outra pessoa para se passar por ela.
      </p>

      <h2 id="conteudo-proibido">O que você publica</h2>
      <p>
        O conteúdo da sua página é seu e a responsabilidade por ele também. Você nos autoriza a guardar e exibir esse
        conteúdo para que o serviço funcione. Não publique:
      </p>
      <ul>
        <li>golpes, páginas que imitam outra empresa ou pedem senhas e dados de cartão;</li>
        <li>pornografia, ou imagem íntima de qualquer pessoa;</li>
        <li>conteúdo que explore ou exponha crianças e adolescentes;</li>
        <li>violência, ameaça, perseguição ou ódio contra alguém, inclusive contra mulheres;</li>
        <li>venda de produto ou serviço proibido por lei;</li>
        <li>marca, foto, texto ou música de outra pessoa sem autorização;</li>
        <li>vírus ou links feitos para enganar quem clica.</li>
      </ul>

      <h2 id="denuncias">Denúncias e suspensão</h2>
      <p>
        Qualquer pessoa pode <Link to="/denunciar">denunciar uma página</Link>. Uma pessoa da nossa equipe analisa e decide, com
        o motivo por escrito. Imagem íntima sem autorização e risco a crianças: em até 2 horas. Violência contra a mulher: em
        até 6 horas. Os outros casos, assim que possível.
      </p>
      <p>
        Se uma página descumprir estas regras, podemos retirar uma foto ou suspender a página inteira. O dono recebe o motivo
        por e-mail e pode contestar pelo painel ou por {email}; uma pessoa revê a decisão e responde. Quem denunciou e deixou e-mail também
        recebe a decisão e pode pedir revisão. Em casos graves, tiramos do ar primeiro e explicamos depois.
      </p>
      <p>
        <strong>Bloqueio da conta.</strong> Podemos bloquear a conta inteira quando houver golpe, crime ou risco a alguém, ou
        quando as regras forem descumpridas de novo depois de um aviso. A página sai do ar, você não consegue mais entrar e a
        cobrança para. Mandamos o motivo por e-mail. Para contestar, escreva para {email}: uma pessoa revê a decisão e responde
        em até 5 dias, ou em 24 horas nos casos de violência contra a mulher.
      </p>
      <p>
        O bloqueio é definitivo quando a contestação é negada ou quando passam 30 dias sem contestação. Ele não tira o seu
        direito de desistir: se a compra foi feita há menos de 7 dias, devolvemos tudo sem você pedir. Se alguma cobrança passar
        depois do bloqueio, também devolvemos inteira.
      </p>
      <p>
        Disputa por marca ou endereço: mostre que o nome é seu. Podemos suspender a página ou liberar o endereço quando a
        prova for clara; em caso de dúvida, quem decide é a Justiça.
      </p>
      <p>
        Se a suspensão ou o bloqueio tiver sido um engano nosso, devolvemos o valor do plano pelo tempo que a página ficou fora
        do ar. Se for definitivo, você pode pedir por {email} o valor do período pago que não usou.{' '}
        <strong>Só não devolvemos esse valor quando houver prova de que a página foi usada para golpe ou crime, e explicamos
        qual foi.</strong> Isso não muda o prazo de 7 dias.
      </p>

      <h2 id="equipe">Quando nossa equipe mexe na sua página</h2>
      <p>
        Nossa equipe só muda a sua conta ou a sua página se você pedir, para corrigir um problema técnico ou para fazer cumprir
        estes termos. Avisamos por e-mail no dia, e a lista do que mudou aparece em Conta, "Baixar meus dados". A chave Pix e o
        nome de quem recebe só você muda. Respondemos pelos erros que cometermos ao editar; o resto do conteúdo continua sendo seu.
      </p>

      <h2>Vendas e Pix na sua página</h2>
      <p>
        O Ramo mostra seus produtos e gera o QR Code com a sua chave Pix. O negócio é entre você e o seu cliente: o
        dinheiro não passa por nós, não cobramos taxa sobre ele e não confirmamos pagamentos. Confira sempre no app do
        seu banco. A chave Pix fica visível para quem abre a página.
      </p>

      <h2 id="contatos">Contatos que as pessoas deixam na sua página</h2>
      <p>Se você ligar o bloco "Receba novidades", quem decide sobre esses contatos é você, e o Ramo só guarda para você.</p>
      <p><strong>Você se compromete a:</strong></p>
      <ul>
        <li>usar os contatos só para mandar novidades do seu negócio, que é o que a pessoa autorizou;</li>
        <li>apagar o contato de quem pedir para sair;</li>
        <li>não vender nem repassar a lista, e cuidar das cópias que baixar.</li>
      </ul>
      <p><strong>O Ramo se compromete a:</strong></p>
      <ul>
        <li>tratar os contatos só para guardar e mostrar a você, e não usar para fins próprios;</li>
        <li>protegê-los e avisar você, sem demora, se houver um incidente com eles;</li>
        <li>ajudar você a atender os pedidos das pessoas, e apagar o contato de quem pedir direto para nós;</li>
        <li>usar só os fornecedores listados na <Link to="/privacidade">política de privacidade</Link>, com o mesmo cuidado;</li>
        <li>apagar tudo quando você excluir a conta. As cópias de segurança expiram em até 14 dias.</li>
      </ul>
      <p>
        Os contatos acima do limite do seu plano ficam guardados, mas aparecem escondidos na lista. Você pode baixá-los a
        qualquer momento em Conta, "Baixar meus dados".
      </p>

      <h2 id="planos">Planos e cobrança</h2>
      <ul>
        <li>O plano grátis não tem prazo para acabar.</li>
        <li>O plano mensal é uma assinatura que se renova todo mês, até você cancelar.</li>
        <li>O plano anual é um pagamento único, vale por 12 meses e não renova sozinho.</li>
        <li>
          Os preços são os que aparecem na página de <Link to="/planos">planos</Link> na hora da compra. Se o preço da sua
          assinatura for mudar, avisamos por e-mail pelo menos 30 dias antes, e você pode cancelar.
        </li>
        <li>O pagamento é processado pelo Mercado Pago. Não recebemos os dados do seu cartão.</li>
        <li>
          Se a cobrança do mês não passar, o plano continua por 5 dias enquanto o Mercado Pago tenta de novo. Depois disso, a
          página volta para o grátis.
        </li>
        <li>
          Podemos ceder um plano pago a você, sem cobrança, por um prazo ou sem prazo definido. Se tiver data, vale até ela, a
          não ser que a conta descumpra estes termos. Quando ele acaba, nada é cobrado e a página volta para o plano que você
          tem; se retirarmos, avisamos por e-mail. Se você já paga uma assinatura, ela continua sendo cobrada, e você pode
          cancelar quando quiser.
        </li>
        <li>Se cobrarmos algo a mais ou em dobro, devolvemos, em qualquer prazo.</li>
      </ul>
      <p><strong>Troca de plano.</strong></p>
      <ul>
        <li>De anual para outro anual: o que sobrou vira dias a mais no plano novo, na proporção dos preços.</li>
        <li>De mensal para outro plano: a assinatura antiga para de cobrar, e o mês já pago vale até o fim.</li>
        <li>De anual para mensal: o anual continua valendo até a data dele, e o valor não vira desconto no mensal.</li>
      </ul>

      <h2 id="reembolso">Desistência e cancelamento</h2>
      <p>
        Você tem 7 dias a partir do primeiro pagamento para desistir e receber tudo de volta, como prevê o Código de Defesa do
        Consumidor. O prazo vai até o fim do sétimo dia, no horário de Brasília. O pedido é feito no painel, em Plano, sem
        precisar explicar o motivo, e a confirmação chega por e-mail. Se você excluir a conta nesse prazo,
        também devolvemos. Se não conseguir entrar no painel, peça por {email}.
      </p>
      <p>
        Depois disso, você pode cancelar a renovação quando quiser e continua com o plano até o fim do período já pago.
      </p>
      <p>
        Às vezes oferecemos um mês grátis para quem pensa em sair. No anual, o plano ganha um mês. No mensal, devolvemos a
        última mensalidade e a assinatura continua: a cobrança seguinte acontece normalmente, se você não cancelar antes. Vale
        uma vez por pessoa, e aceitar ou não é escolha sua: o prazo de 7 dias não muda.
      </p>
      <p>
        Quando o plano acaba, a página volta para o grátis e continua no ar em ramo.bio. Nada do que você criou é apagado por
        isso, mas o domínio próprio deixa de abrir a página.
      </p>

      <h2>Disponibilidade</h2>
      <p>
        Trabalhamos para manter sua página sempre no ar, mas falhas e manutenções acontecem e não prometemos
        funcionamento sem nenhuma interrupção. Nada aqui diminui os direitos que a lei garante a você como consumidor.
      </p>

      <h2>Encerramento</h2>
      <p>Você pode baixar seus dados e excluir a conta pelo painel, em Conta. A exclusão é definitiva.</p>
      <p>
        Nossa equipe só exclui uma conta a seu pedido, por ordem da Justiça ou depois de um bloqueio definitivo, com pelo menos
        30 dias entre o e-mail do bloqueio e a exclusão. Nesse tempo, você pode pedir uma cópia dos seus dados por {email}.
      </p>
      <p>
        Se um dia o Ramo for encerrado, avisamos por e-mail pelo menos 30 dias antes, para você baixar seus dados, e devolvemos
        o valor do período pago que não for usado.
      </p>

      <h2>Mudanças nestes termos</h2>
      <p>
        Se mudarmos algo importante, avisamos no painel e pedimos um novo aceite. Estes termos seguem a lei brasileira, e o
        foro é o do domicílio do consumidor. Como tratamos seus dados está na{' '}
        <Link to="/privacidade">política de privacidade</Link>.
      </p>
    </article>
  );
}
