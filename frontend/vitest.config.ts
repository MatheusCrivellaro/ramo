import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Testes de lógica pura (ex.: themeInput.test.ts) rodam em 'node' (env
    // padrão, mais rápido). Testes de componente usam jsdom via pragma
    // `// @vitest-environment jsdom` no topo do próprio arquivo — evita
    // pagar o custo de jsdom nos testes que não precisam de DOM.
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['./src/test/setup.ts'],
  },
});
