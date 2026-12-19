import { useState, type FormEvent } from 'react';
import { useLang } from '../i18n';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Modal } from './Modal';

const COUNTRIES: [string, string, string][] = [
  ['FI', 'Suomi', 'Finland'], ['SE', 'Ruotsi', 'Sweden'], ['EE', 'Viro', 'Estonia'], ['NO', 'Norja', 'Norway'], ['DK', 'Tanska', 'Denmark'],
  ['DE', 'Saksa', 'Germany'], ['GB', 'Iso-Britannia', 'United Kingdom'], ['OTHER', 'Muu', 'Other'],
];

export function AuthModal() {
  const { authOpen, openAuth, refresh, toast, meta, money } = useApp();
  const { t } = useLang();
  const [mode, setMode] = useState(authOpen ?? 'login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState({ email: '', password: '', displayName: '', dateOfBirth: '', country: 'FI', acceptTerms: false, totp: '' });
  // Henkilökunnan tunnuksilla palvelin pyytää salasanan jälkeen todennussovelluksen koodin.
  const [needTotp, setNeedTotp] = useState(false);
  const up = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (mode === 'login') await api.post('/auth/login', { email: f.email, password: f.password, ...(needTotp ? { totp: f.totp } : {}) });
      else { const { totp: _t, ...reg } = f; await api.post('/auth/register', { ...reg, country: f.country === 'OTHER' ? 'XX' : f.country }); }
      await refresh();
      openAuth(null);
      toast(mode === 'login' ? t('Tervetuloa takaisin!', 'Welcome back!') : meta?.moneyMode === 'play' ? t(`Tili luotu – saat ${money(meta.playStartingBalance).replace(/[.,]00(?=\s)/, '')} pelirahaa!`, `Account created – here is ${money(meta.playStartingBalance).replace(/[.,]00(?=\s)/, '')} to play with!`) : t('Tili luotu!', 'Account created!'), 'win');
    } catch (err: any) {
      if (err.code === 'TOTP_REQUIRED') { setNeedTotp(true); setError(''); return; }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={mode === 'login' ? t('Kirjaudu sisään', 'Sign in') : t('Luo tili', 'Create account')} onClose={() => openAuth(null)}>
      <div className="tabs">
        <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>{t('Kirjaudu', 'Sign in')}</button>
        <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>{t('Rekisteröidy', 'Register')}</button>
      </div>
      <form className="stack" onSubmit={submit}>
        {mode === 'register' && (
          <div className="field"><label>{t('Nimimerkki', 'Display name')}</label><input className="input" value={f.displayName} onChange={up('displayName')} required autoComplete="nickname" /></div>
        )}
        <div className="field"><label>{t('Sähköposti', 'Email')}</label><input className="input" type="email" value={f.email} onChange={up('email')} required autoComplete="email" /></div>
        <div className="field">
          <label>{t('Salasana', 'Password')}</label>
          <input className="input" type="password" value={f.password} onChange={up('password')} required minLength={mode === 'register' ? 10 : 1}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {mode === 'register' && <span className="small dim">{t('Vähintään 10 merkkiä', 'At least 10 characters')}</span>}
        </div>
        {mode === 'login' && needTotp && (
          <div className="field">
            <label htmlFor="totp">{t('Todennussovelluksen koodi', 'Authenticator code')}</label>
            <input id="totp" className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={f.totp} onChange={up('totp')} />
            <span className="small dim">{t('Henkilökunnan tunnukset vaativat kaksivaiheisen tunnistautumisen.', 'Staff accounts require two-factor authentication.')}</span>
          </div>
        )}
        {mode === 'register' && (
          <>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field"><label>{t('Syntymäaika', 'Date of birth')}</label><input className="input" type="date" value={f.dateOfBirth} onChange={up('dateOfBirth')} required /></div>
              <div className="field">
                <label>{t('Asuinmaa', 'Country of residence')}</label>
                <select className="input" value={f.country} onChange={up('country')}>
                  {COUNTRIES.map(([c, fi, en]) => <option key={c} value={c}>{t(fi, en)}</option>)}
                </select>
              </div>
            </div>
            <label className="check">
              <input type="checkbox" checked={f.acceptTerms} onChange={up('acceptTerms')} />
              <span>{t(`Olen vähintään ${meta?.minAge ?? 18}-vuotias ja hyväksyn`, `I am at least ${meta?.minAge ?? 18} years old and accept the`)} <Link to="/info/terms" onClick={() => openAuth(null)} className="grad">{t('käyttöehdot', 'terms and conditions')}</Link> {t('sekä', 'and the')} <Link to="/info/privacy" onClick={() => openAuth(null)} className="grad">{t('tietosuojaselosteen', 'privacy policy')}</Link>.</span>
            </label>
          </>
        )}
        {error && <div className="error-text">{error}</div>}
        <button className="btn primary lg block" disabled={busy}>{busy ? <span className="spinner" /> : mode === 'login' ? t('Kirjaudu', 'Sign in') : t('Luo tili ja aloita', 'Create account and start')}</button>
        {mode === 'register' && meta?.moneyMode === 'play' && (
          <p className="small dim" style={{ textAlign: 'center' }}>{t('Kasino toimii tällä hetkellä leikkirahalla. Pelirahalla ei ole rahallista arvoa.', 'The casino currently runs on play money. Play money has no monetary value.')}</p>
        )}
      </form>
    </Modal>
  );
}
