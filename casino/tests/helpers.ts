import { openDb } from '../server/db.js';
import { buildApp } from '../server/app.js';
import { grantStaff } from '../server/staff.js';
import { totpAt } from '../server/totp.js';
import type { StaffRole } from '../server/auth.js';
import type { DB } from '../server/db.js';

export async function setup() {
  const db = openDb(':memory:');
  const app = await buildApp(db, { staticDir: '/nonexistent' });
  return { db, app };
}

export function client(app: Awaited<ReturnType<typeof setup>>['app']) {
  let cookie = '';
  const call = async (method: 'GET' | 'POST', url: string, body?: unknown, headers: Record<string, string> = { 'x-requested-with': 'forge' }) => {
    const res = await app.inject({ method, url, payload: body as any, headers: { ...headers, cookie } });
    const set = res.headers['set-cookie'];
    if (set) {
      const c = (Array.isArray(set) ? set : [set]).find((s) => s.startsWith('forge_sid='));
      if (c) cookie = c.split(';')[0];
    }
    return { status: res.statusCode, body: res.body ? res.json() : null };
  };
  return {
    get: (url: string) => call('GET', url),
    post: (url: string, body: unknown = {}, headers?: Record<string, string>) => call('POST', url, body, headers),
  };
}

export const player = (email = 'pelaaja@example.com') => ({
  email, password: 'erittäinvahva1', displayName: 'Pelaaja', dateOfBirth: '1990-05-01', country: 'FI', acceptTerms: true,
});

export const totpNow = (secret: string, offset = 0) => totpAt(secret, Math.floor(Date.now() / 30_000) + offset);

/** Rekisteröi käyttäjän, antaa henkilökuntaroolin ja kirjautuu sisään TOTP-koodilla. */
export async function staffClient(app: Awaited<ReturnType<typeof setup>>['app'], db: DB, role: StaffRole, email = `${role}@example.com`) {
  const c = client(app);
  await c.post('/api/auth/register', player(email));
  const { secret } = grantStaff(db, email, role);
  const r = await c.post('/api/auth/login', { email, password: player().password, totp: totpNow(secret) });
  if (r.status !== 200) throw new Error(`staff login failed: ${JSON.stringify(r.body)}`);
  return Object.assign(c, { secret });
}
