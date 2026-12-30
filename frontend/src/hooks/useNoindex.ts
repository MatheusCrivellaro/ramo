import { useEffect } from 'react';

/** Pede aos buscadores para não listar esta tela enquanto ela estiver montada. */
export function useNoindex(ativo = true) {
  useEffect(() => {
    if (!ativo) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.append(meta);
    return () => meta.remove();
  }, [ativo]);
}
