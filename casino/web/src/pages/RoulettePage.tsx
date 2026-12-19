import { useMemo, useRef, useState } from 'react';
import { useLang } from '../i18n';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { sound } from '../sound';
import { WinBanner } from '../components/WinBanner';
import { ROULETTE_WHEEL, rouletteColor, type RouletteBet, type RouletteBetKind } from '../../../shared/games';

const CHIPS = [
  { v: 10, c: '#80838f' }, { v: 50, c: '#2340d8' }, { v: 100, c: '#ff5b4d' }, { v: 500, c: '#14151c' }, { v: 2500, c: '#17824f' },
];
const SEG = 360 / 37;

type Bets = Record<string, number>;
const keyOf = (kind: RouletteBetKind, value?: number) => (value === undefined ? kind : `${kind}:${value}`);
const toList = (bets: Bets): RouletteBet[] => Object.entries(bets).map(([k, amount]) => {
  const [kind, v] = k.split(':');
  return { kind: kind as RouletteBetKind, value: v === undefined ? undefined : Number(v), amount };
});

function Wheel({ rotation, duration }: { rotation: number; duration: number }) {
  return (
    <svg viewBox="-100 -100 200 200" style={{ transform: `rotate(${rotation}deg)`, transition: duration ? `transform ${duration}ms cubic-bezier(.12,.6,.1,1)` : 'none' }}>
      <circle r="99" fill="#14151c" stroke="#14151c" strokeWidth="2" />
      {ROULETTE_WHEEL.map((n, i) => {
        const a0 = ((i - 0.5) * SEG * Math.PI) / 180, a1 = ((i + 0.5) * SEG * Math.PI) / 180;
        const p = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
        const col = rouletteColor(n);
        const mid = (i * SEG * Math.PI) / 180;
        return (
          <g key={n}>
            <path d={`M${p(a0, 62)}L${p(a0, 94)}A94 94 0 0 1 ${p(a1, 94)}L${p(a1, 62)}A62 62 0 0 0 ${p(a0, 62)}Z`}
              fill={col === 'green' ? '#17824f' : col === 'red' ? '#d2322a' : '#14151c'} stroke="#ffffff" strokeWidth=".6" />
            <text x={Math.sin(mid) * 83} y={-Math.cos(mid) * 83} fill="#fff" fontSize="8.5" fontWeight="700" textAnchor="middle" dominantBaseline="central"
              transform={`rotate(${i * SEG} ${Math.sin(mid) * 83} ${-Math.cos(mid) * 83})`} fontFamily="system-ui">{n}</text>
          </g>
        );
      })}
      <circle r="62" fill="#ffc83a" stroke="#14151c" strokeWidth="3" />
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1="0" y1="0" x2={Math.sin((i * Math.PI) / 4) * 40} y2={-Math.cos((i * Math.PI) / 4) * 40} stroke="#14151c" strokeWidth="3" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export default function RoulettePage() {
  const { user, setBalance, money, openAuth, toast } = useApp();
  const onError = useErrorHandler();
  const { t } = useLang();
  const [chip, setChip] = useState(100);
  const [bets, setBets] = useState<Bets>({});
  const [lastBets, setLastBets] = useState<Bets>({});
  const [stack, setStack] = useState<Bets[]>([]);
  const [rotation, setRotation] = useState(0);
  const [duration, setDuration] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ number: number; win: number } | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const rotRef = useRef(0);

  const total = useMemo(() => Object.values(bets).reduce((a, b) => a + b, 0), [bets]);

  function place(kind: RouletteBetKind, value?: number) {
    if (spinning) return;
    if (result) setResult(null);
    sound.chip();
    const k = keyOf(kind, value);
    setStack((s) => [...s, bets]);
    setBets({ ...bets, [k]: (bets[k] ?? 0) + chip });
  }

  async function spin() {
    if (!user) { openAuth('register'); return; }
    if (total === 0 || spinning) return;
    if (total > user.balance) { toast(t('Saldo ei riitä', 'Insufficient balance'), 'error'); return; }
    setSpinning(true); setResult(null); sound.click();
    try {
      const r = await api.post<{ outcome: { number: number; totalWin: number }; balance: number }>('/games/roulette', { bets: toList(bets) });
      setBalance(user.balance - total);
      const idx = ROULETTE_WHEEL.indexOf(r.outcome.number);
      // Pyöräytetään eteenpäin vähintään 5 kierrosta niin, että voittonumero päätyy osoittimen kohdalle.
      const current = ((rotRef.current % 360) + 360) % 360;
      const target = (360 - idx * SEG) % 360;
      const delta = 360 * 5 + ((target - current + 360) % 360);
      rotRef.current += delta;
      setDuration(4200); setRotation(rotRef.current);
      const ticks = setInterval(() => sound.tick(), 140);
      setTimeout(() => clearInterval(ticks), 3400);
      setTimeout(() => {
        setDuration(0);
        setSpinning(false);
        setResult({ number: r.outcome.number, win: r.outcome.totalWin });
        setHistory((h) => [r.outcome.number, ...h].slice(0, 14));
        setBalance(r.balance);
        setLastBets(bets);
        if (r.outcome.totalWin > 0) sound.win(r.outcome.totalWin >= total * 5); else sound.lose();
      }, 4300);
    } catch (e) {
      setSpinning(false); onError(e);
    }
  }

  const chipOn = (kind: RouletteBetKind, value?: number) => {
    const a = bets[keyOf(kind, value)];
    return a ? <span className="chip">{a >= 100 ? a / 100 : (a / 100).toFixed(1)}</span> : null;
  };
  const hit = (pred: (n: number) => boolean) => (result && !spinning && pred(result.number) ? 'hit' : '');

  const n = result?.number;
  const outside: [RouletteBetKind, string, (x: number) => boolean, string?][] = [
    ['low', '1–18', (x) => x >= 1 && x <= 18],
    ['even', t('Parillinen', 'Even'), (x) => x !== 0 && x % 2 === 0],
    ['red', '◆', (x) => rouletteColor(x) === 'red', 'red'],
    ['black', '◆', (x) => rouletteColor(x) === 'black', 'black'],
    ['odd', t('Pariton', 'Odd'), (x) => x % 2 === 1],
    ['high', '19–36', (x) => x >= 19],
  ];

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>{t('Ruletti', 'Roulette')}</h1><p className="muted">{t('Eurooppalainen ruletti, yksi nolla · RTP 97,3 %', 'European roulette, single zero · RTP 97.3%')}</p></div>
        <div className="history-dots">{history.map((h, i) => <span key={`${i}-${h}`} className={`hdot ${rouletteColor(h)}`}>{h}</span>)}</div>
      </div>
      <div className="game-layout">
        <div className="stage roulette-stage">
          <div className="wheel-wrap">
            <div className="wheel-pointer" />
            <Wheel rotation={rotation} duration={duration} />
            <div className="wheel-center" style={{ color: n === undefined || spinning ? 'var(--muted)' : rouletteColor(n) === 'red' ? 'var(--red)' : rouletteColor(n) === 'green' ? 'var(--green)' : 'var(--ink)' }}>
              {spinning ? '·' : n ?? '–'}
            </div>
          </div>
          {result && result.win > 0 && !spinning && <WinBanner amount={result.win} />}

          <div className="table" role="grid" aria-label={t('Pelipöytä', 'Betting table')}>
            <div className={`tcell green ${hit((x) => x === 0)}`} style={{ gridColumn: 1, gridRow: '1 / span 3' }} onClick={() => place('straight', 0)}>0{chipOn('straight', 0)}</div>
            {Array.from({ length: 36 }, (_, i) => {
              const num = i + 1;
              const col = Math.ceil(num / 3) + 1;
              const row = 3 - ((num - 1) % 3);
              return (
                <div key={num} className={`tcell ${rouletteColor(num)} ${hit((x) => x === num)}`} style={{ gridColumn: col, gridRow: row }} onClick={() => place('straight', num)}>
                  {num}{chipOn('straight', num)}
                </div>
              );
            })}
            {[3, 2, 1].map((c, i) => (
              <div key={c} className={`tcell outside ${hit((x) => x !== 0 && ((x - 1) % 3) + 1 === c)}`} style={{ gridColumn: 14, gridRow: i + 1 }} onClick={() => place('column', c)}>2:1{chipOn('column', c)}</div>
            ))}
            {[1, 2, 3].map((d) => (
              <div key={d} className={`tcell outside ${hit((x) => x !== 0 && Math.ceil(x / 12) === d)}`} style={{ gridColumn: `${2 + (d - 1) * 4} / span 4`, gridRow: 4 }} onClick={() => place('dozen', d)}>
                {d === 1 ? '1–12' : d === 2 ? '13–24' : '25–36'}{chipOn('dozen', d)}
              </div>
            ))}
            {outside.map(([k, label, pred, color], i) => (
              <div key={k} className={`tcell ${color ?? 'outside'} ${hit(pred)}`} style={{ gridColumn: `${2 + i * 2} / span 2`, gridRow: 5 }} onClick={() => place(k)}>
                {label}{chipOn(k)}
              </div>
            ))}
          </div>
        </div>

        <div className="controls">
          <div className="card stack">
            <span className="label">{t('Pelimerkki', 'Chip')}</span>
            <div className="chip-select">
              {CHIPS.map((c) => (
                <button key={c.v} className={`chip-btn ${chip === c.v ? 'sel' : ''}`} style={{ background: c.c }} onClick={() => { sound.click(); setChip(c.v); }}>
                  {c.v >= 100 ? c.v / 100 : (c.v / 100).toFixed(1)}
                </button>
              ))}
            </div>
            <div className="stat-list">
              <div><span className="muted">{t('Vedot yhteensä', 'Total bet')}</span><span>{money(total)}</span></div>
            </div>
            <button className="btn gold lg block" disabled={spinning || total === 0} onClick={() => void spin()}>{spinning ? <span className="spinner" /> : t('Pyöräytä', 'Spin')}</button>
            <div className="grid grid-2 keep-2" style={{ gap: 8 }}>
              <button className="btn sm" disabled={spinning || !stack.length} onClick={() => { setBets(stack[stack.length - 1]); setStack(stack.slice(0, -1)); }}>↶ {t('Kumoa', 'Undo')}</button>
              <button className="btn sm" disabled={spinning || !total} onClick={() => { setStack([...stack, bets]); setBets({}); setResult(null); }}>{t('Tyhjennä', 'Clear')}</button>
              <button className="btn sm" disabled={spinning || !total} onClick={() => { setStack([...stack, bets]); setBets(Object.fromEntries(Object.entries(bets).map(([k, v]) => [k, v * 2]))); }}>{t('Tuplaa', 'Double')}</button>
              <button className="btn sm" disabled={spinning || !Object.keys(lastBets).length} onClick={() => { setStack([...stack, bets]); setBets(lastBets); setResult(null); }}>{t('Toista', 'Rebet')}</button>
            </div>
          </div>
          <div className="card stat-list small">
            <h3 style={{ marginBottom: 4 }}>{t('Voitot', 'Payouts')}</h3>
            <div><span className="muted">{t('Yksittäinen numero', 'Single number')}</span><span>35:1</span></div>
            <div><span className="muted">{t('Tusina / sarake', 'Dozen / column')}</span><span>2:1</span></div>
            <div><span className="muted">{t('Punainen / musta, parillinen / pariton, 1–18 / 19–36', 'Red / black, even / odd, 1–18 / 19–36')}</span><span>1:1</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
