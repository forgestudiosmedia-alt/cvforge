import { describe, expect, it } from 'vitest';

process.env.MONEY_MODE = 'real';
process.env.PAYMENT_PROVIDER = 'sandbox';
process.env.KYC_PROVIDER = 'sandbox';
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.SELF_EXCLUSION_REGISTRY = 'sandbox';

const { setup, client, player } = await import('./helpers.js');
const { reconcile } = await import('../server/ledger.js');

describe('oikean rahan virta (sandbox-palvelut)', () => {
  it('KYC → talletus → peli → nosto → ylläpidon hyväksyntä', async () => {
    const { db, app } = await setup();
    const p = client(app);
    // Keskitetyssä pelikieltorekisterissä oleva ei voi rekisteröityä
    const ex = await client(app).post('/api/auth/register', player('pelaaja+excluded@example.com'));
    expect(ex.body.error).toBe('REGISTRY_EXCLUDED');

    await p.post('/api/auth/register', player());
    expect((await p.get('/api/me')).body.user).toMatchObject({ balance: 0, currency: 'EUR' });

    expect((await p.post('/api/wallet/deposit', { amount: 5000 })).body.error).toBe('KYC_REQUIRED');
    expect((await p.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' })).body.error).toBe('KYC_REQUIRED');
    expect((await p.post('/api/wallet/kyc')).body.status).toBe('verified');

    // Siirtoraja on asetettava ennen ensimmäistä talletusta
    expect((await p.post('/api/wallet/deposit', { amount: 5000 })).body.error).toBe('LIMITS_REQUIRED');
    await p.post('/api/rg/limits', { depositDay: 6000 });
    expect((await p.post('/api/wallet/deposit', { amount: 5000 })).body.balance).toBe(5000);
    expect((await p.post('/api/wallet/deposit', { amount: 2000 })).body.error).toBe('DEPOSIT_LIMIT');

    await p.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' });
    const w = await p.post('/api/wallet/withdraw', { amount: 1000 });
    expect(w.body.status).toBe('pending');

    const a = client(app);
    await a.post('/api/auth/register', player('admin@example.com'));
    const list = (await a.get('/api/admin/withdrawals')).body.withdrawals;
    expect(list[0].status).toBe('pending');
    expect((await a.post(`/api/admin/withdrawals/${list[0].id}/approve`)).status).toBe(200);
    expect((await a.get('/api/admin/withdrawals')).body.withdrawals[0].status).toBe('completed');
    expect((await a.get('/api/admin/reconcile')).body.ok).toBe(true);
    const summary = (await p.get('/api/wallet/summary')).body.day;
    expect(summary).toMatchObject({ deposits: 5000, withdrawals: 1000, rounds: 1 });
    // Saldollista tiliä ei voi sulkea ennen nostoa
    expect((await p.post('/api/me/close', { password: player().password, confirm: true })).body.error).toBe('HAS_BALANCE');
    expect(reconcile(db)).toEqual([]);
  });
});
