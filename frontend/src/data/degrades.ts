export interface GradientePronto {
  id: string;
  nome: string;
  css: string;
  /** Primeira parada — usada como --color-bg de fallback. */
  base: string;
  /** Tinta legível pré-verificada AA contra as duas paradas. */
  tinta: 'clara' | 'escura';
}

export const DEGRADES_PRONTOS: GradientePronto[] = [
  { id: 'ipe-ao-sol', nome: 'Ipê ao sol', css: 'linear-gradient(165deg, #ffe9a7, #e2557b)', base: '#ffe9a7', tinta: 'escura' },
  { id: 'mata-funda', nome: 'Mata funda', css: 'linear-gradient(180deg, #14281e, #3e6b4f)', base: '#14281e', tinta: 'clara' },
  { id: 'madrugada', nome: 'Madrugada', css: 'linear-gradient(160deg, #0f1b33, #4a3b78)', base: '#0f1b33', tinta: 'clara' },
  { id: 'cerrado', nome: 'Cerrado', css: 'linear-gradient(150deg, #e8734a, #f3c862)', base: '#e8734a', tinta: 'escura' },
  { id: 'praia', nome: 'Praia', css: 'linear-gradient(175deg, #a7d8d0, #f5efd9)', base: '#a7d8d0', tinta: 'escura' },
  { id: 'orquidea', nome: 'Orquídea', css: 'linear-gradient(140deg, #5b2a86, #d64570)', base: '#5b2a86', tinta: 'clara' },
  { id: 'ceu-limpo', nome: 'Céu limpo', css: 'linear-gradient(180deg, #7fc8f8, #f9f7f3)', base: '#7fc8f8', tinta: 'escura' },
  { id: 'brasa', nome: 'Brasa', css: 'linear-gradient(160deg, #1c0f0f, #8c2f39)', base: '#1c0f0f', tinta: 'clara' },
];
