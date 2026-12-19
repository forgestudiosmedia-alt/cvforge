import type { ReactNode } from 'react';
import { useApp } from '../state';
import { locale, tr, useLang } from '../i18n';

export function RequireLogin({ children, admin }: { children: ReactNode; admin?: boolean }) {
  const { user, loading, openAuth } = useApp();
  const { t } = useLang();
  if (loading) return <div className="center"><span className="spinner" /></div>;
  if (!user) return (
    <div className="empty stack" style={{ justifyItems: 'center' }}>
      <h2>{t('Kirjaudu sisään', 'Sign in')}</h2>
      <p className="muted">{t('Tämä sivu vaatii kirjautumisen.', 'This page requires you to sign in.')}</p>
      <button className="btn primary" onClick={() => openAuth('login')}>{t('Kirjaudu', 'Sign in')}</button>
    </div>
  );
  if (admin && !user.permissions.length) return <div className="empty"><h2>{t('Ei oikeuksia', 'Access denied')}</h2></div>;
  return <>{children}</>;
}

export const fmtDate = (t: number) => new Date(t).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' });

const TX: Record<string, [string, string]> = {
  DEPOSIT: ['Talletus', 'Deposit'], WITHDRAWAL: ['Nosto', 'Withdrawal'], BET: ['Panos', 'Bet'], WIN: ['Voitto', 'Win'],
  REFUND: ['Palautus', 'Refund'], BONUS: ['Bonus', 'Bonus'], ADJUSTMENT: ['Korjaus', 'Adjustment'], PLAY_REFILL: ['Pelirahan täyttö', 'Play-money refill'],
};
const GAMES: Record<string, [string, string]> = {
  slots: ['Forge Gems', 'Forge Gems'], roulette: ['Ruletti', 'Roulette'], blackjack: ['Blackjack', 'Blackjack'], dice: ['Noppa', 'Dice'],
};
const TAGLINES: Record<string, string> = {
  slots: '5 reels · 10 paylines · wild anvils',
  roulette: 'European · single zero',
  blackjack: 'Dealer stands on soft 17 · BJ pays 3:2',
  dice: 'Pick your own risk · 1% house edge',
};
const label = (map: Record<string, [string, string]>) => new Proxy({} as Record<string, string>, {
  get: (_t, k: string) => (map[k] ? tr(map[k][0], map[k][1]) : k),
});
/** Tapahtumatyyppien ja pelien nimet nykyisellä kielellä. */
export const TX_LABEL = label(TX);
export const GAME_LABEL = label(GAMES);
/** Pelin esittelyteksti: palvelimen kuvaus on suomeksi, englanninkielinen tulee tästä. */
export const gameTagline = (id: string, fi: string) => tr(fi, TAGLINES[id] ?? fi);

export function Amount({ v }: { v: number }) {
  const { money } = useApp();
  return <span className={v > 0 ? 'pos' : v < 0 ? 'neg' : ''}>{v > 0 ? '+' : ''}{money(v)}</span>;
}
