import { describe, expect, it } from 'vitest';
import { client, player, setup, staffClient, totpNow } from './helpers.js';
import { grantStaff, revokeStaff } from '../server/staff.js';
import { base32Decode, base32Encode, totpAt, verifyTotp } from '../server/totp.js';

describe('tietoturva: henkilökunta, MFA ja RBAC', () => {
  it('rekisteröityminen ei koskaan anna ylläpito-oikeuksia', async () => {
    const { app, db } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player('admin@example.com'));
    const me = (await c.get('/api/me')).body.user;
    expect(me.role).toBe('player');
    expect(me.permissions).toEqual([]);
    expect((await c.get('/api/admin/stats')).status).toBe(403);
    expect((db.prepare("SELECT role FROM users WHERE email = 'admin@example.com'").get() as any).role).toBe('player');
  });

  it('henkilökunta tarvitsee oikean TOTP-koodin, eikä samaa koodia voi käyttää uudelleen', async () => {
    const { app, db } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player('staff@example.com'));
    const { secret } = grantStaff(db, 'staff@example.com', 'admin');
    const pw = player().password;
    expect((await c.post('/api/auth/login', { email: 'staff@example.com', password: pw })).body.error).toBe('TOTP_REQUIRED');
    // Väärä salasana ei paljasta, että tili vaatii koodin
    expect((await c.post('/api/auth/login', { email: 'staff@example.com', password: 'vääräsalasana1' })).body.error).toBe('BAD_CREDENTIALS');
    const wrong = totpNow(secret) === '000000' ? '111111' : '000000';
    expect((await c.post('/api/auth/login', { email: 'staff@example.com', password: pw, totp: wrong })).body.error).toBe('BAD_TOTP');
    const code = totpNow(secret);
    expect((await c.post('/api/auth/login', { email: 'staff@example.com', password: pw, totp: code })).status).toBe(200);
    expect((await c.get('/api/admin/stats')).status).toBe(200);
    const again = client(app);
    expect((await again.post('/api/auth/login', { email: 'staff@example.com', password: pw, totp: code })).body.error).toBe('BAD_TOTP');
  });

  it('roolit rajaavat oikeudet (vähimmät oikeudet)', async () => {
    const { app, db } = await setup();
    const support = await staffClient(app, db, 'support');
    expect((await support.get('/api/admin/users')).status).toBe(200);
    expect((await support.get('/api/admin/audit')).status).toBe(403);
    expect((await support.get('/api/admin/withdrawals')).status).toBe(403);
    expect((await support.post('/api/admin/users/1/adjust', { amount: 100, reason: 'test' })).status).toBe(403);
    const finance = await staffClient(app, db, 'finance');
    expect((await finance.get('/api/admin/reconcile')).status).toBe(200);
    expect((await finance.get('/api/admin/audit')).status).toBe(403);
    expect((await finance.post('/api/admin/users/1/status', { status: 'blocked' })).status).toBe(403);
    const compliance = await staffClient(app, db, 'compliance');
    expect((await compliance.get('/api/admin/audit')).status).toBe(200);
    expect((await compliance.post('/api/admin/users/1/adjust', { amount: 100, reason: 'test' })).status).toBe(403);
  });

  it('rooli ilman MFA:ta ei avaa hallintapaneelia', async () => {
    const { app, db } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player('legacy@example.com'));
    db.prepare("UPDATE users SET role = 'admin' WHERE email = 'legacy@example.com'").run();
    const r = await c.get('/api/admin/stats');
    expect(r.status).toBe(403);
    expect(r.body.error).toBe('MFA_REQUIRED');
  });

  it('oikeuksien poisto sulkee henkilökunnan istunnot heti', async () => {
    const { app, db } = await setup();
    const a = await staffClient(app, db, 'admin');
    expect((await a.get('/api/admin/stats')).status).toBe(200);
    revokeStaff(db, 'admin@example.com');
    expect((await a.get('/api/me')).body.user).toBeNull();
  });

  it('henkilökunnan istunto vanhenee 30 minuutin käyttämättömyyteen', async () => {
    const { app, db } = await setup();
    const a = await staffClient(app, db, 'admin');
    db.prepare('UPDATE sessions SET last_seen_at = ?').run(Date.now() - 31 * 60_000);
    expect((await a.get('/api/admin/stats')).status).toBe(401);
  });

  it('muuttavat pyynnöt ilman CSRF-otsaketta hylätään', async () => {
    const { app } = await setup();
    const c = client(app);
    expect((await c.post('/api/auth/register', player(), {})).status).toBe(403);
  });

  it('salasanaa vaativat toiminnot on rajoitettu', async () => {
    const { app } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player());
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await c.post('/api/me/password', { current: 'väärä-salasana', next: 'uusisalasana12' })).status;
    expect(last).toBe(429);
  });

  it('X-Forwarded-For-otsakkeeseen ei luoteta oletuksena', async () => {
    const { app, db } = await setup();
    await app.inject({ method: 'POST', url: '/api/auth/login', headers: { 'x-requested-with': 'forge', 'x-forwarded-for': '6.6.6.6' }, payload: { email: 'x@example.com', password: 'x' } });
    const row = db.prepare("SELECT ip FROM audit_log WHERE action = 'user.login_failed'").get() as { ip: string };
    expect(row.ip).not.toBe('6.6.6.6');
  });
});

describe('TOTP (RFC 6238)', () => {
  it('vastaa RFC 6238:n testivektoreita', () => {
    // RFC 6238 liite B: salaisuus "12345678901234567890", SHA-1, 8 numeroa -> 6 viimeistä numeroa
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(base32Decode(secret).toString()).toBe('12345678901234567890');
    expect(totpAt(secret, Math.floor(59 / 30))).toBe('287082');
    expect(totpAt(secret, Math.floor(1111111109 / 30))).toBe('081804');
    expect(totpAt(secret, Math.floor(1234567890 / 30))).toBe('005924');
    expect(verifyTotp(secret, '005924', 1234567890_000)).toBe(Math.floor(1234567890 / 30));
    expect(verifyTotp(secret, 'abcdef', 1234567890_000)).toBeNull();
  });
});
