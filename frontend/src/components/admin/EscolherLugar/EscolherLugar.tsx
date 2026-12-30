import { useEffect, useId, useRef, useState } from 'react';
import { searchPlaces } from '../../../api/adminClient';
import type { PlaceResponse } from '../../../types/admin';
import { lerLugar, numeroDigitado, urlDoLugar } from '../../../utils/lugar';
import { Icone } from '../Icone';
import { MapaDoPino } from './MapaDoPino';
import './EscolherLugar.css';

interface Props {
  /** O link salvo, ou vazio. */
  url: string;
  /** Recebe o link pronto; vazio enquanto nada foi escolhido. */
  onEscolher: (url: string) => void;
  autoFocus?: boolean;
}

function escrever(p: PlaceResponse, numero: string): string {
  return [p.nome, p.rua, numero.trim(), p.local].filter(Boolean).join(', ');
}

/** Endereço por busca ou pela localização do aparelho, com um mapa para acertar a porta. */
export function EscolherLugar({ url, onEscolher, autoFocus = false }: Props) {
  const id = useId();
  const salvo = lerLugar(url);
  const [procurando, setProcurando] = useState(!salvo);
  const [busca, setBusca] = useState('');
  const [perto, setPerto] = useState<{ lat: number; lng: number } | null>(null);
  const [lista, setLista] = useState<PlaceResponse[] | null>(null);
  const [aviso, setAviso] = useState('');
  const [escolhido, setEscolhido] = useState<PlaceResponse | null>(null);
  const [numero, setNumero] = useState('');
  const vez = useRef(0);
  const caixa = useRef<HTMLDivElement>(null);

  // A lista some com o botão tocado: o foco segue para o próximo passo.
  useEffect(() => {
    if (!escolhido) return;
    const achar = (seletor: string) => caixa.current?.querySelector<HTMLInputElement>(seletor);
    const numero = achar('.lugar__numero input');
    (numero && !numero.value ? numero : achar('.lugar__atual button'))?.focus();
  }, [escolhido]);

  async function buscar(filtro: { q?: string; lat?: number; lng?: number }) {
    const minha = ++vez.current;
    setAviso('Procurando…');
    try {
      const achados = await searchPlaces(filtro);
      if (minha !== vez.current) return;
      setLista(achados);
      setAviso(achados.length ? '' : 'Não achamos. Escreva a rua, o número e a cidade.');
    } catch {
      if (minha !== vez.current) return;
      setLista(null);
      setAviso('A busca não respondeu. Tente de novo em instantes.');
    }
  }

  useEffect(() => {
    const q = busca.trim();
    if (q.length < 3) return;
    const t = window.setTimeout(() => void buscar({ q, ...perto }), 350);
    return () => window.clearTimeout(t);
  }, [busca, perto]);

  function usarLocalizacao() {
    if (!navigator.geolocation) return setAviso('Este aparelho não informa a localização. Procure pelo endereço.');
    setAviso('Pegando a sua localização…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const aqui = { lat: coords.latitude, lng: coords.longitude };
        setBusca('');
        setPerto(aqui);
        void buscar(aqui);
      },
      () => setAviso('Não deu para pegar a localização. Libere no navegador ou procure pelo endereço.'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function escolher(p: PlaceResponse) {
    const n = p.numero ?? numeroDigitado(busca, p.rua);
    setEscolhido(p);
    setNumero(n);
    setProcurando(false);
    setLista(null);
    setAviso('');
    onEscolher(urlDoLugar(escrever(p, n), p.lat, p.lng));
  }

  if (!procurando && salvo) {
    return (
      <div className="lugar" ref={caixa}>
        <div className="lugar__atual">
          <Icone nome="lugar" size={20} />
          <strong>{salvo.texto || 'Ponto no mapa'}</strong>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setProcurando(true)}>Trocar</button>
        </div>
        {escolhido && !escolhido.numero ? (
          <div className="lugar__numero">
            <label className="adm-label" htmlFor={`${id}-n`}>Número</label>
            <input
              id={`${id}-n`}
              className="adm-input"
              inputMode="numeric"
              maxLength={10}
              value={numero}
              onChange={(e) => {
                setNumero(e.target.value);
                onEscolher(urlDoLugar(escrever(escolhido, e.target.value), salvo.ponto!.lat, salvo.ponto!.lng));
              }}
            />
          </div>
        ) : null}
        {salvo.ponto ? (
          <>
            <p className="adm-help">
              {escolhido && !escolhido.numero ? 'O mapa achou a rua, mas não o número. ' : ''}Se o pino não estiver na porta, toque em Ajustar o pino e arraste o mapa.
            </p>
            <MapaDoPino {...salvo.ponto} onMover={(lat, lng) => onEscolher(urlDoLugar(salvo.texto, lat, lng))} />
          </>
        ) : (
          <p className="adm-help">Toque em Trocar e escolha o endereço na lista, para o mapa abrir no ponto certo.</p>
        )}
      </div>
    );
  }

  return (
    <div className="lugar">
      <button type="button" className="adm-btn adm-btn--secondary lugar__aqui" onClick={usarLocalizacao}>
        <Icone nome="lugar" size={18} />
        Usar minha localização
      </button>
      <div>
        <label className="adm-label" htmlFor={`${id}-b`}>Ou procure o endereço</label>
        <input
          id={`${id}-b`}
          className="adm-input"
          type="search"
          autoComplete="off"
          autoFocus={autoFocus}
          maxLength={200}
          value={busca}
          placeholder="Rua, número e cidade"
          onChange={(e) => {
            setBusca(e.target.value);
            if (e.target.value.trim().length < 3) {
              vez.current++;
              setLista(null);
              setAviso('');
            }
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (lista?.[0]) escolher(lista[0]);
          }}
        />
      </div>
      <p className="adm-help" role="status">{aviso || (lista ? 'Toque no endereço certo:' : '')}</p>
      {lista?.length ? (
        <ul className="lugar__lista">
          {lista.map((p) => (
            <li key={`${p.lat},${p.lng},${p.nome ?? ''}`}>
              <button type="button" onClick={() => escolher(p)}>
                <strong>{[p.rua, p.numero].filter(Boolean).join(', ')}</strong>
                <span>{[p.nome, p.local].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {salvo ? (
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm lugar__voltar" onClick={() => setProcurando(false)}>Manter o endereço atual</button>
      ) : null}
    </div>
  );
}
