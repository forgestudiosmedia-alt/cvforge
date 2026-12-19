import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate } from '../components/common';
import { fairFloatsAsync, sha256Hex } from '../../../shared/fair';
import { bjDescription, verifyOutcome } from '../verify';

export default function FairPage() {
  const { user, toast } = useApp();
  const onError = useErrorHandler();
  const { t, lang } = useLang();
  const [info, setInfo] = useState<any>(null);
  const [clientSeed, setClientSeed] = useState('');
  const [v, setV] = useState({ serverSeed: '', clientSeed: '', nonce: '0', game: 'dice', params: '{"target":50,"mode":"under","bet":100}' });
  const [out, setOut] = useState<{ hashOk?: boolean; hash?: string; result?: string } | null>(null);

  const load = () => user && api.get('/fair').then(setInfo).catch(onError);
  useEffect(() => { void load(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function rotate() {
    try {
      const r = await api.post('/fair/rotate', { clientSeed: clientSeed || Math.random().toString(36).slice(2, 12) });
      toast(t('Siemenpari vaihdettu – edellinen palvelinsiemen paljastettiin', 'Seed pair rotated – the previous server seed has been revealed'), 'win');
      setV({ ...v, serverSeed: r.revealed.serverSeed, clientSeed: r.revealed.clientSeed });
      setClientSeed(''); void load();
    } catch (e) { onError(e); }
  }

  async function verify() {
    try {
      const hash = await sha256Hex(v.serverSeed);
      const floats = await fairFloatsAsync(v.serverSeed, v.clientSeed, Number(v.nonce), 64);
      setOut({ hash, result: verifyOutcome(v.game, floats, JSON.parse(v.params)) });
    } catch (e: any) { setOut({ result: `${t('Virhe', 'Error')}: ${e.message}` }); }
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>{t('Todennettava reiluus', 'Provably fair')}</h1><p className="muted">{t('Jokaisen kierroksen tulos lasketaan siemenistä, joita kasino ei voi muuttaa jälkikäteen.', 'Every round’s outcome is calculated from seeds the casino cannot change afterwards.')}</p></div>
      </div>
      <div className="card stack prose" style={{ maxWidth: 'none' }}>
        <h2 style={{ marginTop: 0 }}>{t('Miten se toimii?', 'How does it work?')}</h2>
        {lang === 'fi' ? <p>1. Ennen pelaamista näet palvelinsiemenen <b>SHA-256-tiivisteen</b>. Kasino on näin sitoutunut siemeneen, eikä voi vaihtaa sitä.</p>
          : <p>1. Before you play, you see the <b>SHA-256 hash</b> of the server seed. The casino is committed to that seed and cannot change it.</p>}
        {lang === 'fi' ? <p>2. Valitset itse <b>asiakassiemenen</b>. Jokainen kierros käyttää järjestysnumeroa (nonce), joka kasvaa yhdellä.</p>
          : <p>2. You choose your own <b>client seed</b>. Each round uses a sequence number (nonce) that increases by one.</p>}
        <p>{t('3. Satunnaisluvut lasketaan kaavalla HMAC-SHA256(palvelinsiemen, "asiakassiemen:nonce:laskuri"). Jokaisesta tiivisteestä saadaan 8 lukua väliltä 0–1.', '3. Random numbers are calculated as HMAC-SHA256(serverSeed, "clientSeed:nonce:cursor"). Each hash yields 8 numbers between 0 and 1.')}</p>
        <p>{t('4. Kun vaihdat siemenparin, vanha palvelinsiemen paljastetaan. Voit tarkistaa, että sen tiiviste täsmää, ja laskea jokaisen kierroksen tuloksen uudelleen alla olevalla työkalulla.', '4. When you rotate the seed pair, the old server seed is revealed. You can check that its hash matches and recalculate every round with the tool below.')}</p>
        <p className="small">{bjDescription()}</p>
      </div>

      {user && info && (
        <div className="grid grid-2">
          <div className="card stack">
            <h2>{t('Nykyinen siemenpari', 'Current seed pair')}</h2>
            <div className="field"><label>{t('Palvelinsiemenen tiiviste (SHA-256)', 'Server seed hash (SHA-256)')}</label><div className="mono">{info.active.serverSeedHash}</div></div>
            <div className="field"><label>{t('Asiakassiemen', 'Client seed')}</label><div className="mono">{info.active.clientSeed}</div></div>
            <div className="field"><label>{t('Seuraava nonce', 'Next nonce')}</label><div className="mono">{info.active.nonce}</div></div>
            <div className="field"><label>{t('Uusi asiakassiemen (valinnainen)', 'New client seed (optional)')}</label><input className="input" value={clientSeed} onChange={(e) => setClientSeed(e.target.value)} placeholder={t('Satunnainen, jos tyhjä', 'Random if empty')} /></div>
            <div><button className="btn primary" onClick={() => void rotate()}>{t('Vaihda siemenpari ja paljasta vanha', 'Rotate seed pair and reveal the old one')}</button></div>
          </div>
          <div className="card stack">
            <h2>{t('Paljastetut siemenet', 'Revealed seeds')}</h2>
            {info.revealed.length === 0 ? <p className="muted">{t('Ei vielä paljastettuja siemeniä.', 'No revealed seeds yet.')}</p> : info.revealed.map((r: any) => (
              <div key={r.serverSeedHash} className="stack" style={{ gap: 4, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                <div className="row spread"><span className="small muted">{fmtDate(r.revealedAt)} · {r.rounds} {t('kierrosta', 'rounds')}</span>
                  <button className="btn sm" onClick={() => setV({ ...v, serverSeed: r.serverSeed, clientSeed: r.clientSeed })}>{t('Käytä', 'Use')}</button></div>
                <div className="mono">{r.serverSeed}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>{t('Todenna kierros', 'Verify a round')}</h2>
        <div className="grid grid-2">
          <div className="field"><label>{t('Palvelinsiemen', 'Server seed')}</label><input className="input mono" value={v.serverSeed} onChange={(e) => setV({ ...v, serverSeed: e.target.value })} /></div>
          <div className="field"><label>{t('Asiakassiemen', 'Client seed')}</label><input className="input mono" value={v.clientSeed} onChange={(e) => setV({ ...v, clientSeed: e.target.value })} /></div>
          <div className="field"><label>Nonce</label><input className="input" value={v.nonce} onChange={(e) => setV({ ...v, nonce: e.target.value })} /></div>
          <div className="field">
            <label>{t('Peli', 'Game')}</label>
            <select className="input" value={v.game} onChange={(e) => setV({ ...v, game: e.target.value, params: e.target.value === 'dice' ? '{"target":50,"mode":"under","bet":100}' : e.target.value === 'slots' ? '{"bet":100}' : '{}' })}>
              <option value="dice">{t('Noppa', 'Dice')}</option><option value="roulette">{t('Ruletti', 'Roulette')}</option><option value="slots">Forge Gems</option><option value="blackjack">{t('Blackjack (korttijärjestys)', 'Blackjack (card order)')}</option>
            </select>
          </div>
        </div>
        {v.game === 'dice' || v.game === 'slots' ? (
          <div className="field"><label>{t('Kierroksen parametrit (JSON, ks. pelihistoria)', 'Round parameters (JSON, see game history)')}</label><input className="input mono" value={v.params} onChange={(e) => setV({ ...v, params: e.target.value })} /></div>
        ) : null}
        <div><button className="btn primary" onClick={() => void verify()}>{t('Laske tulos', 'Calculate outcome')}</button></div>
        {out && (
          <div className="card" style={{ background: 'rgba(0,0,0,.25)' }}>
            {out.hash && <div className="field"><label>{t('Palvelinsiemenen SHA-256', 'Server seed SHA-256')}</label><div className="mono">{out.hash}</div></div>}
            <div className="field" style={{ marginTop: 10 }}><label>{t('Tulos', 'Outcome')}</label><div style={{ whiteSpace: 'pre-wrap' }}>{out.result}</div></div>
          </div>
        )}
      </div>
    </div>
  );
}
