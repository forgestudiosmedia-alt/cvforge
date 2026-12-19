// Esittelytila: palvelimen toiminnot selaimessa, jotta kasinoa voi kokeilla ilman palvelinta.
// Käyttää samoja pelisääntöjä ja reiluusalgoritmia kuin oikea palvelin (shared/ ja server/blackjack.ts).
// Tiedot tallentuvat vain tämän selaimen localStorageen.
import {
  GAMES, diceRoll, rouletteSpin, slotSpin, validRouletteBet, SLOT_FLOATS_NEEDED,
  DICE_MIN_TARGET, DICE_MAX_TARGET, type RouletteBet,
} from '../../../shared/games';
import { fairFloatsAsync, sha256Hex } from '../../../shared/fair';
import { BJ_FLOATS, bjAct, bjStart, extraStakeFor, publicState, totalPayout, totalStake, type BjState } from '../../../server/blackjack';

const KEY = 'forge_demo_v1';
const HOUR = 3600_000, DAY = 24 * HOUR;
const START = 10000, REFILL_BELOW = 1000, MIN_BET = 10, MAX_BET = 50000;

interface Tx { id: number; type: string; amount: number; balanceAfter: number; refType?: string; refId?: number; createdAt: number }
interface Round { id: number; game: string; stake: number; payout: number; status: 'open' | 'settled'; seedId: number; nonce: number; params: any; outcome: any; state?: BjState; created_at: number }
interface Seed { id: number; serverSeed: string; hash: string; clientSeed: string; nonce: number; active: boolean; revealedAt?: number }
interface UserRec {
  id: number; email: string; pw: string; displayName: string; dob: string; country: string; createdAt: number;
  marketing: boolean; status: 'active' | 'closed'; balance: number;
  limits: Record<string, number | null>; pending: Record<string, { value: any; effectiveAt: number }>;
  excludedGames: string[]; coolOffUntil?: number; selfExcludedUntil?: number;
  txs: Tx[]; rounds: Round[]; seeds: Seed[];
}
interface Store { users: UserRec[]; session: { userId: number; startedAt: number } | null; seq: number }

class E extends Error { constructor(public status: number, public code: string, msg: string) { super(msg); } }

let mem: Store | null = null;
function load(): Store {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { mem = null; }
  if (!mem) mem = { users: [], session: null, seq: 1 };
  return mem;
}
function save() {
  if (!mem) return; // ei koskaan ylikirjoiteta tallennettuja tietoja lukematta niitä ensin
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* ei tallennusta */ }
}
const nid = () => load().seq++;
const now = () => Date.now();

function me(): UserRec | null {
  const s = load();
  return s.session ? s.users.find((u) => u.id === s.session!.userId && u.status === 'active') ?? null : null;
}
function need(): UserRec {
  const u = me();
  if (!u) throw new E(401, 'UNAUTHORIZED', 'Kirjaudu sisään jatkaaksesi');
  return u;
}

function postTx(u: UserRec, type: string, amount: number, refType?: string, refId?: number) {
  if (u.balance + amount < 0) throw new E(400, 'INSUFFICIENT_FUNDS', 'Saldo ei riitä');
  u.balance += amount;
  u.txs.unshift({ id: nid(), type, amount, balanceAfter: u.balance, refType, refId, createdAt: now() });
  if (u.txs.length > 500) u.txs.length = 500;
}
const sumTx = (u: UserRec, types: string[], since: number) => u.txs.filter((t) => t.createdAt >= since && types.includes(t.type)).reduce((a, t) => a + t.amount, 0);

function applyPending(u: UserRec) {
  for (const [k, p] of Object.entries(u.pending)) {
    if (p.effectiveAt <= now()) { if (k === 'excludedGames') u.excludedGames = p.value; else u.limits[k] = p.value; delete u.pending[k]; }
  }
}
function exclusion(u: UserRec): string | null {
  const f = (t: number) => new Date(t).toLocaleString('fi-FI');
  if (u.selfExcludedUntil === -1) return 'Tili on suljettu pysyvästi pelaajan omasta pyynnöstä.';
  if (u.selfExcludedUntil && u.selfExcludedUntil > now()) return `Olet sulkenut tilisi pelaamiselta ${f(u.selfExcludedUntil)} asti.`;
  if (u.coolOffUntil && u.coolOffUntil > now()) return `Pelitauko on voimassa ${f(u.coolOffUntil)} asti.`;
  return null;
}
function canBet(u: UserRec, stake: number, game: string) {
  applyPending(u);
  const ex = exclusion(u);
  if (ex) throw new E(403, 'EXCLUDED', ex);
  if (u.excludedGames.includes(game)) throw new E(403, 'GAME_EXCLUDED', 'Olet sulkenut itseltäsi tämän pelin.');
  const s = load().session!;
  if (u.limits.sessionMinutes && now() - s.startedAt > u.limits.sessionMinutes * 60_000) {
    throw new E(403, 'SESSION_LIMIT', `Asettamasi pelisession aikaraja (${u.limits.sessionMinutes} min) on täynnä. Kirjaudu ulos ja pidä tauko.`);
  }
  for (const [w, ms, l] of [['Day', DAY, 'vuorokausi'], ['Week', 7 * DAY, 'viikko'], ['Month', 30 * DAY, 'kuukausi']] as const) {
    const lim = u.limits[`loss${w}`];
    if (lim && -sumTx(u, ['BET', 'WIN'], now() - ms) + stake > lim) throw new E(403, 'LOSS_LIMIT', `Panos ylittäisi asettamasi tappiorajan (${l}).`);
  }
}
function checkStake(stake: number) {
  if (!Number.isInteger(stake) || stake < MIN_BET || stake > MAX_BET) throw new E(400, 'BAD_STAKE', `Panoksen on oltava ${MIN_BET / 100}–${MAX_BET / 100}`);
}

async function newSeed(u: UserRec, clientSeed?: string) {
  const b = crypto.getRandomValues(new Uint8Array(32));
  const serverSeed = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  const seed: Seed = { id: nid(), serverSeed, hash: await sha256Hex(serverSeed), clientSeed: clientSeed ?? Math.random().toString(16).slice(2, 18), nonce: 0, active: true };
  u.seeds.unshift(seed);
  return seed;
}
async function activeSeed(u: UserRec) { return u.seeds.find((s) => s.active) ?? newSeed(u); }

async function openRound(u: UserRec, game: string, stake: number, params: any, floats: number) {
  canBet(u, stake, game);
  const seed = await activeSeed(u);
  const nonce = seed.nonce++;
  const r: Round = { id: nid(), game, stake, payout: 0, status: 'open', seedId: seed.id, nonce, params, outcome: null, created_at: now() };
  postTx(u, 'BET', -stake, 'round', r.id);
  u.rounds.unshift(r);
  if (u.rounds.length > 300) u.rounds.length = 300;
  return { r, floats: await fairFloatsAsync(seed.serverSeed, seed.clientSeed, nonce, floats) };
}
function settle(u: UserRec, r: Round, payout: number, outcome: any) {
  r.payout = payout; r.outcome = outcome; r.status = 'settled';
  if (payout > 0) postTx(u, 'WIN', payout, 'round', r.id);
}

function publicUser(u: UserRec) {
  applyPending(u);
  const s = load().session!;
  return {
    id: u.id, email: u.email, displayName: u.displayName, role: 'player', permissions: [], kycStatus: 'none', country: u.country,
    createdAt: u.createdAt, sessionStartedAt: s.startedAt, balance: u.balance, currency: 'FUN',
    realityCheckMinutes: u.limits.realityCheckMinutes ?? null, sessionMinutes: u.limits.sessionMinutes ?? null,
    marketingConsent: u.marketing, hasDepositLimits: !!(u.limits.depositDay || u.limits.depositWeek || u.limits.depositMonth),
  };
}

const ageOf = (dob: string) => {
  const d = new Date(`${dob}T00:00:00`), t = new Date();
  let a = t.getFullYear() - d.getFullYear();
  if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
  return a;
};

type Handler = (body: any, url: URL) => any;
const routes: Record<string, Handler> = {
  'GET /meta': () => ({
    operatorName: 'Forge Casino', moneyMode: 'play', currency: 'FUN', license: { jurisdiction: '', number: '' }, minAge: 18, playStartingBalance: START,
    limits: { minBet: MIN_BET, maxBet: MAX_BET }, supervisor: 'Lupa- ja valvontavirasto', termsVersion: '2026-12',
    company: { name: 'Forge Casino', businessId: '', address: '', supportEmail: '', privacyEmail: '' },
    compliance: { requireKycToPlay: true, requireDepositLimits: true }, games: GAMES, demo: true,
  }),
  'GET /me': () => { const u = me(); return { user: u ? publicUser(u) : null }; },

  'POST /auth/register': async (b) => {
    const s = load();
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new E(400, 'VALIDATION', 'Tarkista sähköpostiosoite');
    if (String(b.password ?? '').length < 10) throw new E(400, 'VALIDATION', 'Salasanassa on oltava vähintään 10 merkkiä');
    if (String(b.displayName ?? '').trim().length < 2) throw new E(400, 'VALIDATION', 'Nimimerkki on liian lyhyt');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.dateOfBirth ?? '')) throw new E(400, 'VALIDATION', 'Syötä syntymäaika');
    if (ageOf(b.dateOfBirth) < 18) throw new E(403, 'UNDERAGE', 'Pelaaminen on sallittu vain 18 vuotta täyttäneille.');
    if (b.acceptTerms !== true) throw new E(400, 'VALIDATION', 'Hyväksy käyttöehdot jatkaaksesi');
    if (s.users.some((u) => u.email === email)) throw new E(409, 'EMAIL_TAKEN', 'Sähköpostilla on jo tili. Kirjaudu sisään.');
    const u: UserRec = {
      id: nid(), email, pw: await sha256Hex(`forge:${b.password}`), displayName: String(b.displayName).trim().slice(0, 24),
      dob: b.dateOfBirth, country: b.country ?? 'FI', createdAt: now(), marketing: !!b.marketingConsent, status: 'active', balance: 0,
      limits: { realityCheckMinutes: 60 }, pending: {}, excludedGames: [], txs: [], rounds: [], seeds: [],
    };
    await newSeed(u);
    postTx(u, 'PLAY_REFILL', START);
    s.users.push(u);
    s.session = { userId: u.id, startedAt: now() };
    return { ok: true };
  },
  'POST /auth/login': async (b) => {
    const s = load();
    const u = s.users.find((x) => x.email === String(b.email ?? '').trim().toLowerCase());
    if (!u || u.pw !== (await sha256Hex(`forge:${b.password}`))) throw new E(401, 'BAD_CREDENTIALS', 'Sähköposti tai salasana on väärin');
    if (u.status === 'closed') throw new E(403, 'CLOSED', 'Tili on suljettu pyynnöstäsi.');
    const ex = exclusion(u);
    if (ex) throw new E(403, 'EXCLUDED', ex);
    s.session = { userId: u.id, startedAt: now() };
    return { ok: true };
  },
  'POST /auth/logout': () => { load().session = null; return { ok: true }; },
  'POST /me/password': async (b) => {
    const u = need();
    if (u.pw !== (await sha256Hex(`forge:${b.current}`))) throw new E(400, 'BAD_PASSWORD', 'Nykyinen salasana on väärin');
    if (String(b.next ?? '').length < 10) throw new E(400, 'VALIDATION', 'Uudessa salasanassa on oltava vähintään 10 merkkiä');
    u.pw = await sha256Hex(`forge:${b.next}`);
    return { ok: true };
  },
  'POST /me/marketing': (b) => { need().marketing = !!b.consent; return { ok: true }; },
  'POST /me/close': async (b) => {
    const u = need();
    if (u.pw !== (await sha256Hex(`forge:${b.password}`))) throw new E(400, 'BAD_PASSWORD', 'Salasana on väärin');
    u.status = 'closed'; load().session = null;
    return { ok: true };
  },

  'POST /games/dice': async (b) => {
    const u = need(); checkStake(b.bet);
    if (!Number.isInteger(b.target) || b.target < DICE_MIN_TARGET || b.target > DICE_MAX_TARGET) throw new E(400, 'BAD_TARGET', 'Virheellinen tavoite');
    const { r, floats } = await openRound(u, 'dice', b.bet, { target: b.target, mode: b.mode }, 1);
    const o = diceRoll(floats, b.target, b.mode, b.bet);
    settle(u, r, o.payout, o);
    return { roundId: r.id, nonce: r.nonce, outcome: o, balance: u.balance };
  },
  'POST /games/slots': async (b) => {
    const u = need(); checkStake(b.bet);
    if (b.bet % 10) throw new E(400, 'BAD_STAKE', 'Panoksen on oltava jaollinen voittolinjojen määrällä');
    const { r, floats } = await openRound(u, 'slots', b.bet, { bet: b.bet }, SLOT_FLOATS_NEEDED);
    const o = slotSpin(floats, b.bet);
    settle(u, r, o.totalWin, { ...o, payout: o.totalWin });
    return { roundId: r.id, nonce: r.nonce, outcome: o, balance: u.balance };
  },
  'POST /games/roulette': async (b) => {
    const u = need();
    const bets: RouletteBet[] = b.bets ?? [];
    if (!bets.length || bets.some((x) => !validRouletteBet(x) || x.amount < MIN_BET)) throw new E(400, 'BAD_BETS', 'Virheellinen veto');
    const stake = bets.reduce((a, x) => a + x.amount, 0);
    checkStake(Math.min(stake, MAX_BET));
    const { r, floats } = await openRound(u, 'roulette', stake, { bets }, 1);
    const o = rouletteSpin(floats, bets);
    settle(u, r, o.totalWin, { ...o, payout: o.totalWin });
    return { roundId: r.id, nonce: r.nonce, outcome: o, balance: u.balance };
  },
  'GET /games/blackjack': () => {
    const r = need().rounds.find((x) => x.game === 'blackjack' && x.status === 'open');
    return { round: r ? { roundId: r.id, state: publicState(r.state!) } : null };
  },
  'POST /games/blackjack/start': async (b) => {
    const u = need(); checkStake(b.bet);
    if (u.rounds.some((x) => x.game === 'blackjack' && x.status === 'open')) throw new E(409, 'ROUND_OPEN', 'Sinulla on jo keskeneräinen kierros');
    const { r, floats } = await openRound(u, 'blackjack', b.bet, { bet: b.bet }, BJ_FLOATS);
    r.state = bjStart(floats, b.bet);
    return bjFinish(u, r);
  },
  'POST /games/blackjack/action': async (b) => {
    const u = need();
    const r = u.rounds.find((x) => x.id === b.roundId && x.status === 'open');
    if (!r || !r.state) throw new E(404, 'NOT_FOUND', 'Kierrosta ei löytynyt');
    const s = structuredClone(r.state);
    const extra = extraStakeFor(s, b.action);
    if (extra > 0) { canBet(u, extra, 'blackjack'); if (u.balance < extra) throw new E(400, 'INSUFFICIENT_FUNDS', 'Saldo ei riitä'); }
    const seed = u.seeds.find((x) => x.id === r.seedId)!;
    try { bjAct(s, await fairFloatsAsync(seed.serverSeed, seed.clientSeed, r.nonce, BJ_FLOATS), b.action); }
    catch (e) { throw new E(400, 'BAD_ACTION', (e as Error).message); }
    if (extra > 0) postTx(u, 'BET', -extra, 'round', r.id);
    r.state = s;
    return bjFinish(u, r);
  },
  'GET /rounds': () => ({
    rounds: need().rounds.filter((r) => r.status === 'settled').map((r) => {
      const seed = need().seeds.find((s) => s.id === r.seedId);
      return { id: r.id, game: r.game, currency: 'FUN', stake: r.stake, payout: r.payout, status: r.status, nonce: r.nonce, params: r.params, outcome: r.outcome, created_at: r.created_at, server_seed_hash: seed?.hash, client_seed: seed?.clientSeed, server_seed: seed && !seed.active ? seed.serverSeed : null };
    }),
  }),

  'GET /fair': async () => {
    const u = need();
    const s = await activeSeed(u);
    return {
      active: { serverSeedHash: s.hash, clientSeed: s.clientSeed, nonce: s.nonce },
      revealed: u.seeds.filter((x) => !x.active).slice(0, 20).map((x) => ({ serverSeed: x.serverSeed, serverSeedHash: x.hash, clientSeed: x.clientSeed, rounds: x.nonce, revealedAt: x.revealedAt })),
    };
  },
  'POST /fair/rotate': async (b) => {
    const u = need();
    const s = await activeSeed(u);
    if (u.rounds.some((r) => r.seedId === s.id && r.status === 'open')) throw new E(409, 'ROUND_OPEN', 'Pelaa keskeneräinen kierros loppuun ennen siemenen vaihtoa');
    s.active = false; s.revealedAt = now();
    await newSeed(u, String(b.clientSeed || '').slice(0, 64) || undefined);
    return { revealed: { serverSeed: s.serverSeed, serverSeedHash: s.hash, clientSeed: s.clientSeed, nonce: s.nonce } };
  },

  'GET /wallet': () => {
    const u = need();
    return {
      balance: u.balance, currency: 'FUN', moneyMode: 'play', kycStatus: 'none', canRefill: u.balance < REFILL_BELOW, refillBelow: REFILL_BELOW,
      minDeposit: 1000, maxDeposit: 500000, minWithdrawal: 1000, paymentsAvailable: false, kycAvailable: false,
      transactions: u.txs.slice(0, 100), payments: [],
    };
  },
  'GET /wallet/summary': () => {
    const u = need();
    const p = (ms: number) => {
      const since = now() - ms;
      const bets = -sumTx(u, ['BET'], since), wins = sumTx(u, ['WIN'], since);
      return { deposits: sumTx(u, ['DEPOSIT', 'PLAY_REFILL'], since), withdrawals: 0, bets, wins, net: wins - bets, rounds: u.rounds.filter((r) => r.status === 'settled' && r.created_at >= since).length };
    };
    return { day: p(DAY), month: p(30 * DAY), year: p(365 * DAY), currency: 'FUN' };
  },
  'POST /wallet/refill': () => {
    const u = need();
    if (u.balance >= REFILL_BELOW) throw new E(400, 'NOT_EMPTY', 'Saldon voi täyttää, kun se on alle 10');
    const ex = exclusion(u);
    if (ex) throw new E(403, 'EXCLUDED', ex);
    postTx(u, 'PLAY_REFILL', START - u.balance);
    return { balance: u.balance };
  },
  'POST /wallet/kyc': () => { throw new E(400, 'PLAY_MODE', 'Esittelyversio toimii vain leikkirahalla.'); },
  'POST /wallet/deposit': () => { throw new E(400, 'PLAY_MODE', 'Esittelyversio toimii vain leikkirahalla.'); },
  'POST /wallet/withdraw': () => { throw new E(400, 'PLAY_MODE', 'Esittelyversio toimii vain leikkirahalla.'); },

  'GET /rg': () => {
    const u = need(); applyPending(u);
    const t = now();
    const loss = (ms: number) => -sumTx(u, ['BET', 'WIN'], t - ms);
    const dep = (ms: number) => sumTx(u, ['DEPOSIT', 'PLAY_REFILL'], t - ms);
    return {
      limits: u.limits, pending: u.pending, excludedGames: u.excludedGames, coolOffUntil: u.coolOffUntil ?? null, selfExcludedUntil: u.selfExcludedUntil ?? null,
      usage: { lossDay: loss(DAY), lossWeek: loss(7 * DAY), lossMonth: loss(30 * DAY), depositDay: dep(DAY), depositWeek: dep(7 * DAY), depositMonth: dep(30 * DAY) },
    };
  },
  'POST /rg/limits': (b) => {
    const u = need(); applyPending(u);
    const applied: string[] = [], delayed: string[] = [];
    for (const [k, raw] of Object.entries(b)) {
      const next = (raw as number | null) ?? null;
      if (next !== null && (!Number.isInteger(next) || next <= 0)) throw new E(400, 'BAD_LIMIT', 'Rajan on oltava positiivinen kokonaisluku');
      const prev = u.limits[k] ?? null;
      if (next === prev) { delete u.pending[k]; continue; }
      if ((next !== null && (prev === null || next < prev)) || k === 'realityCheckMinutes') { u.limits[k] = next; delete u.pending[k]; applied.push(k); }
      else { u.pending[k] = { value: next, effectiveAt: now() + DAY }; delayed.push(k); }
    }
    return { applied, delayed, limits: u.limits, pending: u.pending };
  },
  'POST /rg/excluded-games': (b) => {
    const u = need(); applyPending(u);
    const next: string[] = [...new Set<string>(b.games ?? [])];
    const removes = u.excludedGames.some((g) => !next.includes(g));
    if (removes) { u.excludedGames = [...new Set([...u.excludedGames, ...next])]; u.pending.excludedGames = { value: next, effectiveAt: now() + DAY }; }
    else { u.excludedGames = next; delete u.pending.excludedGames; }
    return { delayed: removes, excludedGames: u.excludedGames, pending: u.pending, limits: u.limits };
  },
  'POST /rg/cool-off': (b) => { const u = need(); u.coolOffUntil = now() + Number(b.hours) * HOUR; load().session = null; return { ok: true }; },
  'POST /rg/self-exclude': (b) => {
    const u = need();
    if (b.confirm !== true) throw new E(400, 'VALIDATION', 'Vahvista sulkeminen');
    u.selfExcludedUntil = b.months === 0 ? -1 : now() + b.months * 30 * DAY; load().session = null;
    return { ok: true };
  },
};

function bjFinish(u: UserRec, r: Round) {
  const s = r.state!;
  r.stake = totalStake(s);
  if (s.phase === 'done') settle(u, r, totalPayout(s), publicState(s));
  return { roundId: r.id, nonce: r.nonce, state: publicState(s), payout: s.phase === 'done' ? totalPayout(s) : 0, balance: u.balance };
}

export async function mockRequest(method: string, path: string, body?: unknown): Promise<any> {
  const url = new URL(path, 'https://demo.local');
  let key = `${method} ${url.pathname}`;
  if (/^POST \/wallet\/withdraw\/\d+\/cancel$/.test(key)) key = 'POST /wallet/withdraw';
  const h = routes[key];
  load();
  await new Promise((r) => setTimeout(r, 60)); // tuntuma verkkopyynnöstä
  if (!h) throw new E(403, 'DEMO', 'Tämä toiminto ei ole käytössä esittelyversiossa.');
  try {
    const r = await h(body ?? {}, url);
    save();
    return r;
  } catch (e) {
    if (e instanceof E) { save(); throw e; }
    throw new E(500, 'INTERNAL', 'Odottamaton virhe');
  }
}

export { E as MockError };
