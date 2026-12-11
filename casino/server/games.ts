// Pelikierrosten palvelukerros: panos, satunnaisuus, tulos ja voitonmaksu
// tapahtuvat yhdessä tietokantatransaktiossa.
import { type DB, now, tx } from './db.js';
import { config, currency } from './config.js';
import { AppError, bad, notFound } from './errors.js';
import { post, balanceOf } from './ledger.js';
import { fairFloats, nextNonce, seedById } from './fair.js';
import { assertCanBet } from './rg.js';
import type { SessionUser } from './auth.js';
import {
  type GameId, type RouletteBet, diceRoll, rouletteSpin, slotSpin, validRouletteBet,
  DICE_MIN_TARGET, DICE_MAX_TARGET, SLOT_FLOATS_NEEDED,
} from '../shared/games.js';
import { BJ_FLOATS, type BjAction, type BjState, bjAct, bjStart, extraStakeFor, publicState, totalPayout, totalStake } from './blackjack.js';

function assertStake(stake: number) {
  if (!Number.isInteger(stake) || stake < config.limits.minBet || stake > config.limits.maxBet) {
    throw bad('BAD_STAKE', `Panoksen on oltava ${config.limits.minBet / 100}–${config.limits.maxBet / 100}`);
  }
}

function openRound(db: DB, user: SessionUser, game: GameId, stake: number, params: unknown) {
  assertCanBet(db, user, stake, game);
  const seed = nextNonce(db, user.id);
  const r = db.prepare(
    `INSERT INTO game_rounds (user_id, game, currency, stake, payout, status, seed_id, nonce, params, created_at)
     VALUES (?, ?, ?, ?, 0, 'open', ?, ?, ?, ?)`,
  ).run(user.id, game, currency, stake, seed.id, seed.nonce, JSON.stringify(params), now());
  const roundId = Number(r.lastInsertRowid);
  post(db, { userId: user.id, currency, type: 'BET', amount: -stake, refType: 'round', refId: roundId });
  return { roundId, seed };
}

function settleRound(db: DB, user: SessionUser, roundId: number, stake: number, payout: number, outcome: unknown, state?: unknown) {
  if (payout > 0) post(db, { userId: user.id, currency, type: 'WIN', amount: payout, refType: 'round', refId: roundId });
  db.prepare(`UPDATE game_rounds SET stake = ?, payout = ?, status = 'settled', outcome = ?, state = ?, settled_at = ? WHERE id = ?`)
    .run(stake, payout, JSON.stringify(outcome), state === undefined ? null : JSON.stringify(state), now(), roundId);
}

function instant<T extends { payout: number }>(
  db: DB, user: SessionUser, game: GameId, stake: number, params: unknown, floatsNeeded: number,
  compute: (floats: number[]) => T,
) {
  assertStake(stake);
  return tx(db, () => {
    const { roundId, seed } = openRound(db, user, game, stake, params);
    const outcome = compute(fairFloats(seed.server_seed, seed.client_seed, seed.nonce, floatsNeeded));
    settleRound(db, user, roundId, stake, outcome.payout, outcome);
    return { roundId, nonce: seed.nonce, outcome, balance: balanceOf(db, user.id, currency) };
  });
}

export function playDice(db: DB, user: SessionUser, bet: number, target: number, mode: 'under' | 'over') {
  if (!Number.isInteger(target) || target < DICE_MIN_TARGET || target > DICE_MAX_TARGET) throw bad('BAD_TARGET', 'Virheellinen tavoite');
  return instant(db, user, 'dice', bet, { target, mode }, 1, (f) => diceRoll(f, target, mode, bet));
}

export function playSlots(db: DB, user: SessionUser, bet: number) {
  if (bet % 10 !== 0) throw bad('BAD_STAKE', 'Panoksen on oltava jaollinen voittolinjojen määrällä');
  return instant(db, user, 'slots', bet, { bet }, SLOT_FLOATS_NEEDED, (f) => {
    const r = slotSpin(f, bet);
    return { ...r, payout: r.totalWin };
  });
}

export function playRoulette(db: DB, user: SessionUser, bets: RouletteBet[]) {
  if (!Array.isArray(bets) || bets.length === 0 || bets.length > 60) throw bad('BAD_BETS', 'Aseta vähintään yksi veto');
  for (const b of bets) {
    if (!validRouletteBet(b)) throw bad('BAD_BETS', 'Virheellinen veto');
    if (b.amount < config.limits.minBet) throw bad('BAD_STAKE', `Pienin veto on ${config.limits.minBet / 100}`);
  }
  const stake = bets.reduce((a, b) => a + b.amount, 0);
  return instant(db, user, 'roulette', stake, { bets }, 1, (f) => {
    const r = rouletteSpin(f, bets);
    return { ...r, payout: r.totalWin };
  });
}

// ------------------------------------------------------------------ Blackjack

interface OpenRow { id: number; stake: number; seed_id: number; nonce: number; state: string }

function bjFloats(db: DB, row: { seed_id: number; nonce: number }) {
  const seed = seedById(db, row.seed_id);
  return fairFloats(seed.server_seed, seed.client_seed, row.nonce, BJ_FLOATS);
}

export function bjCurrent(db: DB, user: SessionUser) {
  const row = db.prepare("SELECT id, stake, seed_id, nonce, state FROM game_rounds WHERE user_id = ? AND game = 'blackjack' AND status = 'open'")
    .get(user.id) as OpenRow | undefined;
  if (!row) return null;
  return { roundId: row.id, state: publicState(JSON.parse(row.state)) };
}

export function bjStartRound(db: DB, user: SessionUser, bet: number) {
  assertStake(bet);
  return tx(db, () => {
    if (bjCurrent(db, user)) throw new AppError(409, 'ROUND_OPEN', 'Sinulla on jo keskeneräinen kierros');
    const { roundId, seed } = openRound(db, user, 'blackjack', bet, { bet });
    const s = bjStart(bjFloats(db, { seed_id: seed.id, nonce: seed.nonce }), bet);
    return finishOrSave(db, user, roundId, s, seed.nonce);
  });
}

export function bjAction(db: DB, user: SessionUser, roundId: number, action: BjAction) {
  return tx(db, () => {
    const row = db.prepare("SELECT id, stake, seed_id, nonce, state FROM game_rounds WHERE id = ? AND user_id = ? AND status = 'open'")
      .get(roundId, user.id) as OpenRow | undefined;
    if (!row) throw notFound('Kierrosta ei löytynyt');
    const s: BjState = JSON.parse(row.state);
    if (!['hit', 'stand', 'double', 'split'].includes(action)) throw bad('BAD_ACTION', 'Tuntematon toiminto');
    const extra = s.phase === 'player' ? extraStakeFor(s, action) : 0;
    if (extra > 0) {
      // Lisäpanos (tuplaus/jako) on osa samaa kierrosta: tarkistetaan rajat ja veloitetaan.
      assertCanBet(db, user, extra, 'blackjack');
      post(db, { userId: user.id, currency, type: 'BET', amount: -extra, refType: 'round', refId: row.id, meta: { action } });
    }
    try {
      bjAct(s, bjFloats(db, row), action);
    } catch (e) {
      throw bad('BAD_ACTION', (e as Error).message);
    }
    return finishOrSave(db, user, row.id, s, row.nonce);
  });
}

function finishOrSave(db: DB, user: SessionUser, roundId: number, s: BjState, nonce: number) {
  if (s.phase === 'done') {
    settleRound(db, user, roundId, totalStake(s), totalPayout(s), publicState(s), s);
  } else {
    db.prepare('UPDATE game_rounds SET stake = ?, state = ? WHERE id = ?').run(totalStake(s), JSON.stringify(s), roundId);
  }
  return { roundId, nonce, state: publicState(s), payout: s.phase === 'done' ? totalPayout(s) : 0, balance: balanceOf(db, user.id, currency) };
}

// ------------------------------------------------------------------ Historia

export function roundHistory(db: DB, userId: number, limit = 50) {
  return (db.prepare(
    `SELECT r.id, r.game, r.currency, r.stake, r.payout, r.status, r.nonce, r.params, r.outcome, r.created_at,
            s.server_seed_hash, s.client_seed, CASE WHEN s.active = 0 THEN s.server_seed END AS server_seed
     FROM game_rounds r JOIN fair_seeds s ON s.id = r.seed_id
     WHERE r.user_id = ? AND r.status = 'settled' ORDER BY r.id DESC LIMIT ?`,
  ).all(userId, limit) as any[]).map((r) => ({
    ...r, params: JSON.parse(r.params ?? 'null'), outcome: JSON.parse(r.outcome ?? 'null'),
  }));
}
