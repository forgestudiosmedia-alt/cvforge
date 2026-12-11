import {
  cardRank, cardSuit, cardFromFloat, diceRoll, rouletteColor, rouletteNumber, slotSpin, SLOT_FLOATS_NEEDED,
} from '../../shared/games';

export const BJ_DESCRIPTION =
  'Blackjackissa kortit nostetaan järjestyksessä satunnaisluvuista (kortti = floor(luku × 52)): pelaaja, jakaja, pelaaja, jakaja, sen jälkeen lisäkortit siinä järjestyksessä kuin niitä nostetaan.';

const COLOR: Record<string, string> = { red: 'punainen', black: 'musta', green: 'vihreä' };

export function verifyOutcome(game: string, floats: number[], params: any): string {
  switch (game) {
    case 'dice': {
      const r = diceRoll(floats, params.target, params.mode, params.bet ?? 100);
      return `Heitto: ${(r.roll / 100).toFixed(2)} → ${r.win ? 'voitto' : 'häviö'} (kerroin ${r.multiplier}×)`;
    }
    case 'roulette': {
      const n = rouletteNumber(floats);
      return `Numero: ${n} (${COLOR[rouletteColor(n)]})`;
    }
    case 'slots': {
      const r = slotSpin(floats.slice(0, SLOT_FLOATS_NEEDED), params.bet ?? 100);
      const rows = [0, 1, 2].map((row) => r.grid.map((col) => col[row].padEnd(8)).join(' ')).join('\n');
      return `${rows}\n\nVoitto: ${(r.totalWin / 100).toFixed(2)} (panos ${((params.bet ?? 100) / 100).toFixed(2)})`;
    }
    case 'blackjack':
      return `Korttijärjestys: ${floats.slice(0, 12).map((f) => { const c = cardFromFloat(f); return `${cardRank(c)}${cardSuit(c)}`; }).join(' ')} …`;
  }
  return 'Tuntematon peli';
}
