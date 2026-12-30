import { useId, useState } from 'react';
import type { CSSProperties, HTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { useContaAberta, usePainelApi, usePlano } from '../../../admin/PainelContext';
import { ApiError } from '../../../types/admin';
import type { LinkResponse } from '../../../types/admin';
import type { LinkAppearance } from '../../../types/page';
import { Falta, useAutosave } from '../../../hooks/useAutosave';
import { SaveIndicator } from '../SaveIndicator/SaveIndicator';
import { ChipGroup } from '../ChipGroup/ChipGroup';
import { ImageField } from '../ImageField/ImageField';
import { buildWaMeUrl, lerWaMe, WHATS_SEM_NUMERO } from '../../../utils/waMe';
import { centsToBRLInput, formatBRL, parseBRLToCents } from '../../../utils/money';
import { detectEmbed } from '../../../utils/embed';
import { lerLugar } from '../../../utils/lugar';
import { completarUrl, pareceSite } from '../../../utils/enderecos';
import { EditarWhats } from './EditarWhats';
import { EscolherLugar } from '../EscolherLugar/EscolherLugar';
import { Icone } from '../Icone';
import type { NomeIcone } from '../Icone';
import './sections.css';

const ehBotaoDeWhats = (url: string | null) => url === WHATS_SEM_NUMERO || lerWaMe(url) !== null;

function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const APPEARANCES: { value: LinkAppearance; label: string; hint: string }[] = [
  { value: 'padrao', label: 'Padrão', hint: 'cartão simples, sem imagem' },
  { value: 'miniatura', label: 'Miniatura', hint: 'imagem pequena ao lado do título' },
  { value: 'post', label: 'Post', hint: 'imagem larga acima do título' },
  { value: 'destaque', label: 'Destaque', hint: 'imagem de fundo com texto por cima' },
];

/** O que identifica o item na linha fechada. */
function resumo(link: LinkResponse): { icone: NomeIcone; texto: string } {
  if (link.kind === 'texto') return { icone: 'recado', texto: link.body?.trim() || 'Recado vazio' };
  if (link.kind === 'produto') return { icone: 'produto', texto: link.priceCents != null ? formatBRL(link.priceCents) : 'Sem preço' };
  const url = link.url ?? '';
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(url)) return { icone: 'whatsapp', texto: 'WhatsApp' };
  if (/^https?:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.)/i.test(url)) return { icone: 'lugar', texto: lerLugar(url)?.texto || 'Mapa' };
  return { icone: 'link', texto: url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') || 'Sem endereço' };
}

interface LinkEditorCardProps {
  /** Fechado, o item é uma linha: foto, nome e chave. */
  aberto?: boolean;
  onAlternar?: () => void;
  /** Eventos da alça de arrastar. Sem eles a alça não aparece. */
  alca?: HTMLAttributes<HTMLButtonElement>;
  naMao?: boolean;
  estilo?: CSSProperties;
  link: LinkResponse;
  clicks7d?: number;
  defaultWhatsPhone?: string;
  /** Telefone que recebe pedidos: o do cartão de contato, se ele estiver ligado. */
  orderPhone?: string;
  groupOptions: { id: string; label: string }[];
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onChangeLocal: (patch: Partial<LinkResponse>) => void;
  onSaved: (updated: LinkResponse) => void;
  onMoveGroup: (newGroupId: string) => void;
  onDelete: () => void;
}

/** Um item da página: uma linha que abre para editar. Continua montado quando fechado, por causa do autosave. */
export function LinkEditorCard({
  aberto = true,
  onAlternar,
  alca,
  naMao = false,
  estilo,
  link,
  clicks7d,
  defaultWhatsPhone,
  orderPhone,
  groupOptions,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onChangeLocal,
  onSaved,
  onMoveGroup,
  onDelete,
}: LinkEditorCardProps) {
  const api = usePainelApi();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [shared, setShared] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waText, setWaText] = useState('');
  const [waErro, setWaErro] = useState<string | null>(null);
  const conta = useContaAberta();
  const gratis = usePlano() === 'GRATIS';
  // Quem já tinha data ao abrir continua podendo mudar ou tirar, em qualquer plano.
  const [tinhaData] = useState(link.publishAt !== null || link.expireAt !== null);
  const podeAgendar = !gratis || tinhaData;
  const [lockFormOpen, setLockFormOpen] = useState(false);
  const [lockCodeInput, setLockCodeInput] = useState('');
  const [lockHintInput, setLockHintInput] = useState(link.lockHint ?? '');
  const [lockErro, setLockErro] = useState<string | null>(null);
  const [lockSaving, setLockSaving] = useState(false);
  const [confirmingUnlockRemove, setConfirmingUnlockRemove] = useState(false);
  const titleId = useId();
  const urlId = useId();
  const publishAtId = useId();
  const expireAtId = useId();
  const moveGroupId = useId();
  const lockCodeId = useId();
  const lockHintId = useId();

  // Decidido ao abrir o cartão: a cada tecla, um wa.me digitado pela metade já pareceria um telefone fixo.
  const [ehWhats, setEhWhats] = useState(() => ehBotaoDeWhats(link.url));
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto);
    setEhWhats(ehBotaoDeWhats(link.url));
  }

  const isTexto = link.kind === 'texto';
  const isProduto = link.kind === 'produto';
  const [precoInput, setPrecoInput] = useState(centsToBRLInput(link.priceCents));
  const [precoErro, setPrecoErro] = useState(false);

  const slice = {
    title: link.title,
    url: link.url ?? '',
    emoji: link.emoji ?? '',
    badge: link.badge ?? '',
    highlighted: link.highlighted,
    highlightOnlyWhenOpen: link.highlightOnlyWhenOpen,
    publishAt: link.publishAt ?? '',
    expireAt: link.expireAt ?? '',
    imageUrl: link.imageUrl ?? '',
    appearance: link.appearance ?? 'padrao',
    enabled: link.enabled,
    body: link.body ?? '',
    priceCents: link.priceCents,
    embedEnabled: link.embedEnabled,
  };

  const { status, retry } = useAutosave(slice, async (v) => {
    if (isTexto && v.body.trim() === '') {
      // Backend rejeita body em branco para bloco de texto (400) — não tenta
      // salvar; o indicador de erro explica e "Tentar de novo" reavalia.
      throw new Falta('Escreva o recado.');
    }
    if (!isTexto && v.title.trim() === '') throw new Falta(isProduto ? 'Dê um nome ao produto.' : 'Escreva o título.');
    const url = completarUrl(v.url);
    if (link.kind === 'link' && url === WHATS_SEM_NUMERO) throw new Falta('Confira o DDD e o número do WhatsApp.');
    if (link.kind === 'link' && /^https?:/i.test(url) && !pareceSite(url)) throw new Falta('Confira o endereço. Exemplo: https://seusite.com.br');
    const updated = await api.updateLink(link.id, {
      title: v.title,
      // Vazio apaga; nulo, para a API, é "não mexa".
      emoji: v.emoji,
      badge: v.badge,
      highlighted: v.highlighted,
      highlightOnlyWhenOpen: v.highlightOnlyWhenOpen,
      publishAt: v.publishAt || null,
      expireAt: v.expireAt || null,
      enabled: v.enabled,
      ...(isTexto
        ? { body: v.body }
        : isProduto
          ? { priceCents: v.priceCents ?? undefined, imageUrl: v.imageUrl.trim() }
          : { url, imageUrl: v.imageUrl.trim(), appearance: v.appearance, embedEnabled: v.embedEnabled }),
    });
    // Só o que o servidor calcula. O resto é o que está na tela, que a pessoa pode ter mudado de novo.
    onChangeLocal({ healthStatus: updated.healthStatus, lastCheckedAt: updated.lastCheckedAt });
  }, { chave: `item:${link.id}` });

  async function share() {
    const url = link.url ?? '';
    if (navigator.share) {
      try {
        await navigator.share({ title: link.title, url });
        return;
      } catch {
        /* usuário cancelou — cai para copiar */
      }
    }
    await navigator.clipboard.writeText(url);
    setShared(true);
    window.setTimeout(() => setShared(false), 2000);
  }

  // Lock é ação imediata via api.updateLink (como create/delete), NÃO autosave —
  // o código é write-only e não pode entrar no slice de autosave.
  async function saveLock() {
    const code = lockCodeInput.trim();
    if (code.length < 3 || code.length > 32) {
      setLockErro('O código deve ter entre 3 e 32 caracteres.');
      return;
    }
    setLockSaving(true);
    setLockErro(null);
    try {
      const updated = await api.updateLink(link.id, { lockCode: code, lockHint: lockHintInput.trim() });
      onSaved(updated);
      setLockFormOpen(false);
      setLockCodeInput('');
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 402)) setLockErro('Não deu para salvar o código. Tente de novo.');
    } finally {
      setLockSaving(false);
    }
  }

  async function removeLock() {
    setLockSaving(true);
    try {
      const updated = await api.updateLink(link.id, { lockCode: '' });
      onSaved(updated);
      setConfirmingUnlockRemove(false);
    } catch {
      setLockErro('Não deu para remover o código. Tente de novo.');
    } finally {
      setLockSaving(false);
    }
  }

  const imageUrlValue = link.imageUrl ?? '';
  const hasImage = imageUrlValue.trim() !== '';

  const { icone, texto } = resumo(link);

  return (
    <div
      className={`link-editor-card${link.enabled ? '' : ' link-editor-card--off'}${aberto ? ' is-aberto' : ''}${naMao ? ' is-na-mao' : ''}`}
      style={estilo}
      data-ordem=""
      id={`item-${link.id}`}
    >
      <div className="link-editor-card__linha">
        {alca ? (
          <button
            type="button"
            className="link-editor-card__alca"
            aria-label={`Ordem de "${link.title}": arraste ou use as setas do teclado`}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' && !isFirst) onMoveUp();
              else if (e.key === 'ArrowDown' && !isLast) onMoveDown();
              else return;
              e.preventDefault();
            }}
            {...alca}
          >
            <Icone nome="arrastar" size={18} />
          </button>
        ) : null}
        <button type="button" className="link-editor-card__abrir" aria-expanded={aberto} aria-label={`Editar "${link.title}"`} onClick={onAlternar}>
          <span className="link-editor-card__selo">
            {hasImage ? <img src={imageUrlValue} alt="" loading="lazy" /> : link.emoji ? link.emoji : <Icone nome={icone} size={20} />}
          </span>
          <span className="link-editor-card__nome">
            <strong>{link.title || 'Sem título'}</strong>
            <span className="link-editor-card__sub">
              <span>{texto}</span>
              {link.highlighted ? <em>Destaque</em> : null}
              {link.locked ? <em>Com código</em> : null}
            </span>
          </span>
        </button>
        {typeof clicks7d === 'number' ? (
          <span className="link-editor-card__clicks">{`${clicks7d === 1 ? '1 clique' : `${clicks7d} cliques`} · 7 dias`}</span>
        ) : null}
        <button
          type="button"
          role="switch"
          aria-checked={link.enabled}
          aria-label={`Ativo: "${link.title}"`}
          className={`adm-switch ${link.enabled ? 'adm-switch--on' : ''}`}
          onClick={() => onChangeLocal({ enabled: !link.enabled })}
        >
          <span className="adm-switch__thumb" />
        </button>
      </div>

      <SaveIndicator status={status} onRetry={retry} />

      {aberto ? (
        <div className="link-editor-card__main">
          <div>
            <label className="adm-label" htmlFor={titleId}>
              {isProduto ? 'Nome do produto' : 'Título'}
            </label>
            <div className="link-editor-card__title-row">
              <input
                id={titleId}
                className="adm-input"
                value={link.title}
                maxLength={120}
                onChange={(e) => onChangeLocal({ title: e.target.value })}
              />
              <input
                className="adm-input"
                aria-label="Emoji"
                value={link.emoji ?? ''}
                maxLength={16}
                placeholder="Emoji"
                onChange={(e) => onChangeLocal({ emoji: e.target.value })}
              />
            </div>
          </div>
          {isTexto ? (
            <>
              <textarea
                className="adm-input"
                aria-label={`Texto do bloco "${link.title}"`}
                maxLength={500}
                rows={3}
                value={link.body ?? ''}
                onChange={(e) => onChangeLocal({ body: e.target.value })}
              />
              {(link.body ?? '').trim() === '' ? (
                <p className="adm-error-text">O texto do bloco é obrigatório.</p>
              ) : null}
            </>
          ) : isProduto ? (
            <div className="adm-field">
              <label className="adm-label" htmlFor={`price-${link.id}`}>Preço (R$)</label>
              <input
                id={`price-${link.id}`}
                className="adm-input adm-input--mono"
                inputMode="decimal"
                placeholder="18,00"
                maxLength={10}
                value={precoInput}
                onChange={(e) => setPrecoInput(e.target.value)}
                onBlur={() => {
                  const cents = parseBRLToCents(precoInput);
                  if (cents === null) {
                    setPrecoErro(true);
                    return;
                  }
                  setPrecoErro(false);
                  setPrecoInput(centsToBRLInput(cents));
                  onChangeLocal({ priceCents: cents });
                }}
              />
              {precoErro ? <p className="adm-error-text">Preço inválido. Use números como 18,00.</p> : null}
              {orderPhone ? (
                <p className="adm-help">Os pedidos chegam no {orderPhone}.</p>
              ) : (
                <p className="contrast-warning">Falta o WhatsApp que recebe os pedidos. Ele fica em Recursos, no Cartão de contato.</p>
              )}
              <ImageField label="Foto do produto" value={imageUrlValue} onChange={(imageUrl) => onChangeLocal({ imageUrl })} />
            </div>
          ) : (
            <>
              {lerLugar(link.url) ? <EscolherLugar url={link.url!} onEscolher={(url) => onChangeLocal({ url })} /> : ehWhats ? <EditarWhats url={link.url!} onMudar={(url) => onChangeLocal({ url })} /> : (
              <>
              <div>
                <label className="adm-label" htmlFor={urlId}>
                  Endereço
                </label>
                <input
                  id={urlId}
                  className="adm-input adm-input--mono"
                  value={link.url ?? ''}
                  placeholder="https://…"
                  onChange={(e) => onChangeLocal({ url: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="adm-btn adm-btn--ghost adm-btn--sm"
                onClick={() => {
                  setWaOpen((v) => {
                    const next = !v;
                    if (next && waPhone === '') setWaPhone(defaultWhatsPhone ?? '');
                    return next;
                  });
                  setWaErro(null);
                }}
              >
                Gerar link do WhatsApp
              </button>
              {waOpen ? (
                <div className="wa-builder">
                  <div className="adm-field">
                    <label className="adm-label" htmlFor={`wa-phone-${link.id}`}>
                      Telefone (com DDD)
                    </label>
                    <input
                      id={`wa-phone-${link.id}`}
                      className="adm-input adm-input--mono"
                      placeholder="(11) 99999-0000"
                      maxLength={20}
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                    />
                  </div>
                  <div className="adm-field">
                    <label className="adm-label" htmlFor={`wa-text-${link.id}`}>
                      Mensagem pronta (opcional)
                    </label>
                    <textarea
                      id={`wa-text-${link.id}`}
                      className="adm-textarea"
                      rows={2}
                      maxLength={300}
                      placeholder="Olá! Vim pelo seu Ramo e quero agendar um horário."
                      value={waText}
                      onChange={(e) => setWaText(e.target.value)}
                    />
                  </div>
                  {waErro ? <p className="adm-error-text">{waErro}</p> : null}
                  <div className="wa-builder__actions">
                    <button
                      type="button"
                      className="adm-btn adm-btn--primary adm-btn--sm"
                      onClick={() => {
                        const url = buildWaMeUrl(waPhone, waText);
                        if (!url) {
                          setWaErro('Confira o DDD e o número — ex.: (11) 99999-0000.');
                          return;
                        }
                        onChangeLocal({ url });
                        setWaOpen(false);
                        setWaErro(null);
                      }}
                    >
                      Usar este link
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--secondary adm-btn--sm"
                      onClick={() => setWaOpen(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}
              </>
              )}
              {(() => {
                const embed = detectEmbed(link.url);
                if (!embed) return null;
                return (
                  <div className="adm-field">
                    <label className="adm-toggle">
                      <input
                        type="checkbox"
                        checked={link.embedEnabled}
                        onChange={(e) => onChangeLocal({ embedEnabled: e.target.checked })}
                      />
                      <span>{embed.type === 'youtube' ? 'Mostrar como player na página' : 'Mostrar como mapa na página'}</span>
                    </label>
                    <p className="adm-help">
                      O {embed.type === 'youtube' ? 'vídeo' : 'mapa'} só carrega depois do toque do visitante — a página continua leve.
                    </p>
                  </div>
                );
              })()}
            </>
          )}
          <div className="link-editor-card__meta-row">
            <label className="adm-toggle">
              <input
                type="checkbox"
                checked={link.highlighted}
                onChange={(e) => onChangeLocal({ highlighted: e.target.checked })}
              />
              <span>Destaque</span>
            </label>
            {link.highlighted ? (
              <label className="adm-toggle">
                <input
                  type="checkbox"
                  checked={link.highlightOnlyWhenOpen}
                  onChange={(e) => onChangeLocal({ highlightOnlyWhenOpen: e.target.checked })}
                />
                <span>Só quando aberto</span>
              </label>
            ) : null}
            <input
              className="adm-input"
              aria-label="Selo (opcional)"
              placeholder="Selo: Novo"
              value={link.badge ?? ''}
              maxLength={24}
              style={{ maxWidth: 140 }}
              onChange={(e) => onChangeLocal({ badge: e.target.value })}
            />
          </div>

          <button
            type="button"
            className="adm-btn adm-btn--ghost adm-btn--sm"
            onClick={() => setAdvancedOpen((o) => !o)}
            aria-expanded={advancedOpen}
          >
            {advancedOpen ? 'Ocultar opções' : 'Mais opções'}
          </button>

          {advancedOpen ? (
            <div className="link-editor-card__advanced">
              {podeAgendar ? (
                <div className="field-row">
                  <div className="adm-field">
                    <label className="adm-label" htmlFor={publishAtId}>
                      Publicar em
                    </label>
                    <input
                      id={publishAtId}
                      className="adm-input"
                      type="datetime-local"
                      value={isoToLocalInput(link.publishAt)}
                      onChange={(e) => onChangeLocal({ publishAt: localInputToIso(e.target.value) })}
                    />
                    <p className="adm-help">Deixe em branco para sempre visível.</p>
                  </div>
                  <div className="adm-field">
                    <label className="adm-label" htmlFor={expireAtId}>
                      Expirar em
                    </label>
                    <input
                      id={expireAtId}
                      className="adm-input"
                      type="datetime-local"
                      value={isoToLocalInput(link.expireAt)}
                      onChange={(e) => onChangeLocal({ expireAt: localInputToIso(e.target.value) })}
                    />
                    <p className="adm-help">Deixe em branco para nunca expirar.</p>
                  </div>
                </div>
              ) : (
                <div className="adm-field">
                  <span className="adm-label">Dia para entrar e sair do ar</span>
                  <p className="adm-help">
                    Escolha as datas, e o Ramo mostra e esconde sozinho. No Pro.{' '}
                    {conta ? <Link to={`/admin/contas/${conta.id}#plano`}>Ceder plano</Link> : <Link to="/painel/plano?assinar=PRO&ciclo=MENSAL">Ver o Pro</Link>}
                  </p>
                </div>
              )}
              {isTexto || isProduto ? null : (
                <ImageField label="Imagem do link" value={imageUrlValue} onChange={(imageUrl) => onChangeLocal({ imageUrl })} />
              )}
              {!isTexto && !isProduto ? (
                <div className="adm-field">
                  <span className="adm-label">Apresentação</span>
                  <ChipGroup
                    ariaLabel="Apresentação do link"
                    options={APPEARANCES.map((a) => ({
                      value: a.value,
                      label: a.label,
                      hint: a.hint,
                      disabled: !hasImage && a.value !== 'padrao',
                    }))}
                    selected={link.appearance ?? 'padrao'}
                    onSelect={(v) => onChangeLocal({ appearance: v })}
                  />
                  {!hasImage ? (
                    <p className="adm-help">Adicione uma imagem para escolher a apresentação.</p>
                  ) : null}
                </div>
              ) : null}
              <div className="adm-field">
                <label className="adm-label" htmlFor={moveGroupId}>
                  Mover para a seção
                </label>
                <select
                  id={moveGroupId}
                  className="adm-select"
                  value={link.groupId}
                  onChange={(e) => onMoveGroup(e.target.value)}
                >
                  {groupOptions.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              {!isTexto && !isProduto ? (
                <div className="adm-field">
                  <span className="adm-label">Proteção leve (código)</span>
                  <p className="adm-help">
                    Só abre com o código. Quem já tiver o endereço de destino continua entrando. No Pro.
                  </p>
                  {link.locked && !lockFormOpen ? (
                    <div className="link-editor-card__lock-status">
                      <span>Protegido por código{link.lockHint ? `. Dica: "${link.lockHint}"` : ''}</span>
                      <button
                        type="button"
                        className="adm-btn adm-btn--ghost adm-btn--sm"
                        onClick={() => {
                          setLockFormOpen(true);
                          setLockHintInput(link.lockHint ?? '');
                        }}
                      >
                        Trocar código
                      </button>
                      {confirmingUnlockRemove ? (
                        <span className="link-editor-card__delete-confirm">
                          <span>Remover?</span>
                          <button
                            type="button"
                            className="adm-btn adm-btn--danger adm-btn--sm"
                            disabled={lockSaving}
                            onClick={removeLock}
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn--secondary adm-btn--sm"
                            onClick={() => setConfirmingUnlockRemove(false)}
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="adm-btn adm-btn--ghost adm-btn--sm"
                          onClick={() => setConfirmingUnlockRemove(true)}
                        >
                          Remover código
                        </button>
                      )}
                      {lockErro ? <p className="adm-error-text">{lockErro}</p> : null}
                    </div>
                  ) : lockFormOpen ? (
                    <div className="link-editor-card__lock-form">
                      <div className="adm-field">
                        <label className="adm-label" htmlFor={lockCodeId}>
                          Código (3–32 caracteres)
                        </label>
                        <input
                          id={lockCodeId}
                          className="adm-input adm-input--mono"
                          maxLength={32}
                          autoComplete="off"
                          value={lockCodeInput}
                          onChange={(e) => {
                            setLockCodeInput(e.target.value);
                            setLockErro(null);
                          }}
                        />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label" htmlFor={lockHintId}>
                          Dica (opcional)
                        </label>
                        <input
                          id={lockHintId}
                          className="adm-input"
                          maxLength={80}
                          placeholder="ex.: o código está no cupom"
                          value={lockHintInput}
                          onChange={(e) => setLockHintInput(e.target.value)}
                        />
                      </div>
                      {lockErro ? <p className="adm-error-text">{lockErro}</p> : null}
                      <div className="wa-builder__actions">
                        <button
                          type="button"
                          className="adm-btn adm-btn--primary adm-btn--sm"
                          disabled={lockSaving}
                          onClick={saveLock}
                        >
                          Salvar código
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn--secondary adm-btn--sm"
                          onClick={() => {
                            setLockFormOpen(false);
                            setLockErro(null);
                            setLockCodeInput('');
                          }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="adm-btn adm-btn--ghost adm-btn--sm"
                      onClick={() => setLockFormOpen(true)}
                    >
                      Proteger com código
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
          <div className="link-editor-card__actions">
            {isFirst && isLast ? null : (
              <>
                <button type="button" className="adm-btn adm-btn--icon adm-btn--sm" aria-label={`Mover "${link.title}" para cima`} disabled={isFirst} onClick={onMoveUp}>
                  ↑
                </button>
                <button type="button" className="adm-btn adm-btn--icon adm-btn--sm" aria-label={`Mover "${link.title}" para baixo`} disabled={isLast} onClick={onMoveDown}>
                  ↓
                </button>
              </>
            )}
          {isTexto || isProduto ? null : (
            <button
              type="button"
              className="adm-btn adm-btn--icon adm-btn--sm"
              aria-label={`Compartilhar "${link.title}"`}
              onClick={share}
            >
              {shared ? '✓' : '↗'}
            </button>
          )}
          {confirmingDelete ? (
            <span className="link-editor-card__delete-confirm">
              <span>Excluir?</span>
              <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={onDelete}>
                Confirmar
              </button>
              <button
                type="button"
                className="adm-btn adm-btn--secondary adm-btn--sm"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancelar
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="adm-btn adm-btn--icon adm-btn--sm"
              aria-label={`Excluir "${link.title}"`}
              onClick={() => setConfirmingDelete(true)}
            >
              <Icone nome="lixeira" size={18} />
            </button>
          )}
          </div>
        </div>
      ) : null}

    </div>
  );
}
