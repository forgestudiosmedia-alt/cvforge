import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate, GAME_LABEL } from '../components/common';
import { Modal } from '../components/Modal';

type Limits = Record<string, number | null | undefined>;
const MONEY_KEYS: [string, string, string][] = [
  ['depositDay', 'Talletusraja / vrk', 'Deposit limit / day'], ['depositWeek', 'Talletusraja / viikko', 'Deposit limit / week'],
  ['depositMonth', 'Talletusraja / kk', 'Deposit limit / month'], ['lossDay', 'Tappioraja / vrk', 'Loss limit / day'],
  ['lossWeek', 'Tappioraja / viikko', 'Loss limit / week'], ['lossMonth', 'Tappioraja / kk', 'Loss limit / month'],
];

export default function ResponsiblePage() {
  const { user } = useApp();
  const { t } = useLang();
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <h1>{t('Vastuullinen pelaaminen', 'Responsible gaming')}</h1>
          <p className="muted">{t('Pelaamisen tulee olla viihdettä. Aseta rajat ennen kuin pelaat, ja pidä taukoja.', 'Gambling should be entertainment. Set your limits before you play, and take breaks.')}</p>
        </div>
      </div>
      {user ? <Tools /> : <div className="card"><p className="muted">{t('Kirjaudu sisään asettaaksesi rajoja. Alla tietoa ja apua.', 'Sign in to set limits. Information and help below.')}</p></div>}
      <div className="grid grid-2">
        <div className="card stack">
          <h2>{t('Merkkejä, joihin kannattaa kiinnittää huomiota', 'Warning signs to look out for')}</h2>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
            <li>{t('Pelaat suuremmilla summilla kuin aioit tai yrität voittaa tappiot takaisin.', 'You play with more than you meant to, or try to win back your losses.')}</li>
            <li>{t('Pelaaminen vie aikaa työltä, opinnoilta, ihmissuhteilta tai unelta.', 'Gambling takes time away from work, studies, relationships or sleep.')}</li>
            <li>{t('Lainaat rahaa pelaamiseen tai salaat pelaamistasi läheisiltä.', 'You borrow money to gamble or hide your gambling from people close to you.')}</li>
            <li>{t('Tunnet ahdistusta, syyllisyyttä tai ärtymystä, kun et pelaa.', 'You feel anxious, guilty or irritable when you are not playing.')}</li>
          </ul>
        </div>
        <div className="card stack">
          <h2>{t('Apua saatavilla', 'Help is available')}</h2>
          <p className="muted"><b style={{ color: 'var(--text)' }}>Peluuri</b> – {t('maksuton auttava puhelin ja chat pelaajille ja läheisille: peluuri.fi, puh. 0800 100 101.', 'a free helpline and chat for players and their loved ones: peluuri.fi, tel. 0800 100 101.')}</p>
          <p className="muted"><b style={{ color: 'var(--text)' }}>Peliklinikka</b> – {t('maksutonta tukea ja hoitoa rahapelihaittoihin: peliklinikka.fi.', 'free support and treatment for gambling harm: peliklinikka.fi.')}</p>
          <p className="muted"><b style={{ color: 'var(--text)' }}>{t('Keskitetty pelikielto', 'National self-exclusion')}</b> – {t('voit asettaa pelikiellon kaikkiin luvanhaltijoiden peleihin kerralla valtakunnallisen pelikieltorekisterin kautta.', 'you can exclude yourself from all licensed operators at once through the national self-exclusion register.')}</p>
        </div>
      </div>
    </div>
  );
}

function Tools() {
  const { money, toast, refresh, user } = useApp();
  const onError = useErrorHandler();
  const nav = useNavigate();
  const { t } = useLang();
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
      toast(r.delayed.length ? t('Tiukennukset voimassa heti. Rajojen nostot tulevat voimaan 24 tunnin kuluttua.', 'Stricter limits apply now. Raised limits take effect in 24 hours.') : t('Rajat tallennettu', 'Limits saved'), 'win');
      await load(); await refresh();
    } catch (e) { onError(e); }
  }

  async function toggleGame(g: string) {
    const next = rg.excludedGames.includes(g) ? rg.excludedGames.filter((x: string) => x !== g) : [...rg.excludedGames, g];
    try {
      const r = await api.post('/rg/excluded-games', { games: next });
      toast(r.delayed ? t('Pelin avaaminen tulee voimaan 24 tunnin kuluttua.', 'Re-opening the game takes effect in 24 hours.') : t('Peli suljettu', 'Game excluded'), 'win');
      await load();
    } catch (e) { onError(e); }
  }

  async function doConfirm() {
    if (!confirm) return;
    try {
      if (confirm.kind === 'cool') await api.post('/rg/cool-off', { hours: confirm.value });
      else await api.post('/rg/self-exclude', { months: confirm.value, confirm: true });
      setConfirm(null); await refresh(); nav('/');
      toast(confirm.kind === 'cool' ? t('Pelitauko alkoi. Sinut on kirjattu ulos.', 'Your break has started. You have been signed out.') : t('Tili suljettu pelaamiselta.', 'Your account is excluded from gambling.'), 'info');
    } catch (e) { onError(e); }
  }

  if (!rg) return <div className="center"><span className="spinner" /></div>;
  const pend = (k: string) => rg.pending[k] && <span className="small" style={{ color: 'var(--gold)' }}>{t('Muutos voimaan', 'Change takes effect')} {fmtDate(rg.pending[k].effectiveAt)}</span>;
  const usageOf: Record<string, number> = rg.usage;

  return (
    <>
      <div className="card stack">
        <div className="row spread wrap">
          <h2>{t('Raha- ja aikarajat', 'Money and time limits')}</h2>
          <span className="small muted">{t('Rajan tiukennus on voimassa heti, löysennys 24 tunnin kuluttua.', 'Tightening a limit applies immediately, loosening after 24 hours.')}</span>
        </div>
        <div className="grid grid-3">
          {MONEY_KEYS.map(([k, fi, en]) => {
            const lim = rg.limits[k];
            const used = usageOf[k] ?? 0;
            return (
              <div className="field" key={k}>
                <label>{t(fi, en)} ({cur})</label>
                <input className="input" inputMode="decimal" placeholder={t('Ei rajaa', 'No limit')} value={form[k] ?? ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
                {lim ? (
                  <>
                    <div className="progress"><div style={{ width: `${Math.min(100, (Math.max(0, used) / lim) * 100)}%` }} /></div>
                    <span className="small dim">{t('Käytetty', 'Used')} {money(Math.max(0, used))} / {money(lim)}</span>
                  </>
                ) : null}
                {pend(k)}
              </div>
            );
          })}
          <div className="field">
            <label>{t('Pelisession enimmäiskesto (min)', 'Maximum session length (min)')}</label>
            <input className="input" inputMode="numeric" placeholder={t('Ei rajaa', 'No limit')} value={form.sessionMinutes ?? ''} onChange={(e) => setForm({ ...form, sessionMinutes: e.target.value })} />
            {pend('sessionMinutes')}
          </div>
          <div className="field">
            <label>{t('Muistutus peliajasta (min välein)', 'Reality check every (min)')}</label>
            <input className="input" inputMode="numeric" placeholder={t('Ei muistutusta', 'No reminder')} value={form.realityCheckMinutes ?? ''} onChange={(e) => setForm({ ...form, realityCheckMinutes: e.target.value })} />
          </div>
        </div>
        <div><button className="btn primary" onClick={() => void save()}>{t('Tallenna rajat', 'Save limits')}</button></div>
      </div>

      <div className="card stack">
        <h2>{t('Sulje yksittäisiä pelejä', 'Exclude individual games')}</h2>
        <p className="muted small">{t('Voit sulkea itseltäsi tietyt pelit. Sulkeminen on voimassa heti, avaaminen 24 tunnin kuluttua.', 'You can block specific games for yourself. Blocking applies immediately, unblocking after 24 hours.')}</p>
        <div className="row wrap">
          {['slots', 'roulette', 'blackjack', 'dice'].map((g) => (
            <button key={g} className={`btn ${rg.excludedGames.includes(g) ? 'danger' : ''}`} onClick={() => void toggleGame(g)}>
              {GAME_LABEL[g]}{rg.excludedGames.includes(g) ? t(' · suljettu', ' · blocked') : ''}
            </button>
          ))}
        </div>
        {pend('excludedGames')}
      </div>

      <div className="grid grid-2">
        <div className="card stack">
          <h2>{t('Pelitauko', 'Take a break')}</h2>
          <p className="muted small">{t('Lyhyt tauko pelaamisesta. Sinut kirjataan ulos, etkä voi pelata tai tallettaa tauon aikana.', 'A short break from gambling. You will be signed out and cannot play or deposit during the break.')}</p>
          <div className="row wrap">
            {[[24, t('24 tuntia', '24 hours')], [72, t('3 päivää', '3 days')], [168, t('7 päivää', '7 days')], [720, t('30 päivää', '30 days')]].map(([h, l]) => (
              <button key={h} className="btn" onClick={() => setConfirm({ kind: 'cool', value: h as number })}>{l}</button>
            ))}
          </div>
        </div>
        <div className="card stack">
          <h2>{t('Sulje tili pelaamiselta', 'Self-exclusion')}</h2>
          <p className="muted small">{t('Tilin sulkemista ei voi perua ennen kuin valittu aika on kulunut.', 'Self-exclusion cannot be reversed until the chosen period has ended.')}</p>
          <div className="row wrap">
            {[[6, t('6 kk', '6 months')], [12, t('1 vuosi', '1 year')], [60, t('5 vuotta', '5 years')], [0, t('Pysyvästi', 'Permanently')]].map(([m, l]) => (
              <button key={m} className="btn danger" onClick={() => setConfirm({ kind: 'exclude', value: m as number })}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      {confirm && (
        <Modal title={confirm.kind === 'cool' ? t('Aloitetaanko pelitauko?', 'Start a break?') : t('Suljetaanko tili pelaamiselta?', 'Exclude your account from gambling?')} onClose={() => setConfirm(null)}>
          <div className="stack">
            <p className="muted">
              {confirm.kind === 'cool'
                ? t(`Et voi kirjautua pelaamaan seuraavan ${confirm.value >= 72 ? `${confirm.value / 24} päivän` : `${confirm.value} tunnin`} aikana.`,
                  `You won't be able to sign in and play for the next ${confirm.value >= 72 ? `${confirm.value / 24} days` : `${confirm.value} hours`}.`)
                : confirm.value === 0
                  ? t('Tili suljetaan pysyvästi pelaamiselta. Tätä ei voi perua.', 'Your account will be permanently excluded from gambling. This cannot be undone.')
                  : t(`Tili suljetaan ${confirm.value} kuukaudeksi. Sulkemista ei voi perua ennen määräajan päättymistä.`, `Your account will be excluded for ${confirm.value} months. This cannot be reversed before the period ends.`)}
            </p>
            <div className="row">
              <button className="btn danger block" onClick={() => void doConfirm()}>{t('Vahvista', 'Confirm')}</button>
              <button className="btn block" onClick={() => setConfirm(null)}>{t('Peruuta', 'Cancel')}</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
