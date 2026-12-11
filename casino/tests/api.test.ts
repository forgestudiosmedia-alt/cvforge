import { describe, expect, it } from 'vitest';
import { setup, client, player } from './helpers.js';
import { reconcile } from '../server/ledger.js';
import { fairFloatsAsync, sha256Hex } from '../shared/fair.js';
import { diceRoll } from '../shared/games.js';

describe('API (leikkirahatila)', () => {
  it('rekisteröinti, pelit ja kirjanpito', async () => {
    const { db, app } = await setup();
    const c = client(app);

    expect((await c.post('/api/auth/register', { ...player(), dateOfBirth: '2015-01-01' })).status).toBe(403);
    expect((await c.post('/api/auth/register', player())).status).toBe(200);
    const me = (await c.get('/api/me')).body.user;
    expect(me.balance).toBe(100000);
    expect(me.currency).toBe('FUN');

    // CSRF-otsake vaaditaan
    expect((await c.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' }, {})).status).toBe(403);

    const dice = await c.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' });
    expect(dice.status).toBe(200);
    expect(dice.body.balance).toBe(100000 - 100 + dice.body.outcome.payout);

    expect((await c.post('/api/games/slots', { bet: 105 })).status).toBe(400);
    const slots = await c.post('/api/games/slots', { bet: 200 });
    expect(slots.body.outcome.grid).toHaveLength(5);

    const rou = await c.post('/api/games/roulette', { bets: [{ kind: 'red', amount: 100 }, { kind: 'straight', value: 7, amount: 50 }] });
    expect(rou.status).toBe(200);
    expect(rou.body.outcome.number).toBeGreaterThanOrEqual(0);

    // Blackjack: pelataan seisomalla loppuun
    let bj = await c.post('/api/games/blackjack/start', { bet: 100 });
    expect(bj.status).toBe(200);
    expect((await c.post('/api/games/blackjack/start', { bet: 100 })).status).toBe(bj.body.state.phase === 'done' ? 200 : 409);
    const cur = (await c.get('/api/games/blackjack')).body.round;
    if (cur) {
      expect(cur.state.dealer[1]).toBe(-1); // piilokortti
      bj = await c.post('/api/games/blackjack/action', { roundId: cur.roundId, action: 'stand' });
      expect(bj.body.state.phase).toBe('done');
    }

    // Saldon täyttö ei onnistu kun saldoa on
    expect((await c.post('/api/wallet/refill')).status).toBe(400);
    expect((await c.get('/api/rounds')).body.rounds.length).toBeGreaterThanOrEqual(4);
    expect(reconcile(db)).toEqual([]);
  });

  it('tuloksen voi todentaa paljastetulla siemenellä', async () => {
    const { app } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player());
    const before = (await c.get('/api/fair')).body.active;
    const r = await c.post('/api/games/dice', { bet: 100, target: 30, mode: 'over' });
    const rot = await c.post('/api/fair/rotate', { clientSeed: 'oma-siemen' });
    const revealed = rot.body.revealed;
    expect(await sha256Hex(revealed.serverSeed)).toBe(before.serverSeedHash);
    const floats = await fairFloatsAsync(revealed.serverSeed, revealed.clientSeed, r.body.nonce, 1);
    expect(diceRoll(floats, 30, 'over', 100)).toEqual(r.body.outcome);
    expect((await c.get('/api/fair')).body.active.clientSeed).toBe('oma-siemen');
  });

  it('vastuullisen pelaamisen rajat', async () => {
    const { app } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player());
    // tappioraja 1,00: ensimmäinen 1,00 panos sallitaan, toinen ei (jos ensimmäinen hävittiin)
    let r = await c.post('/api/rg/limits', { lossDay: 100 });
    expect(r.body.applied).toContain('lossDay');
    let lost = false;
    for (let i = 0; i < 30 && !lost; i++) {
      const p = await c.post('/api/games/dice', { bet: 100, target: 2, mode: 'under' });
      if (p.status === 200 && p.body.outcome.payout === 0) lost = true;
    }
    expect(lost).toBe(true);
    const blocked = await c.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toBe('LOSS_LIMIT');
    // löysennys viivästyy
    r = await c.post('/api/rg/limits', { lossDay: 100000 });
    expect(r.body.delayed).toContain('lossDay');
    expect(r.body.limits.lossDay).toBe(100);
    // itsensä sulkeminen kirjaa ulos ja estää kirjautumisen
    expect((await c.post('/api/rg/self-exclude', { months: 6, confirm: true })).status).toBe(200);
    expect((await c.get('/api/me')).body.user).toBeNull();
    const login = await c.post('/api/auth/login', { email: player().email, password: player().password });
    expect(login.status).toBe(403);
  });

  it('pelikohtainen sulkeminen, tietojen vienti ja tilin sulkeminen', async () => {
    const { app } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player());
    let r = await c.post('/api/rg/excluded-games', { games: ['slots'] });
    expect(r.body.excludedGames).toEqual(['slots']);
    expect((await c.post('/api/games/slots', { bet: 100 })).body.error).toBe('GAME_EXCLUDED');
    // Sulkemisen poisto viivästyy
    r = await c.post('/api/rg/excluded-games', { games: [] });
    expect(r.body.delayed).toBe(true);
    expect(r.body.excludedGames).toEqual(['slots']);

    const exp = await c.get('/api/me/export');
    expect(exp.body.profile.email).toBe(player().email);
    expect(exp.body.transactions.length).toBeGreaterThan(0);

    expect((await c.post('/api/me/close', { password: player().password, confirm: true })).status).toBe(200);
    expect((await c.post('/api/auth/login', { email: player().email, password: player().password })).body.error).toBe('CLOSED');
  });

  it('ylläpito: vain admin pääsee', async () => {
    const { app } = await setup();
    const c = client(app);
    await c.post('/api/auth/register', player());
    expect((await c.get('/api/admin/stats')).status).toBe(403);
  });
});
