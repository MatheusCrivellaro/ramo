import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useContaAberta, usePainelApi, usePlano } from '../../../admin/PainelContext';
import { PUBLIC_HOST } from '../../../config';
import { useSlugAvailability } from '../../../hooks/useSlugAvailability';
import type { DomainResponse } from '../../../types/admin';
import { useAcao } from './useAcao';
import './Conta.css';

export function Bloco({ titulo, ajuda, children }: { titulo: string; ajuda?: string; children: ReactNode }) {
  return (
    <section className="adm-card conta__bloco">
      <h2 className="adm-section-title">{titulo}</h2>
      {ajuda ? <p className="adm-section-help">{ajuda}</p> : null}
      {children}
    </section>
  );
}

/** No lugar do controle que o plano atual não libera. */
export function SoNoNegocios() {
  return <Link className="adm-btn adm-btn--secondary" to="/painel/plano">Ver o plano Negócios</Link>;
}

export function Endereco({ atual, onTrocar }: { atual: string; onTrocar: (slug: string) => void }) {
  const api = usePainelApi();
  const [slug, setSlug] = useState<string | null>(null);
  const { busy, rodar, aviso } = useAcao();
  const valor = slug ?? atual;
  const mudou = valor !== atual;
  const status = useSlugAvailability(mudou ? valor : '');

  return (
    <Bloco titulo="Endereço da página" ajuda="Ao trocar, o endereço antigo para de funcionar. Refaça os cartazes com QR Code e o link do Instagram.">
      <form
        className="conta__linha"
        onSubmit={(e) => {
          e.preventDefault();
          void rodar(async () => {
            const res = await api.changeSlug(valor);
            onTrocar(res.slug);
            setSlug(null);
            return 'Endereço trocado.';
          });
        }}
      >
        <label className="conta__slug">
          <span aria-hidden="true">{PUBLIC_HOST}/</span>
          <input aria-label="Endereço da página" value={valor} maxLength={30} autoCapitalize="none" spellCheck={false}
            onChange={(e) => setSlug(e.target.value.toLowerCase())} />
        </label>
        <button type="submit" className="adm-btn adm-btn--secondary" disabled={busy || !mudou || status === 'curto' || status === 'ocupado'}>
          Trocar endereço
        </button>
      </form>
      <p className="adm-help" aria-live="polite">
        {status === 'livre' ? 'Está livre.' : status === 'ocupado' ? 'Já tem dono.' : status === 'curto' ? 'Use de 3 a 30 letras minúsculas, números ou hífen.' : ''}
      </p>
      {aviso}
    </Bloco>
  );
}

export function Dominio() {
  const api = usePainelApi();
  const [d, setD] = useState<DomainResponse | null>(null);
  const [host, setHost] = useState('');
  const plano = usePlano();
  // A equipe continua vendo o campo: ao tentar, o convite dela é para ceder o plano.
  const liberado = !!useContaAberta() || plano === 'NEGOCIOS';
  const { busy, rodar, aviso } = useAcao();

  useEffect(() => {
    api.getDomain().then(setD, () => undefined);
  }, [api]);

  if (!d?.host && !liberado) {
    return (
      <Bloco titulo="Domínio próprio" ajuda="Sua página no seu endereço, como www.seunegocio.com.br. É do plano Negócios.">
        <SoNoNegocios />
      </Bloco>
    );
  }

  if (!d?.host) {
    return (
      <Bloco titulo="Domínio próprio" ajuda="Sua página no seu endereço, como www.seunegocio.com.br (com o www).">
        <form
          className="conta__linha"
          onSubmit={(e) => {
            e.preventDefault();
            void rodar(async () => setD(await api.setDomain(host.trim())));
          }}
        >
          <input className="adm-input" aria-label="Seu domínio" placeholder="www.seunegocio.com.br" value={host} required
            autoCapitalize="none" spellCheck={false} onChange={(e) => setHost(e.target.value)} />
          <button type="submit" className="adm-btn adm-btn--secondary" disabled={busy}>Usar este domínio</button>
        </form>
        {aviso}
      </Bloco>
    );
  }

  return (
    <Bloco titulo="Domínio próprio">
      <p>
        <strong>{d.host}</strong>{' '}
        <span className={`adm-badge ${d.verified ? 'adm-badge--ok' : 'adm-badge--warn'}`}>{d.verified ? 'Funcionando' : 'Falta configurar'}</span>
      </p>
      {!d.verified ? (
        <>
          <p>No site onde você comprou o domínio, abra a parte de DNS e crie estes dois registros:</p>
          <dl className="conta__dns">
            <dt>Tipo TXT</dt>
            <dd><span>Nome</span> <code>{d.txtName}</code></dd>
            <dd><span>Valor</span> <code>{d.txtValue}</code></dd>
            <dt>Tipo CNAME</dt>
            <dd><span>Nome</span> <code>{d.host}</code></dd>
            <dd><span>Valor</span> <code>{d.target}</code></dd>
          </dl>
          <p className="adm-help">O primeiro prova que o domínio é seu; o segundo traz os visitantes. A mudança pode levar algumas horas para valer.</p>
        </>
      ) : null}
      <div className="conta__linha">
        {!d.verified ? (
          <button type="button" className="adm-btn adm-btn--primary" disabled={busy}
            onClick={() => rodar(async () => {
              const novo = await api.verifyDomain();
              setD(novo);
              return novo.verified ? 'Tudo certo. Seu domínio já abre a página.' : 'Ainda não encontramos os registros. Tente de novo mais tarde.';
            })}>
            {busy ? 'Conferindo…' : 'Conferir agora'}
          </button>
        ) : null}
        <button type="button" className="adm-btn adm-btn--ghost" disabled={busy}
          onClick={() => rodar(async () => {
            await api.removeDomain();
            setD(null);
            setHost('');
          })}>
          Remover domínio
        </button>
      </div>
      {aviso}
    </Bloco>
  );
}
