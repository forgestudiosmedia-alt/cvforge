import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Modal } from './Modal';

const COUNTRIES: [string, string][] = [
  ['FI', 'Suomi'], ['SE', 'Ruotsi'], ['EE', 'Viro'], ['NO', 'Norja'], ['DK', 'Tanska'], ['DE', 'Saksa'], ['GB', 'Iso-Britannia'], ['OTHER', 'Muu'],
];

export function AuthModal() {
  const { authOpen, openAuth, refresh, toast, meta } = useApp();
  const [mode, setMode] = useState(authOpen ?? 'login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState({ email: '', password: '', displayName: '', dateOfBirth: '', country: 'FI', acceptTerms: false });
  const up = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (mode === 'login') await api.post('/auth/login', { email: f.email, password: f.password });
      else await api.post('/auth/register', { ...f, country: f.country === 'OTHER' ? 'XX' : f.country });
      await refresh();
      openAuth(null);
      toast(mode === 'login' ? 'Tervetuloa takaisin!' : meta?.moneyMode === 'play' ? 'Tili luotu – saat 1 000 FUN pelirahaa!' : 'Tili luotu!', 'win');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={mode === 'login' ? 'Kirjaudu sisään' : 'Luo tili'} onClose={() => openAuth(null)}>
      <div className="tabs">
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Kirjaudu</button>
        <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Rekisteröidy</button>
      </div>
      <form className="stack" onSubmit={submit}>
        {mode === 'register' && (
          <div className="field"><label>Nimimerkki</label><input className="input" value={f.displayName} onChange={up('displayName')} required autoComplete="nickname" /></div>
        )}
        <div className="field"><label>Sähköposti</label><input className="input" type="email" value={f.email} onChange={up('email')} required autoComplete="email" /></div>
        <div className="field">
          <label>Salasana</label>
          <input className="input" type="password" value={f.password} onChange={up('password')} required minLength={mode === 'register' ? 10 : 1}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {mode === 'register' && <span className="small dim">Vähintään 10 merkkiä</span>}
        </div>
        {mode === 'register' && (
          <>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label>Syntymäaika</label><input className="input" type="date" value={f.dateOfBirth} onChange={up('dateOfBirth')} required /></div>
              <div className="field">
                <label>Asuinmaa</label>
                <select className="input" value={f.country} onChange={up('country')}>
                  {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={f.acceptTerms} onChange={up('acceptTerms')} />
              <span>Olen vähintään {meta?.minAge ?? 18}-vuotias ja hyväksyn <Link to="/info/terms" onClick={() => openAuth(null)} className="grad">käyttöehdot</Link> sekä <Link to="/info/privacy" onClick={() => openAuth(null)} className="grad">tietosuojaselosteen</Link>.</span>
            </label>
          </>
        )}
        {error && <div className="error-text">{error}</div>}
        <button className="btn primary lg block" disabled={busy}>{busy ? <span className="spinner" /> : mode === 'login' ? 'Kirjaudu' : 'Luo tili ja aloita'}</button>
        {mode === 'register' && meta?.moneyMode === 'play' && (
          <p className="small dim" style={{ textAlign: 'center' }}>Kasino toimii tällä hetkellä leikkirahalla. Pelirahalla ei ole rahallista arvoa.</p>
        )}
      </form>
    </Modal>
  );
}
