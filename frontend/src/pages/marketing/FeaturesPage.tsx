import type { ReactNode } from 'react';
import { Cartaz, Numeros } from '../../components/marketing/demos/demos';
import { Fecho } from '../../components/marketing/Fecho';
import { Fone } from '../../components/marketing/Fone';
import type { RamoId } from '../../data/exemplos';
import { aberta, loja as pegar } from './home/loja';
import './FeaturesPage.css';

const loja = (ramo: RamoId) => aberta(pegar(ramo));

const CAPITULOS: { titulo: string; foto: string; peca: ReactNode; itens: [string, string][] }[] = [
  {
    titulo: 'Atenda sem ficar no celular',
    foto: 'mesa',
    peca: <Fone data={loja('cafe')} />,
    itens: [
      ['Aberto agora', 'Horários da semana, com aviso de quando você abre. O link de destaque pode aparecer só com a loja aberta.'],
      ['Modo férias', 'Um recado no alto da página com a data da volta. No dia, ele sai sozinho.'],
      ['Salvar contato', 'Um toque põe seu telefone na agenda do cliente.'],
      ['Nota do Google', 'Mostre suas estrelas e convide quem gostou a avaliar.'],
    ],
  },
  {
    titulo: 'Venda pelo link',
    foto: 'torta',
    peca: <Fone data={loja('confeitaria')} />,
    itens: [
      ['Vitrine de produtos', 'Foto, preço e pedido no WhatsApp, em lista ou em grade.'],
      ['Pix com valor', 'QR Code e código copia e cola gerados com a sua chave. Sem taxa do Ramo.'],
      ['Lista de contatos', 'Quem quer novidades deixa nome e WhatsApp, com aceite registrado.'],
      ['Link com senha', 'Área de aluno, cupom ou lista VIP atrás de um código. No Pro.'],
    ],
  },
  {
    titulo: 'Cuide sem esforço',
    foto: 'barbearia',
    peca: <Numeros />,
    itens: [
      ['Guardião de links', 'Seus links são conferidos ao longo do dia. No Pro, o aviso chega também por e-mail.'],
      ['Agendamento', 'Promoção que entra na sexta e sai no domingo sem você lembrar. No Pro.'],
      ['Números', 'Visitas, cliques e o que mais chama atenção. No Pro, também de onde a pessoa veio.'],
      ['Domínio próprio', 'Sua página no seu endereço, com certificado incluído. No Negócios.'],
    ],
  },
  {
    titulo: 'Divulgue na rua e na internet',
    foto: 'balcao',
    peca: <Cartaz loja={loja('cafe')} />,
    itens: [
      ['Visuais prontos', 'Combinações completas de banner, cores e letras para trocar com um toque.'],
      ['Cartaz com QR Code', 'Folhas prontas para imprimir: balcão, mesa e vitrine.'],
      ['Imagem de compartilhamento', 'O link vira um cartão com seu nome e suas cores quando vai para o WhatsApp.'],
      ['Vídeo e mapa', 'YouTube e Google Maps abrem dentro da página, só quando a pessoa toca.'],
    ],
  },
];

/** O que dá para fazer, por momento do negócio. */
export function FeaturesPage() {
  return (
    <>
      <div className="mk-largura mk-abre">
        <h1>Tudo o que a sua página faz por você</h1>
        <p className="mk-lead">Horário, produtos, Pix, pedidos e divulgação, no mesmo painel. O que é pago está marcado.</p>
      </div>
      <div className="mk-largura">
        {CAPITULOS.map((c) => (
          <section key={c.titulo} className="capitulo">
            <div className="capitulo__peca">
              <img src={`/fotos/${c.foto}.webp`} alt="" loading="lazy" />
              {c.peca}
            </div>
            <div>
              <h2>{c.titulo}</h2>
              <dl>
                {c.itens.map(([t, d]) => (
                  <div key={t}>
                    <dt>{t}</dt>
                    <dd>{d}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ))}
      </div>
      <Fecho />
    </>
  );
}
