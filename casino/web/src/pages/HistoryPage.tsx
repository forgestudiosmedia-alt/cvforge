import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Amount, fmtDate, GAME_LABEL, RequireLogin } from '../components/common';

export default function HistoryPage() {
  return <RequireLogin><History /></RequireLogin>;
}

function describe(r: any): string {
  const o = r.outcome;
  if (!o) return '';
  if (r.game === 'dice') return `Heitto ${(o.roll / 100).toFixed(2)} (${r.params.mode === 'under' ? 'alle' : 'yli'} ${r.params.target})`;
  if (r.game === 'roulette') return `Numero ${o.number}`;
  if (r.game === 'slots') return o.totalWin ? `${o.lineWins.length} linjaa${o.scatterWin ? ', tähdet' : ''}` : 'Ei voittoa';
  if (r.game === 'blackjack') return o.hands.map((h: any) => `${h.total} vs ${o.dealerTotal}`).join(', ');
  return '';
}

function History() {
  const { money } = useApp();
  const [rounds, setRounds] = useState<any[] | null>(null);
  useEffect(() => { api.get('/rounds?limit=200').then((r) => setRounds(r.rounds)); }, []);
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>Pelihistoria</h1><p className="muted">Viimeisimmät 200 kierrosta. Jokaisen kierroksen voi todentaa siemenparin vaihdon jälkeen.</p></div>
        <Link to="/fair" className="btn">Todenna tuloksia</Link>
      </div>
      <div className="card">
        {!rounds ? <div className="center"><span className="spinner" /></div> : rounds.length === 0 ? <div className="empty">Et ole vielä pelannut.</div> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>#</th><th>Aika</th><th>Peli</th><th>Tulos</th><th>Panos</th><th>Voitto</th><th>Netto</th><th>Nonce</th></tr></thead>
              <tbody>
                {rounds.map((r) => (
                  <tr key={r.id}>
                    <td className="dim">{r.id}</td><td>{fmtDate(r.created_at)}</td><td>{GAME_LABEL[r.game]}</td><td className="muted">{describe(r)}</td>
                    <td>{money(r.stake)}</td><td>{money(r.payout)}</td><td><Amount v={r.payout - r.stake} /></td>
                    <td className="dim">{r.nonce}{r.server_seed ? ' ✓' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
