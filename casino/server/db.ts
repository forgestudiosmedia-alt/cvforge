import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'player',          -- player | support | compliance | finance | admin
    status TEXT NOT NULL DEFAULT 'active',        -- active | blocked
    kyc_status TEXT NOT NULL DEFAULT 'none',      -- none | pending | verified | rejected
    date_of_birth TEXT NOT NULL,
    country TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    ip TEXT
  );
  CREATE TABLE wallets (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    currency TEXT NOT NULL,
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
    UNIQUE (user_id, currency)
  );
  -- Kirjanpito: jokainen saldomuutos on rivi; saldo = rivien summa.
  CREATE TABLE transactions (
    id INTEGER PRIMARY KEY,
    wallet_id INTEGER NOT NULL REFERENCES wallets(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    type TEXT NOT NULL,           -- DEPOSIT | WITHDRAWAL | BET | WIN | REFUND | BONUS | ADJUSTMENT | PLAY_REFILL
    amount INTEGER NOT NULL,      -- etumerkillinen, minor-yksiköissä
    balance_after INTEGER NOT NULL,
    ref_type TEXT,
    ref_id INTEGER,
    idempotency_key TEXT UNIQUE,
    meta TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX tx_user_time ON transactions(user_id, created_at);
  CREATE TABLE fair_seeds (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    server_seed TEXT NOT NULL,
    server_seed_hash TEXT NOT NULL,
    client_seed TEXT NOT NULL,
    nonce INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    revealed_at INTEGER
  );
  CREATE INDEX seeds_user ON fair_seeds(user_id, active);
  CREATE TABLE game_rounds (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    game TEXT NOT NULL,
    currency TEXT NOT NULL,
    stake INTEGER NOT NULL,
    payout INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,         -- open | settled
    seed_id INTEGER NOT NULL REFERENCES fair_seeds(id),
    nonce INTEGER NOT NULL,
    params TEXT,
    outcome TEXT,
    state TEXT,
    created_at INTEGER NOT NULL,
    settled_at INTEGER
  );
  CREATE INDEX rounds_user ON game_rounds(user_id, created_at);
  CREATE TABLE rg_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id),
    limits TEXT NOT NULL DEFAULT '{}',
    pending TEXT NOT NULL DEFAULT '{}',
    cool_off_until INTEGER,
    self_excluded_until INTEGER,  -- -1 = pysyvä
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE payments (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    provider TEXT NOT NULL,
    direction TEXT NOT NULL,      -- deposit | withdrawal
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL,         -- pending | completed | failed | cancelled
    provider_ref TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY,
    user_id INTEGER,
    actor_id INTEGER,
    action TEXT NOT NULL,
    details TEXT,
    ip TEXT,
    created_at INTEGER NOT NULL
  );
  `,
  `
  ALTER TABLE users ADD COLUMN marketing_consent INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE users ADD COLUMN closed_at INTEGER;
  ALTER TABLE users ADD COLUMN terms_version TEXT;
  ALTER TABLE rg_settings ADD COLUMN excluded_games TEXT NOT NULL DEFAULT '[]';
  CREATE TABLE compliance_notes (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    actor_id INTEGER NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL,            -- rg_contact | aml_review | edd | note
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  `,
  `
  -- Henkilökunnan roolit (support | compliance | finance | admin) ja kaksivaiheinen tunnistautuminen.
  ALTER TABLE users ADD COLUMN totp_secret TEXT;
  ALTER TABLE users ADD COLUMN totp_last_counter INTEGER;
  ALTER TABLE sessions ADD COLUMN mfa INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  `,
];

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (v INTEGER NOT NULL)');
  const row = db.prepare('SELECT v FROM schema_version').get() as { v: number } | undefined;
  let v = row?.v ?? 0;
  if (!row) db.prepare('INSERT INTO schema_version (v) VALUES (0)').run();
  for (; v < MIGRATIONS.length; v++) {
    tx(db, () => {
      db.exec(MIGRATIONS[v]);
      db.prepare('UPDATE schema_version SET v = ?').run(v + 1);
    });
  }
  return db;
}

let depth = 0;
/** Ajaa funktion yhden tietokantatransaktion sisällä (sisäkkäiset kutsut liittyvät ulompaan). */
export function tx<T>(db: DB, fn: () => T): T {
  if (depth > 0) return fn();
  db.exec('BEGIN IMMEDIATE');
  depth++;
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    depth--;
  }
}

export const now = () => Date.now();
