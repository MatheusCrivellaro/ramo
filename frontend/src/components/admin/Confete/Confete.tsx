import { useEffect, useRef } from 'react';
import './Confete.css';

const CORES = ['#2340e0', '#ff5a3c', '#ffc933', '#ffc2cf', '#bfe6d3', '#8fa2ff'];
const DURACAO = 4200;
const GRAVIDADE = 0.00115;

/** Uma chuva de folhas e papéis nas cores da marca, uma vez só. Nada acontece com movimento reduzido. */
export function Confete() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const tela = ref.current;
    if (!tela || typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = tela.getContext('2d');
    if (!c) return;
    const escala = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    tela.width = w * escala;
    tela.height = h * escala;
    c.scale(escala, escala);

    // Dois canhões, um de cada lado, e o segundo tiro um pouco depois.
    const total = w < 600 ? 90 : 170;
    const papeis = Array.from({ length: total }, (_, i) => {
      const esquerda = i % 2 === 0;
      const forca = (0.65 + Math.random() * 0.75) * Math.sqrt(h / 800);
      const angulo = ((esquerda ? 48 : 132) + (Math.random() - 0.5) * 46) * (Math.PI / 180);
      return {
        x: esquerda ? -10 : w + 10,
        y: h * 0.72,
        vx: Math.cos(angulo) * forca * Math.min(1, w / 900 + 0.25),
        vy: -Math.sin(angulo) * forca,
        atraso: i > total * 0.6 ? 380 : 0,
        lado: 7 + Math.random() * 8,
        giro: Math.random() * 6,
        vGiro: (Math.random() - 0.5) * 0.012,
        cor: CORES[i % CORES.length],
        folha: i % 3 !== 0,
      };
    });

    let quadro = 0;
    let inicio = 0;
    let antes = 0;
    const desenhar = (agora: number) => {
      if (!inicio) inicio = antes = agora;
      const t = agora - inicio;
      const dt = Math.min(agora - antes, 40);
      antes = agora;
      c.clearRect(0, 0, w, h);
      if (t > DURACAO) return;
      c.globalAlpha = Math.min(1, (DURACAO - t) / 700);
      for (const p of papeis) {
        if (t < p.atraso) continue;
        p.vy = Math.min(p.vy + GRAVIDADE * dt, 0.34);
        p.vx *= 1 - 0.0011 * dt;
        p.x += (p.vx + Math.sin(t / 300 + p.giro) * 0.03) * dt;
        p.y += p.vy * dt;
        p.giro += p.vGiro * dt;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.giro);
        c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t / 190 + p.lado)));
        c.fillStyle = p.cor;
        const l = p.lado;
        c.beginPath();
        if (p.folha) {
          c.moveTo(-l, l);
          c.quadraticCurveTo(-l, -l, l, -l);
          c.quadraticCurveTo(l, l, -l, l);
        } else c.rect(-l * 0.4, -l, l * 0.8, l * 2);
        c.fill();
        c.restore();
      }
      quadro = requestAnimationFrame(desenhar);
    };
    quadro = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(quadro);
  }, []);

  return <canvas ref={ref} className="confete" aria-hidden="true" />;
}
