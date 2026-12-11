// Pelaajan käyttäytymisen seuranta (rahapelilaki: haittojen ehkäisy) ja
// rahanpesun estäminen (AML: tehostettu tuntemisvelvollisuus).
// Säännöt ovat tarkoituksella yksinkertaisia ja säädettäviä; tuotannossa ne
// täydennetään toimijan riskiarvion ja valvojan ohjeiden mukaisiksi.
import type { DB } from './db.js';
import { now } from './db.js';
import { config, currency } from './config.js';
import { sumByTypes } from './ledger.js';

const DAY = 86400_000;

export interface RiskSignal { code: string; label: string; severity: 'low' | 'medium' | 'high'; kind: 'rg' | 'aml' }

export function riskSignals(db: DB, userId: number): RiskSignal[] {
  const t = now();
  const out: RiskSignal[] = [];
  const loss30 = -sumByTypes(db, userId, currency, ['BET', 'WIN'], t - 30 * DAY);
  const dep30 = sumByTypes(db, userId, currency, ['DEPOSIT'], t - 30 * DAY);
  const depPrev30 = sumByTypes(db, userId, currency, ['DEPOSIT'], t - 60 * DAY) - dep30;

  if (loss30 > config.compliance.riskLoss30d) {
    out.push({ code: 'HIGH_LOSS', label: 'Suuri nettotappio 30 päivän aikana', severity: 'high', kind: 'rg' });
  }
  if (depPrev30 > 0 && dep30 > depPrev30 * 2 && dep30 > 20000) {
    out.push({ code: 'DEPOSIT_ESCALATION', label: 'Talletukset yli kaksinkertaistuneet edelliseen jaksoon', severity: 'medium', kind: 'rg' });
  }
  const deposits24h = (db.prepare("SELECT COUNT(*) AS n FROM transactions WHERE user_id = ? AND type = 'DEPOSIT' AND created_at > ?").get(userId, t - DAY) as any).n;
  if (deposits24h >= 5) out.push({ code: 'FREQUENT_DEPOSITS', label: `${deposits24h} talletusta vuorokaudessa`, severity: 'medium', kind: 'rg' });

  const cancelled = (db.prepare("SELECT COUNT(*) AS n FROM payments WHERE user_id = ? AND direction = 'withdrawal' AND status = 'cancelled' AND created_at > ?").get(userId, t - 30 * DAY) as any).n;
  if (cancelled >= 2) out.push({ code: 'REVERSED_WITHDRAWALS', label: `${cancelled} peruttua nostoa 30 päivässä`, severity: 'medium', kind: 'rg' });

  const loosen = (db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE user_id = ? AND action = 'rg.limits' AND details LIKE '%\"delayed\":[\"%' AND created_at > ?").get(userId, t - 30 * DAY) as any).n;
  if (loosen >= 2) out.push({ code: 'LIMIT_LOOSENING', label: 'Toistuvia rajojen nostopyyntöjä', severity: 'medium', kind: 'rg' });

  const rounds = db.prepare('SELECT created_at FROM game_rounds WHERE user_id = ? AND created_at > ?').all(userId, t - 7 * DAY) as { created_at: number }[];
  if (rounds.length >= 50) {
    const night = rounds.filter((r) => { const h = new Date(r.created_at).getHours(); return h >= 0 && h < 5; }).length;
    if (night / rounds.length > 0.3) out.push({ code: 'NIGHT_PLAY', label: 'Merkittävä osa pelaamisesta yöllä (00–05)', severity: 'low', kind: 'rg' });
  }
  const rounds24 = rounds.filter((r) => r.created_at > t - DAY).length;
  if (rounds24 > 1500) out.push({ code: 'INTENSIVE_PLAY', label: `${rounds24} kierrosta vuorokaudessa`, severity: 'medium', kind: 'rg' });

  if (dep30 >= config.compliance.eddThreshold30d) {
    out.push({ code: 'AML_EDD', label: 'Talletukset ylittävät tehostetun tuntemisen rajan – selvitä varojen alkuperä', severity: 'high', kind: 'aml' });
  }
  // Talletus ja nosto ilman merkittävää pelaamista (mahdollinen rahanpesu)
  const bets30 = -sumByTypes(db, userId, currency, ['BET'], t - 30 * DAY);
  const wd30 = -sumByTypes(db, userId, currency, ['WITHDRAWAL'], t - 30 * DAY);
  if (dep30 > 10000 && wd30 > dep30 * 0.5 && bets30 < dep30 * 0.5) {
    out.push({ code: 'AML_LOW_TURNOVER', label: 'Talletuksia nostetaan ilman vastaavaa pelaamista', severity: 'high', kind: 'aml' });
  }
  return out;
}

export function flaggedPlayers(db: DB) {
  const ids = db.prepare(
    `SELECT DISTINCT user_id AS id FROM transactions WHERE created_at > ? UNION SELECT DISTINCT user_id FROM payments WHERE created_at > ?`,
  ).all(now() - 30 * DAY, now() - 30 * DAY) as { id: number }[];
  return ids
    .map(({ id }) => ({ id, signals: riskSignals(db, id) }))
    .filter((x) => x.signals.length > 0)
    .map((x) => ({ ...x, user: db.prepare('SELECT email, display_name AS displayName, status FROM users WHERE id = ?').get(x.id) }));
}
