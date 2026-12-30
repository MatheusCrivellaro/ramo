import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { submitReport } from '../../api/client';
import { PUBLIC_HOST } from '../../config';
import { Campo } from '../admin/Campo';
import '../admin/AuthLayout.css';
import './ReportPage.css';

/** Os mesmos motivos de `Kind`, em backend-py/ramo/moderation.py. */
const MOTIVOS: [string, string, string?][] = [
  ['INTIMA', 'Imagem íntima sem autorização', 'Não envie a imagem para nós: o endereço dela basta. Analisamos em até 2 horas.'],
  ['MENOR', 'Risco a criança ou adolescente', 'Não envie imagens para nós. Analisamos em até 2 horas. Você também pode ligar para o Disque 100.'],
  ['MULHER', 'Violência contra a mulher', 'Analisamos em até 6 horas. Para apoio e orientação, ligue 180, de graça e a qualquer hora.'],
  ['GOLPE', 'Golpe ou página falsa'],
  ['MARCA', 'Usa minha marca, foto ou texto sem autorização'],
  ['ILEGAL', 'Outro conteúdo ilegal'],
  ['OUTRO', 'Outro motivo'],
];

/** Denunciar uma página. Não pede cadastro nem identificação. */
export function ReportPage() {
  const [q] = useSearchParams();
  const pagina = q.get('pagina');
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState('');
  const [description, setDescription] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [protocolo, setProtocolo] = useState<string | null>(null);
  const motivoId = useId();
  const textoId = useId();

  // Em efeito, e não no estado inicial: o HTML pronto do build não conhece o endereço.
  useEffect(() => {
    if (pagina) setUrl(`https://${PUBLIC_HOST}/${pagina}`);
  }, [pagina]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      setProtocolo(
        await submitReport({
          url: url.trim(),
          kind,
          description: description.trim(),
          name: name.trim() || undefined,
          email: email.trim() || undefined,
          website,
        }),
      );
      window.scrollTo(0, 0);
    } catch (err) {
      // Falha de rede chega como TypeError, em inglês.
      setErro(err instanceof Error && !(err instanceof TypeError) ? err.message : 'Não deu para enviar. Confira sua internet e tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  if (protocolo) {
    return (
      <div className="mk-largura mk-pagina mk-estreita denuncia" role="status">
        <h1>Recebemos sua denúncia</h1>
        <p className="mk-lead">
          Protocolo <strong>{protocolo}</strong>. Anote este número.
        </p>
        <p>{email.trim() ? 'A decisão, com o motivo, vai para o seu e-mail.' : 'Como você não deixou e-mail, não temos como avisar a decisão.'}</p>
      </div>
    );
  }

  const aviso = MOTIVOS.find(([id]) => id === kind)?.[2];
  return (
    <div className="mk-largura mk-pagina mk-estreita denuncia">
      <h1>Denunciar uma página</h1>
      <p className="mk-lead">Conte o que você viu. Não precisa ter conta nem dizer quem é.</p>
      <p>Se alguém está em perigo agora, ligue 190.</p>
      <form className="auth-form" onSubmit={enviar}>
        <Campo
          label="Endereço da página ou da foto"
          value={url}
          required
          maxLength={2048}
          autoCapitalize="none"
          spellCheck={false}
          placeholder={`${PUBLIC_HOST}/nome-da-pagina`}
          onChange={(e) => setUrl(e.target.value)}
        />
        <div className="auth-form__field">
          <label className="auth-form__label" htmlFor={motivoId}>Motivo</label>
          <select id={motivoId} className="auth-form__input" required value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="" disabled>Escolha</option>
            {MOTIVOS.map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>)}
          </select>
          <div aria-live="polite">{aviso ? <p className="denuncia__aviso">{aviso}</p> : null}</div>
        </div>
        <div className="auth-form__field">
          <label className="auth-form__label" htmlFor={textoId}>O que aconteceu?</label>
          <textarea id={textoId} className="auth-form__input" rows={5} required maxLength={2000} value={description}
            onChange={(e) => setDescription(e.target.value)} />
        </div>
        <Campo label="Seu nome (opcional)" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Campo
          label="Seu e-mail (opcional)"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          dica="Para receber a decisão. Não mostramos seu nome nem seu e-mail ao dono da página."
        />
        <div className="denuncia__hp" aria-hidden="true">
          <label>
            Não preencha este campo
            <input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>
        {erro ? <p className="auth-form__error" role="alert">{erro}</p> : null}
        <button type="submit" className="auth-form__submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar denúncia'}</button>
      </form>
    </div>
  );
}
