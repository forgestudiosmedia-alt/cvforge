import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api, DEMO } from '../api';
import { useApp } from '../state';
import { sound } from '../sound';
import { Logo } from './Logo';
import { AuthModal } from './AuthModal';
import { RealityCheck } from './RealityCheck';

function BalancePill() {
  const { user, money } = useApp();
  const prev = useRef(user?.balance);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    if (user && prev.current !== undefined && user.balance > prev.current) setFlash((n) => n + 1);
    prev.current = user?.balance;
  }, [user?.balance]);
  if (!user) return null;
  return (
    <Link to="/wallet" className="balance-pill" title="Lompakko">
      <span key={flash} className={flash ? 'flash' : ''}>{money(user.balance)}</span>
      <span className="btn primary sm" style={{ padding: '5px 10px' }}>{user.currency === 'FUN' ? 'Lompakko' : 'Talleta'}</span>
    </Link>
  );
}

/** Pelisession kesto näkyy koko ajan (pelaajansuoja). */
function SessionClock() {
  const { user } = useApp();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(t); }, []);
  if (!user) return null;
  const min = Math.floor((Date.now() - user.sessionStartedAt) / 60_000);
  const h = Math.floor(min / 60);
  return <span className="tag session-clock" title="Kirjautumisesta kulunut aika">⏱ {h ? `${h} h ` : ''}{min % 60} min</span>;
}

function UserMenu() {
  const { user, refresh, toast } = useApp();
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
      <button className="avatar" onClick={() => setOpen(!open)} aria-label="Käyttäjävalikko">{user.displayName.slice(0, 1).toUpperCase()}</button>
      {open && (
        <div className="dropdown">
          <div style={{ padding: '8px 12px 10px' }}>
            <div style={{ fontWeight: 700 }}>{user.displayName}</div>
            <div className="small dim">{user.email}</div>
          </div>
          <div className="sep" />
          <button onClick={() => go('/wallet')}>Lompakko</button>
          <button onClick={() => go('/history')}>Pelihistoria</button>
          <button onClick={() => go('/responsible')}>Pelirajat ja tauot</button>
          <button onClick={() => go('/fair')}>Reiluuden todentaminen</button>
          <button onClick={() => go('/account')}>Tilin asetukset</button>
          {user.role === 'admin' && <button onClick={() => go('/admin')}>Ylläpito</button>}
          <button onClick={async () => {
            if (!DEMO && !confirm('Aloitetaanko 24 tunnin pelitauko heti? Sinut kirjataan ulos.')) return;
            await api.post('/rg/cool-off', { hours: 24 }); await refresh(); setOpen(false); toast('Pelitauko 24 h alkoi'); nav('/');
          }}>⏸ Pikatauko 24 h</button>
          <button onClick={() => setSnd(sound.toggle())}>Äänet: {snd ? 'päällä' : 'pois'}</button>
          <div className="sep" />
          <button onClick={async () => { await api.post('/auth/logout'); await refresh(); setOpen(false); toast('Kirjauduit ulos'); nav('/'); }}>Kirjaudu ulos</button>
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, meta, openAuth, authOpen, toasts, loading } = useApp();
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMenu(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);

  return (
    <div className="app">
      {meta?.moneyMode === 'play' && <div className="mode-banner">{DEMO ? 'Esittelyversio · leikkiraha, tiedot tallentuvat vain tähän selaimeen' : 'Leikkirahatila · pelirahalla ei ole rahallista arvoa eikä sitä voi nostaa'}</div>}
      <header className="topbar">
        <div className="container">
          <button className="btn ghost icon-btn burger" onClick={() => setMenu(!menu)} aria-label="Valikko">☰</button>
          <Link to="/" className="brand"><Logo /><span>{meta?.operatorName ?? 'Aurora Casino'}</span></Link>
          <nav className={`nav ${menu ? 'open' : ''}`}>
            <NavLink to="/" end>Aula</NavLink>
            <NavLink to="/play/slots">Kolikkopelit</NavLink>
            <NavLink to="/play/roulette">Ruletti</NavLink>
            <NavLink to="/play/blackjack">Blackjack</NavLink>
            <NavLink to="/play/dice">Noppa</NavLink>
          </nav>
          <div className="right">
            {!loading && (user ? (<><SessionClock /><BalancePill /><UserMenu /></>) : (
              <>
                <button className="btn ghost" onClick={() => openAuth('login')}>Kirjaudu</button>
                <button className="btn primary" onClick={() => openAuth('register')}>Rekisteröidy</button>
              </>
            ))}
          </div>
        </div>
      </header>
      <main><div className="container">{children}</div></main>
      <footer>
        <div className="container">
          <div className="links">
            <Link to="/responsible">Vastuullinen pelaaminen</Link>
            <Link to="/fair">Reiluus</Link>
            <Link to="/info/terms">Käyttöehdot</Link>
            <Link to="/info/privacy">Tietosuoja</Link>
            <Link to="/info/help">Pelisäännöt</Link>
            <Link to="/info/complaints">Valitukset</Link>
          </div>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="age-badge">{meta?.minAge ?? 18}+</span>
            <p>
              Pelaaminen on sallittu vain täysi-ikäisille. Pelaa vastuullisesti: pelaaminen on viihdettä, ei tapa ansaita rahaa.
              Jos pelaaminen huolestuttaa, ota yhteyttä Peluuri-palveluun (peluuri.fi, 0800 100 101).
              {meta?.moneyMode === 'real' && meta.license.number
                ? ` Rahapelilupa ${meta.license.number} (${meta.license.jurisdiction}). Valvova viranomainen: ${meta.supervisor}.`
                : ' Tämä palvelu toimii leikkirahalla eikä tarjoa rahapelejä oikealla rahalla.'}
              {' '}Voit asettaa itsellesi pelirajoja ja pelikiellon <Link to="/responsible" className="grad">täällä</Link>.
            </p>
          </div>
          <div>
            © {new Date().getFullYear()} {meta?.company.name ?? meta?.operatorName}
            {meta?.company.businessId ? ` · Y-tunnus ${meta.company.businessId}` : ''}
            {meta?.company.supportEmail ? <> · <a href={`mailto:${meta.company.supportEmail}`}>{meta.company.supportEmail}</a></> : null}
          </div>
        </div>
      </footer>
      {authOpen && <AuthModal key={authOpen} />}
      {user && <RealityCheck />}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </div>
  );
}
