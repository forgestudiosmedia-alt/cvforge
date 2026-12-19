import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api, DEMO } from '../api';
import { useApp } from '../state';
import { sound } from '../sound';
import { Logo } from './Logo';
import { AuthModal } from './AuthModal';
import { RealityCheck } from './RealityCheck';
import { useLang } from '../i18n';

function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang-switch" role="group" aria-label="Language / Kieli">
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
      <button className={lang === 'fi' ? 'on' : ''} onClick={() => setLang('fi')} aria-pressed={lang === 'fi'}>FI</button>
    </div>
  );
}

function BalancePill() {
  const { user, money } = useApp();
  const { t } = useLang();
  const prev = useRef(user?.balance);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    if (user && prev.current !== undefined && user.balance > prev.current) setFlash((n) => n + 1);
    prev.current = user?.balance;
  }, [user?.balance]);
  if (!user) return null;
  return (
    <Link to="/wallet" className="balance-pill" title={t('Lompakko', 'Wallet')}>
      <span key={flash} className={flash ? 'flash' : ''}>{money(user.balance)}</span>
      <span className="btn primary sm" style={{ padding: '5px 10px' }}>{user.currency === 'FUN' ? t('Lompakko', 'Wallet') : t('Talleta', 'Deposit')}</span>
    </Link>
  );
}

/** Pelisession kesto näkyy koko ajan (pelaajansuoja). */
function SessionClock() {
  const { user } = useApp();
  const { t } = useLang();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  if (!user) return null;
  const min = Math.floor((Date.now() - user.sessionStartedAt) / 60_000);
  const h = Math.floor(min / 60);
  return <span className="tag session-clock" title={t('Kirjautumisesta kulunut aika', 'Time since sign-in')}>{h ? `${h} h ` : ''}{min % 60} min</span>;
}

function UserMenu() {
  const { user, refresh, toast } = useApp();
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [snd, setSnd] = useState(sound.enabled);
  const nav = useNavigate();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  if (!user) return null;
  const go = (p: string) => { setOpen(false); nav(p); };
  return (
    <div className="user-menu" ref={ref}>
      <button className="avatar" onClick={() => setOpen(!open)} aria-label={t('Käyttäjävalikko', 'User menu')}>{user.displayName.slice(0, 1).toUpperCase()}</button>
      {open && (
        <div className="dropdown">
          <div style={{ padding: '8px 12px 10px' }}>
            <div style={{ fontWeight: 700 }}>{user.displayName}</div>
            <div className="small dim">{user.email}</div>
          </div>
          <div className="sep" />
          <button onClick={() => go('/wallet')}>{t('Lompakko', 'Wallet')}</button>
          <button onClick={() => go('/history')}>{t('Pelihistoria', 'Game history')}</button>
          <button onClick={() => go('/responsible')}>{t('Pelirajat ja tauot', 'Limits and breaks')}</button>
          <button onClick={() => go('/fair')}>{t('Reiluuden todentaminen', 'Provably fair')}</button>
          <button onClick={() => go('/account')}>{t('Tilin asetukset', 'Account settings')}</button>
          {user.permissions.length > 0 && <button onClick={() => go('/admin')}>{t('Ylläpito', 'Admin')}</button>}
          <button onClick={async () => {
            if (!DEMO && !confirm(t('Aloitetaanko 24 tunnin pelitauko heti? Sinut kirjataan ulos.', 'Start a 24-hour break now? You will be signed out.'))) return;
            await api.post('/rg/cool-off', { hours: 24 }); await refresh(); setOpen(false); toast(t('Pelitauko 24 h alkoi', '24-hour break started')); nav('/');
          }}>{t('Pikatauko 24 h', 'Quick break 24 h')}</button>
          <button onClick={() => setSnd(sound.toggle())}>{t('Äänet', 'Sound')}: {snd ? t('päällä', 'on') : t('pois', 'off')}</button>
          <div className="sep" />
          <button onClick={async () => { await api.post('/auth/logout'); await refresh(); setOpen(false); toast(t('Kirjauduit ulos', 'Signed out')); nav('/'); }}>{t('Kirjaudu ulos', 'Sign out')}</button>
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, meta, openAuth, authOpen, toasts, loading } = useApp();
  const { t } = useLang();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMenu(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="app">
      {meta?.moneyMode === 'play' && <div className="mode-banner">{DEMO ? t('Esittelyversio · leikkiraha, tiedot tallentuvat vain tähän selaimeen', 'Demo · play money, data is stored only in this browser') : t('Leikkirahatila · pelirahalla ei ole rahallista arvoa eikä sitä voi nostaa', 'Play-money mode · play money has no monetary value and cannot be withdrawn')}</div>}
      <header className="topbar">
        <div className="container">
          <button className="btn ghost icon-btn burger" onClick={() => setMenu(!menu)} aria-label={t('Valikko', 'Menu')}>☰</button>
          <Link to="/" className="brand"><Logo /><span>{meta?.operatorName ?? 'Forge Casino'}</span></Link>
          <nav className={`nav ${menu ? 'open' : ''}`}>
            <NavLink to="/" end>{t('Aula', 'Lobby')}</NavLink>
            <NavLink to="/play/slots">{t('Kolikkopelit', 'Slots')}</NavLink>
            <NavLink to="/play/roulette">{t('Ruletti', 'Roulette')}</NavLink>
            <NavLink to="/play/blackjack">Blackjack</NavLink>
            <NavLink to="/play/dice">{t('Noppa', 'Dice')}</NavLink>
          </nav>
          <div className="right">
            <LangSwitch />
            {!loading && (user ? (<><SessionClock /><BalancePill /><UserMenu /></>) : (
              <>
                <button className="btn ghost" onClick={() => openAuth('login')}>{t('Kirjaudu', 'Sign in')}</button>
                <button className="btn primary" onClick={() => openAuth('register')}>{t('Rekisteröidy', 'Register')}</button>
              </>
            ))}
          </div>
        </div>
      </header>
      <main><div className="container">{children}</div></main>
      <footer>
        <div className="container">
          <div className="links">
            <Link to="/responsible">{t('Vastuullinen pelaaminen', 'Responsible gaming')}</Link>
            <Link to="/fair">{t('Reiluus', 'Fairness')}</Link>
            <Link to="/info/terms">{t('Käyttöehdot', 'Terms')}</Link>
            <Link to="/info/privacy">{t('Tietosuoja', 'Privacy')}</Link>
            <Link to="/info/help">{t('Pelisäännöt', 'Game rules')}</Link>
            <Link to="/info/complaints">{t('Valitukset', 'Complaints')}</Link>
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="age-badge">{meta?.minAge ?? 18}+</span>
            <p>
              {t('Pelaaminen on sallittu vain täysi-ikäisille. Pelaa vastuullisesti: pelaaminen on viihdettä, ei tapa ansaita rahaa. Jos pelaaminen huolestuttaa, ota yhteyttä Peluuri-palveluun (peluuri.fi, 0800 100 101).',
                'Gambling is for adults only. Play responsibly: gambling is entertainment, not a way to make money. If gambling worries you, contact the Peluuri helpline (peluuri.fi, 0800 100 101).')}
              {meta?.moneyMode === 'real' && meta.license.number
                ? t(` Rahapelilupa ${meta.license.number} (${meta.license.jurisdiction}). Valvova viranomainen: ${meta.supervisor}.`,
                  ` Gambling licence ${meta.license.number} (${meta.license.jurisdiction}). Supervisory authority: ${meta.supervisor}.`)
                : t(' Tämä palvelu toimii leikkirahalla eikä tarjoa rahapelejä oikealla rahalla.', ' This service runs on play money and does not offer real-money gambling.')}
              {' '}{t('Voit asettaa itsellesi pelirajoja ja pelikiellon', 'You can set limits and exclude yourself')} <Link to="/responsible" className="grad">{t('täällä', 'here')}</Link>.
            </p>
          </div>
          <div>
            © {new Date().getFullYear()} {meta?.company.name ?? meta?.operatorName}
            {meta?.company.businessId ? ` · ${t('Y-tunnus', 'Business ID')} ${meta.company.businessId}` : ''}
            {meta?.company.supportEmail ? <> · <a href={`mailto:${meta.company.supportEmail}`}>{meta.company.supportEmail}</a></> : null}
          </div>
        </div>
      </footer>
      {authOpen && <AuthModal key={authOpen} />}
      {user && <RealityCheck />}
      <div className="toasts" aria-live="polite">
        {toasts.map((x) => <div key={x.id} className={`toast ${x.kind}`}>{x.text}</div>)}
      </div>
    </div>
  );
}
