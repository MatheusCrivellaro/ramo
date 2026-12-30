import { Link } from 'react-router-dom';
import { LEGAL, SUPPORT_EMAIL } from '../../config';
import { TERMOS_DATA } from '../../data/legal';

const Email = () => <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
const RESPONSAVEL = [LEGAL.nome, LEGAL.documento, LEGAL.endereco].filter(Boolean).join(', ');

/** Política de privacidade (LGPD). Cada frase descreve o que o sistema faz: mudou um, muda o outro. */
export function PrivacyPage() {
  return (
    <article className="mk-largura mk-pagina mk-estreita mk-legal">
      <h1>Privacidade</h1>
      <p className="mk-lead">O que guardamos, por quê, por quanto tempo e como você apaga. Em vigor desde {TERMOS_DATA}.</p>

      <h2>Quem é o responsável</h2>
      <p>
        {RESPONSAVEL ? `${RESPONSAVEL}, decide` : 'O Ramo decide'} sobre os dados da sua conta, da cobrança, das estatísticas
        e da segurança. Para qualquer assunto de privacidade, escreva para <Email />.
      </p>
      <p>
        Os contatos que alguém deixa em uma página são diferentes: quem decide sobre eles é o dono da página. O Ramo só
        guarda para ele.
      </p>

      <h2>Se você tem uma página</h2>
      <ul>
        <li>
          <strong>Conta:</strong> nome, e-mail e senha. A senha é guardada embaralhada; nem nós conseguimos lê-la. Usamos para
          cumprir o contrato com você.
        </li>
        <li>
          <strong>Página:</strong> tudo que você escreve e envia para ela, como links, fotos, telefone, horários e chave Pix.
          O que está na página publicada é público, inclusive a chave Pix. Usamos para cumprir o contrato.
        </li>
        <li>
          <strong>Assinatura:</strong> plano, valores, datas e situação dos pagamentos. Os dados do cartão ficam com o Mercado
          Pago e não chegam até nós. Usamos para cumprir o contrato e a lei.
        </li>
        <li>
          <strong>Mês grátis:</strong> com cada pagamento, guardamos um código embaralhado da sua conta do Mercado Pago. Se
          você aceitar um mês grátis, guardamos também um código do seu e-mail. Eles não mostram os dados originais. Usamos pelo
          interesse legítimo de dar o mês uma vez por pessoa.
        </li>
        <li>
          <strong>Aceite dos termos:</strong> a versão, a data, a hora e o endereço IP de quando você aceitou. Usamos para
          provar o contrato.
        </li>
      </ul>
      <p>
        <strong>Acesso da nossa equipe.</strong> Pessoas autorizadas do Ramo podem ver e corrigir os dados da sua conta e da sua
        página, para dar suporte, cuidar da segurança, cumprir a lei e os termos, e administrar o serviço: acompanhar números,
        organizar contas em grupos e oferecer planos sem custo. Pelo painel da equipe, ninguém vê sua senha nem os contatos que
        deixaram na sua página, só a quantidade. Quem cuida do servidor só mexe nos contatos para atender um pedido, resolver
        uma falha ou cumprir a lei.
      </p>
      <p>
        Quando alguém da equipe abre a sua ficha ou muda algo na sua conta pelo painel, isso fica registrado por 12 meses. Em
        "Baixar meus dados" você vê a data, o que foi feito e quais campos mudaram, sem o nome de quem fez. Usamos para cumprir
        o contrato e pelo interesse legítimo de manter e melhorar o Ramo.
      </p>
      <p>Não vendemos dados nem os usamos para propaganda.</p>

      <h2>Se você visitou uma página</h2>
      <p>
        <strong>Estatísticas.</strong> Contamos visitas e cliques sem usar cookies. Para não contar a mesma pessoa duas vezes no
        mesmo dia, fazemos um código embaralhado a partir de dados do acesso, que muda todo dia. Não usamos esse código para
        identificar você. Também anotamos a origem da visita em uma palavra, como "Instagram" ou "QR Code". Fazemos isso pelo
        interesse legítimo de mostrar ao dono da página quantas visitas ela tem.
      </p>
      <p>
        <strong>Registro de acesso.</strong> Guardamos data, hora, endereço IP, porta e endereço aberto de cada acesso por
        6 meses, como manda o Marco Civil da Internet. Esse registro fica separado das estatísticas e só é entregue por ordem
        judicial.
      </p>
      <p>
        <strong>Contato que você deixou.</strong> Guardamos o que você escreveu, a data e o texto que aceitou, para o dono da
        página. A base é a autorização que você deu a ele. Para sair da lista, fale com o dono da página ou escreva para{' '}
        <Email />, dizendo o e-mail ou telefone que deixou.
      </p>
      <p>
        <strong>Conteúdo de outros sites.</strong> Vídeos e mapas vêm do YouTube e do Google Maps, e só carregam quando você
        toca. Um endereço abre no Google Maps ou no Waze, o que você escolher. Algumas páginas usam fotos hospedadas em outros sites, que recebem o seu IP quando a página abre. A partir daí,
        valem as regras deles.
      </p>

      <h2>Se você fez uma denúncia</h2>
      <p>
        Guardamos o endereço denunciado, o que você contou e, se informou, seu nome e e-mail. Usamos para analisar, responder e
        cumprir a lei. Não mostramos ao dono da página quem denunciou.
      </p>

      <h2>O que fica no seu navegador</h2>
      <p>
        Quem entra no painel recebe um cookie de sessão, necessário para continuar conectado, e uma marcação de que já
        entrou naquele navegador. Não há cookies de propaganda nem de rastreamento, e por isso não existe aviso de cookies.
      </p>

      <h2>Com quem dividimos</h2>
      <ul>
        <li><strong>Amazon Web Services:</strong> hospeda o sistema, as fotos e as cópias de segurança, em São Paulo.</li>
        <li><strong>Mercado Pago:</strong> recebe o e-mail do pagador, o plano e o valor, para processar o pagamento.</li>
        <li><strong>Empresa de envio de e-mails:</strong> recebe seu e-mail e o texto das mensagens que mandamos.</li>
        <li>
          <strong>Mapas (OpenStreetMap e Photon):</strong> quando você procura o endereço da sua loja no painel, recebem o texto da
          busca ou, se você permitir, a sua localização naquele momento. O mapa que aparece ali também recebe o seu IP. Só
          guardamos o endereço que você escolher.
        </li>
        <li><strong>Autoridades:</strong> quando a lei ou a Justiça obrigar.</li>
      </ul>
      <p>
        Alguns desses fornecedores podem tratar dados fora do Brasil. Nesses casos, seguimos as regras da LGPD para
        transferência internacional.
      </p>

      <h2>Por quanto tempo</h2>
      <ul>
        <li>
          <strong>Conta, página, fotos, contatos e estatísticas:</strong> enquanto a conta existir. Ao excluir a conta, apagamos
          na hora. Fotos trocadas podem continuar guardadas até lá.
        </li>
        <li><strong>Registros de acesso:</strong> 6 meses.</li>
        <li><strong>Registro do que nossa equipe fez na sua conta:</strong> 12 meses. Se a conta for excluída, ele deixa de dizer de quem era.</li>
        <li><strong>Cópias de segurança:</strong> expiram em até 14 dias.</li>
        <li>
          <strong>Pagamentos e aceite da compra:</strong> continuam depois da exclusão, sem seu nome, e-mail ou IP, pelo prazo
          necessário para cumprir a lei fiscal e nos defender em processos.
        </li>
        <li>
          <strong>Códigos do mês grátis:</strong> se você aceitou a oferta, continuam depois da exclusão, enquanto a oferta existir, para ela não ser usada
          duas vezes.
        </li>
        <li>
          <strong>Denúncias e decisões:</strong> pelo prazo necessário para provar o que foi feito. Da imagem retirada do ar
          fica só um código, que impede o reenvio. Se a conta for excluída com a página suspensa ou a conta bloqueada, o
          endereço dela fica bloqueado.
        </li>
      </ul>

      <h2>Como protegemos</h2>
      <p>
        O acesso ao Ramo é sempre por conexão protegida, e só quem cuida do sistema chega ao servidor. Se houver um incidente
        que possa trazer risco a você, avisamos você e a autoridade.
      </p>

      <h2>Seus direitos</h2>
      <p>
        A LGPD garante que você saiba o que guardamos, veja, corrija, leve embora e apague seus dados, e que se oponha a um uso.
        No painel, em Conta, você baixa os dados da conta, da página, dos contatos e dos pagamentos, ou exclui a conta, sem
        pedir para ninguém. Se a sua conta estiver bloqueada, escreva para <Email /> usando o e-mail da conta: em até
        15 dias mandamos a cópia dos seus dados ou excluímos a conta. Para o resto, escreva para <Email />. Se não resolvermos, você pode procurar a Agência Nacional de
        Proteção de Dados (ANPD).
      </p>

      <h2>Idade e mudanças</h2>
      <p>
        O Ramo é para quem tem 18 anos ou mais. Se mudarmos algo importante aqui, avisamos no painel e pedimos que você leia de
        novo. Veja também os <Link to="/termos">termos de uso</Link>.
      </p>
    </article>
  );
}
