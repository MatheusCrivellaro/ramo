import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import type { CreateLinkRequest } from '../../../types/admin';
import { parseBRLToCents } from '../../../utils/money';
import { buildWaMeUrl } from '../../../utils/waMe';
import { lerLugar } from '../../../utils/lugar';
import { EscolherLugar } from '../EscolherLugar/EscolherLugar';
import { Icone } from '../Icone';
import type { NomeIcone } from '../Icone';
import { ImageField } from '../ImageField/ImageField';
import { completarUrl, pareceSite } from '../../../utils/enderecos';

type Tipo = 'whatsapp' | 'produto' | 'link' | 'lugar' | 'texto';

interface Definicao {
  nome: string;
  botao: string;
  ajuda: string;
  icone: NomeIcone;
  titulo: string;
  /** Título já preenchido, quando quase todo mundo usaria o mesmo. */
  pronto?: string;
  exemplo: string;
  campo: string;
  exemploCampo: string;
}

const TIPOS: Record<Tipo, Definicao> = {
  whatsapp: {
    nome: 'WhatsApp', botao: 'Adicionar WhatsApp', ajuda: 'Abre a conversa', icone: 'whatsapp',
    titulo: 'Título', pronto: 'Chamar no WhatsApp', exemplo: 'Chamar no WhatsApp', campo: 'Número com DDD', exemploCampo: '(11) 99999-0000',
  },
  produto: {
    nome: 'Produto', botao: 'Adicionar produto', ajuda: 'Foto, preço e pedido', icone: 'produto',
    titulo: 'Nome do produto', exemplo: 'Bolo de fubá', campo: 'Preço (R$)', exemploCampo: '18,00',
  },
  link: {
    nome: 'Link', botao: 'Adicionar link', ajuda: 'Cardápio, agenda, site', icone: 'link',
    titulo: 'Título', exemplo: 'Cardápio', campo: 'Endereço', exemploCampo: 'https://seusite.com.br',
  },
  lugar: {
    nome: 'Como chegar', botao: 'Adicionar como chegar', ajuda: 'Google Maps e Waze', icone: 'lugar',
    titulo: 'Título', pronto: 'Como chegar', exemplo: 'Como chegar', campo: 'Rua, número e cidade', exemploCampo: 'Rua das Flores, 120, Campinas',
  },
  texto: {
    nome: 'Recado', botao: 'Adicionar recado', ajuda: 'Um aviso em texto', icone: 'recado',
    titulo: 'Título', exemplo: 'Aviso', campo: 'Recado', exemploCampo: '',
  },
};

type Novo = Omit<CreateLinkRequest, 'groupId'>;

/** Traduz o que a pessoa digitou para o item, ou devolve o que falta. */
function montar(tipo: Tipo, titulo: string, valor: string, imageUrl: string): Novo | string {
  const title = titulo.trim();
  if (!title) return tipo === 'produto' ? 'Dê um nome ao produto.' : 'Escreva o título.';
  switch (tipo) {
    case 'whatsapp': {
      const url = buildWaMeUrl(valor, '');
      return url ? { title, kind: 'link', url } : 'Confira o DDD e o número. Exemplo: (11) 99999-0000.';
    }
    case 'lugar':
      return lerLugar(valor) ? { title, kind: 'link', url: valor } : 'Escolha o endereço na lista ou use a sua localização.';
    case 'link': {
      const url = completarUrl(valor);
      return pareceSite(url) ? { title, kind: 'link', url } : 'Confira o endereço. Exemplo: https://seusite.com.br';
    }
    case 'produto': {
      const priceCents = parseBRLToCents(valor);
      if (!priceCents) return 'Preço inválido. Use números como 18,00.';
      return { title, kind: 'produto', priceCents, ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}) };
    }
    case 'texto':
      return valor.trim() ? { title, kind: 'texto', body: valor.trim() } : 'Escreva o recado.';
  }
}

interface Props {
  busy: boolean;
  onCriar: (item: Novo) => Promise<void>;
  /** Começa como um botão só; as escolhas aparecem no toque. */
  compacto?: boolean;
  /** Telefone já cadastrado, para não digitar de novo. */
  telefone?: string;
}

/** Cria um item já preenchido: nada de "Novo link" aparecendo na página no ar. */
export function NovoItem({ busy, onCriar, compacto = false, telefone = '' }: Props) {
  const [escolhendo, setEscolhendo] = useState(!compacto);
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [titulo, setTitulo] = useState('');
  const [valor, setValor] = useState('');
  const [foto, setFoto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const id = useId();

  function escolher(t: Tipo) {
    setTipo(t);
    setTitulo(TIPOS[t].pronto ?? '');
    setValor(t === 'whatsapp' ? telefone : '');
    setFoto('');
    setErro(null);
  }

  function fechar() {
    setTipo(null);
    setEscolhendo(!compacto);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const item = montar(tipo!, titulo, valor, foto);
    if (typeof item === 'string') return setErro(item);
    setErro(null);
    try {
      await onCriar(item);
      fechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível adicionar. Tente de novo.');
    }
  }

  if (!escolhendo) {
    return (
      <button type="button" className="novo-item__abrir" onClick={() => setEscolhendo(true)}>
        <Icone nome="adicionar" />
        Adicionar item
      </button>
    );
  }

  if (!tipo) {
    return (
      <div className="novo-item">
        <div className="novo-item__tipos">
          {(Object.keys(TIPOS) as Tipo[]).map((t) => (
            <button key={t} type="button" aria-label={TIPOS[t].botao} onClick={() => escolher(t)}>
              <Icone nome={TIPOS[t].icone} size={22} />
              <strong>{TIPOS[t].nome}</strong>
              <span>{TIPOS[t].ajuda}</span>
            </button>
          ))}
        </div>
        {compacto ? (
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={fechar}>
            Cancelar
          </button>
        ) : null}
      </div>
    );
  }

  const d = TIPOS[tipo];
  // Com o título pronto, a pessoa cai direto no campo que falta.
  return (
    <form className="novo-item" onSubmit={submit} noValidate>
      <div>
        <label className="adm-label" htmlFor={`${id}-t`}>{d.titulo}</label>
        <input id={`${id}-t`} className="adm-input" autoFocus={!d.pronto} maxLength={120} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={d.exemplo} />
      </div>
      {tipo === 'lugar' ? (
        <EscolherLugar url={valor} onEscolher={setValor} autoFocus />
      ) : (
      <div>
        <label className="adm-label" htmlFor={`${id}-v`}>{d.campo}</label>
        {tipo === 'texto' ? (
          <textarea id={`${id}-v`} className="adm-textarea" maxLength={500} value={valor} onChange={(e) => setValor(e.target.value)} />
        ) : (
          <input
            id={`${id}-v`}
            className="adm-input"
            autoFocus={!!d.pronto}
            inputMode={tipo === 'link' ? 'url' : tipo === 'produto' ? 'decimal' : tipo === 'whatsapp' ? 'tel' : 'text'}
            autoCapitalize={tipo === 'link' ? 'none' : undefined}
            maxLength={tipo === 'link' ? 2048 : 200}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder={d.exemploCampo}
          />
        )}
      </div>
      )}
      {tipo === 'produto' ? <ImageField label="Foto do produto (opcional)" value={foto} onChange={setFoto} /> : null}
      {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
      <div className="novo-item__acoes">
        <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>Adicionar</button>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={fechar}>Cancelar</button>
      </div>
    </form>
  );
}
