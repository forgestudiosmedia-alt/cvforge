import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { type DB, now, tx } from '../db.js';
import { currency } from '../config.js';
import { bad, notFound } from '../errors.js';
import { audit, destroySessions, requireStaff } from '../auth.js';
import { balanceOf, post, reconcile } from '../ledger.js';
import { getRg } from '../rg.js';
import { paymentProvider } from '../providers.js';
import { flaggedPlayers, riskSignals } from '../risk.js';

const DAY = 86400_000;

export function adminRoutes(app: FastifyInstance, db: DB) {
  app.get('/admin/stats', async (req) => {
    requireStaff(db, req, 'stats.read');
    const since = now() - 30 * DAY;
    const users = db.prepare('SELECT COUNT(*) AS total, SUM(created_at > ?) AS new24h FROM users').get(now() - DAY) as any;
    const active24h = (db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM game_rounds WHERE created_at > ?').get(now() - DAY) as any).n;
    const games = db.prepare(
      `SELECT game, COUNT(*) AS rounds, SUM(stake) AS stake, SUM(payout) AS payout FROM game_rounds
       WHERE status = 'settled' AND currency = ? AND created_at > ? GROUP BY game ORDER BY stake DESC`,
    ).all(currency, since) as any[];
    const daily = db.prepare(
      `SELECT CAST((created_at / ${DAY}) AS INTEGER) * ${DAY} AS day, SUM(stake) AS stake, SUM(payout) AS payout, COUNT(*) AS rounds
       FROM game_rounds WHERE status = 'settled' AND currency = ? AND created_at > ? GROUP BY day ORDER BY day`,
    ).all(currency, now() - 14 * DAY);
    const liabilities = (db.prepare('SELECT COALESCE(SUM(balance), 0) AS s FROM wallets WHERE currency = ?').get(currency) as any).s;
    const pendingWithdrawals = (db.prepare("SELECT COUNT(*) AS n FROM payments WHERE direction = 'withdrawal' AND status = 'pending'").get() as any).n;
    return { currency, users: { total: users.total, new24h: users.new24h ?? 0, active24h }, games, daily, liabilities, pendingWithdrawals };
  });

  app.get('/admin/users', async (req) => {
    requireStaff(db, req, 'users.read');
    const { q } = z.object({ q: z.string().optional() }).parse(req.query);
    const like = `%${(q ?? '').toLowerCase()}%`;
    const users = db.prepare(
      `SELECT u.id, u.email, u.display_name AS displayName, u.role, u.status, u.kyc_status AS kycStatus, u.country, u.created_at AS createdAt,
              COALESCE(w.balance, 0) AS balance
       FROM users u LEFT JOIN wallets w ON w.user_id = u.id AND w.currency = ?
       WHERE lower(u.email) LIKE ? OR lower(u.display_name) LIKE ? ORDER BY u.id DESC LIMIT 100`,
    ).all(currency, like, like);
    return { users };
  });

  app.get('/admin/users/:id', async (req) => {
    requireStaff(db, req, 'users.read');
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    const u = db.prepare('SELECT id, email, display_name AS displayName, role, status, kyc_status AS kycStatus, country, date_of_birth AS dateOfBirth, created_at AS createdAt FROM users WHERE id = ?').get(id);
    if (!u) throw notFound();
    return {
      user: u,
      balance: balanceOf(db, id, currency),
      signals: riskSignals(db, id),
      notes: db.prepare('SELECT n.id, n.kind, n.text, n.created_at AS createdAt, a.email AS actor FROM compliance_notes n JOIN users a ON a.id = n.actor_id WHERE n.user_id = ? ORDER BY n.id DESC').all(id),
      rg: getRg(db, id),
      transactions: db.prepare('SELECT id, type, amount, balance_after AS balanceAfter, ref_type AS refType, ref_id AS refId, meta, created_at AS createdAt FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(id),
      rounds: db.prepare('SELECT id, game, stake, payout, status, created_at AS createdAt FROM game_rounds WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(id),
      audit: db.prepare('SELECT id, action, details, ip, actor_id AS actorId, created_at AS createdAt FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(id),
    };
  });

  app.post('/admin/users/:id/status', async (req) => {
    const admin = requireStaff(db, req, 'users.status');
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    const { status } = z.object({ status: z.enum(['active', 'blocked', 'closed']) }).parse(req.body);
    if (id === admin.id) throw bad('SELF', 'Et voi muuttaa omaa tilaasi');
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
    if (status !== 'active') destroySessions(db, id);
    audit(db, 'admin.user_status', { userId: id, actorId: admin.id, details: { status }, ip: req.ip });
    return { ok: true };
  });

  app.post('/admin/users/:id/kyc', async (req) => {
    const admin = requireStaff(db, req, 'users.kyc');
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    const { status } = z.object({ status: z.enum(['none', 'pending', 'verified', 'rejected']) }).parse(req.body);
    db.prepare('UPDATE users SET kyc_status = ? WHERE id = ?').run(status, id);
    audit(db, 'admin.kyc', { userId: id, actorId: admin.id, details: { status }, ip: req.ip });
    return { ok: true };
  });

  app.post('/admin/users/:id/adjust', async (req) => {
    const admin = requireStaff(db, req, 'users.adjust');
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    const b = z.object({ amount: z.number().int().refine((n) => n !== 0, 'Summa ei voi olla nolla'), reason: z.string().trim().min(3, 'Kirjoita syy') }).parse(req.body);
    const r = post(db, { userId: id, currency, type: 'ADJUSTMENT', amount: b.amount, meta: { reason: b.reason, by: admin.id } });
    audit(db, 'admin.adjust', { userId: id, actorId: admin.id, details: b, ip: req.ip });
    return { balance: r.balanceAfter };
  });

  app.get('/admin/withdrawals', async (req) => {
    requireStaff(db, req, 'withdrawals.read');
    return {
      withdrawals: db.prepare(
        `SELECT p.id, p.user_id AS userId, u.email, p.amount, p.currency, p.status, p.provider, p.created_at AS createdAt
         FROM payments p JOIN users u ON u.id = p.user_id WHERE p.direction = 'withdrawal' ORDER BY (p.status = 'pending') DESC, p.id DESC LIMIT 100`,
      ).all(),
    };
  });

  app.post('/admin/withdrawals/:id/:decision', async (req) => {
    const admin = requireStaff(db, req, 'withdrawals.decide');
    const { id, decision } = z.object({ id: z.coerce.number().int(), decision: z.enum(['approve', 'reject']) }).parse(req.params);
    const p = db.prepare("SELECT * FROM payments WHERE id = ? AND direction = 'withdrawal'").get(id) as any;
    if (!p) throw notFound();
    if (p.status !== 'pending') throw bad('NOT_PENDING', 'Nosto on jo käsitelty');
    if (decision === 'reject') {
      tx(db, () => {
        db.prepare("UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ?").run(now(), id);
        post(db, { userId: p.user_id, currency: p.currency, type: 'REFUND', amount: p.amount, refType: 'payment', refId: id, idempotencyKey: `payment-refund:${id}` });
      });
    } else {
      const provider = paymentProvider();
      if (!provider) throw bad('NO_PROVIDER', 'Maksupalvelua ei ole kytketty');
      const r = await provider.payout({ userId: p.user_id, amount: p.amount, currency: p.currency, paymentId: id });
      db.prepare('UPDATE payments SET status = ?, provider_ref = ?, updated_at = ? WHERE id = ?').run(r.status, r.providerRef, now(), id);
    }
    audit(db, `admin.withdrawal_${decision}`, { userId: p.user_id, actorId: admin.id, details: { paymentId: id }, ip: req.ip });
    return { ok: true };
  });

  app.get('/admin/audit', async (req) => {
    requireStaff(db, req, 'audit.read');
    return {
      entries: db.prepare(
        `SELECT a.id, a.action, a.details, a.ip, a.created_at AS createdAt, u.email AS userEmail, ac.email AS actorEmail
         FROM audit_log a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN users ac ON ac.id = a.actor_id ORDER BY a.id DESC LIMIT 200`,
      ).all(),
    };
  });

  app.get('/admin/risk', async (req) => {
    requireStaff(db, req, 'risk.read');
    return { players: flaggedPlayers(db) };
  });

  /** Kirjataan toimenpiteet (esim. yhteydenotto pelaajaan, varojen alkuperän selvitys) – valvoja voi pyytää näitä. */
  app.post('/admin/users/:id/notes', async (req) => {
    const admin = requireStaff(db, req, 'notes.write');
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    const b = z.object({ kind: z.enum(['rg_contact', 'aml_review', 'edd', 'note']), text: z.string().trim().min(3, 'Kirjoita merkintä') }).parse(req.body);
    db.prepare('INSERT INTO compliance_notes (user_id, actor_id, kind, text, created_at) VALUES (?, ?, ?, ?, ?)').run(id, admin.id, b.kind, b.text, now());
    audit(db, 'admin.compliance_note', { userId: id, actorId: admin.id, details: { kind: b.kind }, ip: req.ip });
    return { ok: true };
  });

  app.get('/admin/reconcile', async (req) => {
    requireStaff(db, req, 'reconcile.read');
    const mismatches = reconcile(db);
    return { ok: mismatches.length === 0, mismatches };
  });
}
