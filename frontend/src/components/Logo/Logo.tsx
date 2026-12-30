import './Logo.css';

const HASTE = 'M 0 24 H 44 V 200 H 0 Z';
const FOLHA = 'M 54 114 V 69 A 45 45 0 0 1 99 24 H 144 V 69 A 45 45 0 0 1 99 114 Z';
const AMO =
  'M 245 24 H 335 V 200 H 245 A 88 88 0 0 1 245 24 Z M 247 61 A 46 51 0 1 0 247 163 A 44 51 0 0 0 291 112 A 44 51 0 0 0 247 61 Z M 360 24 H 435 A 68 75 0 0 1 488 52 A 68 75 0 0 1 541 24 A 75 75 0 0 1 616 99 V 200 H 572 V 101 A 31 40 0 0 0 510 101 V 200 H 466 V 101 A 31 40 0 0 0 404 101 V 200 H 360 Z M 723 22 A 90 90 0 1 0 723 202 A 90 90 0 1 0 723 22 Z M 723 61 A 46 51 0 1 1 723 163 A 46 51 0 1 1 723 61 Z';

/** O símbolo: o "r" da palavra, uma haste com uma folha. A haste herda a cor do texto. */
export function LogoMark({ className = 'logo__marca' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 22 144 180" aria-hidden="true" fill="currentColor">
      <path d={HASTE} />
      <path className="logo__folha" d={FOLHA} />
    </svg>
  );
}

/** A palavra inteira em curvas, com o símbolo como primeira letra. Não depende de fonte carregada. */
export function Logo() {
  return (
    <span className="logo">
      <svg className="logo__palavra" viewBox="0 22 813 180" aria-hidden="true" fill="currentColor">
        <path d={HASTE} />
        <path className="logo__folha" d={FOLHA} />
        <path fillRule="evenodd" d={AMO} />
      </svg>
      <span className="sr-only">Ramo</span>
    </span>
  );
}
