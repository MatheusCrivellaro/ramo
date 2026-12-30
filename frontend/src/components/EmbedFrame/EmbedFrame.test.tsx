// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmbedFrame } from './EmbedFrame';

afterEach(cleanup);

const YT = { type: 'youtube' as const, src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' };

describe('EmbedFrame', () => {
  it('não renderiza iframe antes do toque (nada de rede para o provedor)', () => {
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" />);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('button', { name: /carregar o vídeo/i })).toBeTruthy();
  });

  it('injeta o iframe após o clique (autoplay pós-gesto) e chama onActivate', () => {
    const onActivate = vi.fn();
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" onActivate={onActivate} />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o vídeo/i }));
    const iframe = container.querySelector('iframe');
    // o gesto já aconteceu — o vídeo toca inline sem segundo clique
    expect(iframe?.getAttribute('src')).toBe(`${YT.src}?autoplay=1`);
    expect(iframe?.getAttribute('title')).toBe('Clipe novo');
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('com prefers-reduced-motion não põe autoplay', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    const { container } = render(<EmbedFrame embed={YT} title="Clipe novo" />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o vídeo/i }));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(YT.src);
    vi.unstubAllGlobals();
  });

  it('mapa nunca tem autoplay', () => {
    const MAPA = { type: 'mapa' as const, src: 'https://www.google.com/maps?q=x&output=embed' };
    const { container } = render(<EmbedFrame embed={MAPA} title="Mapa" />);
    fireEvent.click(screen.getByRole('button', { name: /carregar o mapa/i }));
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe(MAPA.src);
  });

  it('mapa usa rótulo próprio', () => {
    render(<EmbedFrame embed={{ type: 'mapa', src: 'https://www.google.com/maps?q=x&output=embed' }} title="Mapa" />);
    expect(screen.getByRole('button', { name: /carregar o mapa/i })).toBeTruthy();
  });
});
