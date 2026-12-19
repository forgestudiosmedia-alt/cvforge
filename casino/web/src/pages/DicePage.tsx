import { useEffect, useRef, useState } from 'react';
import { useLang } from '../i18n';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { sound } from '../sound';
import { BetInput } from '../components/BetInput';
import { diceChance, diceMultiplier, DICE_MAX_TARGET, DICE_MIN_TARGET } from '../../../shared/games';

interface Roll { roll: number; win: boolean; payout: number }

export default function DicePage() {
  const { user, setBalance, money, openAuth, toast } = useApp();
  const onError = useErrorHandler();
  const { t } = useLang();
  const [bet, setBet] = useState(100);
  const [target, setTarget] = useState(50);
  const [mode, setMode] = useState<'under' | 'over'>('under');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Roll | null>(null);
  const [shown, setShown] = useState(5000);
  const [history, setHistory] = useState<Roll[]>([]);
  const anim = useRef(0);

  const chance = diceChance(target, mode);
  const mult = diceMultiplier(target, mode);

  function animateTo(to: number) {
    cancelAnimationFrame(anim.current);
    const from = shown, start = performance.now(), dur = 450;
    const step = (ts: number) => {
      const k = Math.min(1, (ts - start) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(from + (to - from) * e));
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }

  async function roll() {
    if (!user) { openAuth('register'); return; }
    if (busy) return;
    if (bet > user.balance) { toast(t('Saldo ei riitä', 'Insufficient balance'), 'error'); return; }
    setBusy(true); sound.click();
    try {
      const r = await api.post<{ outcome: Roll; balance: number }>('/games/dice', { bet, target, mode });
      animateTo(r.outcome.roll);
      setTimeout(() => {
        setLast(r.outcome);
        setHistory((h) => [r.outcome, ...h].slice(0, 12));
        setBalance(r.balance);
        if (r.outcome.win) sound.win(mult >= 10); else sound.lose();
        setBusy(false);
      }, 460);
    } catch (e) { onError(e); setBusy(false); }
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); void roll(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const winColor = 'linear-gradient(90deg, #31d38c, #5ef2c2)';
  const loseColor = 'linear-gradient(90deg, #ff5d73, #c93a52)';
  const track = mode === 'under'
    ? `linear-gradient(90deg, #31d38c 0 ${target}%, #ff5d73 ${target}% 100%)`
    : `linear-gradient(90deg, #ff5d73 0 ${target}%, #31d38c ${target}% 100%)`;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>{t('Noppa', 'Dice')}</h1><p className="muted">{t('Valitse raja ja suunta. Mitä pienempi todennäköisyys, sitä suurempi voitto. RTP 99 %.', 'Pick a target and a direction. The lower the chance, the bigger the win. RTP 99%.')}</p></div>
        <div className="history-dots">
          {history.map((h, i) => (
            <span key={i} className="tag" style={{ background: h.win ? 'rgba(49,211,140,.15)' : 'rgba(255,93,115,.14)', color: h.win ? 'var(--green)' : '#ffb3bf' }}>
              {(h.roll / 100).toFixed(2)}
            </span>
          ))}
        </div>
      </div>
      <div className="game-layout">
        <div className="stage dice-stage">
          <div className={`dice-number ${!busy && last ? (last.win ? 'win' : 'lose') : ''}`}>{(shown / 100).toFixed(2)}</div>
          <div>
            <div className="dice-track" style={{ background: track }}>
              {last && (
                <div className="dice-marker" style={{ left: `${last.roll / 100}%`, background: last.win ? winColor : loseColor, color: '#0a0f24' }}>
                  {(last.roll / 100).toFixed(2)}
                </div>
              )}
              <div className="dice-thumb" style={{ left: `${target}%` }} />
              <input type="range" min={DICE_MIN_TARGET} max={DICE_MAX_TARGET} value={target} disabled={busy}
                onChange={(e) => { setTarget(Number(e.target.value)); sound.tick(); }} aria-label={t('Raja', 'Target')} />
            </div>
            <div className="dice-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
          </div>
          <div className="grid grid-3">
            <div className="card kpi" style={{ padding: 16 }}><div className="label">{t('Voittokerroin', 'Multiplier')}</div><div className="v">{mult.toFixed(4)}×</div></div>
            <div className="card kpi" style={{ padding: 16 }}><div className="label">{mode === 'under' ? t('Heitto alle', 'Roll under') : t('Heitto vähintään', 'Roll at least')}</div><div className="v">{target.toFixed(2)}</div></div>
            <div className="card kpi" style={{ padding: 16 }}><div className="label">{t('Voittotodennäköisyys', 'Win chance')}</div><div className="v">{t(`${chance} %`, `${chance}%`)}</div></div>
          </div>
        </div>
        <div className="controls">
          <div className="card stack">
            <BetInput value={bet} onChange={setBet} disabled={busy} />
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">{t('Suunta', 'Direction')}</span>
              <div className="seg">
                <button className={mode === 'under' ? 'on' : ''} onClick={() => setMode('under')}>{t('Alle', 'Under')}</button>
                <button className={mode === 'over' ? 'on' : ''} onClick={() => setMode('over')}>{t('Yli', 'Over')}</button>
              </div>
            </div>
            <div className="stat-list">
              <div><span className="muted">{t('Voitto osuessa', 'Payout on win')}</span><span style={{ color: 'var(--gold)' }}>{money(Math.floor(bet * mult))}</span></div>
            </div>
            <button className="btn gold lg block" disabled={busy} onClick={() => void roll()}>{busy ? <span className="spinner" /> : t('Heitä', 'Roll')}</button>
            <p className="small dim" style={{ textAlign: 'center' }}>{t('Välilyönti heittää', 'Press space to roll')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
