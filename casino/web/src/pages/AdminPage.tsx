import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { Amount, fmtDate, GAME_LABEL, RequireLogin, TX_LABEL } from '../components/common';
import { Modal } from '../components/Modal';

export default function AdminPage() {
  return <RequireLogin admin><Admin /></RequireLogin>;
}

type Tab = 'overview' | 'risk' | 'players' | 'withdrawals' | 'audit';

function Admin() {
  const [tab, setTab] = useState<Tab>('overview');
  const [userId, setUserId] = useState<number | null>(null);
  return (
    <div className="stack-lg">
      <div className="page-head"><div><h1>Ylläpito</h1><p className="muted">Pelaajat, rahavirrat, riskiseuranta ja lokit</p></div></div>
      <div className="tabs" style={{ maxWidth: 700 }}>
        {([['overview', 'Yleiskuva'], ['risk', 'Riskiseuranta'], ['players', 'Pelaajat'], ['withdrawals', 'Nostot'], ['audit', 'Tapahtumaloki']] as [Tab, string][]).map(([t, l]) => (
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{l}</button>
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
  const [s, setS] = useState<any>(null);
  const [rec, setRec] = useState<any>(null);
  useEffect(() => { api.get('/admin/stats').then(setS); api.get('/admin/reconcile').then(setRec); }, []);
  if (!s) return <div className="center"><span className="spinner" /></div>;
  const ggr = s.games.reduce((a: number, g: any) => a + g.stake - g.payout, 0);
  const maxAbs = Math.max(1, ...s.daily.map((d: any) => Math.abs(d.stake - d.payout)));
  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <div className="card kpi"><div className="label">Pelaajia</div><div className="v">{s.users.total}</div><div className="small dim">+{s.users.new24h} / 24 h</div></div>
        <div className="card kpi"><div className="label">Aktiivisia 24 h</div><div className="v">{s.users.active24h}</div></div>
        <div className="card kpi"><div className="label">Pelikate (GGR) 30 pv</div><div className="v"><Amount v={ggr} /></div></div>
        <div className="card kpi"><div className="label">Pelaajavarat</div><div className="v">{money(s.liabilities)}</div><div className="small dim">{s.pendingWithdrawals} nostoa odottaa</div></div>
      </div>
      <div className="grid grid-2">
        <div className="card stack">
          <h3>Pelikate päivittäin (14 pv)</h3>
          <div className="bars">
            {s.daily.map((d: any) => {
              const v = d.stake - d.payout;
              return <div key={d.day} className={`b ${v < 0 ? 'neg' : ''}`} style={{ height: `${(Math.abs(v) / maxAbs) * 100}%` }} title={`${new Date(d.day).toLocaleDateString('fi-FI')}: ${money(v)}`} />;
            })}
          </div>
        </div>
        <div className="card stack">
          <h3>Pelit (30 pv)</h3>
          <table className="tbl">
            <thead><tr><th>Peli</th><th>Kierrokset</th><th>Panokset</th><th>Toteutunut RTP</th><th>Kate</th></tr></thead>
            <tbody>{s.games.map((g: any) => (
              <tr key={g.game}><td>{GAME_LABEL[g.game]}</td><td>{g.rounds}</td><td>{money(g.stake)}</td><td>{((g.payout / g.stake) * 100).toFixed(1).replace('.', ',')} %</td><td><Amount v={g.stake - g.payout} /></td></tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      {rec && <div className={`tag ${rec.ok ? 'mint' : 'red'}`} style={{ justifySelf: 'start' }}>{rec.ok ? '✓ Saldot täsmäävät kirjanpitoon' : `⚠ ${rec.mismatches.length} lompakon saldo ei täsmää kirjanpitoon`}</div>}
    </div>
  );
}

function Risk({ open }: { open: (id: number) => void }) {
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { api.get('/admin/risk').then((r) => setList(r.players)); }, []);
  return (
    <div className="card stack">
      <p className="muted small">Rahapelilaki velvoittaa seuraamaan pelaamista ja puuttumaan haitallisiin pelitapoihin, ja rahanpesulaki velvoittaa tunnistamaan epätavalliset tapahtumat. Kirjaa jokaisesta toimenpiteestä merkintä pelaajan tietoihin.</p>
      {!list ? <span className="spinner" /> : list.length === 0 ? <div className="empty">Ei riskimerkintöjä.</div> : (
        <table className="tbl">
          <thead><tr><th>Pelaaja</th><th>Havainnot</th><th /></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td>{p.user.displayName}<div className="small dim">{p.user.email}</div></td>
              <td><div className="row wrap" style={{ gap: 6 }}>{p.signals.map((s: any) => <span key={s.code} className={`tag ${s.severity === 'high' ? 'red' : 'gold'}`}>{s.kind === 'aml' ? 'AML · ' : ''}{s.label}</span>)}</div></td>
              <td><button className="btn sm" onClick={() => open(p.id)}>Avaa</button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function Players({ open }: { open: (id: number) => void }) {
  const { money } = useApp();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  useEffect(() => { const t = setTimeout(() => api.get(`/admin/users?q=${encodeURIComponent(q)}`).then((r) => setUsers(r.users)), 200); return () => clearTimeout(t); }, [q]);
  return (
    <div className="card stack">
      <input className="input" placeholder="Hae sähköpostilla tai nimimerkillä" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>ID</th><th>Pelaaja</th><th>Maa</th><th>KYC</th><th>Tila</th><th>Saldo</th><th>Liittynyt</th><th /></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id}>
              <td className="dim">{u.id}</td><td>{u.displayName}<div className="small dim">{u.email}</div></td><td>{u.country}</td><td>{u.kycStatus}</td>
              <td><span className={`tag ${u.status === 'active' ? 'mint' : 'red'}`}>{u.status}</span>{u.role === 'admin' && <span className="tag gold" style={{ marginLeft: 4 }}>admin</span>}</td>
              <td>{money(u.balance)}</td><td>{fmtDate(u.createdAt)}</td><td><button className="btn sm" onClick={() => open(u.id)}>Avaa</button></td>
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
  const [d, setD] = useState<any>(null);
  const [adj, setAdj] = useState({ amount: '', reason: '' });
  const [note, setNote] = useState({ kind: 'rg_contact', text: '' });
  const load = () => api.get(`/admin/users/${id}`).then(setD).catch(onError);
  useEffect(() => { void load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); toast(ok, 'win'); await load(); } catch (e) { onError(e); } };
  if (!d) return <Modal title="Pelaaja" onClose={onClose}><span className="spinner" /></Modal>;
  const u = d.user;
  return (
    <Modal title={u.displayName} onClose={onClose} width={860}>
      <div className="stack">
        <div className="row wrap">
          <span className="tag">{u.email}</span><span className="tag">{u.country}</span><span className="tag">s. {u.dateOfBirth}</span>
          <span className={`tag ${u.status === 'active' ? 'mint' : 'red'}`}>{u.status}</span><span className="tag">KYC: {u.kycStatus}</span>
          <span className="tag gold">Saldo {money(d.balance)}</span>
        </div>
        {d.signals.length > 0 && <div className="row wrap" style={{ gap: 6 }}>{d.signals.map((s: any) => <span key={s.code} className={`tag ${s.severity === 'high' ? 'red' : 'gold'}`}>{s.label}</span>)}</div>}
        <div className="row wrap">
          <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/status`, { status: u.status === 'active' ? 'blocked' : 'active' }), 'Tila päivitetty')}>{u.status === 'active' ? 'Estä tili' : 'Aktivoi tili'}</button>
          <select className="input" style={{ width: 'auto', padding: '6px 10px' }} value={u.kycStatus} onChange={(e) => act(() => api.post(`/admin/users/${id}/kyc`, { status: e.target.value }), 'KYC päivitetty')}>
            {['none', 'pending', 'verified', 'rejected'].map((k) => <option key={k}>{k}</option>)}
          </select>
        </div>
        <div className="grid grid-2">
          <div className="card stack" style={{ padding: 16 }}>
            <h3>Toimenpidemerkintä</h3>
            <select className="input" value={note.kind} onChange={(e) => setNote({ ...note, kind: e.target.value })}>
              <option value="rg_contact">Yhteydenotto pelaamisesta</option><option value="aml_review">AML-tarkistus</option><option value="edd">Varojen alkuperän selvitys</option><option value="note">Muu merkintä</option>
            </select>
            <textarea className="input" rows={2} value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
            <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/notes`, note).then(() => setNote({ ...note, text: '' })), 'Merkintä tallennettu')}>Tallenna</button>
            {d.notes.map((n: any) => <div key={n.id} className="small"><span className="dim">{fmtDate(n.createdAt)} · {n.actor} · {n.kind}</span><div>{n.text}</div></div>)}
          </div>
          <div className="card stack" style={{ padding: 16 }}>
            <h3>Saldokorjaus</h3>
            <input className="input" placeholder="Summa (esim. -5,00)" value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
            <input className="input" placeholder="Syy (kirjataan lokiin)" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} />
            <button className="btn sm" onClick={() => act(() => api.post(`/admin/users/${id}/adjust`, { amount: Math.round(parseFloat(adj.amount.replace(',', '.')) * 100), reason: adj.reason }), 'Saldo korjattu')}>Kirjaa korjaus</button>
          </div>
        </div>
        <h3>Tapahtumat</h3>
        <div className="tbl-wrap" style={{ maxHeight: 260, overflow: 'auto' }}>
          <table className="tbl"><tbody>{d.transactions.map((t: any) => (
            <tr key={t.id}><td>{fmtDate(t.createdAt)}</td><td>{TX_LABEL[t.type]}</td><td><Amount v={t.amount} /></td><td>{money(t.balanceAfter)}</td></tr>
          ))}</tbody></table>
        </div>
        <h3>Loki</h3>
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
  const [list, setList] = useState<any[]>([]);
  const load = () => api.get('/admin/withdrawals').then((r) => setList(r.withdrawals));
  useEffect(() => { void load(); }, []);
  const decide = async (id: number, d: 'approve' | 'reject') => { try { await api.post(`/admin/withdrawals/${id}/${d}`); toast('Käsitelty', 'win'); await load(); } catch (e) { onError(e); } };
  return (
    <div className="card">
      {list.length === 0 ? <div className="empty">Ei nostoja.</div> : (
        <table className="tbl">
          <thead><tr><th>Aika</th><th>Pelaaja</th><th>Summa</th><th>Tila</th><th /></tr></thead>
          <tbody>{list.map((w) => (
            <tr key={w.id}><td>{fmtDate(w.createdAt)}</td><td>{w.email}</td><td>{money(w.amount)}</td><td>{w.status}</td>
              <td>{w.status === 'pending' && <div className="row"><button className="btn sm primary" onClick={() => void decide(w.id, 'approve')}>Hyväksy</button><button className="btn sm danger" onClick={() => void decide(w.id, 'reject')}>Hylkää</button></div>}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function Audit() {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api.get('/admin/audit').then((r) => setList(r.entries)); }, []);
  return (
    <div className="card tbl-wrap">
      <table className="tbl">
        <thead><tr><th>Aika</th><th>Tapahtuma</th><th>Pelaaja</th><th>Tekijä</th><th>Tiedot</th><th>IP</th></tr></thead>
        <tbody>{list.map((a) => (
          <tr key={a.id}><td>{fmtDate(a.createdAt)}</td><td>{a.action}</td><td>{a.userEmail}</td><td>{a.actorEmail}</td><td className="mono dim">{a.details}</td><td className="dim">{a.ip}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
