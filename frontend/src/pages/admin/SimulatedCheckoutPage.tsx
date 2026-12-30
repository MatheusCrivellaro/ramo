import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API_URL } from '../../config';
import { AuthLayout } from './AuthLayout';

/** Só em desenvolvimento: faz o papel do Mercado Pago e avisa a API como ele avisaria. */
export default function SimulatedCheckoutPage() {
  const navigate = useNavigate();
  const [q] = useSearchParams();
  const id = q.get('assinatura') ?? '';
  const [erro, setErro] = useState(false);

  async function responder(approved: boolean) {
    const res = await fetch(`${API_URL}/api/v1/public/webhooks/simulado/${encodeURIComponent(id)}?approved=${approved}`, { method: 'POST' });
    if (res.ok) navigate(`/painel/plano?retorno=${encodeURIComponent(id)}`, { replace: true });
    else setErro(true);
  }

  return (
    <AuthLayout title="Pagamento simulado" subtitle="Ambiente de desenvolvimento: nenhum valor é cobrado.">
      <div className="auth-form">
        <button type="button" className="auth-form__submit" onClick={() => responder(true)}>Aprovar pagamento</button>
        <button type="button" className="auth-form__submit" onClick={() => responder(false)}>Recusar pagamento</button>
        {erro ? <p className="auth-form__error" role="alert">A API recusou a simulação.</p> : null}
      </div>
    </AuthLayout>
  );
}
