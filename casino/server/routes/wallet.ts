import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { type DB, now, tx } from '../db.js';
import { config, currency } from '../config.js';
import { AppError, bad, forbidden, notFound } from '../errors.js';
import { audit, requireUser, type SessionUser } from '../auth.js';
import { balanceOf, post } from '../ledger.js';
import { assertCanDeposit, getRg } from '../rg.js';
import { exclusionRegistry, kycProvider, paymentProvider } from '../providers.js';

const MIN_DEPOSIT = 1000;      // 10,00
const MAX_DEPOSIT = 500000;    // 5 000,00
const MIN_WITHDRAWAL = 1000;
const REFILL_BELOW = 1000;

function requireReal() {
  if (config.moneyMode !== 'real') throw new AppError(400, 'PLAY_MODE', 'Kasino toimii nyt leikkirahalla. Oikean rahan talletukset avautuvat lisenssin myötä.');
}
function requireKyc(u: SessionUser) {
  if (u.kyc_status !== 'verified') throw forbidden('KYC_REQUIRED', 'Vahvista henkilöllisyytesi ennen talletusta tai nostoa.');
}
function requirePayments() {
  const p = paymentProvider();
  if (!p) throw new AppError(503, 'NO_PROVIDER', 'Maksupalvelua ei ole vielä kytketty.');
  return p;
}

export function walletRoutes(app: FastifyInstance, db: DB) {
  app.get('/wallet', async (req) => {
    const u = requireUser(db, req);
    const transactions = db.prepare(
      'SELECT id, type, amount, balance_after AS balanceAfter, ref_type AS refType, ref_id AS refId, created_at AS createdAt FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100',
    ).all(u.id);
    const payments = db.prepare(
      'SELECT id, provider, direction, amount, currency, status, created_at AS createdAt FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 30',
    ).all(u.id);
    return {
      balance: balanceOf(db, u.id, currency), currency, moneyMode: config.moneyMode, kycStatus: u.kyc_status,
      canRefill: config.moneyMode === 'play' && balanceOf(db, u.id, currency) < REFILL_BELOW,
      refillBelow: REFILL_BELOW, minDeposit: MIN_DEPOSIT, maxDeposit: MAX_DEPOSIT, minWithdrawal: MIN_WITHDRAWAL,
      paymentsAvailable: !!paymentProvider(), kycAvailable: !!kycProvider(),
      transactions, payments,
    };
  });

  /** Avoimuus: pelaaja näkee rahavirtansa ja pelaamisensa tuloksen eri ajanjaksoilta. */
  app.get('/wallet/summary', async (req) => {
    const u = requireUser(db, req);
    const DAY = 86400_000;
    const period = (ms: number) => {
      const rows = db.prepare('SELECT type, SUM(amount) AS s, COUNT(*) AS n FROM transactions WHERE user_id = ? AND created_at > ? GROUP BY type').all(u.id, now() - ms) as any[];
      const by = Object.fromEntries(rows.map((r) => [r.type, r.s]));
      const rounds = (db.prepare("SELECT COUNT(*) AS n FROM game_rounds WHERE user_id = ? AND status = 'settled' AND created_at > ?").get(u.id, now() - ms) as any).n;
      return {
        deposits: (by.DEPOSIT ?? 0) + (by.PLAY_REFILL ?? 0), withdrawals: -(by.WITHDRAWAL ?? 0) - (by.REFUND ?? 0),
        bets: -(by.BET ?? 0), wins: by.WIN ?? 0, net: (by.WIN ?? 0) + (by.BET ?? 0), rounds,
      };
    };
    return { day: period(DAY), month: period(30 * DAY), year: period(365 * DAY), currency };
  });

  /** Leikkirahatila: saldon täyttö, kun saldo on lähes lopussa. */
  app.post('/wallet/refill', async (req) => {
    const u = requireUser(db, req);
    if (config.moneyMode !== 'play') throw bad('REAL_MODE', 'Ei käytössä oikean rahan tilassa');
    return tx(db, () => {
      const bal = balanceOf(db, u.id, currency);
      if (bal >= REFILL_BELOW) throw bad('NOT_EMPTY', 'Saldon voi täyttää, kun se on alle 10');
      const amount = config.playStartingBalance - bal;
      assertCanDeposit(db, u.id, amount);
      post(db, { userId: u.id, currency, type: 'PLAY_REFILL', amount });
      return { balance: balanceOf(db, u.id, currency) };
    });
  });

  app.post('/wallet/kyc', async (req) => {
    const u = requireUser(db, req);
    requireReal();
    const k = kycProvider();
    if (!k) throw new AppError(503, 'NO_PROVIDER', 'Tunnistuspalvelua ei ole vielä kytketty.');
    const r = await k.start({ userId: u.id, email: u.email, country: u.country });
    db.prepare('UPDATE users SET kyc_status = ? WHERE id = ?').run(r.status, u.id);
    audit(db, 'kyc.start', { userId: u.id, details: { provider: k.id, status: r.status } });
    return r;
  });

  app.post('/wallet/deposit', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req) => {
    const u = requireUser(db, req);
    requireReal(); requireKyc(u);
    const provider = requirePayments();
    const { amount } = z.object({ amount: z.number().int().min(MIN_DEPOSIT, 'Pienin talletus on 10 €').max(MAX_DEPOSIT, 'Suurin talletus on 5 000 €') }).parse(req.body);
    // Lakisääteinen siirtoraja: pelaajan on asetettava talletusrajat ennen ensimmäistä talletusta.
    const { limits } = getRg(db, u.id);
    if (config.compliance.requireDepositLimits && !limits.depositDay && !limits.depositWeek && !limits.depositMonth) {
      throw forbidden('LIMITS_REQUIRED', 'Aseta talletusraja ennen ensimmäistä talletusta.');
    }
    const reg = exclusionRegistry();
    if (!reg) throw new AppError(503, 'NO_REGISTRY', 'Pelikieltorekisteriin ei saada yhteyttä. Yritä myöhemmin.');
    if (await reg.isExcluded({ userId: u.id, email: u.email, dateOfBirth: u.date_of_birth, country: u.country })) {
      throw forbidden('REGISTRY_EXCLUDED', 'Olet keskitetyssä pelikieltorekisterissä, joten et voi tallettaa.');
    }
    assertCanDeposit(db, u.id, amount);
    const paymentId = Number(db.prepare(
      "INSERT INTO payments (user_id, provider, direction, amount, currency, status, created_at, updated_at) VALUES (?, ?, 'deposit', ?, ?, 'pending', ?, ?)",
    ).run(u.id, provider.id, amount, currency, now(), now()).lastInsertRowid);
    const r = await provider.deposit({ userId: u.id, amount, currency, paymentId });
    tx(db, () => {
      db.prepare('UPDATE payments SET status = ?, provider_ref = ?, updated_at = ? WHERE id = ?').run(r.status, r.providerRef, now(), paymentId);
      if (r.status === 'completed') {
        // Rajat tarkistetaan uudelleen transaktion sisällä samanaikaisten talletusten varalta.
        assertCanDeposit(db, u.id, amount);
        post(db, { userId: u.id, currency, type: 'DEPOSIT', amount, refType: 'payment', refId: paymentId, idempotencyKey: `payment:${paymentId}` });
      }
    });
    audit(db, 'payment.deposit', { userId: u.id, details: { paymentId, amount, status: r.status } });
    return { paymentId, status: r.status, redirectUrl: r.redirectUrl, balance: balanceOf(db, u.id, currency) };
  });

  app.post('/wallet/withdraw', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req) => {
    const u = requireUser(db, req);
    requireReal(); requireKyc(u);
    const provider = requirePayments();
    const { amount } = z.object({ amount: z.number().int().min(MIN_WITHDRAWAL, 'Pienin nosto on 10 €') }).parse(req.body);
    const paymentId = tx(db, () => {
      const id = Number(db.prepare(
        "INSERT INTO payments (user_id, provider, direction, amount, currency, status, created_at, updated_at) VALUES (?, ?, 'withdrawal', ?, ?, 'pending', ?, ?)",
      ).run(u.id, provider.id, amount, currency, now(), now()).lastInsertRowid);
      post(db, { userId: u.id, currency, type: 'WITHDRAWAL', amount: -amount, refType: 'payment', refId: id, idempotencyKey: `payment:${id}` });
      return id;
    });
    audit(db, 'payment.withdraw_request', { userId: u.id, details: { paymentId, amount } });
    return { paymentId, status: 'pending', balance: balanceOf(db, u.id, currency) };
  });

  app.post('/wallet/withdraw/:id/cancel', async (req) => {
    const u = requireUser(db, req);
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params);
    return tx(db, () => {
      const p = db.prepare("SELECT * FROM payments WHERE id = ? AND user_id = ? AND direction = 'withdrawal'").get(id, u.id) as any;
      if (!p) throw notFound();
      if (p.status !== 'pending') throw bad('NOT_PENDING', 'Nostoa ei voi enää perua');
      db.prepare("UPDATE payments SET status = 'cancelled', updated_at = ? WHERE id = ?").run(now(), id);
      post(db, { userId: u.id, currency: p.currency, type: 'REFUND', amount: p.amount, refType: 'payment', refId: id, idempotencyKey: `payment-refund:${id}` });
      return { balance: balanceOf(db, u.id, currency) };
    });
  });
}
