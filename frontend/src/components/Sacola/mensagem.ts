import { formatBRL } from '../../utils/money';
import type { ItemSacola } from './SacolaContext';

/** O texto que chega no WhatsApp do negócio. */
export function mensagemDoPedido(itens: ItemSacola[], total: number, obs: string): string {
  const recado = obs.trim() ? `\n\nObservação: ${obs.trim()}` : '';
  if (itens.length === 1 && itens[0].qtd === 1) {
    return `Olá! Quero pedir: ${itens[0].link.title} — ${formatBRL(total)}${recado}`;
  }
  const linhas = itens.map((i) => `${i.qtd}x ${i.link.title} — ${formatBRL(i.qtd * (i.link.priceCents ?? 0))}`);
  return `Olá! Quero pedir:\n${linhas.join('\n')}\n\nTotal: ${formatBRL(total)}${recado}`;
}
