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
  const [alg, saltHex = '', keyHex = ''] = stored.split('$');
  const expected = Buffer.from(keyHex, 'hex');
  // Lasketaan aina, jotta virheellinenkään tallenne ei lyhennä vastausaikaa.
  const key = await scrypt(pw, Buffer.from(saltHex.padEnd(32, '0'), 'hex'), 64);
  return alg === 'scrypt' && expected.length === key.length && timingSafeEqual(key, expected);
}

/** Henkilökunnan roolit ja niiden oikeudet (vähimmät oikeudet: kukin rooli näkee vain työssään tarvitsemansa). */
export const STAFF_ROLES = ['support', 'compliance', 'finance', 'admin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = 'player' | StaffRole;

export const PERMISSIONS = {
  'stats.read': ['support', 'compliance', 'finance', 'admin'],
  'users.read': ['support', 'compliance', 'finance', 'admin'],
  'users.status': ['compliance', 'admin'],
  'users.kyc': ['compliance', 'admin'],
  'users.adjust': ['finance', 'admin'],
  'notes.write': ['support', 'compliance', 'admin'],
  'risk.read': ['compliance', 'admin'],
  'audit.read': ['compliance', 'admin'],
  'withdrawals.read': ['finance', 'compliance', 'admin'],
  'withdrawals.decide': ['finance', 'admin'],
  'reconcile.read': ['finance', 'admin'],
} as const satisfies Record<string, readonly StaffRole[]>;
export type Permission = keyof typeof PERMISSIONS;

export const isStaff = (role: string): role is StaffRole => (STAFF_ROLES as readonly string[]).includes(role);
export const permissionsOf = (role: string): Permission[] =>
  (Object.keys(PERMISSIONS) as Permission[]).filter((p) => (PERMISSIONS[p] as readonly string[]).includes(role));

/** Henkilökunnan istunto: lyhyempi kokonaiskesto ja käyttämättömyyden aikakatkaisu. */
const STAFF_SESSION_MS = 8 * 3600_000;
const STAFF_IDLE_MS = 30 * 60_000;

export interface SessionUser {
  id: number;
  email: string;
  display_name: string;
  role: Role;
  status: string;
  kyc_status: string;
  country: string;
  date_of_birth: string;
  created_at: number;
  session_created_at: number;
  token_hash: string;
  mfa: number;
  last_seen_at: number | null;
  totp_secret: string | null;
}

export const COOKIE = 'forge_sid';

export function createSession(db: DB, reply: FastifyReply, userId: number, ip: string, opts: { staff?: boolean; mfa?: boolean } = {}) {
  const token = randomBytes(32).toString('base64url');
  const expires = now() + (opts.staff ? STAFF_SESSION_MS : config.sessionDays * 86400_000);
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, mfa, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(sha256(token), userId, now(), expires, ip, opts.mfa ? 1 : 0, now());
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
    `SELECT u.*, s.created_at AS session_created_at, s.token_hash, s.mfa, s.last_seen_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).get(sha256(token), now()) as SessionUser | undefined;
  if (!u || u.status !== 'active') return null;
  const t = now();
  if (isStaff(u.role) && t - (u.last_seen_at ?? u.session_created_at) > STAFF_IDLE_MS) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(u.token_hash);
    return null;
  }
  // Päivitetään viimeisin käyttö enintään kerran minuutissa, ettei jokainen pyyntö kirjoita levylle.
  if (t - (u.last_seen_at ?? 0) > 60_000) db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(t, u.token_hash);
  return u;
}

export function requireUser(db: DB, req: FastifyRequest): SessionUser {
  const u = currentUser(db, req);
  if (!u) throw new AppError(401, 'UNAUTHORIZED', 'Kirjaudu sisään jatkaaksesi');
  return u;
}

/**
 * Hallintapaneelin pääsy: käyttäjällä on oltava oikeus antava rooli ja istunnon on oltava avattu
 * kaksivaiheisella tunnistautumisella.
 */
export function requireStaff(db: DB, req: FastifyRequest, perm: Permission): SessionUser {
  const u = requireUser(db, req);
  if (!(PERMISSIONS[perm] as readonly string[]).includes(u.role)) throw new AppError(403, 'FORBIDDEN', 'Ei oikeuksia');
  if (!u.totp_secret || !u.mfa) throw new AppError(403, 'MFA_REQUIRED', 'Ylläpito vaatii kaksivaiheisen tunnistautumisen');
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
