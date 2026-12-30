import { useState } from 'react';
import { PERGUNTAS, Perguntas } from './Perguntas';

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TEMAS = [...new Set(PERGUNTAS.map((p) => p.tema))];

/** Ajuda: busca e perguntas por assunto. */
export function HelpPage() {
  const [busca, setBusca] = useState('');
  const termo = semAcento(busca.trim());
  const achadas = PERGUNTAS.filter(
    (p) => termo === '' || semAcento(p.q + (typeof p.a === 'string' ? p.a : '')).includes(termo),
  );

  return (
    <div className="mk-largura mk-pagina ajuda">
      <div className="ajuda__lado">
      <h1>Como podemos ajudar?</h1>
      <input
        className="mk-busca"
        type="search"
        aria-label="Buscar na ajuda"
        placeholder="Buscar: Pix, horário, cancelar"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />
      </div>
      <div className="ajuda__respostas">
      <div aria-live="polite">
        {achadas.length === 0 ? <p>Nada encontrado com "{busca.trim()}". Tente uma palavra só, ou escreva para a gente.</p> : null}
      </div>
      {achadas.length === 0 ? <Perguntas ids={['falar']} /> : null}
      {TEMAS.map((tema) => {
        const ids = achadas.filter((p) => p.tema === tema).map((p) => p.id);
        return ids.length ? (
          <section key={tema} className="mk-ajuda__tema">
            <h2>{tema}</h2>
            <Perguntas ids={ids} />
          </section>
        ) : null;
      })}
      </div>
    </div>
  );
}
