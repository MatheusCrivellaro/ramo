// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NovoItem } from './NovoItem';
import { completarUrl } from '../../../utils/enderecos';

afterEach(cleanup);

it('completa o endereço sem esquema e respeita o que já tem', () => {
  expect(completarUrl(' seusite.com.br ')).toBe('https://seusite.com.br');
  expect(completarUrl('http://seusite.com.br')).toBe('http://seusite.com.br');
  expect(completarUrl('javascript:alert(1)')).toBe('javascript:alert(1)');
});

it('recusa endereço inválido e cria o link preenchido', async () => {
  const onCriar = vi.fn(async () => undefined);
  render(<NovoItem busy={false} onCriar={onCriar} />);
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar link' }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Cardápio' } });
  fireEvent.change(screen.getByLabelText('Endereço'), { target: { value: 'javascript:alert(1)' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/confira o endereço/i);
  expect(onCriar).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Endereço'), { target: { value: 'cafe.com.br/menu' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
  await waitFor(() => expect(onCriar).toHaveBeenCalledWith({ title: 'Cardápio', kind: 'link', url: 'https://cafe.com.br/menu' }));
});

it('converte o preço do produto para centavos', async () => {
  const onCriar = vi.fn(async () => undefined);
  render(<NovoItem busy={false} onCriar={onCriar} />);
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }));
  fireEvent.change(screen.getByLabelText('Nome do produto'), { target: { value: 'Bolo' } });
  fireEvent.change(screen.getByLabelText('Preço (R$)'), { target: { value: '18,50' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
  await waitFor(() => expect(onCriar).toHaveBeenCalledWith({ title: 'Bolo', kind: 'produto', priceCents: 1850 }));
});
