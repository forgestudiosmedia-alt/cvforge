import { createHash, createHmac, randomBytes } from 'node:crypto';
import { type DB, now, tx } from './db.js';
import { bytesToFloats, fairMessage } from '../shared/fair.js';
import { AppError } from './errors.js';

export interface SeedRow {
  id: number; server_seed: string; server_seed_hash: string; client_seed: string; nonce: number;
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function fairFloats(serverSeed: string, clientSeed: string, nonce: number, count: number): number[] {
  const out: number[] = [];
  for (let cursor = 0; out.length < count; cursor++) {
    const h = createHmac('sha256', serverSeed).update(fairMessage(clientSeed, nonce, cursor)).digest();
    out.push(...bytesToFloats(new Uint8Array(h)));
  }
  return out.slice(0, count);
}

function createSeed(db: DB, userId: number, clientSeed?: string): SeedRow {
  const server = randomBytes(32).toString('hex');
  const client = clientSeed ?? randomBytes(8).toString('hex');
  db.prepare('INSERT INTO fair_seeds (user_id, server_seed, server_seed_hash, client_seed, nonce, active, created_at) VALUES (?, ?, ?, ?, 0, 1, ?)')
    .run(userId, server, sha256(server), client, now());
  return activeSeed(db, userId);
}

export function activeSeed(db: DB, userId: number): SeedRow {
  const s = db.prepare('SELECT * FROM fair_seeds WHERE user_id = ? AND active = 1').get(userId) as SeedRow | undefined;
  return s ?? createSeed(db, userId);
}

/** Varaa seuraavan noncen kierrokselle. Kutsuttava transaktion sisällä. */
export function nextNonce(db: DB, userId: number): SeedRow {
  const s = activeSeed(db, userId);
  db.prepare('UPDATE fair_seeds SET nonce = nonce + 1 WHERE id = ?').run(s.id);
  return s; // s.nonce = tälle kierrokselle käytettävä arvo
}

export function seedById(db: DB, id: number): SeedRow & { active: number } {
  return db.prepare('SELECT * FROM fair_seeds WHERE id = ?').get(id) as any;
}

/** Vaihtaa siemenparin: vanha palvelinsiemen paljastetaan, uusi luodaan. */
export function rotateSeed(db: DB, userId: number, newClientSeed: string) {
  return tx(db, () => {
    const s = activeSeed(db, userId);
    const open = db.prepare("SELECT 1 FROM game_rounds WHERE seed_id = ? AND status = 'open'").get(s.id);
    if (open) throw new AppError(409, 'ROUND_OPEN', 'Pelaa keskeneräinen kierros loppuun ennen siemenen vaihtoa');
    db.prepare('UPDATE fair_seeds SET active = 0, revealed_at = ? WHERE id = ?').run(now(), s.id);
    createSeed(db, userId, newClientSeed);
    return { revealed: { serverSeed: s.server_seed, serverSeedHash: s.server_seed_hash, clientSeed: s.client_seed, nonce: s.nonce } };
  });
}

export function publicSeedInfo(db: DB, userId: number) {
  const s = activeSeed(db, userId);
  const revealed = db.prepare(
    'SELECT server_seed, server_seed_hash, client_seed, nonce, revealed_at FROM fair_seeds WHERE user_id = ? AND active = 0 ORDER BY id DESC LIMIT 20',
  ).all(userId) as any[];
  return {
    active: { serverSeedHash: s.server_seed_hash, clientSeed: s.client_seed, nonce: s.nonce },
    revealed: revealed.map((r) => ({
      serverSeed: r.server_seed, serverSeedHash: r.server_seed_hash, clientSeed: r.client_seed, rounds: r.nonce, revealedAt: r.revealed_at,
    })),
  };
}
