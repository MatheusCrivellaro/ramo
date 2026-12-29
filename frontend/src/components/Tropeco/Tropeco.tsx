import { Component } from 'react';
import type { ReactNode } from 'react';
import './Tropeco.css';

/** Um erro inesperado na tela mostra um recado com saída, em vez de uma página em branco. */
export class Tropeco extends Component<{ children: ReactNode }, { caiu: boolean }> {
  state = { caiu: false };

  static getDerivedStateFromError() {
    return { caiu: true };
  }

  render() {
    if (!this.state.caiu) return this.props.children;
    return (
      <main className="tropeco" role="alert">
        <h1>Esta tela não abriu direito</h1>
        <p>O que já estava salvo continua guardado. Abra de novo para continuar.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Abrir de novo
        </button>
      </main>
    );
  }
}
