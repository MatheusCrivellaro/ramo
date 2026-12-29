import { useEffect, useMemo, useState } from 'react';
import { useContaAberta, usePainelApi, usePlano } from '../../admin/PainelContext';
import { usePageData } from '../../admin/PageDataContext';
import { Link } from 'react-router-dom';
import { diaMes, diasSeguidos, ultimosDias } from '../../utils/date';
import type { AnalyticsResponse } from '../../types/admin';
import { ChipGroup } from '../../components/admin/ChipGroup/ChipGroup';
import { DailyBarChart } from '../../components/admin/Chart/DailyBarChart';
import './MetricsPage.css';

const NOME_ORIGEM: Record<string, string> = {
  direto: 'Direto ou não identificado',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  google: 'Google',
  youtube: 'YouTube',
  qr: 'QR Code impresso',
  outros: 'Outros sites',
};

const PERIODOS = [7, 30, 90, 365];

/** Números: visitas, cliques e origem no período. */
export function MetricsPage() {
  const api = usePainelApi();
  const conta = useContaAberta();
  const { groups } = usePageData();
  const gratis = usePlano() === 'GRATIS';
  const [dias, setDias] = useState(gratis ? 7 : 30);
  const { from, to } = useMemo(() => ultimosDias(dias), [dias]);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getAnalytics(from, to)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar os números.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, from, to]);

  const linkTitle = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups ?? []) {
      for (const l of g.links) map.set(l.id, l.title);
    }
    return map;
  }, [groups]);

  const viewsSeries = useMemo(() => diasSeguidos(data?.views ?? [], from, to), [data, from, to]);

  const totalViews = data?.views.reduce((acc, v) => acc + v.count, 0) ?? 0;
  const totalClicks = data?.clicks.reduce((acc, c) => acc + c.count, 0) ?? 0;

  const clicksByLink = useMemo(() => {
    const totals = new Map<string, number>();
    for (const c of data?.clicks ?? []) {
      totals.set(c.linkId, (totals.get(c.linkId) ?? 0) + c.count);
    }
    return [...totals.entries()]
      .map(([linkId, count]) => ({ linkId, count, title: linkTitle.get(linkId) ?? 'Link excluído' }))
      .sort((a, b) => b.count - a.count);
  }, [data, linkTitle]);

  const maxLinkClicks = Math.max(1, ...clicksByLink.map((l) => l.count));

  const fontes = data?.sources ?? [];
  const maiorDia = viewsSeries.reduce((m, d) => (d.count > m.count ? d : m), { date: '', count: 0 });
  const bloqueado = (d: number) => d > (data?.maxDays ?? (gratis ? 7 : 365));
  const maxFonte = Math.max(1, ...fontes.map((f) => f.count));

  return (
    <div className="adm-panel metrics-page">
      <div className="adm-page-header">
        <h1 className="adm-screen-title">Números</h1>
        <ChipGroup
          ariaLabel="Período"
          options={PERIODOS.map((d) => ({
            value: String(d),
            label: <>{d === 365 ? '1 ano' : `${d} dias`}{bloqueado(d) ? <small>Pro</small> : null}</>,
            disabled: bloqueado(d),
          }))}
          selected={String(dias)}
          onSelect={(v) => setDias(Number(v))}
        />
      </div>

      {error ? <p className="adm-error-text" role="alert">{error}</p> : null}

      <div className="adm-card">
        <div className="metrics-page__totais">
          <Total nome="Visitas" valor={totalViews} antes={data?.previous?.views} />
          <Total nome="Cliques" valor={totalClicks} antes={data?.previous?.clicks} />
        </div>
        {!data ? (
          loading ? <p className="adm-help">Carregando…</p> : null
        ) : totalViews === 0 ? (
          <div className="adm-empty">
            <p>Nenhuma visita nos últimos {dias === 365 ? '12 meses' : `${dias} dias`}.</p>
            {conta ? null : <Link className="adm-btn adm-btn--primary" to="/painel/divulgacao">Divulgar minha página</Link>}
          </div>
        ) : (
          <>
            <DailyBarChart data={viewsSeries} ariaLabel={`Visitas por dia nos últimos ${dias} dias`} />
            <p className="adm-help">Melhor dia: {diaMes(maiorDia.date)}, com {maiorDia.count.toLocaleString('pt-BR')} {maiorDia.count === 1 ? 'visita' : 'visitas'}.</p>
          </>
        )}
      </div>

      <div className="metrics-page__dupla">
        <section className="adm-card">
          <h2 className="adm-section-title">Mais clicados</h2>
          {clicksByLink.length === 0 ? (
            <p className="adm-help">Nenhum clique neste período. Ponha o endereço no Instagram e no WhatsApp para começar.</p>
          ) : (
            <Barras itens={clicksByLink.map((l) => ({ id: l.linkId, nome: l.title, valor: l.count }))} max={maxLinkClicks} />
          )}
        </section>
        <section className="adm-card">
          <h2 className="adm-section-title">De onde vieram</h2>
          {gratis ? (
            <p className="aviso-plano">
              {conta ? (
                <>
                  <span>A origem das visitas e o ano de histórico são do Pro.</span>
                  <Link to={`/admin/contas/${conta.id}#plano`}>Ceder plano</Link>
                </>
              ) : (
                <>
                  <span>Saiba se a visita veio do Instagram, do Google ou do cartaz do balcão, com um ano de histórico.</span>
                  <Link to="/painel/plano?assinar=PRO&ciclo=MENSAL">Ver o Pro</Link>
                </>
              )}
            </p>
          ) : fontes.length === 0 ? (
            <p className="adm-help">Nenhuma visita neste período.</p>
          ) : (
            <Barras itens={fontes.map((f) => ({ id: f.source, nome: NOME_ORIGEM[f.source] ?? f.source, valor: f.count }))} max={maxFonte} />
          )}
        </section>
      </div>
    </div>
  );
}

function Total({ nome, valor, antes }: { nome: string; valor: number; antes?: number }) {
  const n = (v: number) => v.toLocaleString('pt-BR');
  return (
    <div>
      <span>{nome}</span>
      <strong>{n(valor)}</strong>
      {antes !== undefined ? (
        <span className="adm-help">{valor === antes ? 'Igual ao período anterior' : `${n(antes)} no período anterior`}</span>
      ) : null}
    </div>
  );
}

export function Barras({ itens, max }: { itens: { id: string; nome: string; valor: number }[]; max: number }) {
  return (
    <ul className="metrics-page__barras">
      {itens.map((i) => (
        <li key={i.id}>
          <span>{i.nome}</span>
          <span>{i.valor.toLocaleString('pt-BR')}</span>
          <span className="metrics-page__trilho" aria-hidden="true">
            <span style={{ width: `${(i.valor / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
