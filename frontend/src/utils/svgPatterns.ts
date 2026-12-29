/*
 * Padrões de fundo em SVG data-URI, com as cores do tema interpoladas.
 * Gerados em TS (e não em CSS) porque data-URIs não aceitam custom properties.
 */

import type { CoverEstampa } from '../types/page';

function svgUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Ruído de papel — neutro, funciona sobre qualquer cor base. */
export function papelPattern(): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='120' height='120' filter='url(#n)' opacity='0.06'/></svg>`,
  );
}

/** Folhas-amêndoa espalhadas (o shape do galho v5), tingidas pela tinta legível. */
export function folhasPattern(tinta: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><g fill='${tinta}' opacity='0.30'><path d='M20 22 Q28 10 36 22 Q28 34 20 22z' transform='rotate(28 28 22)'/><path d='M64 66 Q72 54 80 66 Q72 78 64 66z' transform='rotate(-40 72 66)'/><path d='M70 14 Q76 5 82 14 Q76 23 70 14z' transform='rotate(75 76 14)'/><path d='M14 72 Q20 63 26 72 Q20 81 14 72z' transform='rotate(-15 20 72)'/></g></svg>`,
  );
}

/** Caules finos curvos + flores-ponto no acento. */
export function raminhosPattern(tinta: string, acento: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='110' height='110'><g stroke='${tinta}' stroke-width='1.4' fill='none' opacity='0.20'><path d='M18 90 Q26 66 22 46 Q20 34 26 24'/><path d='M22 58 Q32 54 36 44'/><path d='M78 100 Q88 80 84 62'/></g><g fill='${acento}' opacity='0.35'><circle cx='26' cy='22' r='2.4'/><circle cx='37' cy='43' r='1.8'/><circle cx='84' cy='60' r='2.2'/></g></svg>`,
  );
}

/** Constelação de flores-ponto no acento. */
export function floresPattern(acento: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><g fill='${acento}' opacity='0.30'><circle cx='20' cy='24' r='3'/><circle cx='30' cy='18' r='1.8'/><circle cx='26' cy='30' r='1.4'/><circle cx='86' cy='78' r='3'/><circle cx='95' cy='72' r='1.7'/><circle cx='92' cy='86' r='1.4'/><circle cx='60' cy='45' r='1.6'/></g></svg>`,
  );
}

/** Azulejo português: quartos de círculo que fecham flores a cada quatro peças. */
export function azulejoPattern(tinta: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72'><g fill='none' stroke='${tinta}' stroke-width='1.5' opacity='0.17'><path d='M0 0h72v72H0z' stroke-width='1'/><circle cx='0' cy='0' r='24'/><circle cx='72' cy='0' r='24'/><circle cx='0' cy='72' r='24'/><circle cx='72' cy='72' r='24'/><path d='M36 14 58 36 36 58 14 36Z'/></g><g fill='${tinta}' opacity='0.13'><circle cx='36' cy='36' r='7'/><circle cx='0' cy='0' r='11'/><circle cx='72' cy='0' r='11'/><circle cx='0' cy='72' r='11'/><circle cx='72' cy='72' r='11'/></g></svg>`,
  );
}

/** Ladrilho hidráulico: octógonos com quadradinhos escuros nos cantos. */
export function ladrilhoPattern(tinta: string): string {
  return svgUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'><g fill='${tinta}' opacity='0.16'><path d='M0 0h11L0 11zM56 0v11L45 0zM0 56V45l11 11zM56 56H45l11-11z'/></g><path d='M11 0 0 11M45 0l11 11M0 45l11 11M56 45 45 56M11 0h34M11 56h34M0 11v34M56 11v34' stroke='${tinta}' stroke-width='1' fill='none' opacity='0.12'/></svg>`,
  );
}

/** Estampa do banner como valor de `background`: `a` é o fundo, `b` o desenho. */
export function estampaCss(estilo: CoverEstampa, a: string, b: string): string {
  switch (estilo) {
    case 'listras':
      return `repeating-linear-gradient(-45deg, ${a} 0 16px, ${b} 16px 32px)`;
    case 'xadrez':
      return `conic-gradient(${b} 25%, ${a} 0 50%, ${b} 0 75%, ${a} 0) 0 0 / 44px 44px`;
    case 'bolinhas':
      return `radial-gradient(${b} 6px, transparent 6.6px) 0 0 / 36px 36px, radial-gradient(${b} 6px, transparent 6.6px) 18px 18px / 36px 36px, ${a}`;
    case 'ondas':
      return `radial-gradient(circle at 50% 100%, ${b} 0 8px, ${a} 8.6px 14px, ${b} 14.6px 20px, ${a} 20.6px 26px, transparent 26.6px) 0 0 / 48px 26px, ${a}`;
    case 'azulejo':
      return `${svgUrl(
        `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'><g fill='${b}'><path d='M28 6 50 28 28 50 6 28Z'/><circle cx='0' cy='0' r='11'/><circle cx='56' cy='0' r='11'/><circle cx='0' cy='56' r='11'/><circle cx='56' cy='56' r='11'/></g><circle cx='28' cy='28' r='8' fill='${a}'/></svg>`,
      )} 0 0 / 56px 56px, ${a}`;
    case 'confete':
      return `${svgUrl(
        `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='90'><g fill='${b}'><rect x='14' y='12' width='14' height='6' rx='3' transform='rotate(28 21 15)'/><circle cx='56' cy='20' r='4'/><rect x='88' y='10' width='6' height='16' rx='3' transform='rotate(-24 91 18)'/><path d='m30 44 9 5-9 6z'/><rect x='66' y='44' width='15' height='6' rx='3' transform='rotate(-36 73 47)'/><circle cx='106' cy='52' r='4.5'/><rect x='10' y='66' width='6' height='15' rx='3' transform='rotate(40 13 73)'/><circle cx='50' cy='76' r='3.6'/><path d='m84 70 10 3-7 8z'/></g></svg>`,
      )} 0 0 / 120px 90px, ${a}`;
  }
}
