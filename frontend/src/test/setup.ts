// Setup global de testes — carrega os matchers do jest-dom (toBeChecked,
// toHaveClass, etc.) para os testes de componente. Rodar em todos os
// arquivos de teste é inofensivo para os testes puros (sem DOM): apenas
// estende `expect`, não toca em `document`.
import '@testing-library/jest-dom/vitest';
