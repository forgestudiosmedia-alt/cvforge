import { describe, expect, it } from 'vitest';
import { fairFloats } from '../server/fair.js';
import { fairFloatsAsync } from '../shared/fair.js';
import { bjAct, bjStart } from '../server/blackjack.js';
import { diceMultiplier, roulettePayout, slotTheoreticalRtp, evaluateLine, handTotal } from '../shared/games.js';

// Kortti k (0–51) satunnaisluvusta: floor(f * 52) = k
const card = (k: number) => (k + 0.5) / 52;
const A = 0, TEN = 9, SIX = 5, SEVEN = 6, EIGHT = 7, NINE = 8, FIVE = 4;

describe('provably fair', () => {
  it('palvelimen ja selaimen toteutus antavat samat luvut', async () => {
    const a = fairFloats('server-seed', 'client', 7, 20);
    const b = await fairFloatsAsync('server-seed', 'client', 7, 20);
    expect(a).toEqual(b);
    expect(a.every((f) => f >= 0 && f < 1)).toBe(true);
  });
});

describe('kolikkopeli', () => {
  it('teoreettinen RTP on 95,5–96,5 %', () => {
    const r = slotTheoreticalRtp().total;
    expect(r).toBeGreaterThan(0.955);
    expect(r).toBeLessThan(0.965);
  });
  it('villit korvaavat symbolin', () => {
    expect(evaluateLine(['wild', 'seven', 'seven', 'lemon', 'bar'])).toMatchObject({ symbol: 'seven', count: 3 });
    expect(evaluateLine(['wild', 'wild', 'wild', 'wild', 'lemon']).symbol).toBe('wild');
    expect(evaluateLine(['scatter', 'seven', 'seven', 'seven', 'bar']).mult).toBe(0);
  });
});

describe('ruletti ja noppa', () => {
  it('maksut', () => {
    expect(roulettePayout({ kind: 'straight', value: 17 }, 17)).toBe(35);
    expect(roulettePayout({ kind: 'red' }, 0)).toBe(0);
    expect(roulettePayout({ kind: 'dozen', value: 3 }, 36)).toBe(2);
    expect(roulettePayout({ kind: 'column', value: 1 }, 34)).toBe(2);
    expect(diceMultiplier(50, 'under')).toBe(1.98);
  });
});

describe('blackjack', () => {
  it('pelaajan blackjack maksaa 3:2', () => {
    // pelaaja A, jakaja 9, pelaaja K(=12), jakaja 7
    const s = bjStart([card(A), card(NINE), card(12), card(SEVEN)], 100);
    expect(s.phase).toBe('done');
    expect(s.hands[0].payout).toBe(250);
  });
  it('tuplaus ja jakajan yli meno', () => {
    // pelaaja 6+5, jakaja 6 + 10, tuplaus -> 10 (=21), jakaja 16 + 8 = 24
    const f = [card(SIX), card(SIX), card(FIVE), card(TEN), card(TEN), card(EIGHT)];
    const s = bjStart(f, 100);
    bjAct(s, f, 'double');
    expect(s.phase).toBe('done');
    expect(handTotal(s.hands[0].cards).total).toBe(21);
    expect(s.hands[0].payout).toBe(400);
  });
  it('jako tuottaa kaksi kättä', () => {
    const f = [card(EIGHT), card(TEN), card(EIGHT + 13), card(SEVEN), card(TEN), card(NINE), card(TEN)];
    const s = bjStart(f, 100);
    bjAct(s, f, 'split');
    expect(s.hands).toHaveLength(2);
    bjAct(s, f, 'stand');
    bjAct(s, f, 'stand');
    expect(s.phase).toBe('done');
    // kädet 18 ja 17, jakaja 17 -> voitto + tasapeli
    expect(s.hands.map((h) => h.result)).toEqual(['win', 'push']);
  });
});
