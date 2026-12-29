import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../types/admin';
import { mensagem } from '../admin/Conta/useAcao';

/** Em 409, a lista da tela ficou velha: atualiza a quantidade para a pessoa conferir e confirmar de novo. */
export async function conferindo<T>(acao: Promise<T>, recarregar: () => void): Promise<T> {
  try {
    return await acao;
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) recarregar();
    throw e;
  }
}

/**
 * Carrega quando `buscar` muda (passe um useCallback). Resposta atrasada de um filtro antigo é descartada, e os dados
 * anteriores ficam na tela enquanto os novos não chegam.
 */
export function useCarregar<T>(buscar: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const vez = useRef(0);

  const recarregar = useCallback(async () => {
    const minha = ++vez.current;
    setCarregando(true);
    setErro(null);
    try {
      const novos = await buscar();
      if (vez.current === minha) setDados(novos);
    } catch (e) {
      if (vez.current === minha) setErro(mensagem(e));
    } finally {
      if (vez.current === minha) setCarregando(false);
    }
  }, [buscar]);

  useEffect(() => {
    void recarregar();
    return () => {
      // Conta de propósito o valor da hora da saída: invalida a chamada que ainda estiver no ar.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      vez.current++;
    };
  }, [recarregar]);

  return { dados, setDados, erro, carregando, recarregar };
}
