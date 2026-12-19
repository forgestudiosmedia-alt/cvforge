import { useState } from 'react';
import { useLang } from '../i18n';
import { Link, useNavigate } from 'react-router-dom';
import { api, DEMO } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate, RequireLogin } from '../components/common';
import { Modal } from '../components/Modal';

export default function AccountPage() {
  return <RequireLogin><Account /></RequireLogin>;
}

const KYC: Record<string, [string, string]> = {
  none: ['Ei tunnistettu', 'Not verified'], pending: ['Käsittelyssä', 'Pending'], verified: ['Tunnistettu', 'Verified'], rejected: ['Hylätty', 'Rejected'],
};

function Account() {
  const { user, toast, refresh, meta } = useApp();
  const onError = useErrorHandler();
  const nav = useNavigate();
  const { t } = useLang();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [closing, setClosing] = useState(false);
  const [closePw, setClosePw] = useState('');
  if (!user) return null;

  async function changePw() {
    try { await api.post('/me/password', pw); setPw({ current: '', next: '' }); toast(t('Salasana vaihdettu', 'Password changed'), 'win'); } catch (e) { onError(e); }
  }
  async function marketing(consent: boolean) {
    try { await api.post('/me/marketing', { consent }); await refresh(); toast(consent ? t('Markkinointilupa annettu', 'Marketing consent given') : t('Markkinointilupa peruttu', 'Marketing consent withdrawn')); } catch (e) { onError(e); }
  }
  async function exportData() {
    const res = await fetch('/api/me/export', { credentials: 'same-origin' });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${t('tietoni', 'my-data')}-${user!.id}.json`; a.click();
    URL.revokeObjectURL(a.href);
  }
  async function closeAccount() {
    try { await api.post('/me/close', { password: closePw, confirm: true }); await refresh(); nav('/'); toast(t('Tili suljettu', 'Account closed')); } catch (e) { onError(e); }
  }

  return (
    <div className="stack-lg">
      <div className="page-head"><div><h1>{t('Tilin asetukset', 'Account settings')}</h1><p className="muted">{t('Profiili, tietoturva ja tietosuoja', 'Profile, security and privacy')}</p></div></div>
      <div className="grid grid-2">
        <div className="card stack">
          <h2>{t('Profiili', 'Profile')}</h2>
          <div className="stat-list">
            <div><span className="muted">{t('Nimimerkki', 'Display name')}</span><span>{user.displayName}</span></div>
            <div><span className="muted">{t('Sähköposti', 'Email')}</span><span>{user.email}</span></div>
            <div><span className="muted">{t('Maa', 'Country')}</span><span>{user.country}</span></div>
            <div><span className="muted">{t('Tunnistautuminen', 'Identity verification')}</span><span>{KYC[user.kycStatus] ? t(...KYC[user.kycStatus]) : user.kycStatus}</span></div>
            <div><span className="muted">{t('Jäsen alkaen', 'Member since')}</span><span>{fmtDate(user.createdAt)}</span></div>
          </div>
        </div>
        <div className="card stack">
          <h2>{t('Vaihda salasana', 'Change password')}</h2>
          <input className="input" type="password" placeholder={t('Nykyinen salasana', 'Current password')} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          <input className="input" type="password" placeholder={t('Uusi salasana (väh. 10 merkkiä)', 'New password (min. 10 characters)')} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          <div><button className="btn primary" onClick={() => void changePw()} disabled={!pw.current || pw.next.length < 10}>{t('Vaihda salasana', 'Change password')}</button></div>
        </div>
        <div className="card stack">
          <h2>{t('Markkinointi', 'Marketing')}</h2>
          <p className="muted small">{t('Lähetämme markkinointia vain, jos olet antanut siihen luvan. Voit perua luvan milloin tahansa.', 'We only send marketing if you have consented. You can withdraw consent at any time.')}</p>
          <label className="check"><input type="checkbox" checked={user.marketingConsent} onChange={(e) => void marketing(e.target.checked)} /><span>{t('Saa lähettää minulle tarjouksia ja uutisia sähköpostilla', 'Send me offers and news by email')}</span></label>
        </div>
        <div className="card stack">
          <h2>{t('Tietosuoja', 'Privacy')}</h2>
          <p className="muted small">{t('Voit ladata kaikki sinusta tallennetut tiedot koneluettavassa muodossa (GDPR art. 15 ja 20).', 'You can download all data stored about you in a machine-readable format (GDPR Art. 15 and 20).')}</p>
          <div className="row wrap">
            {!DEMO && <button className="btn" onClick={() => void exportData()}>{t('Lataa tietoni (JSON)', 'Download my data (JSON)')}</button>}
            <button className="btn danger" onClick={() => setClosing(true)}>{t('Sulje tili', 'Close account')}</button>
          </div>
          <p className="small dim">
            {meta?.moneyMode === 'real'
              ? t('Rahanpesulain ja kirjanpitolain vuoksi tapahtumatiedot säilytetään lakisääteisen ajan tilin sulkemisen jälkeen.', 'Under anti-money-laundering and accounting law, transaction records are kept for the statutory period after the account is closed.')
              : t('Suljetun tilin tiedot säilytetään tietosuojaselosteen mukaisesti.', 'Data of a closed account is kept as described in the privacy policy.')}
          </p>
        </div>
      </div>
      {closing && (
        <Modal title={t('Sulje tili', 'Close account')} onClose={() => setClosing(false)}>
          <div className="stack">
            <p className="muted">{t('Tiliäsi ei voi käyttää sulkemisen jälkeen. Jos haluat pitää taukoa pelaamisesta, käytä mieluummin', 'You cannot use your account after closing it. If you want a break from gambling, consider using')} <Link className="grad" to="/responsible" onClick={() => setClosing(false)}>{t('pelitaukoa tai pelikieltoa', 'a break or self-exclusion')}</Link>{t('.', ' instead.')}</p>
            <input className="input" type="password" placeholder={t('Salasana', 'Password')} value={closePw} onChange={(e) => setClosePw(e.target.value)} />
            <button className="btn danger block" disabled={!closePw} onClick={() => void closeAccount()}>{t('Sulje tili pysyvästi', 'Close account permanently')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
