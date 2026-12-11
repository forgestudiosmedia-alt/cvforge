import type { ReactNode } from 'react';
import { useApp } from '../state';

export function RequireLogin({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading, openAuth } = useApp();
  if (loading) return <div className="center"><span className="spinner" /></div>;
  if (!user) return (
    <div className="empty stack" style={{ justifyItems: 'center' }}>
      <h2>Kirjaudu sisään</h2>
      <p className="muted">Tämä sivu vaatii kirjautumisen.</p>
      <button className="btn primary" onClick={() => openAuth('login')}>Kirjaudu</button>
    </div>
  );
  if (admin && user.role !== 'admin') return <div className="empty"><h2>Ei oikeuksia</h2></div>;
  return <>{children}</>;
}

export const fmtDate = (t: number) => new Date(t).toLocaleString('fi-FI', { dateStyle: 'short', timeStyle: 'short' });

export const TX_LABEL: Record<string, string> = {
  DEPOSIT: 'Talletus', WITHDRAWAL: 'Nosto', BET: 'Panos', WIN: 'Voitto', REFUND: 'Palautus', BONUS: 'Bonus',
  ADJUSTMENT: 'Korjaus', PLAY_REFILL: 'Pelirahan täyttö',
};
export const GAME_LABEL: Record<string, string> = { slots: 'Aurora Gems', roulette: 'Ruletti', blackjack: 'Blackjack', dice: 'Noppa' };

export function Amount({ v }: { v: number }) {
  const { money } = useApp();
  return <span className={v > 0 ? 'pos' : v < 0 ? 'neg' : ''}>{v > 0 ? '+' : ''}{money(v)}</span>;
}
