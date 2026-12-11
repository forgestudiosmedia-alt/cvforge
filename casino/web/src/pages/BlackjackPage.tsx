import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useApp, useErrorHandler } from '../state';
import { sound } from '../sound';
import { BetInput } from '../components/BetInput';
import { PlayingCard } from '../components/PlayingCard';
import { WinBanner } from '../components/WinBanner';

type Action = 'hit' | 'stand' | 'double' | 'split';
interface Hand { cards: number[]; bet: number; total: number; soft: boolean; result?: string; payout?: number; doubled: boolean }
interface State { phase: 'player' | 'done'; active: number; dealer: number[]; dealerTotal: number; hands: Hand[]; actions: Action[] }

const RESULT: Record<string, string> = { win: 'Voitto', lose: 'Häviö', push: 'Tasapeli', blackjack: 'Blackjack!', bust: 'Yli 21' };
const LABEL: Record<Action, string> = { hit: 'Ota kortti', stand: 'Jää', double: 'Tuplaa', split: 'Jaa' };
const KEYS: Record<string, Action> = { KeyH: 'hit', KeyS: 'stand', KeyD: 'double', KeyP: 'split' };

export default function BlackjackPage() {
  const { user, setBalance, openAuth, toast, money } = useApp();
  const onError = useErrorHandler();
  const [bet, setBet] = useState(200);
  const [round, setRound] = useState<{ roundId: number; state: State; payout?: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    api.get<{ round: { roundId: number; state: State } | null }>('/games/blackjack').then((r) => r.round && setRound(r.round)).catch(() => {});
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback((r: { roundId: number; state: State; payout: number; balance: number }, stake: number) => {
    setRound(r);
    setBalance(r.balance);
    if (r.state.phase === 'done') {
      const net = r.payout - stake;
      if (net > 0) sound.win(r.state.hands.some((h) => h.result === 'blackjack'));
      else if (net < 0) sound.lose();
    } else sound.card();
  }, [setBalance]);

  async function deal() {
    if (!user) { openAuth('register'); return; }
    if (bet > user.balance) { toast('Saldo ei riitä', 'error'); return; }
    setBusy(true); setRound(null);
    try {
      const r = await api.post('/games/blackjack/start', { bet });
      [0, 150, 300, 450].forEach((d) => setTimeout(() => sound.card(), d));
      finish(r, bet);
    } catch (e) { onError(e); } finally { setBusy(false); }
  }

  const act = useCallback(async (action: Action) => {
    if (!round || busy || round.state.phase !== 'player' || !round.state.actions.includes(action)) return;
    setBusy(true);
    try {
      const r = await api.post('/games/blackjack/action', { roundId: round.roundId, action });
      finish(r, r.state.hands.reduce((a: number, h: Hand) => a + h.bet, 0));
    } catch (e) { onError(e); } finally { setBusy(false); }
  }, [round, busy, finish, onError]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (KEYS[e.code]) void act(KEYS[e.code]);
      if ((e.code === 'Space' || e.code === 'Enter') && (!round || round.state.phase === 'done')) { e.preventDefault(); void deal(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const s = round?.state;
  const done = s?.phase === 'done';
  const stake = s ? s.hands.reduce((a, h) => a + h.bet, 0) : 0;
  const payout = s ? s.hands.reduce((a, h) => a + (h.payout ?? 0), 0) : 0;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>Blackjack</h1><p className="muted">Jakaja jää pehmeään 17:ään · Blackjack maksaa 3:2 · Tuplaus ja yksi jako sallittu</p></div>
        <span className="tag">Pikanäppäimet: H ota · S jää · D tuplaa · P jaa</span>
      </div>
      <div className="game-layout">
        <div className="stage bj-stage">
          <div className="bj-area">
            <span className="label" style={{ color: 'rgba(255,255,255,.7)' }}>JAKAJA</span>
            <div className="cards">{s ? s.dealer.map((c, i) => <PlayingCard key={i} c={c} delay={i < 2 ? i * 300 + 150 : 0} />) : <Placeholder />}</div>
            {s && <span className="total-badge">{s.dealerTotal}</span>}
          </div>

          {done && payout > stake && <WinBanner amount={payout} />}

          <div className="bj-area">
            <div className="hands">
              {s ? s.hands.map((h, hi) => (
                <div key={hi} className={`hand ${!done && s.hands.length > 1 && hi === s.active ? 'active' : ''}`}>
                  <div className="cards">{h.cards.map((c, i) => <PlayingCard key={i} c={c} delay={i < 2 && s.hands.length === 1 ? i * 300 : 0} />)}</div>
                  <div className="row">
                    <span className="total-badge">{h.soft && h.total < 21 ? `${h.total - 10}/${h.total}` : h.total}</span>
                    {h.result && <span className={`result-tag ${h.result}`}>{RESULT[h.result]}</span>}
                  </div>
                  <span className="small" style={{ color: 'rgba(255,255,255,.7)' }}>Panos {money(h.bet)}{h.doubled ? ' (tuplattu)' : ''}</span>
                </div>
              )) : <div className="cards"><Placeholder /></div>}
            </div>
            <span className="label" style={{ color: 'rgba(255,255,255,.7)' }}>SINÄ</span>
          </div>

          <div className="bj-actions">
            {s && !done ? (['hit', 'stand', 'double', 'split'] as Action[]).map((a) => (
              <button key={a} className={`btn lg ${a === 'stand' ? 'primary' : ''}`} disabled={busy || !s.actions.includes(a)} onClick={() => void act(a)}>{LABEL[a]}</button>
            )) : (
              <button className="btn gold lg" disabled={busy} onClick={() => void deal()} style={{ minWidth: 200 }}>{busy ? <span className="spinner" /> : done ? 'Uusi jako' : 'Jaa kortit'}</button>
            )}
          </div>
        </div>

        <div className="controls">
          <div className="card stack">
            <BetInput value={bet} onChange={setBet} step={10} disabled={busy || (!!s && !done)} />
            {done && (
              <div className="stat-list">
                <div><span className="muted">Panokset</span><span>{money(stake)}</span></div>
                <div><span className="muted">Voitot</span><span>{money(payout)}</span></div>
                <div><span className="muted">Tulos</span><span style={{ color: payout - stake >= 0 ? 'var(--green)' : '#ffb3bf' }}>{payout - stake >= 0 ? '+' : ''}{money(payout - stake)}</span></div>
              </div>
            )}
          </div>
          <div className="card stack small">
            <h3>Säännöt</h3>
            <p className="muted">Tavoitteena on päästä lähemmäs 21:tä kuin jakaja menemättä yli. Kuvakortit ovat 10, ässä 1 tai 11.</p>
            <p className="muted">Tuplaus: panos kaksinkertaistuu ja saat täsmälleen yhden kortin. Jako: kaksi samanarvoista korttia voi jakaa kahdeksi kädeksi.</p>
            <p className="muted">Jakaja tarkistaa blackjackin, kun näkyvä kortti on ässä tai kymppi.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Placeholder() {
  return (
    <>
      {[0, 1].map((i) => <div key={i} className="pcard" style={{ animation: 'none', border: '2px dashed rgba(255,255,255,.2)', borderRadius: 10, marginLeft: i ? 8 : 0 }} />)}
    </>
  );
}
