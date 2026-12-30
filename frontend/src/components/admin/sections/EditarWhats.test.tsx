// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EditarWhats } from './EditarWhats';

afterEach(cleanup);

it('troca o número sem mostrar o endereço wa.me, e não salva número incompleto', () => {
  const onMudar = vi.fn();
  render(<EditarWhats url="https://wa.me/5511999990000?text=Oi!" onMudar={onMudar} />);
  const tel = screen.getByLabelText('WhatsApp com DDD');
  expect(tel).toHaveValue('(11) 99999-0000');
  fireEvent.change(tel, { target: { value: '11 9888' } });
  expect(onMudar).toHaveBeenLastCalledWith('https://wa.me/');
  expect(screen.getByText(/Confira o DDD/)).toBeInTheDocument();
  fireEvent.change(tel, { target: { value: '(21) 98888-7777' } });
  expect(onMudar).toHaveBeenLastCalledWith('https://wa.me/5521988887777?text=Oi!');
});
