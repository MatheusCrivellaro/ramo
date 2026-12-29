import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchPublicPage, submitContact, trackClick, trackView, unlockLink } from '../api/client';
import type { ContactSubmission } from '../api/client';
import { visitSource } from '../utils/visitSource';
import type { LinkItem, PublicPageData } from '../types/page';
import { PageRenderer } from '../components/PageRenderer/PageRenderer';
import { Skeleton } from '../components/Skeleton/Skeleton';
import { NotFoundPage } from '../components/NotFoundPage/NotFoundPage';
import { useNoindex } from '../hooks/useNoindex';
import { applyPageData, applyPageSeo } from '../utils/pageSeo';
import './PublicPage.css';

type State =
  | { kind: 'loading' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | { kind: 'ready'; data: PublicPageData; isMock: boolean };

/** Página pública de um perfil. O slug vem da rota ou, num domínio próprio, de quem renderiza. */
export function PublicPage({ slug: fixo }: { slug?: string }) {
  const params = useParams();
  // Quem digita no celular costuma começar com maiúscula; o endereço é sempre minúsculo.
  const slug = (fixo ?? params.slug ?? '').toLowerCase();
  const [tentativa, setTentativa] = useState(0);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const trackedView = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: 'loading' });
    fetchPublicPage(slug).then((result) => {
      if (cancelled) return;
      if (result.status !== 'ok') {
        setState({ kind: result.status });
        return;
      }
      setState({ kind: 'ready', data: result.data, isMock: result.isMock });
    });
    return () => {
      cancelled = true;
    };
  }, [slug, tentativa]);

  // View tracking: uma vez por carregamento de página.
  useEffect(() => {
    if (state.kind !== 'ready' || state.isMock) return;
    if (trackedView.current === state.data.slug) return;
    trackedView.current = state.data.slug;
    trackView(
      state.data.slug,
      visitSource(window.location.search, document.referrer, navigator.userAgent, window.location.hostname),
    );
  }, [state]);

  // document.title e meta description a partir dos dados carregados.
  useEffect(() => {
    if (state.kind !== 'ready') return;
    applyPageSeo(state.data);
    applyPageData(state.data, state.isMock);
  }, [state]);
  // Os exemplos são negócios inventados: não podem aparecer no Google como se existissem.
  useNoindex(state.kind === 'ready' && state.isMock);

  if (state.kind === 'loading') {
    return (
      <div className="ramo-page theme-vitrine shape-arredondado font-popular">
        <div className="ramo-column">
          <Skeleton />
        </div>
      </div>
    );
  }

  if (state.kind === 'not-found') return <NotFoundPage />;

  if (state.kind === 'error') {
    return <NotFoundPage motivo="erro" onRetry={() => setTentativa((n) => n + 1)} />;
  }

  const { data, isMock } = state;

  function handleOpenLink(link: LinkItem) {
    if (!isMock) trackClick(data.slug, link.id);
  }

  async function handleUnlockLink(link: LinkItem, code: string) {
    const url = await unlockLink(data.slug, link.id, code);
    if (url) trackClick(data.slug, link.id);
    return url;
  }

  function handleSubmitContact(payload: ContactSubmission) {
    return submitContact(data.slug, payload);
  }

  return (
    <main className="pagina-aberta">
      <PageRenderer
        data={data}
        isMock={isMock}
        compartilhar
        onOpenLink={handleOpenLink}
        onUnlockLink={isMock ? undefined : handleUnlockLink}
        onSubmitContact={isMock ? undefined : handleSubmitContact}
      />
    </main>
  );
}
