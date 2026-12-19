// Jaettu pelilogiikka: käytetään sekä palvelimella (tuloksen laskenta)
// että selaimessa (tulosten todentaminen, "provably fair").
// Kaikki tulokset lasketaan satunnaisluvuista väliltä [0, 1), jotka
// johdetaan siemenistä funktiolla fairFloats (ks. shared/fair.ts).

export type GameId = 'slots' | 'roulette' | 'blackjack' | 'dice';

export const GAMES: { id: GameId; name: string; tagline: string; rtp: string }[] = [
  { id: 'slots', name: 'Forge Gems', tagline: '5 kiekkoa · 10 voittolinjaa · villit alasimet', rtp: '96,0 %' },
  { id: 'roulette', name: 'Ruletti', tagline: 'Eurooppalainen · yksi nolla', rtp: '97,3 %' },
  { id: 'blackjack', name: 'Blackjack', tagline: 'Jakaja jää pehmeään 17 · BJ maksaa 3:2', rtp: '≈ 99,4 %' },
  { id: 'dice', name: 'Noppa', tagline: 'Valitse oma riskisi · 1 % talon etu', rtp: '99,0 %' },
];

// ---------------------------------------------------------------- Kolikkopeli

export type SlotSymbol =
  | 'wild' | 'seven' | 'diamond' | 'bell' | 'bar' | 'grape' | 'cherry' | 'lemon' | 'scatter';

export const SLOT_SYMBOLS: SlotSymbol[] = [
  'wild', 'seven', 'diamond', 'bell', 'bar', 'grape', 'cherry', 'lemon', 'scatter',
];

/** Kunkin symbolin paino kullakin kiekolla (5 kiekkoa). */
export const SLOT_WEIGHTS: Record<SlotSymbol, [number, number, number, number, number]> = {
  wild: [2, 2, 2, 2, 2],
  seven: [3, 3, 3, 3, 3],
  diamond: [5, 5, 5, 5, 5],
  bell: [8, 8, 8, 8, 8],
  bar: [9, 9, 9, 9, 9],
  grape: [13, 13, 13, 13, 13],
  cherry: [15, 15, 15, 15, 15],
  lemon: [16, 16, 16, 16, 16],
  scatter: [3, 3, 3, 3, 3],
};

/** Linjavoitot linjapanoksen kertoimina: [3 samaa, 4 samaa, 5 samaa]. */
export const SLOT_PAYS: Record<Exclude<SlotSymbol, 'scatter'>, [number, number, number]> = {
  wild: [80, 400, 3000],
  seven: [60, 250, 1200],
  diamond: [40, 150, 600],
  bell: [25, 80, 300],
  bar: [20, 60, 250],
  grape: [12, 40, 125],
  cherry: [10, 30, 100],
  lemon: [8, 25, 80],
};

/** Scatter-voitot kokonaispanoksen kertoimina, kun scattereita on 3/4/5 eri kiekolla. */
export const SCATTER_PAYS: Record<number, number> = { 3: 5, 4: 25, 5: 100 };

export const SLOT_ROWS = 3;
export const SLOT_REELS = 5;

/** 10 voittolinjaa: rivi-indeksi (0 = ylä, 1 = keski, 2 = ala) kullekin kiekolle. */
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
];

export const SLOT_FLOATS_NEEDED = SLOT_REELS * SLOT_ROWS;

function pickWeighted(f: number, reel: number): SlotSymbol {
  let total = 0;
  for (const s of SLOT_SYMBOLS) total += SLOT_WEIGHTS[s][reel];
  let r = f * total;
  for (const s of SLOT_SYMBOLS) {
    r -= SLOT_WEIGHTS[s][reel];
    if (r < 0) return s;
  }
  return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1];
}

/** Ruudukko: grid[kiekko][rivi]. */
export function slotGrid(floats: number[]): SlotSymbol[][] {
  const grid: SlotSymbol[][] = [];
  for (let reel = 0; reel < SLOT_REELS; reel++) {
    const col: SlotSymbol[] = [];
    for (let row = 0; row < SLOT_ROWS; row++) col.push(pickWeighted(floats[reel * SLOT_ROWS + row], reel));
    grid.push(col);
  }
  return grid;
}

/** Yhden linjan arvo (linjapanoksen kerroin) ja osuvien symbolien määrä. */
export function evaluateLine(symbols: SlotSymbol[]): { mult: number; count: number; symbol: SlotSymbol | null } {
  // Johtavat villit
  let leadingWilds = 0;
  while (leadingWilds < symbols.length && symbols[leadingWilds] === 'wild') leadingWilds++;
  let wildPay = 0;
  if (leadingWilds >= 3) wildPay = SLOT_PAYS.wild[leadingWilds - 3];

  // Ensimmäinen ei-villi symboli määrää linjan
  const base = symbols[leadingWilds];
  let symPay = 0;
  let symCount = 0;
  if (base && base !== 'scatter') {
    let n = leadingWilds;
    while (n < symbols.length && (symbols[n] === base || symbols[n] === 'wild')) n++;
    if (n >= 3) {
      symPay = SLOT_PAYS[base as Exclude<SlotSymbol, 'scatter'>][n - 3];
      symCount = n;
    }
  }
  if (wildPay === 0 && symPay === 0) return { mult: 0, count: 0, symbol: null };
  if (wildPay >= symPay) return { mult: wildPay, count: leadingWilds, symbol: 'wild' };
  return { mult: symPay, count: symCount, symbol: base };
}

export interface SlotLineWin { line: number; symbol: SlotSymbol; count: number; win: number }
export interface SlotResult {
  grid: SlotSymbol[][];
  lineWins: SlotLineWin[];
  scatterCount: number;
  scatterWin: number;
  totalWin: number;
}

/** Laskee pyöräytyksen tuloksen. totalBet on minor-yksiköissä ja jaollinen 10:llä. */
export function slotSpin(floats: number[], totalBet: number): SlotResult {
  const grid = slotGrid(floats);
  const lineBet = totalBet / PAYLINES.length;
  const lineWins: SlotLineWin[] = [];
  PAYLINES.forEach((rows, i) => {
    const syms = rows.map((row, reel) => grid[reel][row]);
    const r = evaluateLine(syms);
    if (r.mult > 0 && r.symbol) lineWins.push({ line: i, symbol: r.symbol, count: r.count, win: Math.floor(r.mult * lineBet) });
  });
  const scatterCount = grid.filter((col) => col.includes('scatter')).length;
  const scatterWin = Math.floor((SCATTER_PAYS[scatterCount] ?? 0) * totalBet);
  const totalWin = lineWins.reduce((a, w) => a + w.win, 0) + scatterWin;
  return { grid, lineWins, scatterCount, scatterWin, totalWin };
}

/** Tarkka teoreettinen palautusprosentti (RTP) painoista ja maksutaulukosta. */
export function slotTheoreticalRtp(): { lines: number; scatter: number; total: number } {
  const probs: number[][] = [];
  for (let reel = 0; reel < SLOT_REELS; reel++) {
    const total = SLOT_SYMBOLS.reduce((a, s) => a + SLOT_WEIGHTS[s][reel], 0);
    probs.push(SLOT_SYMBOLS.map((s) => SLOT_WEIGHTS[s][reel] / total));
  }
  // Yhden linjan odotusarvo (linjapanoksen kerroin), kaikki 9^5 yhdistelmää
  let lineEv = 0;
  const n = SLOT_SYMBOLS.length;
  const idx = [0, 0, 0, 0, 0];
  const total = n ** SLOT_REELS;
  for (let k = 0; k < total; k++) {
    let t = k;
    let p = 1;
    for (let r = 0; r < SLOT_REELS; r++) { idx[r] = t % n; t = Math.floor(t / n); p *= probs[r][idx[r]]; }
    const m = evaluateLine(idx.map((i) => SLOT_SYMBOLS[i])).mult;
    if (m) lineEv += p * m;
  }
  // Scatter: kiekkojen määrä, joilla vähintään yksi scatter
  const sIdx = SLOT_SYMBOLS.indexOf('scatter');
  let dist = [1];
  for (let r = 0; r < SLOT_REELS; r++) {
    const q = 1 - (1 - probs[r][sIdx]) ** SLOT_ROWS;
    const next = new Array(dist.length + 1).fill(0);
    dist.forEach((p, c) => { next[c] += p * (1 - q); next[c + 1] += p * q; });
    dist = next;
  }
  const scatterEv = dist.reduce((a, p, c) => a + p * (SCATTER_PAYS[c] ?? 0), 0);
  return { lines: lineEv, scatter: scatterEv, total: lineEv + scatterEv };
}

// ---------------------------------------------------------------- Ruletti

export const ROULETTE_WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
  28, 12, 35, 3, 26,
];
export const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type RouletteBetKind =
  | 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen' | 'column';

export interface RouletteBet { kind: RouletteBetKind; value?: number; amount: number }

export function rouletteColor(n: number): 'green' | 'red' | 'black' {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

/** Voittokerroin (ilman panoksen palautusta); 0 = häviö, -1 = virheellinen veto. */
export function roulettePayout(bet: Pick<RouletteBet, 'kind' | 'value'>, n: number): number {
  const v = bet.value ?? 0;
  switch (bet.kind) {
    case 'straight': return v === n ? 35 : 0;
    case 'red': return n !== 0 && RED_NUMBERS.has(n) ? 1 : 0;
    case 'black': return n !== 0 && !RED_NUMBERS.has(n) ? 1 : 0;
    case 'odd': return n !== 0 && n % 2 === 1 ? 1 : 0;
    case 'even': return n !== 0 && n % 2 === 0 ? 1 : 0;
    case 'low': return n >= 1 && n <= 18 ? 1 : 0;
    case 'high': return n >= 19 ? 1 : 0;
    case 'dozen': return n !== 0 && Math.ceil(n / 12) === v ? 2 : 0;
    case 'column': return n !== 0 && ((n - 1) % 3) + 1 === v ? 2 : 0;
  }
}

export function validRouletteBet(b: RouletteBet): boolean {
  if (!Number.isInteger(b.amount) || b.amount <= 0) return false;
  if (b.kind === 'straight') return Number.isInteger(b.value) && b.value! >= 0 && b.value! <= 36;
  if (b.kind === 'dozen' || b.kind === 'column') return b.value === 1 || b.value === 2 || b.value === 3;
  return b.value === undefined || b.value === 0;
}

export function rouletteNumber(floats: number[]): number {
  return Math.floor(floats[0] * 37);
}

export function rouletteSpin(floats: number[], bets: RouletteBet[]) {
  const number = rouletteNumber(floats);
  const results = bets.map((b) => {
    const m = roulettePayout(b, number);
    return { ...b, win: m > 0 ? b.amount * (m + 1) : 0 };
  });
  return { number, color: rouletteColor(number), results, totalWin: results.reduce((a, r) => a + r.win, 0) };
}

// ---------------------------------------------------------------- Noppa

export const DICE_HOUSE_EDGE = 0.01;
export const DICE_MIN_TARGET = 2;
export const DICE_MAX_TARGET = 98;

export function diceChance(target: number, mode: 'under' | 'over'): number {
  return mode === 'under' ? target : 100 - target;
}

export function diceMultiplier(target: number, mode: 'under' | 'over'): number {
  return Math.floor(((100 * (1 - DICE_HOUSE_EDGE)) / diceChance(target, mode)) * 10000) / 10000;
}

/** Heitto välillä 0.00–99.99 (palautetaan kokonaislukuna 0–9999). */
export function diceRoll(floats: number[], target: number, mode: 'under' | 'over', bet: number) {
  const roll = Math.floor(floats[0] * 10000);
  const win = mode === 'under' ? roll < target * 100 : roll >= target * 100;
  const multiplier = diceMultiplier(target, mode);
  return { roll, win, multiplier, payout: win ? Math.floor(bet * multiplier) : 0 };
}

// ---------------------------------------------------------------- Blackjack (kortit)

export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

/** Kortti 0–51: maa = floor(c / 13), arvo = c % 13. Pakka on "ääretön" (jokainen kortti arvotaan erikseen). */
export function cardFromFloat(f: number): number {
  return Math.floor(f * 52);
}
export function cardRank(c: number) { return RANKS[c % 13]; }
export function cardSuit(c: number) { return SUITS[Math.floor(c / 13)]; }
export function cardValue(c: number): number {
  const r = c % 13;
  if (r === 0) return 11;
  if (r >= 9) return 10;
  return r + 1;
}
export function handTotal(cards: number[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) { total += cardValue(c); if (c % 13 === 0) aces++; }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export function isBlackjack(cards: number[]) {
  return cards.length === 2 && handTotal(cards).total === 21;
}

// ---------------------------------------------------------------- Rahan muotoilu

export type Currency = 'FUN' | 'EUR';

export function formatMoney(minor: number, currency: Currency, locale = 'fi-FI'): string {
  const v = (minor / 100).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === 'EUR' ? `${v} €` : `${v} FUN`;
}
