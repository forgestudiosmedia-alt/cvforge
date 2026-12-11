// Vastuullinen pelaaminen: talletus-, tappio- ja aikarajat, aikalisä ja itsensä sulkeminen.
// Rajan tiukentaminen tulee voimaan heti, löysentäminen vasta viiveen jälkeen.
import { type DB, now, tx } from './db.js';
import { config, currency } from './config.js';
import { AppError, forbidden } from './errors.js';
import { sumByTypes } from './ledger.js';

export const LIMIT_KEYS = [
  'depositDay', 'depositWeek', 'depositMonth',
  'lossDay', 'lossWeek', 'lossMonth',
  'sessionMinutes', 'realityCheckMinutes',
] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];
export type Limits = Partial<Record<LimitKey, number | null>>;

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const WINDOWS = { Day: DAY, Week: 7 * DAY, Month: 30 * DAY } as const;

interface Row { limits: string; pending: string; cool_off_until: number | null; self_excluded_until: number | null; excluded_games: string }

function row(db: DB, userId: number): Row {
  let r = db.prepare('SELECT limits, pending, cool_off_until, self_excluded_until, excluded_games FROM rg_settings WHERE user_id = ?').get(userId) as Row | undefined;
  if (!r) {
    db.prepare("INSERT INTO rg_settings (user_id, limits, pending, updated_at) VALUES (?, '{\"realityCheckMinutes\":60}', '{}', ?)").run(userId, now());
    r = row(db, userId);
  }
  return r;
}

export function getRg(db: DB, userId: number) {
  const r = row(db, userId);
  const limits: Limits = JSON.parse(r.limits);
  const pending: Record<string, { value: any; effectiveAt: number }> = JSON.parse(r.pending);
  let excludedGames: string[] = JSON.parse(r.excluded_games);
  let changed = false;
  for (const [k, p] of Object.entries(pending)) {
    if (p.effectiveAt <= now()) {
      if (k === 'excludedGames') excludedGames = p.value;
      else limits[k as LimitKey] = p.value;
      delete pending[k]; changed = true;
    }
  }
  if (changed) {
    db.prepare('UPDATE rg_settings SET limits = ?, pending = ?, excluded_games = ?, updated_at = ? WHERE user_id = ?')
      .run(JSON.stringify(limits), JSON.stringify(pending), JSON.stringify(excludedGames), now(), userId);
  }
  return { limits, pending, excludedGames, coolOffUntil: r.cool_off_until, selfExcludedUntil: r.self_excluded_until };
}

/** Palauttaa, mikä raja-asetuksista tuli voimaan heti ja mikä odottaa. */
export function setLimits(db: DB, userId: number, changes: Limits) {
  return tx(db, () => {
    const cur = getRg(db, userId);
    const applied: string[] = [];
    const delayed: string[] = [];
    for (const key of Object.keys(changes) as LimitKey[]) {
      if (!LIMIT_KEYS.includes(key)) continue;
      const next = changes[key] ?? null;
      if (next !== null && (!Number.isInteger(next) || next <= 0)) throw new AppError(400, 'BAD_LIMIT', 'Rajan on oltava positiivinen kokonaisluku');
      const prev = cur.limits[key] ?? null;
      if (next === prev) { delete cur.pending[key]; continue; }
      const stricter = next !== null && (prev === null || next < prev);
      // Muistutusväli ei ole rajoitus, joten se saa muuttua heti.
      if (stricter || key === 'realityCheckMinutes') {
        cur.limits[key] = next; delete cur.pending[key]; applied.push(key);
      } else {
        cur.pending[key] = { value: next, effectiveAt: now() + config.limitIncreaseDelayHours * HOUR }; delayed.push(key);
      }
    }
    db.prepare('UPDATE rg_settings SET limits = ?, pending = ?, updated_at = ? WHERE user_id = ?')
      .run(JSON.stringify(cur.limits), JSON.stringify(cur.pending), now(), userId);
    return { applied, delayed };
  });
}

/** Pelikohtainen sulkeminen: lisäys heti, poisto viiveellä. */
export function setExcludedGames(db: DB, userId: number, games: string[]) {
  return tx(db, () => {
    const cur = getRg(db, userId);
    const next = [...new Set(games)];
    const removes = cur.excludedGames.some((g) => !next.includes(g));
    if (removes) {
      // Lisätyt sulkemiset voimaan heti, poistot vasta viiveen jälkeen
      const immediate = [...new Set([...cur.excludedGames, ...next])];
      cur.pending.excludedGames = { value: next, effectiveAt: now() + config.limitIncreaseDelayHours * HOUR };
      db.prepare('UPDATE rg_settings SET excluded_games = ?, pending = ?, updated_at = ? WHERE user_id = ?')
        .run(JSON.stringify(immediate), JSON.stringify(cur.pending), now(), userId);
      return { delayed: true };
    }
    delete cur.pending.excludedGames;
    db.prepare('UPDATE rg_settings SET excluded_games = ?, pending = ?, updated_at = ? WHERE user_id = ?')
      .run(JSON.stringify(next), JSON.stringify(cur.pending), now(), userId);
    return { delayed: false };
  });
}

export function coolOff(db: DB, userId: number, hours: number) {
  row(db, userId);
  db.prepare('UPDATE rg_settings SET cool_off_until = ?, updated_at = ? WHERE user_id = ?').run(now() + hours * HOUR, now(), userId);
}

/** months = 0 tarkoittaa pysyvää sulkemista. */
export function selfExclude(db: DB, userId: number, months: number) {
  row(db, userId);
  const until = months === 0 ? -1 : now() + months * 30 * DAY;
  db.prepare('UPDATE rg_settings SET self_excluded_until = ?, updated_at = ? WHERE user_id = ?').run(until, now(), userId);
}

export function exclusionStatus(db: DB, userId: number): { blocked: boolean; message?: string } {
  const r = getRg(db, userId);
  const fmt = (t: number) => new Date(t).toLocaleString('fi-FI');
  if (r.selfExcludedUntil === -1) return { blocked: true, message: 'Tili on suljettu pysyvästi pelaajan omasta pyynnöstä.' };
  if (r.selfExcludedUntil && r.selfExcludedUntil > now()) return { blocked: true, message: `Olet sulkenut tilisi pelaamiselta ${fmt(r.selfExcludedUntil)} asti.` };
  if (r.coolOffUntil && r.coolOffUntil > now()) return { blocked: true, message: `Pelitauko on voimassa ${fmt(r.coolOffUntil)} asti.` };
  return { blocked: false };
}

export function netLoss(db: DB, userId: number, since: number): number {
  return -sumByTypes(db, userId, currency, ['BET', 'WIN'], since);
}

export function deposited(db: DB, userId: number, since: number): number {
  return sumByTypes(db, userId, currency, ['DEPOSIT', 'PLAY_REFILL'], since);
}

/** Tarkistus ennen jokaista panosta. */
export function assertCanBet(
  db: DB, user: { id: number; session_created_at: number; kyc_status: string }, stake: number, game: string,
) {
  const userId = user.id;
  const sessionStartedAt = user.session_created_at;
  // Oikealla rahalla pelaaminen edellyttää vahvaa tunnistautumista.
  if (config.moneyMode === 'real' && config.compliance.requireKycToPlay && user.kyc_status !== 'verified') {
    throw forbidden('KYC_REQUIRED', 'Tunnistaudu vahvasti ennen pelaamista.');
  }
  const ex = exclusionStatus(db, userId);
  if (ex.blocked) throw forbidden('EXCLUDED', ex.message!);
  const { limits, excludedGames } = getRg(db, userId);
  if (excludedGames.includes(game)) throw forbidden('GAME_EXCLUDED', 'Olet sulkenut itseltäsi tämän pelin.');
  if (limits.sessionMinutes && now() - sessionStartedAt > limits.sessionMinutes * 60_000) {
    throw forbidden('SESSION_LIMIT', `Asettamasi pelisession aikaraja (${limits.sessionMinutes} min) on täynnä. Kirjaudu ulos ja pidä tauko.`);
  }
  for (const [name, ms] of Object.entries(WINDOWS)) {
    const lim = limits[`loss${name}` as LimitKey];
    if (lim && netLoss(db, userId, now() - ms) + stake > lim) {
      throw forbidden('LOSS_LIMIT', `Panos ylittäisi asettamasi tappiorajan (${label(name)}).`);
    }
  }
}

export function assertCanDeposit(db: DB, userId: number, amount: number) {
  const ex = exclusionStatus(db, userId);
  if (ex.blocked) throw forbidden('EXCLUDED', ex.message!);
  const { limits } = getRg(db, userId);
  for (const [name, ms] of Object.entries(WINDOWS)) {
    const lim = limits[`deposit${name}` as LimitKey];
    if (lim && deposited(db, userId, now() - ms) + amount > lim) {
      throw forbidden('DEPOSIT_LIMIT', `Talletus ylittäisi asettamasi talletusrajan (${label(name)}).`);
    }
  }
}

function label(w: string) {
  return w === 'Day' ? 'vuorokausi' : w === 'Week' ? 'viikko' : 'kuukausi';
}

export function usage(db: DB, userId: number) {
  const t = now();
  return {
    lossDay: netLoss(db, userId, t - DAY), lossWeek: netLoss(db, userId, t - 7 * DAY), lossMonth: netLoss(db, userId, t - 30 * DAY),
    depositDay: deposited(db, userId, t - DAY), depositWeek: deposited(db, userId, t - 7 * DAY), depositMonth: deposited(db, userId, t - 30 * DAY),
  };
}
