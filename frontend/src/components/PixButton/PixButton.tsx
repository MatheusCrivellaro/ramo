import { useEffect, useId, useRef, useState } from 'react';
import { FaPix } from 'react-icons/fa6';
import type { PixInfo } from '../../types/page';
import { fetchPixBrCode } from '../../api/client';
import { copiar } from '../../utils/copiar';
import { formatBRL, parseBRLToCents } from '../../utils/money';
import './PixButton.css';

const TIPOS: Record<string, string> = {
  CPF: 'CPF',
  CNPJ: 'CNPJ',
  EMAIL: 'e-mail',
  TELEFONE: 'telefone',
  ALEATORIA: 'aleatória',
};

interface PixButtonProps {
  pix: PixInfo;
  slug: string;
}

/** Pix da página pública: recolhido num botão; aberto, copia a chave ou gera o QR com valor. */
export function PixButton({ pix, slug }: PixButtonProps) {
  const [aberto, setAberto] = useState(false);
  const painelId = useId();
  const [copied, setCopied] = useState(false);
  const [payloadCopied, setPayloadCopied] = useState(false);
  const [valor, setValor] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [brCode, setBrCode] = useState<{ payload: string; qrSvg: string; cents: number | null } | null>(null);
  const [manual, setManual] = useState(false);
  const vez = useRef(0);
  const timeoutRef = useRef<number | null>(null);
  const payloadTimeoutRef = useRef<number | null>(null);

  // Timeouts de feedback pendentes não podem sobreviver ao unmount.
  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      if (payloadTimeoutRef.current) window.clearTimeout(payloadTimeoutRef.current);
    };
  }, []);

  /** Valor novo derruba o QR do valor antigo, inclusive um que ainda esteja a caminho. */
  function mudarValor(novo: string) {
    vez.current++;
    setValor(novo);
    setBrCode(null);
    setErro(null);
    setLoading(false);
  }

  async function handleCopyKey() {
    if (!(await copiar(pix.key))) return setErro('Toque e segure a chave acima para copiar.');
    setCopied(true);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setCopied(false), 2200);
  }

  async function handleCopyPayload() {
    if (!brCode) return;
    if (!(await copiar(brCode.payload))) return setManual(true);
    setPayloadCopied(true);
    if (payloadTimeoutRef.current) window.clearTimeout(payloadTimeoutRef.current);
    payloadTimeoutRef.current = window.setTimeout(() => setPayloadCopied(false), 2200);
  }

  async function handleGenerate() {
    if (loading) return;
    const cents = valor.trim() === '' ? null : parseBRLToCents(valor);
    if (cents === 0 || (cents === null && valor.trim() !== '')) return setErro('Digite um valor como 25,00.');
    const minha = ++vez.current;
    setLoading(true);
    setErro(null);
    setManual(false);
    try {
      const result = await fetchPixBrCode(slug, cents === null ? undefined : (cents / 100).toFixed(2));
      if (minha === vez.current) setBrCode({ ...result, cents });
    } catch {
      if (minha !== vez.current) return;
      setBrCode(null);
      setErro('Não foi possível gerar o QR agora. Você ainda pode copiar a chave.');
    } finally {
      if (minha === vez.current) setLoading(false);
    }
  }

  const sugestoes = (pix.suggestedAmounts ?? []).filter((s) => parseBRLToCents(s));

  return (
    <div className={`pix-card${aberto ? ' is-aberto' : ''}`}>
      <button
        type="button"
        className="balcao-botao"
        aria-expanded={aberto}
        aria-controls={painelId}
        onClick={() => setAberto((v) => !v)}
      >
        <FaPix size={19} aria-hidden="true" />
        Pagar com Pix
      </button>
      <div className="pix-card__painel" id={painelId} hidden={!aberto}>
      <div className="pix-card__row">
        <div className="pix-card__info">
          <span className="pix-card__eyebrow">Chave Pix · {TIPOS[pix.keyType] ?? pix.keyType}</span>
          <span className="pix-card__key">{pix.key}</span>
        </div>
        <button type="button" className="pix-card__button" onClick={handleCopyKey}>
          {copied ? 'Chave copiada' : 'Copiar chave'}
        </button>
      </div>

      <div className="pix-card__pagar">
        {sugestoes.length > 0 ? (
          <div className="pix-card__sugestoes">
            {sugestoes.map((s) => (
              <button
                key={s}
                type="button"
                className="pix-card__sugestao"
                onClick={() => mudarValor(s.replace('.', ','))}
              >
                {formatBRL(parseBRLToCents(s)!)}
              </button>
            ))}
          </div>
        ) : null}
        <div className="pix-card__valor-row">
          <label className="pix-card__valor-label">
            <span className="pix-card__eyebrow">Valor (opcional)</span>
            <input
              className="pix-card__valor-input"
              aria-label="Valor (opcional)"
              inputMode="decimal"
              placeholder="0,00"
              maxLength={14}
              value={valor}
              onChange={(e) => mudarValor(e.target.value)}
            />
          </label>
          <button type="button" className="pix-card__button" aria-disabled={loading} onClick={handleGenerate}>
            {loading ? 'Gerando…' : 'Gerar QR Code'}
          </button>
        </div>
        {erro ? <p className="pix-card__erro" role="alert">{erro}</p> : null}
        <p className="sr-only" role="status">{brCode ? 'QR Code pronto.' : ''}</p>
        {brCode ? (
          <div className="pix-card__qr">
            {brCode.cents !== null ? <strong>Pix de {formatBRL(brCode.cents)}</strong> : null}
            {/* SVG vem da nossa própria API (QrService) — conteúdo confiável. */}
            <div
              className="pix-card__qr-svg"
              role="img"
              aria-label="QR Code de pagamento Pix"
              dangerouslySetInnerHTML={{ __html: brCode.qrSvg }}
            />
            <button type="button" className="pix-card__button" onClick={handleCopyPayload}>
              {payloadCopied ? 'Código copiado' : 'Copiar código Pix'}
            </button>
            {manual ? (
              <p className="pix-card__manual" role="alert">
                Toque e segure para copiar: <code>{brCode.payload}</code>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      </div>
    </div>
  );
}
