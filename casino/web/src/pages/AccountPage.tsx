import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, DEMO } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate, RequireLogin } from '../components/common';
import { Modal } from '../components/Modal';

export default function AccountPage() {
  return <RequireLogin><Account /></RequireLogin>;
}

const KYC: Record<string, string> = { none: 'Ei tunnistettu', pending: 'Käsittelyssä', verified: 'Tunnistettu', rejected: 'Hylätty' };

function Account() {
  const { user, toast, refresh, meta } = useApp();
  const onError = useErrorHandler();
  const nav = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [closing, setClosing] = useState(false);
  const [closePw, setClosePw] = useState('');
  if (!user) return null;

  async function changePw() {
    try { await api.post('/me/password', pw); setPw({ current: '', next: '' }); toast('Salasana vaihdettu', 'win'); } catch (e) { onError(e); }
  }
  async function marketing(consent: boolean) {
    try { await api.post('/me/marketing', { consent }); await refresh(); toast(consent ? 'Markkinointilupa annettu' : 'Markkinointilupa peruttu'); } catch (e) { onError(e); }
  }
  async function exportData() {
    const res = await fetch('/api/me/export', { credentials: 'same-origin' });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `tietoni-${user!.id}.json`; a.click();
    URL.revokeObjectURL(a.href);
  }
  async function closeAccount() {
    try { await api.post('/me/close', { password: closePw, confirm: true }); await refresh(); nav('/'); toast('Tili suljettu'); } catch (e) { onError(e); }
  }

  return (
    <div className="stack-lg">
      <div className="page-head"><div><h1>Tilin asetukset</h1><p className="muted">Profiili, tietoturva ja tietosuoja</p></div></div>
      <div className="grid grid-2">
        <div className="card stack">
          <h2>Profiili</h2>
          <div className="stat-list">
            <div><span className="muted">Nimimerkki</span><span>{user.displayName}</span></div>
            <div><span className="muted">Sähköposti</span><span>{user.email}</span></div>
            <div><span className="muted">Maa</span><span>{user.country}</span></div>
            <div><span className="muted">Tunnistautuminen</span><span>{KYC[user.kycStatus] ?? user.kycStatus}</span></div>
            <div><span className="muted">Jäsen alkaen</span><span>{fmtDate(user.createdAt)}</span></div>
          </div>
        </div>
        <div className="card stack">
          <h2>Vaihda salasana</h2>
          <input className="input" type="password" placeholder="Nykyinen salasana" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
          <input className="input" type="password" placeholder="Uusi salasana (väh. 10 merkkiä)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
          <div><button className="btn primary" onClick={() => void changePw()} disabled={!pw.current || pw.next.length < 10}>Vaihda salasana</button></div>
        </div>
        <div className="card stack">
          <h2>Markkinointi</h2>
          <p className="muted small">Lähetämme markkinointia vain, jos olet antanut siihen luvan. Voit perua luvan milloin tahansa.</p>
          <label className="check"><input type="checkbox" checked={user.marketingConsent} onChange={(e) => void marketing(e.target.checked)} /><span>Saa lähettää minulle tarjouksia ja uutisia sähköpostilla</span></label>
        </div>
        <div className="card stack">
          <h2>Tietosuoja</h2>
          <p className="muted small">Voit ladata kaikki sinusta tallennetut tiedot koneluettavassa muodossa (GDPR art. 15 ja 20).</p>
          <div className="row wrap">
            {!DEMO && <button className="btn" onClick={() => void exportData()}>Lataa tietoni (JSON)</button>}
            <button className="btn danger" onClick={() => setClosing(true)}>Sulje tili</button>
          </div>
          <p className="small dim">
            {meta?.moneyMode === 'real' ? 'Rahanpesulain ja kirjanpitolain vuoksi tapahtumatiedot säilytetään lakisääteisen ajan tilin sulkemisen jälkeen.' : 'Suljetun tilin tiedot säilytetään tietosuojaselosteen mukaisesti.'}
          </p>
        </div>
      </div>
      {closing && (
        <Modal title="Sulje tili" onClose={() => setClosing(false)}>
          <div className="stack">
            <p className="muted">Tiliäsi ei voi käyttää sulkemisen jälkeen. Jos haluat pitää taukoa pelaamisesta, käytä mieluummin <Link className="grad" to="/responsible" onClick={() => setClosing(false)}>pelitaukoa tai pelikieltoa</Link>.</p>
            <input className="input" type="password" placeholder="Salasana" value={closePw} onChange={(e) => setClosePw(e.target.value)} />
            <button className="btn danger block" disabled={!closePw} onClick={() => void closeAccount()}>Sulje tili pysyvästi</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
