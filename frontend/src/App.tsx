import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { fetchSlugForHost, isCustomHost } from './api/client';
import { AuthProvider } from './auth/AuthContext';
import { RedirectIfAuthed, RequireAuth } from './auth/RequireAuth';
import { LogoMark } from './components/Logo/Logo';
import { NotFoundPage } from './components/NotFoundPage/NotFoundPage';
import { PublicPage } from './pages/PublicPage';

/*
 * A página pública é o que o cliente do nosso cliente abre no 4G: ela vai no pacote principal.
 * Site, entrada e painel chegam em pedaços separados, só para quem usa.
 */
const site = () => import('./rotas/site');
const entrada = () => import('./rotas/entrada');
const painel = () => import('./rotas/painel');
const gestao = () => import('./rotas/gestao');

const MarketingLayout = lazy(() => site().then((m) => ({ default: m.MarketingLayout })));
const HomePage = lazy(() => site().then((m) => ({ default: m.HomePage })));
const FeaturesPage = lazy(() => site().then((m) => ({ default: m.FeaturesPage })));
const PricingPage = lazy(() => site().then((m) => ({ default: m.PricingPage })));
const ExamplesPage = lazy(() => site().then((m) => ({ default: m.ExamplesPage })));
const HelpPage = lazy(() => site().then((m) => ({ default: m.HelpPage })));
const TermsPage = lazy(() => site().then((m) => ({ default: m.TermsPage })));
const ReportPage = lazy(() => site().then((m) => ({ default: m.ReportPage })));
const PrivacyPage = lazy(() => site().then((m) => ({ default: m.PrivacyPage })));

const LoginPage = lazy(() => entrada().then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => entrada().then((m) => ({ default: m.RegisterPage })));
const ForgotPage = lazy(() => entrada().then((m) => ({ default: m.ForgotPage })));
const ResetPage = lazy(() => entrada().then((m) => ({ default: m.ResetPage })));

const AppShell = lazy(() => painel().then((m) => ({ default: m.AppShell })));
const EditorPage = lazy(() => painel().then((m) => ({ default: m.EditorPage })));
const MetricsPage = lazy(() => painel().then((m) => ({ default: m.MetricsPage })));
const ContactsPage = lazy(() => painel().then((m) => ({ default: m.ContactsPage })));
const HealthPage = lazy(() => painel().then((m) => ({ default: m.HealthPage })));
const DivulgacaoPage = lazy(() => painel().then((m) => ({ default: m.DivulgacaoPage })));
const PlanPage = lazy(() => painel().then((m) => ({ default: m.PlanPage })));
const DesistirPage = lazy(() => painel().then((m) => ({ default: m.DesistirPage })));
const AccountPage = lazy(() => painel().then((m) => ({ default: m.AccountPage })));

// Painel de admin (/admin). No código é "gestao", porque "admin" já é o nome das telas do dono.
const Moldura = lazy(() => gestao().then((m) => ({ default: m.Moldura })));
const EntrarPage = lazy(() => gestao().then((m) => ({ default: m.EntrarPage })));
const VisaoGeralPage = lazy(() => gestao().then((m) => ({ default: m.VisaoGeralPage })));
const ContasPage = lazy(() => gestao().then((m) => ({ default: m.ContasPage })));
const ContaAbertaLayout = lazy(() => gestao().then((m) => ({ default: m.ContaAbertaLayout })));
const FichaPage = lazy(() => gestao().then((m) => ({ default: m.FichaPage })));
const PaginaDaConta = lazy(() => gestao().then((m) => ({ default: m.PaginaDaConta })));
const EditorDaConta = lazy(() => gestao().then((m) => ({ default: m.EditorPage })));
const NumerosDaConta = lazy(() => gestao().then((m) => ({ default: m.MetricsPage })));
const SaudeDaConta = lazy(() => gestao().then((m) => ({ default: m.HealthPage })));
const GruposPage = lazy(() => gestao().then((m) => ({ default: m.GruposPage })));
const RegistroPage = lazy(() => gestao().then((m) => ({ default: m.RegistroPage })));

const SimulatedCheckoutPage = import.meta.env.DEV ? lazy(() => import('./pages/admin/SimulatedCheckoutPage')) : null;

export default function App() {
  return isCustomHost() ? <DominioProprio /> : <Rotas />;
}

export function Rotas() {
  return (
    <Suspense fallback={<Carregando />}>
      <Routes>
        <Route element={<ComSessao />}>
          <Route element={<MarketingLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/recursos" element={<FeaturesPage />} />
            <Route path="/planos" element={<PricingPage />} />
            <Route path="/exemplos" element={<ExamplesPage />} />
            <Route path="/ajuda" element={<HelpPage />} />
            <Route path="/termos" element={<TermsPage />} />
            <Route path="/privacidade" element={<PrivacyPage />} />
            <Route path="/denunciar" element={<ReportPage />} />
          </Route>

          <Route path="/entrar" element={<RedirectIfAuthed><LoginPage /></RedirectIfAuthed>} />
          <Route path="/criar" element={<RedirectIfAuthed><RegisterPage /></RedirectIfAuthed>} />
          <Route path="/esqueci" element={<ForgotPage />} />
          <Route path="/redefinir" element={<ResetPage />} />

          <Route path="/painel" element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route index element={<EditorPage />} />
            <Route path="metricas" element={<MetricsPage />} />
            <Route path="contatos" element={<ContactsPage />} />
            <Route path="saude" element={<HealthPage />} />
            <Route path="divulgacao" element={<DivulgacaoPage />} />
            <Route path="plano" element={<PlanPage />} />
            <Route path="plano/desistir" element={<DesistirPage />} />
            <Route path="conta" element={<AccountPage />} />
          </Route>

          <Route path="/admin/entrar" element={<RequireAuth><EntrarPage /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth><Moldura /></RequireAuth>}>
            <Route index element={<VisaoGeralPage />} />
            <Route path="contas" element={<ContasPage />} />
            <Route path="contas/:id" element={<ContaAbertaLayout />}>
              <Route index element={<FichaPage />} />
              <Route element={<PaginaDaConta />}>
                <Route path="pagina" element={<EditorDaConta />} />
                <Route path="numeros" element={<NumerosDaConta />} />
                <Route path="saude" element={<SaudeDaConta />} />
              </Route>
            </Route>
            <Route path="grupos" element={<GruposPage />} />
            <Route path="registro" element={<RegistroPage />} />
          </Route>
        </Route>

        {SimulatedCheckoutPage ? <Route path="/checkout/simulado" element={<SimulatedCheckoutPage />} /> : null}
        <Route path="/:slug" element={<PublicPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

function ComSessao() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

/** Domínio de cliente: mostra a página dele e nada mais do site. */
function DominioProprio() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    setErro(false);
    fetchSlugForHost(window.location.hostname).then(setSlug, () => setErro(true));
  }, [tentativa]);

  if (erro) return <NotFoundPage motivo="erro" onRetry={() => setTentativa((n) => n + 1)} />;
  if (slug === undefined) return <Carregando />;
  return slug ? <PublicPage slug={slug} /> : <NotFoundPage />;
}

function Carregando() {
  return (
    <div className="carregando" role="status" aria-label="Carregando">
      <LogoMark />
    </div>
  );
}
