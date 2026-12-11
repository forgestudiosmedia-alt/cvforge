// Blackjack-moottori. Säännöt: "ääretön pakka", jakaja jää pehmeään 17:ään,
// jakaja tarkistaa blackjackin (ässä tai 10 näkyvissä), blackjack maksaa 3:2,
// tuplaus kahdella ensimmäisellä kortilla (myös jaon jälkeen), yksi jako,
// jaetut ässät saavat yhden kortin.
import { cardFromFloat, cardValue, handTotal, isBlackjack } from '../shared/games.js';

export const BJ_FLOATS = 64;

export interface BjHand {
  cards: number[];
  bet: number;
  doubled: boolean;
  done: boolean;
  fromSplit: boolean;
  result?: 'win' | 'lose' | 'push' | 'blackjack' | 'bust';
  payout?: number;
}

export interface BjState {
  cursor: number;
  dealer: number[];
  hands: BjHand[];
  active: number;
  phase: 'player' | 'done';
}

export type BjAction = 'hit' | 'stand' | 'double' | 'split';

function draw(state: BjState, floats: number[]): number {
  if (state.cursor >= floats.length) throw new Error('Satunnaislukuja ei riitä');
  return cardFromFloat(floats[state.cursor++]);
}

export function bjStart(floats: number[], bet: number): BjState {
  const s: BjState = { cursor: 0, dealer: [], hands: [{ cards: [], bet, doubled: false, done: false, fromSplit: false }], active: 0, phase: 'player' };
  s.hands[0].cards.push(draw(s, floats));
  s.dealer.push(draw(s, floats));
  s.hands[0].cards.push(draw(s, floats));
  s.dealer.push(draw(s, floats));

  const up = cardValue(s.dealer[0]);
  const dealerBj = (up === 11 || up === 10) && isBlackjack(s.dealer);
  if (dealerBj || isBlackjack(s.hands[0].cards)) {
    s.hands[0].done = true;
    settle(s);
  }
  return s;
}

export function allowedActions(s: BjState): BjAction[] {
  if (s.phase !== 'player') return [];
  const h = s.hands[s.active];
  const acts: BjAction[] = ['hit', 'stand'];
  if (h.cards.length === 2) {
    acts.push('double');
    if (s.hands.length === 1 && cardValue(h.cards[0]) === cardValue(h.cards[1])) acts.push('split');
  }
  return acts;
}

/** Palauttaa lisäpanoksen, joka pelaajalta veloitetaan tästä toiminnosta. */
export function extraStakeFor(s: BjState, action: BjAction): number {
  if (action === 'double' || action === 'split') return s.hands[s.active].bet;
  return 0;
}

export function bjAct(s: BjState, floats: number[], action: BjAction): BjState {
  if (!allowedActions(s).includes(action)) throw new Error('Toiminto ei ole sallittu');
  const h = s.hands[s.active];
  switch (action) {
    case 'hit':
      h.cards.push(draw(s, floats));
      if (handTotal(h.cards).total >= 21) h.done = true;
      break;
    case 'stand':
      h.done = true;
      break;
    case 'double':
      h.bet *= 2; h.doubled = true;
      h.cards.push(draw(s, floats));
      h.done = true;
      break;
    case 'split': {
      const second: BjHand = { cards: [h.cards.pop()!], bet: h.bet, doubled: false, done: false, fromSplit: true };
      h.fromSplit = true;
      s.hands.push(second);
      const aces = h.cards[0] % 13 === 0;
      h.cards.push(draw(s, floats));
      second.cards.push(draw(s, floats));
      if (aces) { h.done = true; second.done = true; }
      else {
        if (handTotal(h.cards).total === 21) h.done = true;
        if (handTotal(second.cards).total === 21) second.done = true;
      }
      break;
    }
  }
  advance(s, floats);
  return s;
}

function advance(s: BjState, floats: number[]) {
  while (s.active < s.hands.length && s.hands[s.active].done) s.active++;
  if (s.active < s.hands.length) return;
  s.active = s.hands.length - 1;
  // Jakaja nostaa, jos jokin käsi on vielä pelissä
  if (s.hands.some((h) => handTotal(h.cards).total <= 21)) {
    while (handTotal(s.dealer).total < 17) s.dealer.push(draw(s, floats));
  }
  settle(s);
}

function settle(s: BjState) {
  const d = handTotal(s.dealer).total;
  const dealerBj = isBlackjack(s.dealer);
  for (const h of s.hands) {
    const p = handTotal(h.cards).total;
    const playerBj = !h.fromSplit && isBlackjack(h.cards);
    if (playerBj && !dealerBj) { h.result = 'blackjack'; h.payout = h.bet + Math.floor((h.bet * 3) / 2); }
    else if (playerBj && dealerBj) { h.result = 'push'; h.payout = h.bet; }
    else if (dealerBj) { h.result = 'lose'; h.payout = 0; }
    else if (p > 21) { h.result = 'bust'; h.payout = 0; }
    else if (d > 21 || p > d) { h.result = 'win'; h.payout = h.bet * 2; }
    else if (p === d) { h.result = 'push'; h.payout = h.bet; }
    else { h.result = 'lose'; h.payout = 0; }
  }
  s.phase = 'done';
}

export function totalStake(s: BjState) { return s.hands.reduce((a, h) => a + h.bet, 0); }
export function totalPayout(s: BjState) { return s.hands.reduce((a, h) => a + (h.payout ?? 0), 0); }

/** Pelaajalle näytettävä tila: jakajan piilokortti pysyy piilossa kierroksen ajan. */
export function publicState(s: BjState) {
  const hidden = s.phase === 'player';
  return {
    phase: s.phase,
    active: s.active,
    dealer: hidden ? [s.dealer[0], -1] : s.dealer,
    dealerTotal: hidden ? handTotal([s.dealer[0]]).total : handTotal(s.dealer).total,
    hands: s.hands.map((h) => ({ ...h, total: handTotal(h.cards).total, soft: handTotal(h.cards).soft })),
    actions: allowedActions(s),
  };
}
