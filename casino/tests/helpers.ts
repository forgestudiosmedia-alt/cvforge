import { openDb } from '../server/db.js';
import { buildApp } from '../server/app.js';

export async function setup() {
  const db = openDb(':memory:');
  const app = await buildApp(db, { staticDir: '/nonexistent' });
  return { db, app };
}

export function client(app: Awaited<ReturnType<typeof setup>>['app']) {
  let cookie = '';
  const call = async (method: 'GET' | 'POST', url: string, body?: unknown, headers: Record<string, string> = { 'x-requested-with': 'aurora' }) => {
    const res = await app.inject({ method, url, payload: body as any, headers: { ...headers, cookie } });
    const set = res.headers['set-cookie'];
    if (set) {
      const c = (Array.isArray(set) ? set : [set]).find((s) => s.startsWith('aurora_sid='));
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
