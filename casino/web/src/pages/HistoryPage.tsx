import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Amount, fmtDate, GAME_LABEL, RequireLogin } from '../components/common';

export default function HistoryPage() {
  return <RequireLogin><History /></RequireLogin>;
}

function describe(r: any, t: (fi: string, en: string) => string): string {
  const o = r.outcome;
  if (!o) return '';
  if (r.game === 'dice') return `${t('Heitto', 'Roll')} ${(o.roll / 100).toFixed(2)} (${r.params.mode === 'under' ? t('alle', 'under') : t('yli', 'over')} ${r.params.target})`;
  if (r.game === 'roulette') return `${t('Numero', 'Number')} ${o.number}`;
  if (r.game === 'slots') return o.totalWin ? `${o.lineWins.length} ${t('linjaa', 'lines')}${o.scatterWin ? t(', kipinät', ', sparks') : ''}` : t('Ei voittoa', 'No win');
  if (r.game === 'blackjack') return o.hands.map((h: any) => `${h.total} vs ${o.dealerTotal}`).join(', ');
  return '';
}

function History() {
  const { money } = useApp();
  const { t } = useLang();
  const [rounds, setRounds] = useState<any[] | null>(null);
  useEffect(() => { api.get('/rounds?limit=200').then((r) => setRounds(r.rounds)); }, []);
  return (
    <div className="stack-lg">
      <div className="page-head">
        <div><h1>{t('Pelihistoria', 'Game history')}</h1><p className="muted">{t('Viimeisimmät 200 kierrosta. Jokaisen kierroksen voi todentaa siemenparin vaihdon jälkeen.', 'Your latest 200 rounds. Each round can be verified once the seed pair is rotated.')}</p></div>
        <Link to="/fair" className="btn">{t('Todenna tuloksia', 'Verify results')}</Link>
      </div>
      <div className="card">
        {!rounds ? <div className="center"><span className="spinner" /></div> : rounds.length === 0 ? <div className="empty">{t('Et ole vielä pelannut.', 'You haven’t played yet.')}</div> : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>#</th><th>{t('Aika', 'Time')}</th><th>{t('Peli', 'Game')}</th><th>{t('Tulos', 'Outcome')}</th><th>{t('Panos', 'Stake')}</th><th>{t('Voitto', 'Payout')}</th><th>{t('Netto', 'Net')}</th><th>Nonce</th></tr></thead>
              <tbody>
                {rounds.map((r) => (
                  <tr key={r.id}>
                    <td className="dim">{r.id}</td><td>{fmtDate(r.created_at)}</td><td>{GAME_LABEL[r.game]}</td><td className="muted">{describe(r, t)}</td>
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
