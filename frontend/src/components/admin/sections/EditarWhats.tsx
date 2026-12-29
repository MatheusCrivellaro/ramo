import { useId, useState } from 'react';
import { buildWaMeUrl, lerWaMe, WHATS_SEM_NUMERO } from '../../../utils/waMe';

/** O número e a mensagem de um botão de WhatsApp, no lugar do endereço wa.me. */
export function EditarWhats({ url, onMudar }: { url: string; onMudar: (url: string) => void }) {
  const id = useId();
  const [campos, setCampos] = useState(() => lerWaMe(url) ?? { telefone: '', mensagem: '' });

  function mudar(patch: Partial<typeof campos>) {
    const novos = { ...campos, ...patch };
    setCampos(novos);
    // Sem número válido o item não salva: melhor o aviso do que um telefone errado na página.
    onMudar(buildWaMeUrl(novos.telefone, novos.mensagem) ?? WHATS_SEM_NUMERO);
  }

  return (
    <>
      <div className="adm-field">
        <label className="adm-label" htmlFor={`${id}-tel`}>WhatsApp com DDD</label>
        <input
          id={`${id}-tel`}
          className="adm-input"
          type="tel"
          maxLength={20}
          value={campos.telefone}
          onChange={(e) => mudar({ telefone: e.target.value })}
        />
        {buildWaMeUrl(campos.telefone) ? null : (
          <p className="adm-error-text">Confira o DDD e o número. Exemplo: (11) 99999-0000.</p>
        )}
      </div>
      <div className="adm-field">
        <label className="adm-label" htmlFor={`${id}-msg`}>Mensagem pronta (opcional)</label>
        <textarea
          id={`${id}-msg`}
          className="adm-textarea"
          rows={2}
          maxLength={300}
          value={campos.mensagem}
          onChange={(e) => mudar({ mensagem: e.target.value })}
        />
      </div>
    </>
  );
}
