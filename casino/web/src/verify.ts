import {
  cardRank, cardSuit, cardFromFloat, diceRoll, rouletteColor, rouletteNumber, slotSpin, SLOT_FLOATS_NEEDED,
} from '../../shared/games';
import { tr } from './i18n';

export const bjDescription = () => tr(
  'Blackjackissa kortit nostetaan järjestyksessä satunnaisluvuista (kortti = floor(luku × 52)): pelaaja, jakaja, pelaaja, jakaja, sen jälkeen lisäkortit siinä järjestyksessä kuin niitä nostetaan.',
  'In blackjack, cards are drawn in order from the random numbers (card = floor(number × 52)): player, dealer, player, dealer, then any further cards in the order they are drawn.',
);

const COLOR: Record<string, [string, string]> = { red: ['punainen', 'red'], black: ['musta', 'black'], green: ['vihreä', 'green'] };

export function verifyOutcome(game: string, floats: number[], params: any): string {
  switch (game) {
    case 'dice': {
      const r = diceRoll(floats, params.target, params.mode, params.bet ?? 100);
      return `${tr('Heitto', 'Roll')}: ${(r.roll / 100).toFixed(2)} → ${r.win ? tr('voitto', 'win') : tr('häviö', 'loss')} (${tr('kerroin', 'multiplier')} ${r.multiplier}×)`;
    }
    case 'roulette': {
      const n = rouletteNumber(floats);
      return `${tr('Numero', 'Number')}: ${n} (${tr(...COLOR[rouletteColor(n)])})`;
    }
    case 'slots': {
      const r = slotSpin(floats.slice(0, SLOT_FLOATS_NEEDED), params.bet ?? 100);
      const rows = [0, 1, 2].map((row) => r.grid.map((col) => col[row].padEnd(8)).join(' ')).join('\n');
      return `${rows}\n\n${tr('Voitto', 'Win')}: ${(r.totalWin / 100).toFixed(2)} (${tr('panos', 'stake')} ${((params.bet ?? 100) / 100).toFixed(2)})`;
    }
    case 'blackjack':
      return `${tr('Korttijärjestys', 'Card order')}: ${floats.slice(0, 12).map((f) => { const c = cardFromFloat(f); return `${cardRank(c)}${cardSuit(c)}`; }).join(' ')} …`;
  }
  return tr('Tuntematon peli', 'Unknown game');
}
