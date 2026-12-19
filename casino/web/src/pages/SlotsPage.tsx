import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLang } from '../i18n';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { sound } from '../sound';
import { BetInput } from '../components/BetInput';
import { SlotIcon } from '../components/SlotIcon';
import { WinBanner } from '../components/WinBanner';
import {
  PAYLINES, SCATTER_PAYS, SLOT_PAYS, SLOT_REELS, SLOT_SYMBOLS, type SlotResult, type SlotSymbol,
} from '../../../shared/games';

const FILLER: SlotSymbol[] = SLOT_SYMBOLS;
const randSym = () => FILLER[Math.floor(Math.random() * FILLER.length)];
const randCol = () => [randSym(), randSym(), randSym()];

interface Reel { strip: SlotSymbol[]; y: number; dur: number }

export default function SlotsPage() {
  const { user, setBalance, money, openAuth, toast } = useApp();
  const onError = useErrorHandler();
  const { t } = useLang();
  const [bet, setBet] = useState(100);
  const [grid, setGrid] = useState<SlotSymbol[][]>(() => Array.from({ length: SLOT_REELS }, randCol));
  const [reels, setReels] = useState<Reel[]>(() => grid.map((col) => ({ strip: col, y: 0, dur: 0 })));
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SlotResult | null>(null);
  const [turbo, setTurbo] = useState(false);
  const [auto, setAuto] = useState(0);
  const [cell, setCell] = useState(100);
  const machine = useRef<HTMLDivElement>(null);
  const autoRef = useRef(0);
  autoRef.current = auto;

  useLayoutEffect(() => {
    const el = machine.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const gap = Math.min(12, Math.max(6, w * 0.012));
      setCell(Math.min(130, (w - gap * 6) / 5));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const spin = useCallback(async () => {
    if (!user) { openAuth('register'); return; }
    if (spinning) return;
    if (bet > user.balance) { toast(t('Saldo ei riitä', 'Insufficient balance'), 'error'); setAuto(0); return; }
    setSpinning(true);
    setResult(null);
    sound.click();
    let r: { outcome: SlotResult; balance: number };
    try {
      r = await api.post('/games/slots', { bet });
    } catch (e) {
      onError(e); setSpinning(false); setAuto(0); return;
    }
    setBalance(user.balance - bet);
    const final = r.outcome.grid;
    const base = turbo ? 380 : 900;
    const per = turbo ? 90 : 260;
    // 1) Rakennetaan nauha: [lopputulos, täyte..., nykyinen] ja asetetaan se alkuasentoon ilman animaatiota.
    const next: Reel[] = final.map((col, i) => {
      const fillers = Array.from({ length: (turbo ? 8 : 16) + i * (turbo ? 2 : 5) }, randSym);
      const strip = [...col, ...fillers, ...grid[i]];
      return { strip, y: -(strip.length - 3), dur: 0 };
    });
    setReels(next);
    // 2) Seuraavalla ruudulla käynnistetään animaatio kohti lopputulosta.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setReels(next.map((rl, i) => ({ ...rl, y: 0, dur: base + i * per })));
    }));
    for (let i = 0; i < SLOT_REELS; i++) setTimeout(() => sound.stop(), base + i * per - 40);
    const total = base + (SLOT_REELS - 1) * per;
    setTimeout(() => {
      setGrid(final);
      setReels(final.map((col) => ({ strip: col, y: 0, dur: 0 })));
      setResult(r.outcome);
      setBalance(r.balance);
      setSpinning(false);
      if (r.outcome.totalWin > 0) sound.win(r.outcome.totalWin >= bet * 10);
      if (autoRef.current > 0) setAuto((a) => a - 1);
    }, total + 60);
  }, [user, spinning, bet, turbo, grid, openAuth, onError, setBalance, toast, t]);

  // Automaattipelaus
  useEffect(() => {
    if (auto > 0 && !spinning && user) {
      const id = setTimeout(spin, result && result.totalWin > 0 ? 1100 : 350);
      return () => clearTimeout(id);
    }
  }, [auto, spinning]); // eslint-disable-line react-hooks/exhaustive-deps

  // Välilyönti pyöräyttää
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); void spin(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [spin]);

  const winCells = new Set<string>();
  if (result) {
    for (const w of result.lineWins) for (let reel = 0; reel < w.count; reel++) winCells.add(`${reel}:${PAYLINES[w.line][reel]}`);
    if (result.scatterWin > 0) result.grid.forEach((col, reel) => col.forEach((s, row) => s === 'scatter' && winCells.add(`${reel}:${row}`)));
  }
  const showWins = !spinning && result && result.totalWin > 0;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>Forge Gems</h1><p className="muted">{t('5 kiekkoa · 10 voittolinjaa · alasin korvaa kaikki symbolit paitsi kipinän · RTP 96,0 %', '5 reels · 10 paylines · the anvil substitutes for every symbol except the spark · RTP 96.0%')}</p></div>
      </div>
      <div className="game-layout">
        <div className="stage slots-stage">
          <div ref={machine} className="slot-machine" style={{ ['--cell' as any]: `${cell}px` }}>
            {reels.map((rl, i) => (
              <div className="reel" key={i}>
                <div
                  className={`strip ${rl.dur ? 'spinning' : ''}`}
                  style={{
                    transform: `translate3d(0, ${rl.y * cell}px, 0)`,
                    transition: rl.dur ? `transform ${rl.dur}ms cubic-bezier(.15,.75,.25,1)` : 'none',
                  }}
                >
                  {rl.strip.map((s, j) => {
                    const key = `${i}:${j}`;
                    const cls = !rl.dur && showWins ? (winCells.has(key) ? 'win' : 'dim') : '';
                    return <div className={`cell ${cls}`} key={j}><SlotIcon s={s} /></div>;
                  })}
                </div>
              </div>
            ))}
          </div>
          {showWins && <WinBanner amount={result!.totalWin} label={result!.totalWin >= bet * 10 ? t('ISO VOITTO!', 'BIG WIN!') : t('Voitit', 'You won')} />}
          <div className="row spread" style={{ marginTop: 18 }}>
            <span className="muted small">
              {showWins
                ? `${result!.lineWins.length} ${t('voittolinjaa', result!.lineWins.length === 1 ? 'winning line' : 'winning lines')}${result!.scatterWin ? ` · ${result!.scatterCount} ${t('kipinää', 'sparks')}` : ''}`
                : t('Paina välilyöntiä pyöräyttääksesi', 'Press space to spin')}
            </span>
            <span className="tag">{t('Linjapanos', 'Line bet')} {money(bet / 10)}</span>
          </div>
        </div>

        <div className="controls">
          <div className="card stack">
            <BetInput value={bet} onChange={setBet} step={10} disabled={spinning || auto > 0} />
            <button className="btn gold lg block" disabled={spinning || auto > 0} onClick={() => void spin()}>
              {spinning ? <span className="spinner" /> : t('Pyöräytä', 'Spin')}
            </button>
            <div className="row">
              <button className={`btn sm block ${turbo ? 'primary' : ''}`} onClick={() => setTurbo(!turbo)}>Turbo</button>
              {auto > 0
                ? <button className="btn sm block danger" onClick={() => setAuto(0)}>{t('Pysäytä', 'Stop')} ({auto})</button>
                : (
                  <select className="input" style={{ padding: '7px 10px', fontSize: 13 }} value="" onChange={(e) => setAuto(Number(e.target.value))} disabled={!user}>
                    <option value="">{t('Automaatti…', 'Autoplay…')}</option>
                    {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} {t('kierrosta', 'spins')}</option>)}
                  </select>
                )}
            </div>
          </div>
          <div className="card stack">
            <h3>{t('Voittotaulukko', 'Paytable')}</h3>
            <div className="paytable">
              {(Object.keys(SLOT_PAYS) as (keyof typeof SLOT_PAYS)[]).map((s) => (
                <div key={s}>
                  <SlotIcon s={s} />
                  <div className="small">{SLOT_PAYS[s].map((p, i) => <div key={i}><span className="dim">{i + 3}×</span> {money((p * bet) / 10)}</div>)}</div>
                </div>
              ))}
              <div>
                <SlotIcon s="scatter" />
                <div className="small">{[3, 4, 5].map((n) => <div key={n}><span className="dim">{n}×</span> {money(SCATTER_PAYS[n] * bet)}</div>)}</div>
              </div>
            </div>
            <p className="small dim">{t('Linjavoitot vasemmalta oikealle. Kipinät maksavat missä tahansa kohdassa.', 'Line wins pay left to right. Sparks pay anywhere.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
