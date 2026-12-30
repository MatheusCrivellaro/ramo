import { describe, expect, it } from 'vitest';
import { detectEmbed } from './embed';

describe('detectEmbed', () => {
  it('detecta youtube.com/watch', () => {
    expect(detectEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      type: 'youtube',
      src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    });
  });

  it('detecta youtu.be, shorts e live', () => {
    expect(detectEmbed('https://youtu.be/dQw4w9WgXcQ')?.type).toBe('youtube');
    expect(detectEmbed('https://www.youtube.com/shorts/dQw4w9WgXcQ')?.type).toBe('youtube');
    expect(detectEmbed('https://www.youtube.com/live/dQw4w9WgXcQ')?.type).toBe('youtube');
  });

  it('rejeita id de vídeo fora do formato (11 chars)', () => {
    expect(detectEmbed('https://www.youtube.com/watch?v=abc')).toBeNull();
    expect(detectEmbed('https://www.youtube.com/watch')).toBeNull();
  });

  it('detecta google maps por ?q= e por /place/', () => {
    expect(detectEmbed('https://www.google.com/maps?q=Caf%C3%A9+Jardim+Curitiba')).toEqual({
      type: 'mapa',
      src: 'https://www.google.com/maps?q=Caf%C3%A9%20Jardim%20Curitiba&output=embed',
    });
    expect(detectEmbed('https://www.google.com/maps/place/Café+Jardim/@-25.4,-49.2,17z')?.type).toBe('mapa');
    expect(detectEmbed('https://maps.google.com/maps?q=Curitiba')?.type).toBe('mapa');
  });

  it('devolve null para o resto (inclui encurtador do Maps, sem query extraível)', () => {
    expect(detectEmbed('https://maps.app.goo.gl/xyz123')).toBeNull();
    expect(detectEmbed('https://exemplo.com.br')).toBeNull();
    expect(detectEmbed('não é url')).toBeNull();
    expect(detectEmbed(null)).toBeNull();
    expect(detectEmbed(undefined)).toBeNull();
  });
});

it('endereço do Maps com % fora do padrão não derruba a página', () => {
  expect(detectEmbed('https://www.google.com/maps/place/Caf%E9+Jardim/@-23,-46,17z')).toBeNull();
});
