import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { fmtDate } from '../components/common';
import { fairFloatsAsync, sha256Hex } from '../../../shared/fair';
import { BJ_DESCRIPTION, verifyOutcome } from '../verify';

export default function FairPage() {
  const { user, toast } = useApp();
  const onError = useErrorHandler();
  const [info, setInfo] = useState<any>(null);
  const [clientSeed, setClientSeed] = useState('');
  const [v, setV] = useState({ serverSeed: '', clientSeed: '', nonce: '0', game: 'dice', params: '{"target":50,"mode":"under","bet":100}' });
  const [out, setOut] = useState<{ hashOk?: boolean; hash?: string; result?: string } | null>(null);

  const load = () => user && api.get('/fair').then(setInfo).catch(onError);
  useEffect(() => { void load(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function rotate() {
    try {
      const r = await api.post('/fair/rotate', { clientSeed: clientSeed || Math.random().toString(36).slice(2, 12) });
      toast('Siemenpari vaihdettu – edellinen palvelinsiemen paljastettiin', 'win');
      setV({ ...v, serverSeed: r.revealed.serverSeed, clientSeed: r.revealed.clientSeed });
      setClientSeed(''); void load();
    } catch (e) { onError(e); }
  }

  async function verify() {
    try {
      const hash = await sha256Hex(v.serverSeed);
      const floats = await fairFloatsAsync(v.serverSeed, v.clientSeed, Number(v.nonce), 64);
      setOut({ hash, result: verifyOutcome(v.game, floats, JSON.parse(v.params)) });
    } catch (e: any) { setOut({ result: `Virhe: ${e.message}` }); }
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>Todennettava reiluus</h1><p className="muted">Jokaisen kierroksen tulos lasketaan siemenistä, joita kasino ei voi muuttaa jälkikäteen.</p></div>
      </div>
      <div className="card stack prose" style={{ maxWidth: 'none' }}>
        <h2 style={{ marginTop: 0 }}>Miten se toimii?</h2>
        <p>1. Ennen pelaamista näet palvelinsiemenen <b>SHA-256-tiivisteen</b>. Kasino on näin sitoutunut siemeneen, eikä voi vaihtaa sitä.</p>
        <p>2. Valitset itse <b>asiakassiemenen</b>. Jokainen kierros käyttää järjestysnumeroa (nonce), joka kasvaa yhdellä.</p>
        <p>3. Satunnaisluvut lasketaan kaavalla HMAC-SHA256(palvelinsiemen, "asiakassiemen:nonce:laskuri"). Jokaisesta tiivisteestä saadaan 8 lukua väliltä 0–1.</p>
        <p>4. Kun vaihdat siemenparin, vanha palvelinsiemen paljastetaan. Voit tarkistaa, että sen tiiviste täsmää, ja laskea jokaisen kierroksen tuloksen uudelleen alla olevalla työkalulla.</p>
        <p className="small">{BJ_DESCRIPTION}</p>
      </div>

      {user && info && (
        <div className="grid grid-2">
          <div className="card stack">
            <h2>Nykyinen siemenpari</h2>
            <div className="field"><label>Palvelinsiemenen tiiviste (SHA-256)</label><div className="mono">{info.active.serverSeedHash}</div></div>
            <div className="field"><label>Asiakassiemen</label><div className="mono">{info.active.clientSeed}</div></div>
            <div className="field"><label>Seuraava nonce</label><div className="mono">{info.active.nonce}</div></div>
            <div className="field"><label>Uusi asiakassiemen (valinnainen)</label><input className="input" value={clientSeed} onChange={(e) => setClientSeed(e.target.value)} placeholder="Satunnainen, jos tyhjä" /></div>
            <div><button className="btn primary" onClick={() => void rotate()}>Vaihda siemenpari ja paljasta vanha</button></div>
          </div>
          <div className="card stack">
            <h2>Paljastetut siemenet</h2>
            {info.revealed.length === 0 ? <p className="muted">Ei vielä paljastettuja siemeniä.</p> : info.revealed.map((r: any) => (
              <div key={r.serverSeedHash} className="stack" style={{ gap: 4, paddingBottom: 10, borderBottom: '1px solid var(--line)' }}>
                <div className="row spread"><span className="small muted">{fmtDate(r.revealedAt)} · {r.rounds} kierrosta</span>
                  <button className="btn sm" onClick={() => setV({ ...v, serverSeed: r.serverSeed, clientSeed: r.clientSeed })}>Käytä</button></div>
                <div className="mono">{r.serverSeed}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>Todenna kierros</h2>
        <div className="grid grid-2">
          <div className="field"><label>Palvelinsiemen</label><input className="input mono" value={v.serverSeed} onChange={(e) => setV({ ...v, serverSeed: e.target.value })} /></div>
          <div className="field"><label>Asiakassiemen</label><input className="input mono" value={v.clientSeed} onChange={(e) => setV({ ...v, clientSeed: e.target.value })} /></div>
          <div className="field"><label>Nonce</label><input className="input" value={v.nonce} onChange={(e) => setV({ ...v, nonce: e.target.value })} /></div>
          <div className="field">
            <label>Peli</label>
            <select className="input" value={v.game} onChange={(e) => setV({ ...v, game: e.target.value, params: e.target.value === 'dice' ? '{"target":50,"mode":"under","bet":100}' : e.target.value === 'slots' ? '{"bet":100}' : '{}' })}>
              <option value="dice">Noppa</option><option value="roulette">Ruletti</option><option value="slots">Aurora Gems</option><option value="blackjack">Blackjack (korttijärjestys)</option>
            </select>
          </div>
        </div>
        {v.game === 'dice' || v.game === 'slots' ? (
          <div className="field"><label>Kierroksen parametrit (JSON, ks. pelihistoria)</label><input className="input mono" value={v.params} onChange={(e) => setV({ ...v, params: e.target.value })} /></div>
        ) : null}
        <div><button className="btn primary" onClick={() => void verify()}>Laske tulos</button></div>
        {out && (
          <div className="card" style={{ background: 'rgba(0,0,0,.25)' }}>
            {out.hash && <div className="field"><label>Palvelinsiemenen SHA-256</label><div className="mono">{out.hash}</div></div>}
            <div className="field" style={{ marginTop: 10 }}><label>Tulos</label><div style={{ whiteSpace: 'pre-wrap' }}>{out.result}</div></div>
          </div>
        )}
      </div>
    </div>
  );
}
