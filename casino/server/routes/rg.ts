import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { DB } from '../db.js';
import { audit, destroySessions, requireUser } from '../auth.js';
import { coolOff, getRg, LIMIT_KEYS, selfExclude, setExcludedGames, setLimits, usage } from '../rg.js';

export function rgRoutes(app: FastifyInstance, db: DB) {
  app.get('/rg', async (req) => {
    const u = requireUser(db, req);
    return { ...getRg(db, u.id), usage: usage(db, u.id) };
  });

  app.post('/rg/limits', async (req) => {
    const u = requireUser(db, req);
    const shape = Object.fromEntries(LIMIT_KEYS.map((k) => [k, z.number().int().positive().nullable().optional()]));
    const changes = z.object(shape).parse(req.body);
    const r = setLimits(db, u.id, changes as any);
    audit(db, 'rg.limits', { userId: u.id, details: { changes, ...r }, ip: req.ip });
    return { ...r, ...getRg(db, u.id) };
  });

  app.post('/rg/excluded-games', async (req) => {
    const u = requireUser(db, req);
    const { games } = z.object({ games: z.array(z.enum(['slots', 'roulette', 'blackjack', 'dice'])) }).parse(req.body);
    const r = setExcludedGames(db, u.id, games);
    audit(db, 'rg.excluded_games', { userId: u.id, details: { games, ...r }, ip: req.ip });
    return { ...r, ...getRg(db, u.id) };
  });

  app.post('/rg/cool-off', async (req, reply) => {
    const u = requireUser(db, req);
    const { hours } = z.object({ hours: z.union([z.literal(24), z.literal(72), z.literal(168), z.literal(720)]) }).parse(req.body);
    coolOff(db, u.id, hours);
    audit(db, 'rg.cool_off', { userId: u.id, details: { hours }, ip: req.ip });
    destroySessions(db, u.id);
    reply.clearCookie('aurora_sid', { path: '/' });
    return { ok: true };
  });

  app.post('/rg/self-exclude', async (req, reply) => {
    const u = requireUser(db, req);
    const { months } = z.object({
      months: z.union([z.literal(0), z.literal(6), z.literal(12), z.literal(60)]),
      confirm: z.literal(true, { message: 'Vahvista sulkeminen' }),
    }).parse(req.body);
    selfExclude(db, u.id, months);
    audit(db, 'rg.self_exclude', { userId: u.id, details: { months }, ip: req.ip });
    destroySessions(db, u.id);
    reply.clearCookie('aurora_sid', { path: '/' });
    return { ok: true };
  });
}
