import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DB } from '../db.js';
import { requireUser } from '../auth.js';
import { bjAction, bjCurrent, bjStartRound, playDice, playRoulette, playSlots, roundHistory } from '../games.js';

const int = z.number().int();

export function gameRoutes(app: FastifyInstance, db: DB) {
  const gameLimit = { config: { rateLimit: { max: 240, timeWindow: '1 minute' } } };

  app.post('/games/dice', gameLimit, async (req) => {
    const b = z.object({ bet: int, target: int, mode: z.enum(['under', 'over']) }).parse(req.body);
    return playDice(db, requireUser(db, req), b.bet, b.target, b.mode);
  });

  app.post('/games/slots', gameLimit, async (req) => {
    const b = z.object({ bet: int }).parse(req.body);
    return playSlots(db, requireUser(db, req), b.bet);
  });

  app.post('/games/roulette', gameLimit, async (req) => {
    const b = z.object({
      bets: z.array(z.object({
        kind: z.enum(['straight', 'red', 'black', 'odd', 'even', 'low', 'high', 'dozen', 'column']),
        value: int.optional(),
        amount: int,
      })).min(1).max(60),
    }).parse(req.body);
    return playRoulette(db, requireUser(db, req), b.bets);
  });

  app.get('/games/blackjack', async (req) => ({ round: bjCurrent(db, requireUser(db, req)) }));

  app.post('/games/blackjack/start', gameLimit, async (req) => {
    const b = z.object({ bet: int }).parse(req.body);
    return bjStartRound(db, requireUser(db, req), b.bet);
  });

  app.post('/games/blackjack/action', gameLimit, async (req) => {
    const b = z.object({ roundId: int, action: z.enum(['hit', 'stand', 'double', 'split']) }).parse(req.body);
    return bjAction(db, requireUser(db, req), b.roundId, b.action);
  });

  app.get('/rounds', async (req) => {
    const q = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) }).parse(req.query);
    return { rounds: roundHistory(db, requireUser(db, req).id, q.limit) };
  });
}
