import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { ContactSubmission } from '../../api/client';
import { PUBLIC_HOST, SUPPORT_EMAIL } from '../../config';
import './ContactCapture.css';

interface ContactCaptureProps {
  displayName: string;
  /** Envio real (página pública). Ausente nos exemplos e na prévia do painel: avisa que é demonstração. */
  onSubmit?: (payload: ContactSubmission) => Promise<void>;
}

/**
 * Bloco "Receba novidades" (LGPD): finalidade declarada, consentimento
 * explícito NÃO pré-marcado (o texto exato + timestamp ficam registrados no
 * servidor), honeypot em vez de CAPTCHA e nenhum IP junto do contato.
 */
export function ContactCapture({ displayName, onSubmit }: ContactCaptureProps) {
  const [aberto, setAberto] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(''); // honeypot
  const [erro, setErro] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const pronto = useRef<HTMLElement>(null);
  useEffect(() => {
    if (done) pronto.current?.focus();
  }, [done]);
  const nameId = useId();
  const phoneId = useId();
  const emailId = useId();
  const consentId = useId();
  const websiteId = useId();

  // ESPELHA ContactService.consentText (backend) letra a letra: é a frase que o
  // servidor grava em consent_text com o timestamp — a prova do que o titular
  // consentiu. Mudou aqui, muda lá (há teste pinando a string nos dois lados).
  const consentText = `Autorizo ${displayName} a guardar meu nome e contato para me enviar novidades. Posso pedir a exclusão quando quiser.`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setErro(null);
    if (!name.trim()) {
      setErro('Conta pra gente o seu nome.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setErro('Informe um WhatsApp ou um e-mail para receber as novidades.');
      return;
    }
    if (!consent) {
      setErro('É preciso autorizar o uso do contato para se inscrever.');
      return;
    }
    const payload: ContactSubmission = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      consent: true,
      website,
    };
    if (!onSubmit) {
      setDone(true); // demonstração: sem rede
      return;
    }
    setPending(true);
    try {
      await onSubmit(payload);
      setDone(true);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para enviar agora. Tente de novo em instantes.');
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <section ref={pronto} tabIndex={-1} style={{ outline: 'none' }} className="contact-capture" aria-label="Receba novidades">
        {onSubmit ? (
          <>
            <p className="contact-capture__sucesso">Pronto! Você vai receber as novidades.</p>
            <p className="contact-capture__lgpd">
              Para sair da lista, fale com {displayName} ou escreva para{' '}
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          </>
        ) : (
          <p className="contact-capture__sucesso">Isto é uma demonstração: nada foi enviado.</p>
        )}
      </section>
    );
  }

  return (
    <section className="contact-capture" aria-label="Receba novidades">
      <h2 className="contact-capture__title">Receba novidades</h2>
      <p className="contact-capture__finalidade">
        Deixe seu contato para receber novidades de {displayName}.
      </p>
      {!aberto ? (
        <button type="button" className="contact-capture__btn" onClick={() => setAberto(true)}>
          Deixar meu contato
        </button>
      ) : (
      <form className="contact-capture__form" onSubmit={submit} noValidate>
        <div className="contact-capture__field">
          <label htmlFor={nameId}>Nome</label>
          <input id={nameId} autoFocus value={name} maxLength={80} autoComplete="name"
            onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="contact-capture__field">
          <label htmlFor={phoneId}>WhatsApp</label>
          <input id={phoneId} type="tel" value={phone} maxLength={20} autoComplete="tel"
            placeholder="(11) 99999-0000" onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="contact-capture__field">
          <label htmlFor={emailId}>E-mail</label>
          <input id={emailId} type="email" value={email} maxLength={254} autoComplete="email"
            placeholder="voce@exemplo.com" onChange={(e) => setEmail(e.target.value)} />
        </div>
        <p className="contact-capture__ou">Basta um dos dois: WhatsApp ou e-mail.</p>
        <div className="contact-capture__hp" aria-hidden="true">
          <label htmlFor={websiteId} tabIndex={-1}>Não preencha este campo</label>
          <input id={websiteId} name="website" tabIndex={-1} autoComplete="off"
            value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
        {/*
          A frase COMPLETA do consentimento é o nome acessível do checkbox
          (label envolvente): o leitor de tela anuncia exatamente o que o
          visitante autoriza ao focar — consentimento informado (LGPD). O
          clique na frase alterna o checkbox (alvo de toque grande).
        */}
        <label className="contact-capture__consent" htmlFor={consentId}>
          <input id={consentId} type="checkbox" checked={consent}
            onChange={(e) => setConsent(e.target.checked)} />
          <span>{consentText}</span>
        </label>
        {erro ? (
          <p className="contact-capture__erro" role="alert">{erro}</p>
        ) : null}
        <p className="contact-capture__lgpd">
          {onSubmit ? (
            <>
              Seus dados vão para {displayName} e ficam guardados no Ramo em nome dessa página.{' '}
              <a href={`https://${PUBLIC_HOST}/privacidade`} target="_blank" rel="noopener">Política de privacidade</a>
            </>
          ) : (
            'Demonstração: nada do que você digitar é enviado.'
          )}
        </p>
        <button type="submit" className="contact-capture__btn" disabled={pending}>
          {pending ? 'Enviando…' : 'Quero receber'}
        </button>
      </form>
      )}
    </section>
  );
}
