// @vitest-environment jsdom
import { act, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SalvamentosProvider } from '../admin/Salvamentos';
import { Falta, useAutosave } from './useAutosave';

/** Um servidor que só responde quando o teste manda. */
function servidor() {
  const chegadas: { valor: string; responder: (ok?: boolean) => Promise<void> }[] = [];
  const save = (valor: string) =>
    new Promise<void>((ok, falha) => {
      chegadas.push({ valor, responder: (deu = true) => act(async () => (deu ? ok() : falha(new Error()))) });
    });
  return { chegadas, save };
}

const passar = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

describe('useAutosave', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('manda um por vez e termina com o último valor', async () => {
    const { chegadas, save } = servidor();
    const { result, rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: '' } });
    rerender({ v: 'Cafe' });
    await passar(600);
    rerender({ v: 'Cafe Jar' });
    await passar(600);
    rerender({ v: 'Cafe Jardim' });
    await passar(600);
    expect(chegadas.map((c) => c.valor)).toEqual(['Cafe']);

    await chegadas[0].responder();
    expect(chegadas.map((c) => c.valor)).toEqual(['Cafe', 'Cafe Jardim']);
    expect(result.current.status).toBe('saving');
    await chegadas[1].responder();
    expect(result.current.status).toBe('saved');
  });

  it('não diz "salvo" com mudança ainda por enviar', async () => {
    const { chegadas, save } = servidor();
    const { result, rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: '' } });
    rerender({ v: 'a' });
    await passar(600);
    rerender({ v: 'ab' });
    await chegadas[0].responder();
    expect(result.current.status).toBe('saving');
    await passar(600);
    await chegadas[1].responder();
    expect(result.current.status).toBe('saved');
  });

  it('ao fechar a página, a mudança vai na hora, mesmo com outra em voo', async () => {
    const { chegadas, save } = servidor();
    const { rerender, unmount } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: '' } });
    rerender({ v: 'a' });
    await passar(600);
    rerender({ v: 'ab' });
    unmount();
    expect(chegadas.map((c) => c.valor)).toEqual(['a', 'ab']);
  });

  it('falhou: mostra o erro e "tentar de novo" manda o valor atual', async () => {
    const { chegadas, save } = servidor();
    const { result, rerender } = renderHook(({ v }) => useAutosave(v, save), { initialProps: { v: '' } });
    rerender({ v: 'a' });
    await passar(600);
    await chegadas[0].responder(false);
    expect(result.current.status).toBe('error');
    act(() => result.current.retry());
    expect(chegadas[1].valor).toBe('a');
  });

  it('diz o que falta, e o aviso sobrevive à troca de aba', async () => {
    const save = (v: string) => (v ? Promise.resolve() : Promise.reject(new Falta('Escreva o título.')));
    const visto: unknown[] = [];
    const Campo = ({ v }: { v: string }) => {
      visto.push(useAutosave(v, save, { chave: 'item:1' }).status);
      return null;
    };
    const tela = (v: string | null) => <SalvamentosProvider>{v === null ? null : <Campo v={v} />}</SalvamentosProvider>;
    const { rerender } = render(tela('Bolo'));
    rerender(tela(''));
    await passar(600);
    expect(visto.at(-1)).toEqual({ motivo: 'Escreva o título.' });
    rerender(tela(null));
    visto.length = 0;
    rerender(tela(''));
    expect(visto.at(-1)).toEqual({ motivo: 'Escreva o título.' });
    rerender(tela('Bolo de fubá'));
    await passar(600);
    expect(visto.at(-1)).toBe('saved');
  });
});
