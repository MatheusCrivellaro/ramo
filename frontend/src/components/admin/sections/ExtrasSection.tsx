import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { HourEntry, MySocialLink } from '../../../types/admin';
import type { SaveStatus } from '../../../hooks/useAutosave';
import { useContaAberta } from '../../../admin/PainelContext';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import { Icone } from '../Icone';
import type { NomeIcone } from '../Icone';
import { redeDoLink } from '../../../utils/enderecos';
import './sections.css';

const DAYS: { iso: number; label: string }[] = [
  { iso: 1, label: 'Segunda' },
  { iso: 2, label: 'Terça' },
  { iso: 3, label: 'Quarta' },
  { iso: 4, label: 'Quinta' },
  { iso: 5, label: 'Sexta' },
  { iso: 6, label: 'Sábado' },
  { iso: 7, label: 'Domingo' },
];

const TIMEZONES = [
  'America/Rio_Branco',
  'America/Manaus',
  'America/Sao_Paulo',
  'America/Noronha',
];

const FUSOS: Record<string, string> = {
  'America/Rio_Branco': 'Acre',
  'America/Manaus': 'Amazonas, Mato Grosso, Rondônia e Roraima',
  'America/Sao_Paulo': 'Brasília',
  'America/Noronha': 'Fernando de Noronha',
};

export interface PixSlice {
  enabled: boolean;
  keyType: string;
  key: string;
  merchantName: string;
  /** Sempre 3 posições no form; vazias = sem sugestão. */
  suggestedAmounts: string[];
}

export interface VCardSlice {
  enabled: boolean;
  phone: string;
  email: string;
}

export interface PauseSlice {
  enabled: boolean;
  message: string;
  until: string;
}

export interface GoogleSlice {
  enabled: boolean;
  rating: string;
  reviewUrl: string;
}

export interface ContactCaptureSlice {
  enabled: boolean;
}

interface ExtrasSectionProps {
  /** Recurso tocado na prévia. `vez` muda a cada toque. */
  foco?: { alvo?: string; vez: number };

  pause: PauseSlice;
  onPauseChange: (patch: Partial<PauseSlice>) => void;
  pauseStatus: SaveStatus;
  onRetryPause: () => void;

  openNowEnabled: boolean;
  timezone: string;
  hours: HourEntry[];
  onOpenNowSettingsChange: (patch: { enabled?: boolean; timezone?: string }) => void;
  onHoursChange: (hours: HourEntry[]) => void;
  openNowStatus: SaveStatus;
  onRetryOpenNow: () => void;

  pix: PixSlice;
  onPixChange: (patch: Partial<PixSlice>) => void;
  pixStatus: SaveStatus;
  onRetryPix: () => void;

  vcard: VCardSlice;
  onVCardChange: (patch: Partial<VCardSlice>) => void;
  vcardStatus: SaveStatus;
  onRetryVCard: () => void;
  /** Há produtos, mas nenhum telefone que receba pedidos. */
  semPedidos?: boolean;

  google: GoogleSlice;
  onGoogleChange: (patch: Partial<GoogleSlice>) => void;
  googleStatus: SaveStatus;
  onRetryGoogle: () => void;

  contactCapture: ContactCaptureSlice;
  onContactCaptureChange: (patch: Partial<ContactCaptureSlice>) => void;
  contactCaptureStatus: SaveStatus;
  onRetryContactCapture: () => void;

  social: MySocialLink[];
  onSocialChange: (social: MySocialLink[]) => void;
  socialStatus: SaveStatus;
  onRetrySocial: () => void;
}

/** Aba Recursos: contato, horário, Pix, redes, Google, novidades e férias, um aberto por vez. */
export function ExtrasSection(props: ExtrasSectionProps) {
  const tzId = useId();
  const pixKeyTypeId = useId();
  const pixKeyId = useId();
  const soDoDono = useContaAberta() !== null; // a equipe não troca a chave: um erro desvia o dinheiro
  const pixMerchantId = useId();
  const vcardPhoneId = useId();
  const vcardEmailId = useId();
  const pauseMessageId = useId();
  const pauseUntilId = useId();
  const googleRatingId = useId();
  const googleUrlId = useId();
  // Rascunho local da nota: normalizar a cada tecla (string→Number→String) faz o
  // input controlado engolir o "." intermediário de "4.8" — comita só no blur,
  // mesmo padrão do campo de preço do produto.
  const [googleRatingDraft, setGoogleRatingDraft] = useState<string | null>(null);

  const [aberto, setAberto] = useState<string | null>(props.foco?.alvo ?? null);
  const abre = (id: string) => ({ id, aberto: aberto === id, onAbrir: (sim: boolean) => setAberto(sim ? id : null) });

  useEffect(() => {
    if (!props.foco?.alvo) return;
    setAberto(props.foco.alvo);
    document.getElementById(`recurso-${props.foco.alvo}`)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [props.foco]);

  function hourFor(iso: number): HourEntry | undefined {
    return props.hours.find((h) => h.dayOfWeek === iso);
  }

  function toggleDay(iso: number, enabled: boolean) {
    if (enabled) {
      const next = [...props.hours, { dayOfWeek: iso, opensAt: '08:00', closesAt: '18:00' }].sort(
        (a, b) => a.dayOfWeek - b.dayOfWeek,
      );
      props.onHoursChange(next);
    } else {
      props.onHoursChange(props.hours.filter((h) => h.dayOfWeek !== iso));
    }
  }

  /** Quem preenche o horário quer mostrar: liga junto. */
  function semanaPronta(dias: number[]) {
    props.onHoursChange(semana(dias));
    props.onOpenNowSettingsChange({ enabled: true });
  }

  function changeTime(iso: number, field: 'opensAt' | 'closesAt', time: string) {
    props.onHoursChange(props.hours.map((h) => (h.dayOfWeek === iso ? { ...h, [field]: time } : h)));
  }

  const redesRef = useRef<HTMLDivElement>(null);
  const focoNasRedes = useRef<'nova' | 'adicionar' | null>(null);
  useEffect(() => {
    const campos = redesRef.current?.querySelectorAll<HTMLElement>('.social-row .adm-input');
    if (focoNasRedes.current === 'nova') campos?.[campos.length - 1]?.focus();
    if (focoNasRedes.current === 'adicionar') redesRef.current?.querySelector<HTMLElement>(':scope > button')?.focus();
    focoNasRedes.current = null;
  }, [props.social.length]);

  function addSocial() {
    focoNasRedes.current = 'nova';
    props.onSocialChange([...props.social, { platform: 'instagram', url: '' }]);
  }

  function updateSocial(index: number, patch: Partial<MySocialLink>) {
    props.onSocialChange(props.social.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function removeSocial(index: number) {
    focoNasRedes.current = 'adicionar';
    props.onSocialChange(props.social.filter((_, i) => i !== index));
  }

  return (
    <div className="recursos">
      <div className="recursos__intro">
        <h2 className="adm-section-title">Recursos</h2>
        <p className="adm-section-help">Ligue o que faz sentido para o seu negócio. Cada um aparece sozinho na página.</p>
      </div>
      <Recurso
        {...abre('contato')}
        icone="contatos"
        titulo="Cartão de contato"
        resumo="O cliente salva seu telefone. Ele também recebe os pedidos."
        status={props.vcardStatus}
        onRetry={props.onRetryVCard}
        ligado={props.vcard.enabled}
        rotulo='Mostrar botão "Salvar contato"'
        onLigar={(enabled) => props.onVCardChange({ enabled })}
        aviso={props.semPedidos ? 'Seus produtos estão sem o botão Pedir. Ligue o cartão e preencha o telefone com DDD.' : undefined}
      >
          <div className="section-grid section-grid--2">
            <div className="adm-field">
              <label className="adm-label" htmlFor={vcardPhoneId}>
                Telefone
              </label>
              <input
                id={vcardPhoneId}
                type="tel"
                {...marca(props.vcardStatus, 'telefone')}
                className="adm-input"
                value={props.vcard.phone}
                maxLength={30}
                onChange={(e) => props.onVCardChange({ phone: e.target.value })}
              />
              <ErroDoCampo status={props.vcardStatus} campo="telefone" />
            </div>
            <div className="adm-field">
              <label className="adm-label" htmlFor={vcardEmailId}>
                E-mail
              </label>
              <input
                id={vcardEmailId}
                {...marca(props.vcardStatus, 'email')}
                className="adm-input"
                type="email"
                value={props.vcard.email}
                maxLength={254}
                onChange={(e) => props.onVCardChange({ email: e.target.value })}
              />
              <ErroDoCampo status={props.vcardStatus} campo="email" />
            </div>
          </div>
      </Recurso>
      <Recurso
        {...abre('horario')}
        icone="relogio"
        titulo="Horário de funcionamento"
        resumo="A página avisa sozinha se você está aberto ou fechado."
        status={props.openNowStatus}
        onRetry={props.onRetryOpenNow}
        ligado={props.openNowEnabled}
        rotulo='Mostrar a plaquinha de aberto ou fechado'
        onLigar={(enabled) => props.onOpenNowSettingsChange({ enabled })}
      >
        {props.hours.length === 0 ? (
          <div className="horario-pronto">
            <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => semanaPronta([1, 2, 3, 4, 5])}>
              Segunda a sexta, 8h às 18h
            </button>
            <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={() => semanaPronta([1, 2, 3, 4, 5, 6, 7])}>
              Todos os dias, 8h às 18h
            </button>
          </div>
        ) : props.hours[0].opensAt && props.hours[0].closesAt && props.hours.some((h) => h.opensAt !== props.hours[0].opensAt || h.closesAt !== props.hours[0].closesAt) ? (
          <div className="horario-pronto">
            <button
              type="button"
              className="adm-btn adm-btn--secondary adm-btn--sm"
              onClick={() => props.onHoursChange(props.hours.map((h) => ({ ...h, opensAt: props.hours[0].opensAt, closesAt: props.hours[0].closesAt })))}
            >
              Usar {props.hours[0].opensAt} às {props.hours[0].closesAt} em todos os dias abertos
            </button>
          </div>
        ) : null}
        <div className="hours-grid">
          {DAYS.map((day) => {
            const entry = hourFor(day.iso);
            const enabled = !!entry;
            return (
              <div className="hours-row" key={day.iso}>
                <label className="adm-toggle" style={{ width: 'auto', flexShrink: 0 }}>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => toggleDay(day.iso, e.target.checked)}
                    aria-label={`Aberto ${day.label.toLowerCase()}`}
                  />
                </label>
                <span className="hours-row__day">{day.label}</span>
                {enabled ? (
                  <div className="hours-row__times">
                    <input
                      className="adm-input adm-input--mono"
                      type="time"
                      aria-label={`${day.label}: horário de abertura`}
                      {...marca(props.openNowStatus, `hora-${day.iso}`)}
                      value={entry.opensAt}
                      onChange={(e) => changeTime(day.iso, 'opensAt', e.target.value)}
                    />
                    <span aria-hidden="true">–</span>
                    <input
                      className="adm-input adm-input--mono"
                      type="time"
                      aria-label={`${day.label}: horário de fechamento`}
                      {...marca(props.openNowStatus, `hora-${day.iso}`)}
                      value={entry.closesAt}
                      onChange={(e) => changeTime(day.iso, 'closesAt', e.target.value)}
                    />
                  </div>
                ) : (
                  <span className="hours-row__closed">Fechado</span>
                )}
                {entry?.closesAt && entry.closesAt !== '00:00' && entry.closesAt < entry.opensAt ? <span className="hours-row__closed">Fecha no dia seguinte</span> : null}
                <ErroDoCampo status={props.openNowStatus} campo={`hora-${day.iso}`} />
              </div>
            );
          })}
        </div>
        <div className="adm-field">
          <label className="adm-label" htmlFor={tzId}>
            Fuso horário
          </label>
          <select
            id={tzId}
            className="adm-select"
            value={props.timezone}
            onChange={(e) => props.onOpenNowSettingsChange({ timezone: e.target.value })}
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {FUSOS[tz] ?? tz}
              </option>
            ))}
          </select>
        </div>
      </Recurso>
      <Recurso
        {...abre('pix')}
        icone="pix"
        titulo="Pix"
        resumo="Chave e QR Code com valor. O dinheiro cai direto na sua conta."
        status={props.pixStatus}
        onRetry={props.onRetryPix}
        ligado={props.pix.enabled}
        rotulo='Mostrar o Pix na página'
        onLigar={(enabled) => props.onPixChange({ enabled })}
      >
          {soDoDono ? <p className="adm-help">A chave e o nome de quem recebe só o dono da página muda, no painel dele.</p> : null}
          <div className="section-grid section-grid--2">
            <div className="adm-field">
              <label className="adm-label" htmlFor={pixKeyTypeId}>
                Tipo de chave
              </label>
              <select
                id={pixKeyTypeId}
                className="adm-select"
                value={props.pix.keyType}
                disabled={soDoDono}
                onChange={(e) => props.onPixChange({ keyType: e.target.value })}
              >
                <option value="ALEATORIA">Aleatória</option>
                <option value="CPF">CPF</option>
                <option value="CNPJ">CNPJ</option>
                <option value="EMAIL">E-mail</option>
                <option value="TELEFONE">Telefone</option>
              </select>
              {props.pix.keyType === 'CPF' || props.pix.keyType === 'TELEFONE' || props.pix.keyType === 'EMAIL' ? (
                <p className="adm-help">
                  Qualquer pessoa que abrir sua página vê esta chave. Se preferir não mostrar, crie uma chave aleatória no
                  app do seu banco.
                </p>
              ) : null}
            </div>
            <div className="adm-field">
              <label className="adm-label" htmlFor={pixKeyId}>
                Chave Pix
              </label>
              <input
                id={pixKeyId}
                {...marca(props.pixStatus, 'chave')}
                className="adm-input adm-input--mono"
                value={props.pix.key}
                disabled={soDoDono}
                maxLength={140}
                onChange={(e) => props.onPixChange({ key: e.target.value })}
              />
              <ErroDoCampo status={props.pixStatus} campo="chave" />
            </div>
            <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
              <label className="adm-label" htmlFor={pixMerchantId}>
                Nome do recebedor
              </label>
              <input
                id={pixMerchantId}
                className="adm-input"
                value={props.pix.merchantName}
                disabled={soDoDono}
                maxLength={140}
                onChange={(e) => props.onPixChange({ merchantName: e.target.value })}
              />
            </div>
            <fieldset className="adm-field pix-suggestions" style={{ gridColumn: '1 / -1' }}>
              <legend className="adm-label">Sugestões de valor (opcional, até 3)</legend>
              <p className="adm-help">Viram atalhos na hora de gerar o QR Code.</p>
              <div className="pix-suggestions__row">
                {[0, 1, 2].map((i) => (
                  <input
                    key={i}
                    className="adm-input adm-input--mono"
                    aria-label={`Sugestão de valor ${i + 1}`}
                    inputMode="decimal"
                    {...marca(props.pixStatus, `sugestao-${i}`)}
                    placeholder="10,00"
                    maxLength={10}
                    value={props.pix.suggestedAmounts[i] ?? ''}
                    onChange={(e) => {
                      const next = [...props.pix.suggestedAmounts];
                      next[i] = e.target.value;
                      props.onPixChange({ suggestedAmounts: next });
                    }}
                  />
                ))}
              </div>
              {[0, 1, 2].map((i) => <ErroDoCampo key={i} status={props.pixStatus} campo={`sugestao-${i}`} />)}
            </fieldset>
          </div>
      </Recurso>
      <Recurso
        {...abre('redes')}
        icone="redes"
        titulo="Redes sociais"
        resumo="Instagram, TikTok e outras, em ícones."
        status={props.socialStatus}
        onRetry={props.onRetrySocial}
      >

        <div className="adm-panel" ref={redesRef}>
          {props.social.map((s, i) => (
            <div className="social-row" key={i}>
              <select
                className="adm-select"
                aria-label="Rede social"
                value={s.platform}
                onChange={(e) => updateSocial(i, { platform: e.target.value })}
              >
                {Object.entries(REDES).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </select>
              <input
                className="adm-input"
                aria-label="Endereço da rede social"
                placeholder={s.platform === 'whatsapp' ? '(11) 99999-0000' : s.platform === 'site' ? 'seusite.com.br' : '@sualoja'}
                value={s.url}
                onChange={(e) => updateSocial(i, { url: e.target.value, platform: redeDoLink(e.target.value) ?? s.platform })}
                {...marca(props.socialStatus, `rede-${i}`)}
              />
              <button
                type="button"
                className="adm-btn adm-btn--icon"
                aria-label={`Remover ${REDES[s.platform] ?? 'rede social'}`}
                onClick={() => removeSocial(i)}
              >
                ✕
              </button>
              <ErroDoCampo status={props.socialStatus} campo={`rede-${i}`} />
            </div>
          ))}
          {props.social.length === 0 ? <p className="adm-help">Nenhuma rede adicionada ainda.</p> : null}
          <button type="button" className="adm-btn adm-btn--secondary adm-btn--sm" onClick={addSocial}>
            Adicionar rede social
          </button>
        </div>
      </Recurso>
      <Recurso
        {...abre('google')}
        icone="estrela"
        titulo="Avaliações do Google"
        resumo="Sua nota e um convite para avaliar."
        status={props.googleStatus}
        onRetry={props.onRetryGoogle}
        ligado={props.google.enabled}
        rotulo='Mostrar nota do Google'
        onLigar={(enabled) => props.onGoogleChange({ enabled })}
      >
          <div className="section-grid section-grid--2">
            <div className="adm-field">
              <label className="adm-label" htmlFor={googleRatingId}>Sua nota (0 a 5)</label>
              <input
                id={googleRatingId}
                {...marca(props.googleStatus, 'nota')}
                className="adm-input"
                type="number"
                min={0}
                max={5}
                step={0.1}
                inputMode="decimal"
                placeholder="4,8"
                value={googleRatingDraft ?? props.google.rating}
                onChange={(e) => setGoogleRatingDraft(e.target.value)}
                onBlur={() => {
                  if (googleRatingDraft !== null) {
                    props.onGoogleChange({ rating: googleRatingDraft });
                    setGoogleRatingDraft(null);
                  }
                }}
              />
              <ErroDoCampo status={props.googleStatus} campo="nota" />
            </div>
            <div className="adm-field">
              <label className="adm-label" htmlFor={googleUrlId}>Link de avaliação</label>
              <input
                id={googleUrlId}
                className="adm-input adm-input--mono"
                type="text"
                inputMode="url"
                {...marca(props.googleStatus, 'link')}
                placeholder="https://g.page/r/…/review"
                maxLength={2048}
                value={props.google.reviewUrl}
                onChange={(e) => props.onGoogleChange({ reviewUrl: e.target.value })}
              />
              <ErroDoCampo status={props.googleStatus} campo="link" />
            </div>
          </div>
        <p className="adm-help">O link de avaliação fica no seu Perfil da Empresa no Google.</p>
      </Recurso>
      <Recurso
        {...abre('novidades')}
        icone="sino"
        titulo="Lista de novidades"
        resumo="O cliente deixa nome e WhatsApp ou e-mail. Você vê tudo em Contatos."
        status={props.contactCaptureStatus}
        onRetry={props.onRetryContactCapture}
        ligado={props.contactCapture.enabled}
        rotulo='Mostrar bloco "Receba novidades" na página'
        onLigar={(enabled) => props.onContactCaptureChange({ enabled })}
      />
      <Recurso
        {...abre('ferias')}
        icone="ferias"
        titulo="Modo férias"
        resumo="Um recado no alto da página. Os links continuam funcionando."
        status={props.pauseStatus}
        onRetry={props.onRetryPause}
        ligado={props.pause.enabled}
        rotulo='Página em pausa'
        onLigar={(enabled) => props.onPauseChange({ enabled })}
      >
          <div className="section-grid section-grid--2">
            <div className="adm-field">
              <label className="adm-label" htmlFor={pauseMessageId}>Mensagem do aviso</label>
              <input
                id={pauseMessageId}
                className="adm-input"
                placeholder="Voltamos dia 20"
                maxLength={200}
                value={props.pause.message}
                onChange={(e) => props.onPauseChange({ message: e.target.value })}
              />
            </div>
            <div className="adm-field">
              <label className="adm-label" htmlFor={pauseUntilId}>Volta em (opcional)</label>
              <input
                id={pauseUntilId}
                className="adm-input"
                type="date"
                value={props.pause.until}
                onChange={(e) => props.onPauseChange({ until: e.target.value })}
              />
              <p className="adm-help">Depois dessa data o aviso some sozinho.</p>
            </div>
          </div>
      </Recurso>
    </div>
  );
}

const REDES: Record<string, string> = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X (Twitter)',
  site: 'Site',
};

const erroEm = (status: SaveStatus, campo: string) => (typeof status === 'object' && status.campo === campo ? status.motivo : null);

/** Marca o campo que impede o salvamento. A mensagem vai embaixo dele, em ErroDoCampo. */
const marca = (status: SaveStatus, campo: string) =>
  erroEm(status, campo) ? { 'aria-invalid': true, 'aria-describedby': `erro-${campo}` } : {};

function ErroDoCampo({ status, campo }: { status: SaveStatus; campo: string }) {
  const erro = erroEm(status, campo);
  return erro ? <p className="adm-error-text" id={`erro-${campo}`}>{erro}</p> : null;
}

const semana = (dias: number[]): HourEntry[] => dias.map((dayOfWeek) => ({ dayOfWeek, opensAt: '08:00', closesAt: '18:00' }));

interface RecursoProps {
  id: string;
  aberto: boolean;
  onAbrir: (aberto: boolean) => void;
  icone: NomeIcone;
  titulo: string;
  resumo: string;
  status: SaveStatus;
  onRetry: () => void;
  ligado?: boolean;
  /** Nome acessível do interruptor. */
  rotulo?: string;
  onLigar?: (ligado: boolean) => void;
  /** Consequência que a pessoa precisa saber, mesmo com o cartão fechado. */
  aviso?: string;
  children?: ReactNode;
}

/** Uma linha por recurso: o que faz, se está ligado, e os campos quando aberta. Ligar já abre. */
function Recurso({ id, aberto, onAbrir, icone, titulo, resumo, status, onRetry, ligado, rotulo, onLigar, aviso, children }: RecursoProps) {
  const cabeca = (
    <>
      <span className="recurso__icone">
        <Icone nome={icone} size={22} />
      </span>
      <span className="recurso__texto">
        <strong>{titulo}</strong>
        <span>{resumo}</span>
      </span>
      {children ? <Icone nome="seta" /> : null}
    </>
  );
  return (
    <section className={`adm-card recurso${aberto ? ' is-aberto' : ''}${ligado ? ' is-ligado' : ''}`} id={`recurso-${id}`} aria-label={titulo}>
      <div className="recurso__linha">
        {children ? (
          <button type="button" className="recurso__abrir" aria-expanded={aberto} onClick={() => onAbrir(!aberto)}>
            {cabeca}
          </button>
        ) : (
          <div className="recurso__abrir">{cabeca}</div>
        )}
        {onLigar ? (
          <label className="adm-toggle">
            <input
              type="checkbox"
              aria-label={rotulo}
              checked={!!ligado}
              onChange={(e) => {
                onLigar(e.target.checked);
                if (e.target.checked && children) onAbrir(true);
              }}
            />
          </label>
        ) : null}
      </div>
      <SaveIndicator status={status} onRetry={onRetry} />
      {aviso ? <p className="aviso-plano recurso__aviso" role="status">{aviso}</p> : null}
      {children && aberto ? <div className="recurso__corpo">{children}</div> : null}
    </section>
  );
}
