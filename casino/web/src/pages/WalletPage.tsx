import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { Amount, fmtDate, RequireLogin, TX_LABEL } from '../components/common';

interface Period { deposits: number; withdrawals: number; bets: number; wins: number; net: number; rounds: number }

export default function WalletPage() {
  return <RequireLogin><Wallet /></RequireLogin>;
}

function Wallet() {
  const { user, money, setBalance, toast, refresh } = useApp();
  const onError = useErrorHandler();
  const [w, setW] = useState<any>(null);
  const [sum, setSum] = useState<{ day: Period; month: Period; year: Period } | null>(null);
  const [amount, setAmount] = useState('50');
  const [busy, setBusy] = useState(false);

  const load = () => {
    api.get('/wallet').then(setW).catch(onError);
    api.get('/wallet/summary').then(setSum).catch(() => {});
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(fn: () => Promise<any>, ok: string) {
    setBusy(true);
    try { const r = await fn(); if (r?.balance !== undefined) setBalance(r.balance); toast(ok, 'win'); load(); await refresh(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  }
  const minor = Math.round(parseFloat(amount.replace(',', '.')) * 100) || 0;

  if (!w) return <div className="center"><span className="spinner" /></div>;
  const play = w.moneyMode === 'play';

  return (
    <div className="stack-lg">
      <div className="page-head"><div><h1>Lompakko</h1><p className="muted">Saldo, rahansiirrot ja pelaamisesi yhteenveto</p></div></div>
      <div className="grid grid-3">
        <div className="card kpi"><div className="label">Saldo</div><div className="v grad">{money(w.balance)}</div></div>
        <div className="card kpi"><div className="label">Tulos 30 pv</div><div className="v">{sum ? <Amount v={sum.month.net} /> : '–'}</div></div>
        <div className="card kpi"><div className="label">Kierroksia 30 pv</div><div className="v">{sum?.month.rounds ?? '–'}</div></div>
      </div>

      {play ? (
        <div className="card stack">
          <h2>Leikkiraha</h2>
          <p className="muted">Pelirahalla ei ole rahallista arvoa, eikä sitä voi nostaa. Kun saldo laskee alle {money(w.refillBelow)}, voit täyttää sen uudelleen.</p>
          <div><button className="btn primary" disabled={!w.canRefill || busy} onClick={() => run(() => api.post('/wallet/refill'), 'Saldo täytetty')}>Täytä pelisaldo</button></div>
        </div>
      ) : (
        <div className="grid grid-2">
          <div className="card stack">
            <h2>Talletus ja nosto</h2>
            {w.kycStatus !== 'verified' ? (
              <>
                <p className="muted">Laki edellyttää vahvaa tunnistautumista ennen pelaamista, talletuksia ja nostoja.</p>
                <button className="btn primary" disabled={busy || !w.kycAvailable} onClick={() => run(() => api.post('/wallet/kyc'), 'Tunnistautuminen valmis')}>Tunnistaudu pankkitunnuksilla</button>
              </>
            ) : !user?.hasDepositLimits ? (
              <>
                <p className="muted">Aseta itsellesi talletusraja ennen ensimmäistä talletusta.</p>
                <Link to="/responsible" className="btn primary">Aseta talletusraja</Link>
              </>
            ) : (
              <>
                <div className="field"><label>Summa (€)</label><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
                <div className="chip-row">{[20, 50, 100, 200].map((v) => <button key={v} className="btn sm" onClick={() => setAmount(String(v))}>{v} €</button>)}</div>
                <div className="row">
                  <button className="btn primary block" disabled={busy || !w.paymentsAvailable} onClick={() => run(() => api.post('/wallet/deposit', { amount: minor }), 'Talletus vastaanotettu')}>Talleta</button>
                  <button className="btn block" disabled={busy || !w.paymentsAvailable} onClick={() => run(() => api.post('/wallet/withdraw', { amount: minor }), 'Nostopyyntö lähetetty')}>Nosta</button>
                </div>
                <p className="small dim">Nostot käsitellään yleensä saman päivän aikana ja maksetaan samalle tilille, jolta talletus tehtiin.</p>
              </>
            )}
          </div>
          <div className="card stack">
            <h2>Maksut</h2>
            {w.payments.length === 0 ? <p className="muted">Ei maksuja vielä.</p> : (
              <table className="tbl"><tbody>
                {w.payments.map((p: any) => (
                  <tr key={p.id}>
                    <td>{p.direction === 'deposit' ? 'Talletus' : 'Nosto'}</td>
                    <td>{money(p.amount)}</td>
                    <td><span className={`tag ${p.status === 'completed' ? 'mint' : p.status === 'pending' ? 'gold' : ''}`}>{({ pending: 'Käsittelyssä', completed: 'Valmis', failed: 'Hylätty', cancelled: 'Peruttu' } as any)[p.status]}</span></td>
                    <td>{p.direction === 'withdrawal' && p.status === 'pending' && <button className="btn sm" onClick={() => run(() => api.post(`/wallet/withdraw/${p.id}/cancel`), 'Nosto peruttu')}>Peru</button>}</td>
                  </tr>
                ))}
              </tbody></table>
            )}
          </div>
        </div>
      )}

      {sum && (
        <div className="card stack">
          <h2>Pelaamisesi yhteenveto</h2>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Jakso</th><th>{play ? 'Täytöt' : 'Talletukset'}</th><th>Nostot</th><th>Panokset</th><th>Voitot</th><th>Tulos</th></tr></thead>
              <tbody>
                {([['24 h', sum.day], ['30 päivää', sum.month], ['12 kuukautta', sum.year]] as [string, Period][]).map(([l, p]) => (
                  <tr key={l}><td>{l}</td><td>{money(p.deposits)}</td><td>{money(p.withdrawals)}</td><td>{money(p.bets)}</td><td>{money(p.wins)}</td><td><Amount v={p.net} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>Tapahtumat</h2>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Aika</th><th>Tapahtuma</th><th>Summa</th><th>Saldo</th></tr></thead>
            <tbody>
              {w.transactions.map((t: any) => (
                <tr key={t.id}><td>{fmtDate(t.createdAt)}</td><td>{TX_LABEL[t.type] ?? t.type}{t.refType === 'round' ? <span className="dim"> #{t.refId}</span> : null}</td><td><Amount v={t.amount} /></td><td>{money(t.balanceAfter)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
