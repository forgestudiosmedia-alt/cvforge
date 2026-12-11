import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { type DB, now } from './db.js';
import { config } from './config.js';
import { AppError } from './errors.js';
import { sha256 } from './fair.js';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, saltHex, keyHex] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const key = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64);
  return timingSafeEqual(key, Buffer.from(keyHex, 'hex'));
}

export interface SessionUser {
  id: number;
  email: string;
  display_name: string;
  role: 'player' | 'admin';
  status: string;
  kyc_status: string;
  country: string;
  date_of_birth: string;
  created_at: number;
  session_created_at: number;
  token_hash: string;
}

export const COOKIE = 'aurora_sid';

export function createSession(db: DB, reply: FastifyReply, userId: number, ip: string) {
  const token = randomBytes(32).toString('base64url');
  const expires = now() + config.sessionDays * 86400_000;
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip) VALUES (?, ?, ?, ?, ?)')
    .run(sha256(token), userId, now(), expires, ip);
  reply.setCookie(COOKIE, token, {
    path: '/', httpOnly: true, sameSite: 'lax', secure: config.production, expires: new Date(expires),
  });
}

export function destroySessions(db: DB, userId: number) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function currentUser(db: DB, req: FastifyRequest): SessionUser | null {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const u = db.prepare(
    `SELECT u.*, s.created_at AS session_created_at, s.token_hash FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).get(sha256(token), now()) as SessionUser | undefined;
  if (!u || u.status !== 'active') return null;
  return u;
}

export function requireUser(db: DB, req: FastifyRequest): SessionUser {
  const u = currentUser(db, req);
  if (!u) throw new AppError(401, 'UNAUTHORIZED', 'Kirjaudu sisään jatkaaksesi');
  return u;
}

export function requireAdmin(db: DB, req: FastifyRequest): SessionUser {
  const u = requireUser(db, req);
  if (u.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Ei oikeuksia');
  return u;
}

export function ageOn(dob: string, at = new Date()): number {
  const d = new Date(`${dob}T00:00:00Z`);
  let age = at.getUTCFullYear() - d.getUTCFullYear();
  const m = at.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

export function audit(db: DB, action: string, opts: { userId?: number; actorId?: number; details?: unknown; ip?: string } = {}) {
  db.prepare('INSERT INTO audit_log (user_id, actor_id, action, details, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(opts.userId ?? null, opts.actorId ?? null, action, opts.details === undefined ? null : JSON.stringify(opts.details), opts.ip ?? null, now());
}
