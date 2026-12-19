import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { DEMO } from './api';
import './styles.css';
import { AppProvider } from './state';
import { LangProvider, useLang } from './i18n';
import { Layout } from './components/Layout';
import { Lobby } from './pages/Lobby';

const SlotsPage = lazy(() => import('./pages/SlotsPage'));
const RoulettePage = lazy(() => import('./pages/RoulettePage'));
const BlackjackPage = lazy(() => import('./pages/BlackjackPage'));
const DicePage = lazy(() => import('./pages/DicePage'));
const WalletPage = lazy(() => import('./pages/WalletPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ResponsiblePage = lazy(() => import('./pages/ResponsiblePage'));
const FairPage = lazy(() => import('./pages/FairPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const InfoPage = lazy(() => import('./pages/InfoPage'));

// Esittelyversio näytetään upotettuna, joten sivut vaihtuvat muuttamatta osoiteriviä.
const Router = DEMO ? MemoryRouter : BrowserRouter;

const Loading = () => <div className="center"><span className="spinner" /></div>;
function NotFound() {
  const { t } = useLang();
  return <div className="empty"><h2>{t('Sivua ei löytynyt', 'Page not found')}</h2></div>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
    <Router>
      <AppProvider>
        <Layout>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Lobby />} />
              <Route path="/play/slots" element={<SlotsPage />} />
              <Route path="/play/roulette" element={<RoulettePage />} />
              <Route path="/play/blackjack" element={<BlackjackPage />} />
              <Route path="/play/dice" element={<DicePage />} />
              <Route path="/wallet" element={<WalletPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/responsible" element={<ResponsiblePage />} />
              <Route path="/fair" element={<FairPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/info/:page" element={<InfoPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
      </AppProvider>
    </Router>
    </LangProvider>
  </StrictMode>,
);
