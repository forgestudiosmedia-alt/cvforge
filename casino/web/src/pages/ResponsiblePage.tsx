import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate, GAME_LABEL } from '../components/common';
import { Modal } from '../components/Modal';

type Limits = Record<string, number | null | undefined>;
const MONEY_KEYS: [string, string][] = [
  ['depositDay', 'Talletusraja / vrk'], ['depositWeek', 'Talletusraja / viikko'], ['depositMonth', 'Talletusraja / kk'],
  ['lossDay', 'Tappioraja / vrk'], ['lossWeek', 'Tappioraja / viikko'], ['lossMonth', 'Tappioraja / kk'],
];

export default function ResponsiblePage() {
  const { user } = useApp();
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1>Vastuullinen pelaaminen</h1>
          <p className="muted">Pelaamisen tulee olla viihdettä. Aseta rajat ennen kuin pelaat, ja pidä taukoja.</p>
        </div>
      </div>
      {user ? <Tools /> : <div className="card"><p className="muted">Kirjaudu sisään asettaaksesi rajoja. Alla tietoa ja apua.</p></div>}
      <div className="grid grid-2">
        <div className="card stack">
          <h2>Merkkejä, joihin kannattaa kiinnittää huomiota</h2>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
            <li>Pelaat suuremmilla summilla kuin aioit tai yrität voittaa tappiot takaisin.</li>
            <li>Pelaaminen vie aikaa työltä, opinnoilta, ihmissuhteilta tai unelta.</li>
            <li>Lainaat rahaa pelaamiseen tai salaat pelaamistasi läheisiltä.</li>
            <li>Tunnet ahdistusta, syyllisyyttä tai ärtymystä, kun et pelaa.</li>
          </ul>
        </div>
        <div className="card stack">
          <h2>Apua saatavilla</h2>
          <p className="muted"><b style={{ color: 'var(--text)' }}>Peluuri</b> – maksuton auttava puhelin ja chat pelaajille ja läheisille: peluuri.fi, puh. 0800 100 101.</p>
          <p className="muted"><b style={{ color: 'var(--text)' }}>Peliklinikka</b> – maksutonta tukea ja hoitoa rahapelihaittoihin: peliklinikka.fi.</p>
          <p className="muted"><b style={{ color: 'var(--text)' }}>Keskitetty pelikielto</b> – voit asettaa pelikiellon kaikkiin luvanhaltijoiden peleihin kerralla valtakunnallisen pelikieltorekisterin kautta.</p>
        </div>
      </div>
    </div>
  );
}

function Tools() {
  const { money, toast, refresh, user } = useApp();
  const onError = useErrorHandler();
  const nav = useNavigate();
  const [rg, setRg] = useState<any>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<null | { kind: 'cool' | 'exclude'; value: number }>(null);
  const cur = user?.currency === 'EUR' ? '€' : 'FUN';

  const load = () => api.get('/rg').then((r) => {
    setRg(r);
    const f: Record<string, string> = {};
    for (const [k] of MONEY_KEYS) f[k] = r.limits[k] ? String(r.limits[k] / 100) : '';
    f.sessionMinutes = r.limits.sessionMinutes ? String(r.limits.sessionMinutes) : '';
    f.realityCheckMinutes = r.limits.realityCheckMinutes ? String(r.limits.realityCheckMinutes) : '';
    setForm(f);
  });
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    const changes: Limits = {};
    for (const [k] of MONEY_KEYS) changes[k] = form[k] ? Math.round(parseFloat(form[k].replace(',', '.')) * 100) : null;
    changes.sessionMinutes = form.sessionMinutes ? parseInt(form.sessionMinutes) : null;
    changes.realityCheckMinutes = form.realityCheckMinutes ? parseInt(form.realityCheckMinutes) : null;
    try {
      const r = await api.post('/rg/limits', changes);
      toast(r.delayed.length ? 'Tiukennukset voimassa heti. Rajojen nostot tulevat voimaan 24 tunnin kuluttua.' : 'Rajat tallennettu', 'win');
      await load(); await refresh();
    } catch (e) { onError(e); }
  }

  async function toggleGame(g: string) {
    const next = rg.excludedGames.includes(g) ? rg.excludedGames.filter((x: string) => x !== g) : [...rg.excludedGames, g];
    try {
      const r = await api.post('/rg/excluded-games', { games: next });
      toast(r.delayed ? 'Pelin avaaminen tulee voimaan 24 tunnin kuluttua.' : 'Peli suljettu', 'win');
      await load();
    } catch (e) { onError(e); }
  }

  async function doConfirm() {
    if (!confirm) return;
    try {
      if (confirm.kind === 'cool') await api.post('/rg/cool-off', { hours: confirm.value });
      else await api.post('/rg/self-exclude', { months: confirm.value, confirm: true });
      setConfirm(null); await refresh(); nav('/');
      toast(confirm.kind === 'cool' ? 'Pelitauko alkoi. Sinut on kirjattu ulos.' : 'Tili suljettu pelaamiselta.', 'info');
    } catch (e) { onError(e); }
  }

  if (!rg) return <div className="center"><span className="spinner" /></div>;
  const pend = (k: string) => rg.pending[k] && <span className="small" style={{ color: 'var(--gold)' }}>Muutos voimaan {fmtDate(rg.pending[k].effectiveAt)}</span>;
  const usageOf: Record<string, number> = rg.usage;

  return (
    <>
      <div className="card stack">
        <div className="row spread wrap">
          <h2>Raha- ja aikarajat</h2>
          <span className="small muted">Rajan tiukennus on voimassa heti, löysennys 24 tunnin kuluttua.</span>
        </div>
        <div className="grid grid-3">
          {MONEY_KEYS.map(([k, label]) => {
            const lim = rg.limits[k];
            const used = usageOf[k] ?? 0;
            return (
              <div className="field" key={k}>
                <label>{label} ({cur})</label>
                <input className="input" inputMode="decimal" placeholder="Ei rajaa" value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                {lim ? (
                  <>
                    <div className="progress"><div style={{ width: `${Math.min(100, (Math.max(0, used) / lim) * 100)}%` }} /></div>
                    <span className="small dim">Käytetty {money(Math.max(0, used))} / {money(lim)}</span>
                  </>
                ) : null}
                {pend(k)}
              </div>
            );
          })}
          <div className="field">
            <label>Pelisession enimmäiskesto (min)</label>
            <input className="input" inputMode="numeric" placeholder="Ei rajaa" value={form.sessionMinutes ?? ''} onChange={(e) => setForm({ ...form, sessionMinutes: e.target.value })} />
            {pend('sessionMinutes')}
          </div>
          <div className="field">
            <label>Muistutus peliajasta (min välein)</label>
            <input className="input" inputMode="numeric" placeholder="Ei muistutusta" value={form.realityCheckMinutes ?? ''} onChange={(e) => setForm({ ...form, realityCheckMinutes: e.target.value })} />
          </div>
        </div>
        <div><button className="btn primary" onClick={() => void save()}>Tallenna rajat</button></div>
      </div>

      <div className="card stack">
        <h2>Sulje yksittäisiä pelejä</h2>
        <p className="muted small">Voit sulkea itseltäsi tietyt pelit. Sulkeminen on voimassa heti, avaaminen 24 tunnin kuluttua.</p>
        <div className="row wrap">
          {Object.entries(GAME_LABEL).map(([g, label]) => (
            <button key={g} className={`btn ${rg.excludedGames.includes(g) ? 'danger' : ''}`} onClick={() => void toggleGame(g)}>
              {rg.excludedGames.includes(g) ? '🚫 ' : ''}{label}
            </button>
          ))}
        </div>
        {pend('excludedGames')}
      </div>

      <div className="grid grid-2">
        <div className="card stack">
          <h2>Pelitauko</h2>
          <p className="muted small">Lyhyt tauko pelaamisesta. Sinut kirjataan ulos, etkä voi pelata tai tallettaa tauon aikana.</p>
          <div className="row wrap">
            {[[24, '24 tuntia'], [72, '3 päivää'], [168, '7 päivää'], [720, '30 päivää']].map(([h, l]) => (
              <button key={h} className="btn" onClick={() => setConfirm({ kind: 'cool', value: h as number })}>{l}</button>
            ))}
          </div>
        </div>
        <div className="card stack">
          <h2>Sulje tili pelaamiselta</h2>
          <p className="muted small">Tilin sulkemista ei voi perua ennen kuin valittu aika on kulunut.</p>
          <div className="row wrap">
            {[[6, '6 kk'], [12, '1 vuosi'], [60, '5 vuotta'], [0, 'Pysyvästi']].map(([m, l]) => (
              <button key={m} className="btn danger" onClick={() => setConfirm({ kind: 'exclude', value: m as number })}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      {confirm && (
        <Modal title={confirm.kind === 'cool' ? 'Aloitetaanko pelitauko?' : 'Suljetaanko tili pelaamiselta?'} onClose={() => setConfirm(null)}>
          <div className="stack">
            <p className="muted">
              {confirm.kind === 'cool'
                ? `Et voi kirjautua pelaamaan seuraavan ${confirm.value >= 168 ? `${confirm.value / 24} päivän` : `${confirm.value} tunnin`} aikana.`
                : confirm.value === 0 ? 'Tili suljetaan pysyvästi pelaamiselta. Tätä ei voi perua.' : `Tili suljetaan ${confirm.value} kuukaudeksi. Sulkemista ei voi perua ennen määräajan päättymistä.`}
            </p>
            <div className="row">
              <button className="btn danger block" onClick={() => void doConfirm()}>Vahvista</button>
              <button className="btn block" onClick={() => setConfirm(null)}>Peruuta</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
