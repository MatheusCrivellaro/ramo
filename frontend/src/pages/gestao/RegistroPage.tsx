import { Historico } from '../../components/gestao/Historico';

/** Registro do que a equipe fez. */
export function RegistroPage() {
  return (
    <div className="adm-panel gestao-tela">
      <div>
        <h1 className="adm-screen-title">Registro</h1>
        <p className="adm-section-help">Tudo o que a equipe abriu ou mudou nas contas, guardado por 12 meses.</p>
      </div>
      <section className="adm-card"><Historico /></section>
    </div>
  );
}
