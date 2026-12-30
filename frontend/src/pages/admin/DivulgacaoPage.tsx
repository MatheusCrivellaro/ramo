import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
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
 * O alto é desenhado em SVG (e não com fundo CSS) porque o navegador não imprime fundos. */
export function DivulgacaoPage() {
  const [page, setPage] = useState<MyPageResponse | null>(null);
  const [erro, setErro] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [imprimindo, setImprimindo] = useState<SheetSpec['id'] | 'todos'>('todos');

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

  const endereco = api.publicPageUrl(page.slug).replace(/^https?:\/\//, '');
  const comToldo = page.theme.cover?.type === 'toldo';
  const cores = page.theme.cover?.cores;

  function imprimir(qual: SheetSpec['id'] | 'todos') {
    // A impressão lê a tela na hora: os outros cartazes precisam já estar escondidos.
    flushSync(() => setImprimindo(qual));
    window.print();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(api.publicPageUrl(page!.slug));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // sem acesso à área de transferência: o endereço está escrito ao lado
    }
  }

  return (
    <div className="adm-panel divulgacao">
      <h1 className="adm-screen-title divulgacao__intro">Divulgar</h1>

      {!page.published ? (
        <p className="adm-empty">Publique sua página para gerar o QR Code. O botão está no alto da tela.</p>
      ) : (
        <>
        <div className="adm-card divulgacao__link">
          <div>
            <h2 className="adm-section-title">Seu endereço</h2>
            <p className="divulgacao__endereco">{endereco}</p>
            <p className="adm-section-help">No Instagram, toque em Editar perfil, depois em Links, e cole este endereço.</p>
          </div>
          <div className="divulgacao__acoes">
            <button type="button" className="adm-btn adm-btn--primary" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar endereço'}</button>
            <a className="adm-btn adm-btn--secondary" href={`https://wa.me/?text=${encodeURIComponent(`Olha a página de ${page.displayName}: ${api.publicPageUrl(page.slug)}`)}`} target="_blank" rel="noopener">Mandar no WhatsApp</a>
            <a className="adm-btn adm-btn--secondary" href={api.qrCodeUrl(page.slug, 'png')} download={`qr-${page.slug}.png`}>Baixar QR Code</a>
          </div>
        </div>
        <div className="divulgacao__intro divulgacao__cartazes">
          <div>
            <h2 className="adm-section-title">Cartazes com QR Code</h2>
            <p className="adm-section-help">
              Para a mesa, o balcão e a vitrine. Os dois menores saem numa folha A4, é só recortar. Para guardar em PDF, escolha “Salvar como PDF” na impressão.
            </p>
          </div>
          <button type="button" className="adm-btn adm-btn--secondary" onClick={() => imprimir('todos')}>Imprimir os três</button>
        </div>
        <div className="divulgacao__sheets">
          {SHEETS.map((sheet) => (
            <section
              key={sheet.id}
              className={`print-sheet print-sheet--${sheet.id}${imprimindo !== 'todos' && imprimindo !== sheet.id ? ' print-sheet--fora' : ''}`}
              aria-label={`Cartaz ${sheet.nome} ${sheet.uso}`}
            >
              <div className="print-sheet__formato">
                <span aria-hidden="true">{sheet.nome} · {sheet.uso}</span>
                <button type="button" aria-label={`Imprimir o cartaz ${sheet.nome} ${sheet.uso}`} onClick={() => imprimir(sheet.id)}>Imprimir</button>
              </div>
              <div className="print-sheet__inner">
                {comToldo ? (
                  <ToldoImpresso a={cores?.[0] ?? page.theme.accentColor} b={cores?.[1] ?? '#ffffff'} />
                ) : (
                  <FaixaImpressa cor={cores?.[0] ?? page.theme.cover?.cor ?? page.theme.accentColor} />
                )}
                <h3 className="print-sheet__nome">{page.displayName}</h3>
                <img
                  className="print-sheet__qr"
                  src={api.qrCodeUrl(page.slug, 'svg')}
                  alt="QR Code da sua página"
                />
                <p className="print-sheet__instrucao">Aponte a câmera para ver tudo sobre a gente</p>
                <p className="print-sheet__slug">{endereco}</p>
              </div>
            </section>
          ))}
        </div>
        </>
      )}
    </div>
  );
}

function FaixaImpressa({ cor }: { cor: string }) {
  return (
    <svg className="print-sheet__toldo" viewBox="0 0 280 26" aria-hidden="true">
      <path d="M0 0h280v26H0Z" fill={cor} />
    </svg>
  );
}

const GOMOS = 7;

function ToldoImpresso({ a, b }: { a: string; b: string }) {
  return (
    <svg className="print-sheet__toldo" viewBox="0 0 280 62" aria-hidden="true">
      {Array.from({ length: GOMOS }, (_, i) => (
        <path key={i} d={`M${i * 40} 0h40v42a20 20 0 0 1-40 0Z`} fill={i % 2 ? b : a} stroke="#141a3a" strokeWidth="0.6" />
      ))}
    </svg>
  );
}
