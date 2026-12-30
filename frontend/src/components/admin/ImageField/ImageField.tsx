import { useId, useRef, useState } from 'react';
import { usePainelApi } from '../../../admin/PainelContext';
import { resizeImage } from '../../../utils/resizeImage';

interface Props {
  label: string;
  value: string;
  onChange: (url: string) => void;
  help?: string;
}

/** Foto: enviar do aparelho ou colar o endereço de uma que já está na internet. */
export function ImageField({ label, value, onChange, help }: Props) {
  const api = usePainelApi();
  const id = useId();
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [colar, setColar] = useState(false);
  const url = value.trim();
  const invalida = url !== '' && !/^https?:\/\//i.test(url);

  async function enviar(file: File | undefined) {
    if (!file) return;
    setEnviando(true);
    setErro(null);
    try {
      onChange(await api.uploadImage(await resizeImage(file)));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar a foto. Tente de novo.');
    } finally {
      setEnviando(false);
      if (arquivo.current) arquivo.current.value = '';
    }
  }

  return (
    <div className="adm-field" role="group" aria-labelledby={`${id}-rotulo`}>
      <span className="adm-label" id={`${id}-rotulo`}>
        {label}
      </span>
      <div className="foto-campo">
        {url && !invalida ? <img className="foto-campo__miniatura" src={url} alt="" /> : null}
        <div className="foto-campo__controles">
          <div className="foto-campo__botoes">
            <input
              ref={arquivo}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => enviar(e.target.files?.[0])}
            />
            <button
              type="button"
              className="adm-btn adm-btn--secondary adm-btn--sm"
              disabled={enviando}
              onClick={() => arquivo.current?.click()}
            >
              {enviando ? 'Enviando…' : url ? 'Trocar foto' : 'Enviar foto'}
            </button>
            {url ? (
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onChange('')}>
                Remover
              </button>
            ) : (
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" aria-expanded={colar} onClick={() => setColar((v) => !v)}>
                Colar endereço
              </button>
            )}
          </div>
          {colar && !(url && !invalida) ? (
            <input
              className="adm-input"
              type="url"
              aria-label={`Endereço da imagem: ${label}`}
              placeholder="https://site.com/foto.jpg"
              maxLength={2048}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
          ) : null}
          {erro ? <p className="adm-error-text" role="alert">{erro}</p> : null}
          {invalida ? <p className="adm-error-text">O endereço precisa começar com https://.</p> : null}
          {help ? <p className="adm-help">{help}</p> : null}
        </div>
      </div>
    </div>
  );
}
