import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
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
  const { t } = useLang();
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
      <div className="page-head"><div><h1>{t('Lompakko', 'Wallet')}</h1><p className="muted">{t('Saldo, rahansiirrot ja pelaamisesi yhteenveto', 'Balance, transactions and a summary of your play')}</p></div></div>
      <div className="grid grid-3">
        <div className="card kpi"><div className="label">{t('Saldo', 'Balance')}</div><div className="v grad">{money(w.balance)}</div></div>
        <div className="card kpi"><div className="label">{t('Tulos 30 pv', 'Net 30 days')}</div><div className="v">{sum ? <Amount v={sum.month.net} /> : '–'}</div></div>
        <div className="card kpi"><div className="label">{t('Kierroksia 30 pv', 'Rounds 30 days')}</div><div className="v">{sum?.month.rounds ?? '–'}</div></div>
      </div>

      {play ? (
        <div className="card stack">
          <h2>{t('Leikkiraha', 'Play money')}</h2>
          <p className="muted">{t(`Pelirahalla ei ole rahallista arvoa, eikä sitä voi nostaa. Kun saldo laskee alle ${money(w.refillBelow)}, voit täyttää sen uudelleen.`, `Play money has no monetary value and cannot be withdrawn. When your balance drops below ${money(w.refillBelow)}, you can refill it.`)}</p>
          <div><button className="btn primary" disabled={!w.canRefill || busy} onClick={() => run(() => api.post('/wallet/refill'), t('Saldo täytetty', 'Balance refilled'))}>{t('Täytä pelisaldo', 'Refill play balance')}</button></div>
        </div>
      ) : (
        <div className="grid grid-2">
          <div className="card stack">
            <h2>{t('Talletus ja nosto', 'Deposit and withdraw')}</h2>
            {w.kycStatus !== 'verified' ? (
              <>
                <p className="muted">{t('Laki edellyttää vahvaa tunnistautumista ennen pelaamista, talletuksia ja nostoja.', 'The law requires strong identity verification before playing, depositing or withdrawing.')}</p>
                <button className="btn primary" disabled={busy || !w.kycAvailable} onClick={() => run(() => api.post('/wallet/kyc'), t('Tunnistautuminen valmis', 'Identity verified'))}>{t('Tunnistaudu pankkitunnuksilla', 'Verify with online banking')}</button>
              </>
            ) : !user?.hasDepositLimits ? (
              <>
                <p className="muted">{t('Aseta itsellesi talletusraja ennen ensimmäistä talletusta.', 'Set yourself a deposit limit before your first deposit.')}</p>
                <Link to="/responsible" className="btn primary">{t('Aseta talletusraja', 'Set a deposit limit')}</Link>
              </>
            ) : (
              <>
                <div className="field"><label>{t('Summa (€)', 'Amount (€)')}</label><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
                <div className="chip-row">{[20, 50, 100, 200].map((v) => <button key={v} className="btn sm" onClick={() => setAmount(String(v))}>{t(`${v} €`, `€${v}`)}</button>)}</div>
                <div className="row">
                  <button className="btn primary block" disabled={busy || !w.paymentsAvailable} onClick={() => run(() => api.post('/wallet/deposit', { amount: minor }), t('Talletus vastaanotettu', 'Deposit received'))}>{t('Talleta', 'Deposit')}</button>
                  <button className="btn block" disabled={busy || !w.paymentsAvailable} onClick={() => run(() => api.post('/wallet/withdraw', { amount: minor }), t('Nostopyyntö lähetetty', 'Withdrawal requested'))}>{t('Nosta', 'Withdraw')}</button>
                </div>
                <p className="small dim">{t('Nostot käsitellään yleensä saman päivän aikana ja maksetaan samalle tilille, jolta talletus tehtiin.', 'Withdrawals are usually processed the same day and paid to the account the deposit came from.')}</p>
              </>
            )}
          </div>
          <div className="card stack">
            <h2>{t('Maksut', 'Payments')}</h2>
            {w.payments.length === 0 ? <p className="muted">{t('Ei maksuja vielä.', 'No payments yet.')}</p> : (
              <table className="tbl"><tbody>
                {w.payments.map((p: any) => (
                  <tr key={p.id}>
                    <td>{p.direction === 'deposit' ? t('Talletus', 'Deposit') : t('Nosto', 'Withdrawal')}</td>
                    <td>{money(p.amount)}</td>
                    <td><span className={`tag ${p.status === 'completed' ? 'mint' : p.status === 'pending' ? 'gold' : ''}`}>{({ pending: t('Käsittelyssä', 'Pending'), completed: t('Valmis', 'Completed'), failed: t('Hylätty', 'Failed'), cancelled: t('Peruttu', 'Cancelled') } as any)[p.status]}</span></td>
                    <td>{p.direction === 'withdrawal' && p.status === 'pending' && <button className="btn sm" onClick={() => run(() => api.post(`/wallet/withdraw/${p.id}/cancel`), t('Nosto peruttu', 'Withdrawal cancelled'))}>{t('Peru', 'Cancel')}</button>}</td>
                  </tr>
                ))}
              </tbody></table>
            )}
          </div>
        </div>
      )}

      {sum && (
        <div className="card stack">
          <h2>{t('Pelaamisesi yhteenveto', 'Your play summary')}</h2>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>{t('Jakso', 'Period')}</th><th>{play ? t('Täytöt', 'Refills') : t('Talletukset', 'Deposits')}</th><th>{t('Nostot', 'Withdrawals')}</th><th>{t('Panokset', 'Stakes')}</th><th>{t('Voitot', 'Wins')}</th><th>{t('Tulos', 'Net')}</th></tr></thead>
              <tbody>
                {([['24 h', sum.day], [t('30 päivää', '30 days'), sum.month], [t('12 kuukautta', '12 months'), sum.year]] as [string, Period][]).map(([l, p]) => (
                  <tr key={l}><td>{l}</td><td>{money(p.deposits)}</td><td>{money(p.withdrawals)}</td><td>{money(p.bets)}</td><td>{money(p.wins)}</td><td><Amount v={p.net} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>{t('Tapahtumat', 'Transactions')}</h2>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>{t('Aika', 'Time')}</th><th>{t('Tapahtuma', 'Type')}</th><th>{t('Summa', 'Amount')}</th><th>{t('Saldo', 'Balance')}</th></tr></thead>
            <tbody>
              {w.transactions.map((x: any) => (
                <tr key={x.id}><td>{fmtDate(x.createdAt)}</td><td>{TX_LABEL[x.type] ?? x.type}{x.refType === 'round' ? <span className="dim"> #{x.refId}</span> : null}</td><td><Amount v={x.amount} /></td><td>{money(x.balanceAfter)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
