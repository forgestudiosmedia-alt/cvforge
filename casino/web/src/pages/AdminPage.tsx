import { useEffect, useState } from 'react';
import { api } from '../api';
import { locale, translateError, useLang } from '../i18n';
import { useApp, useErrorHandler } from '../state';

/** Näyttää vain ne toiminnot, joihin roolilla on oikeus. Palvelin tarkistaa oikeudet joka tapauksessa. */
function useCan() {
  const { user } = useApp();
  return (perm: string) => !!user?.permissions.includes(perm);
}
import { Amount, fmtDate, GAME_LABEL, RequireLogin, TX_LABEL } from '../components/common';
import { Modal } from '../components/Modal';

export default function AdminPage() {
  return <RequireLogin admin><Admin /></RequireLogin>;
}

type Tab = 'overview' | 'risk' | 'players' | 'withdrawals' | 'audit';
const TAB_PERM: Record<Tab, string> = { overview: 'stats.read', risk: 'risk.read', players: 'users.read', withdrawals: 'withdrawals.read', audit: 'audit.read' };

function Admin() {
  const { t } = useLang();
  const can = useCan();
  const [tab, setTab] = useState<Tab>('overview');
  const [userId, setUserId] = useState<number | null>(null);
  return (
    <div className="stack-lg">
      <div className="page-head"><div><h1>{t('Ylläpito', 'Admin')}</h1><p className="muted">{t('Pelaajat, rahavirrat, riskiseuranta ja lokit', 'Players, money flows, risk monitoring and logs')}</p></div></div>
      <div className="tabs" style={{ maxWidth: 700 }}>
        {([['overview', t('Yleiskuva', 'Overview')], ['risk', t('Riskiseuranta', 'Risk')], ['players', t('Pelaajat', 'Players')], ['withdrawals', t('Nostot', 'Withdrawals')], ['audit', t('Tapahtumaloki', 'Audit log')]] as [Tab, string][]).filter(([k]) => can(TAB_PERM[k])).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'risk' && <Risk open={setUserId} />}
      {tab === 'players' && <Players open={setUserId} />}
      {tab === 'withdrawals' && <Withdrawals />}
      {tab === 'audit' && <Audit />}
      {userId && <PlayerModal id={userId} onClose={() => setUserId(null)} />}
    </div>
  );
}

function Overview() {
  const { money } = useApp();
  const { t, lang } = useLang();
  const [s, setS] = useState<any>(null);
  const [rec, setRec] = useState<any>(null);
  const can = useCan();
  useEffect(() => { api.get('/admin/stats').then(setS); if (can('reconcile.read')) api.get('/admin/reconcile').then(setRec); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s) return <div className="center"><span className="spinner" /></div>;
  const ggr = s.games.reduce((a: number, g: any) => a + g.stake - g.payout, 0);
  const maxAbs = Math.max(1, ...s.daily.map((d: any) => Math.abs(d.stake - d.payout)));
  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <div className="card kpi"><div className="label">{t('Pelaajia', 'Players')}</div><div className="v">{s.users.total}</div><div className="small dim">+{s.users.new24h} / 24 h</div></div>
        <div className="card kpi"><div className="label">{t('Aktiivisia 24 h', 'Active 24 h')}</div><div className="v">{s.users.active24h}</div></div>
        <div className="card kpi"><div className="label">{t('Pelikate (GGR) 30 pv', 'GGR 30 days')}</div><div className="v"><Amount v={ggr} /></div></div>
        <div className="card kpi"><div className="label">{t('Pelaajavarat', 'Player funds')}</div><div className="v">{money(s.liabilities)}</div><div className="small dim">{s.pendingWithdrawals} {t('nostoa odottaa', 'withdrawals pending')}</div></div>
      </div>
      <div className="grid grid-2">
        <div className="card stack">
          <h3>{t('Pelikate päivittäin (14 pv)', 'Daily GGR (14 days)')}</h3>
          <div className="bars">
            {s.daily.map((d: any) => {
              const v = d.stake - d.payout;
              return <div key={d.day} className={`b ${v < 0 ? 'neg' : ''}`} style={{ height: `${(Math.abs(v) / maxAbs) * 100}%` }} title={`${new Date(d.day).toLocaleDateString(locale())}: ${money(v)}`} />;
            })}
          </div>
        </div>
        <div className="card stack">
          <h3>{t('Pelit (30 pv)', 'Games (30 days)')}</h3>
          <table className="tbl">
            <thead><tr><th>{t('Peli', 'Game')}</th><th>{t('Kierrokset', 'Rounds')}</th><th>{t('Panokset', 'Stakes')}</th><th>{t('Toteutunut RTP', 'Actual RTP')}</th><th>{t('Kate', 'GGR')}</th></tr></thead>
            <tbody>{s.games.map((g: any) => (
              <tr key={g.game}><td>{GAME_LABEL[g.game]}</td><td>{g.rounds}</td><td>{money(g.stake)}</td><td>{lang === 'fi' ? `${((g.payout / g.stake) * 100).toFixed(1).replace('.', ',')} %` : `${((g.payout / g.stake) * 100).toFixed(1)}%`}</td><td><Amount v={g.stake - g.payout} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      {rec && <div className={`tag ${rec.ok ? 'mint' : 'red'}`} style={{ justifySelf: 'start' }}>{rec.ok ? t('✓ Saldot täsmäävät kirjanpitoon', '✓ Balances reconcile with the ledger') : t(`⚠ ${rec.mismatches.length} lompakon saldo ei täsmää kirjanpitoon`, `⚠ ${rec.mismatches.length} wallet balances do not reconcile with the ledger`)}</div>}
    </div>
  );
}

function Risk({ open }: { open: (id: number) => void }) {
  const { t } = useLang();
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { api.get('/admin/risk').then((r) => setList(r.players)); }, []);
  return (
    <div className="card stack">
      <p className="muted small">{t('Rahapelilaki velvoittaa seuraamaan pelaamista ja puuttumaan haitallisiin pelitapoihin, ja rahanpesulaki velvoittaa tunnistamaan epätavalliset tapahtumat. Kirjaa jokaisesta toimenpiteestä merkintä pelaajan tietoihin.', 'Gambling law requires monitoring play and intervening in harmful patterns, and anti-money-laundering law requires identifying unusual transactions. Record a note on the player for every action taken.')}</p>
      {!list ? <span className="spinner" /> : list.length === 0 ? <div className="empty">{t('Ei riskimerkintöjä.', 'No risk signals.')}</div> : (
        <table className="tbl">
          <thead><tr><th>{t('Pelaaja', 'Player')}</th><th>{t('Havainnot', 'Signals')}</th><th /></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td>{p.user.displayName}<div className="small dim">{p.user.email}</div></td>
              <td><div className="row wrap" style={{ gap: 6 }}>{p.signals.map((s: any) => <span key={s.code} className={`tag ${s.severity === 'high' ? 'red' : 'gold'}`}>{s.kind === 'aml' ? 'AML · ' : ''}{translateError(s.label)}</span>)}</div></td>
              <td><button className="btn sm" onClick={() => open(p.id)}>{t('Avaa', 'Open')}</button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function Players({ open }: { open: (id: number) => void }) {
  const { money } = useApp();
  const { t } = useLang();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  useEffect(() => { const id = setTimeout(() => api.get(`/admin/users?q=${encodeURIComponent(q)}`).then((r) => setUsers(r.users)), 200); return () => clearTimeout(id); }, [q]);
  return (
    <div className="card stack">
      <input className="input" placeholder={t('Hae sähköpostilla tai nimimerkillä', 'Search by email or display name')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>ID</th><th>{t('Pelaaja', 'Player')}</th><th>{t('Maa', 'Country')}</th><th>KYC</th><th>{t('Tila', 'Status')}</th><th>{t('Saldo', 'Balance')}</th><th>{t('Liittynyt', 'Joined')}</th><th /></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id}>
              <td className="dim">{u.id}</td><td>{u.displayName}<div className="small dim">{u.email}</div></td><td>{u.country}</td><td>{u.kycStatus}</td>
              <td><span className={`tag ${u.status === 'active' ? 'mint' : 'red'}`}>{u.status}</span>{u.role !== 'player' && <span className="tag gold" style={{ marginLeft: 4 }}>{u.role}</span>}</td>
              <td>{money(u.balance)}</td><td>{fmtDate(u.createdAt)}</td><td><button className="btn sm" onClick={() => open(u.id)}>{t('Avaa', 'Open')}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

function PlayerModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { money, toast } = useApp();
  const onError = useErrorHandler();
  const { t } = useLang();
  const [d, setD] = useState<any>(null);
  const [adj, setAdj] = useState({ amount: '', reason: '' });
  const [note, setNote] = useState({ kind: 'rg_contact', text: '' });
  const can = useCan();
  const load = () => api.get(`/admin/users/${id}`).then(setD).catch(onError);
  useEffect(() => { void load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); toast(ok, 'win'); await load(); } catch (e) { onError(e); } };
  if (!d) return <Modal title={t('Pelaaja', 'Player')} onClose={onClose}><span className="spinner" /></Modal>;
  const u = d.user;
  return (
    <Modal title={u.displayName} onClose={onClose} width={860}>
      <div className="stack">
        <div className="row wrap">
          <span className="tag">{u.email}</span><span className="tag">{u.country}</span><span className="tag">{t('s.', 'b.')} {u.dateOfBirth}</span>
          <span className={`tag ${u.status === 'active' ? 'mint' : 'red'}`}>{u.status}</span><span className="tag">KYC: {u.kycStatus}</span>
          <span className="tag gold">{t('Saldo', 'Balance')} {money(d.balance)}</span>
        </div>
        {d.signals.length > 0 && <div className="row wrap" style={{ gap: 6 }}>{d.signals.map((s: any) => <span key={s.code} className={`tag ${s.severity === 'high' ? 'red' : 'gold'}`}>{translateError(s.label)}</span>)}</div>}
        <div className="row wrap">
          {can('users.status') && <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/status`, { status: u.status === 'active' ? 'blocked' : 'active' }), t('Tila päivitetty', 'Status updated'))}>{u.status === 'active' ? t('Estä tili', 'Block account') : t('Aktivoi tili', 'Activate account')}</button>}
          {can('users.kyc') && <select className="input" style={{ width: 'auto', padding: '6px 10px' }} value={u.kycStatus} onChange={(e) => act(() => api.post(`/admin/users/${id}/kyc`, { status: e.target.value }), t('KYC päivitetty', 'KYC updated'))}>
            {['none', 'pending', 'verified', 'rejected'].map((k) => <option key={k}>{k}</option>)}
          </select>}
        </div>
        <div className="grid grid-2">
          {can('notes.write') && <div className="card stack" style={{ padding: 16 }}>
            <h3>{t('Toimenpidemerkintä', 'Action note')}</h3>
            <select className="input" value={note.kind} onChange={(e) => setNote({ ...note, kind: e.target.value })}>
              <option value="rg_contact">{t('Yhteydenotto pelaamisesta', 'Contact about gambling')}</option><option value="aml_review">{t('AML-tarkistus', 'AML review')}</option><option value="edd">{t('Varojen alkuperän selvitys', 'Source of funds check')}</option><option value="note">{t('Muu merkintä', 'Other note')}</option>
            </select>
            <textarea className="input" rows={2} value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
            <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/notes`, note).then(() => setNote({ ...note, text: '' })), t('Merkintä tallennettu', 'Note saved'))}>{t('Tallenna', 'Save')}</button>
            {d.notes.map((n: any) => <div key={n.id} className="small"><span className="dim">{fmtDate(n.createdAt)} · {n.actor} · {n.kind}</span><div>{n.text}</div></div>)}
          </div>}
          {can('users.adjust') && <div className="card stack" style={{ padding: 16 }}>
            <h3>{t('Saldokorjaus', 'Balance adjustment')}</h3>
            <input className="input" placeholder={t('Summa (esim. -5,00)', 'Amount (e.g. -5.00)')} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
            <input className="input" placeholder={t('Syy (kirjataan lokiin)', 'Reason (logged)')} value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
            <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/adjust`, { amount: Math.round(parseFloat(adj.amount.replace(',', '.')) * 100), reason: adj.reason }), t('Saldo korjattu', 'Balance adjusted'))}>{t('Kirjaa korjaus', 'Record adjustment')}</button>
          </div>}
        </div>
        <h3>{t('Tapahtumat', 'Transactions')}</h3>
        <div className="tbl-wrap" style={{ maxHeight: 260, overflow: 'auto' }}>
          <table className="tbl"><tbody>{d.transactions.map((x: any) => (
            <tr key={x.id}><td>{fmtDate(x.createdAt)}</td><td>{TX_LABEL[x.type]}</td><td><Amount v={x.amount} /></td><td>{money(x.balanceAfter)}</td></tr>
          ))}</tbody></table>
        </div>
        <h3>{t('Loki', 'Log')}</h3>
        <div className="tbl-wrap" style={{ maxHeight: 200, overflow: 'auto' }}>
          <table className="tbl"><tbody>{d.audit.map((a: any) => (
            <tr key={a.id}><td>{fmtDate(a.createdAt)}</td><td>{a.action}</td><td className="mono dim">{a.details}</td><td className="dim">{a.ip}</td></tr>
          ))}</tbody></table>
        </div>
      </div>
    </Modal>
  );
}

function Withdrawals() {
  const { money, toast } = useApp();
  const onError = useErrorHandler();
  const { t } = useLang();
  const can = useCan();
  const [list, setList] = useState<any[]>([]);
  const load = () => api.get('/admin/withdrawals').then((r) => setList(r.withdrawals));
  useEffect(() => { void load(); }, []);
  const decide = async (id: number, d: 'approve' | 'reject') => { try { await api.post(`/admin/withdrawals/${id}/${d}`); toast(t('Käsitelty', 'Processed'), 'win'); await load(); } catch (e) { onError(e); } };
  return (
    <div className="card">
      {list.length === 0 ? <div className="empty">{t('Ei nostoja.', 'No withdrawals.')}</div> : (
        <table className="tbl">
          <thead><tr><th>{t('Aika', 'Time')}</th><th>{t('Pelaaja', 'Player')}</th><th>{t('Summa', 'Amount')}</th><th>{t('Tila', 'Status')}</th><th /></tr></thead>
          <tbody>{list.map((w) => (
            <tr key={w.id}><td>{fmtDate(w.createdAt)}</td><td>{w.email}</td><td>{money(w.amount)}</td><td>{w.status}</td>
              <td>{w.status === 'pending' && can('withdrawals.decide') && <div className="row"><button className="btn sm primary" onClick={() => void decide(w.id, 'approve')}>{t('Hyväksy', 'Approve')}</button><button className="btn sm danger" onClick={() => void decide(w.id, 'reject')}>{t('Hylkää', 'Reject')}</button></div>}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function Audit() {
  const { t } = useLang();
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api.get('/admin/audit').then((r) => setList(r.entries)); }, []);
  return (
    <div className="card tbl-wrap">
      <table className="tbl">
        <thead><tr><th>{t('Aika', 'Time')}</th><th>{t('Tapahtuma', 'Event')}</th><th>{t('Pelaaja', 'Player')}</th><th>{t('Tekijä', 'Actor')}</th><th>{t('Tiedot', 'Details')}</th><th>IP</th></tr></thead>
        <tbody>{list.map((a) => (
          <tr key={a.id}><td>{fmtDate(a.createdAt)}</td><td>{a.action}</td><td>{a.userEmail}</td><td>{a.actorEmail}</td><td className="mono dim">{a.details}</td><td className="dim">{a.ip}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
