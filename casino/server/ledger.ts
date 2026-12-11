import { type DB, tx, now } from './db.js';
import { AppError } from './errors.js';
import type { Currency } from '../shared/games.js';

export type TxType =
  | 'DEPOSIT' | 'WITHDRAWAL' | 'BET' | 'WIN' | 'REFUND' | 'BONUS' | 'ADJUSTMENT' | 'PLAY_REFILL';

interface WalletRow { id: number; balance: number }

export function getWallet(db: DB, userId: number, currency: Currency): WalletRow {
  let w = db.prepare('SELECT id, balance FROM wallets WHERE user_id = ? AND currency = ?').get(userId, currency) as WalletRow | undefined;
  if (!w) {
    db.prepare('INSERT INTO wallets (user_id, currency, balance) VALUES (?, ?, 0)').run(userId, currency);
    w = db.prepare('SELECT id, balance FROM wallets WHERE user_id = ? AND currency = ?').get(userId, currency) as unknown as WalletRow;
  }
  return w;
}

export function balanceOf(db: DB, userId: number, currency: Currency): number {
  return getWallet(db, userId, currency).balance;
}

export interface PostInput {
  userId: number;
  currency: Currency;
  type: TxType;
  amount: number;
  refType?: string;
  refId?: number;
  idempotencyKey?: string;
  meta?: unknown;
}

/**
 * Kirjaa saldomuutoksen. Atominen: saldo ja kirjanpitorivi päivittyvät yhdessä.
 * Saldo ei voi mennä negatiiviseksi. Sama idempotency-avain palauttaa aiemman rivin
 * (esim. maksupalvelun webhook, joka saapuu kahdesti).
 */
export function post(db: DB, p: PostInput): { id: number; balanceAfter: number; duplicate: boolean } {
  if (!Number.isSafeInteger(p.amount)) throw new AppError(400, 'BAD_AMOUNT', 'Virheellinen summa');
  return tx(db, () => {
    if (p.idempotencyKey) {
      const prev = db.prepare('SELECT id, balance_after FROM transactions WHERE idempotency_key = ?').get(p.idempotencyKey) as
        | { id: number; balance_after: number } | undefined;
      if (prev) return { id: prev.id, balanceAfter: prev.balance_after, duplicate: true };
    }
    const w = getWallet(db, p.userId, p.currency);
    const after = w.balance + p.amount;
    if (after < 0) throw new AppError(400, 'INSUFFICIENT_FUNDS', 'Saldo ei riitä');
    db.prepare('UPDATE wallets SET balance = ? WHERE id = ?').run(after, w.id);
    const r = db.prepare(
      `INSERT INTO transactions (wallet_id, user_id, type, amount, balance_after, ref_type, ref_id, idempotency_key, meta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(w.id, p.userId, p.type, p.amount, after, p.refType ?? null, p.refId ?? null, p.idempotencyKey ?? null,
      p.meta === undefined ? null : JSON.stringify(p.meta), now());
    return { id: Number(r.lastInsertRowid), balanceAfter: after, duplicate: false };
  });
}

/** Tarkistaa, että lompakon saldo täsmää kirjanpitoon (käytetään testeissä ja ylläpidossa). */
export function reconcile(db: DB): { walletId: number; balance: number; ledger: number }[] {
  return db.prepare(
    `SELECT w.id AS walletId, w.balance AS balance, COALESCE(SUM(t.amount), 0) AS ledger
     FROM wallets w LEFT JOIN transactions t ON t.wallet_id = w.id
     GROUP BY w.id HAVING w.balance != COALESCE(SUM(t.amount), 0)`,
  ).all() as any;
}

export function sumByTypes(db: DB, userId: number, currency: Currency, types: TxType[], since: number): number {
  const w = getWallet(db, userId, currency);
  const q = `SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE wallet_id = ? AND created_at >= ? AND type IN (${types.map(() => '?').join(',')})`;
  return (db.prepare(q).get(w.id, since, ...types) as { s: number }).s;
}
