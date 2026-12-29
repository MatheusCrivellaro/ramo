import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import * as gestao from '../../api/gestaoClient';
import { useAcao } from '../admin/Conta/useAcao';
import { hora } from './Etiquetas';
import { Falhou } from './Moldura';
import { useCarregar } from './useCarregar';

/** O registro guarda o nome técnico de cada campo mudado. */
const CAMPOS: Record<string, string> = {
  appearance: 'visual', avatarUrl: 'foto', badge: 'selo', bio: 'descrição', body: 'texto', closesAt: 'fechamento',
  collapsible: 'abre e fecha', contactCapture: 'cadastro de clientes', displayName: 'nome', email: 'e-mail',
  embedEnabled: 'vídeo ou música na página', emoji: 'ícone', enabled: 'ligado', expireAt: 'data de sair', google: 'Google',
  groupId: 'seção', highlightOnlyWhenOpen: 'destaque só quando aberto', highlighted: 'destaque', host: 'domínio',
  hours: 'horários', imageUrl: 'imagem', kind: 'tipo', layout: 'formato', lockCode: 'código de acesso',
  lockHint: 'dica do código', openNow: 'aberto agora', orderedIds: 'ordem', phone: 'telefone', pix: 'Pix',
  priceCents: 'preço', publishAt: 'data de entrar', published: 'no ar', seoDescription: 'descrição no Google',
  seoTitle: 'título no Google', slug: 'endereço', social: 'redes sociais', theme: 'visual', timezone: 'fuso horário',
  title: 'título', type: 'tipo', url: 'link', vcard: 'cartão de contato',
};

/** Só troca quando é uma lista de campos: motivo de bloqueio e prazo de plano saem como foram escritos. */
function emPortugues(detalhe: string): string {
  const partes = detalhe.split(', ');
  return partes.every((p) => p in CAMPOS) ? [...new Set(partes.map((p) => CAMPOS[p]))].join(', ') : detalhe;
}

/** Quem fez o quê, do mais novo para o mais antigo; de todos ou de uma conta. */
export function Historico({ conta }: { conta?: string }) {
  const { dados, setDados, erro, recarregar } = useCarregar(useCallback(() => gestao.getRegistro(conta), [conta]));
  const { busy, rodar, aviso } = useAcao();
  const [antes, setAntes] = useState(false);

  if (erro) return <Falhou erro={erro} onTentar={recarregar} />;
  if (!dados) return <p className="adm-help">Carregando…</p>;
  if (!dados.entries.length) return <p className="adm-help">Nada por aqui ainda.</p>;

  const mais = () =>
    rodar(async () => {
      const seguinte = await gestao.getRegistro(conta, dados.entries.at(-1)!.id);
      setDados({ entries: [...dados.entries, ...seguinte.entries], more: seguinte.more });
      setAntes(true);
    });

  return (
    <>
      <ul className="gestao-registro">
        {dados.entries.map((e) => (
          <li key={e.id}>
            <span>
              <strong>{e.action.charAt(0) + e.action.slice(1).toLowerCase()}</strong>
              {e.detail ? `: ${emPortugues(e.detail)}` : ''}
              {!conta && e.account ? (
                <>
                  {' em '}
                  <Link to={`/admin/contas/${e.account.id}`}>{e.account.slug ?? e.account.email}</Link>
                </>
              ) : null}
            </span>
            <span className="adm-help">{e.admin}, {hora(e.date)}</span>
          </li>
        ))}
      </ul>
      {dados.more ? (
        <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" disabled={busy} onClick={mais}>
          {busy ? 'Carregando…' : 'Mostrar mais antigos'}
        </button>
      ) : antes ? (
        <p className="adm-help">Isso é tudo.</p>
      ) : null}
      {aviso}
    </>
  );
}
