// Säännölliset varmuuskopiot SQLiten online-backup-toiminnolla (tietokanta pysyy käytössä).
import { backup } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DB } from './db.js';

export async function backupNow(db: DB, dir: string, keep: number): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `casino-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  await backup(db, file);
  const old = readdirSync(dir).filter((f) => f.startsWith('casino-') && f.endsWith('.db')).sort();
  for (const f of old.slice(0, Math.max(0, old.length - keep))) rmSync(join(dir, f));
  return file;
}

export function scheduleBackups(db: DB, dir: string, intervalHours: number, keep: number, log: (msg: string) => void) {
  const run = () => backupNow(db, dir, keep).then((f) => log(`Varmuuskopio: ${f}`)).catch((e) => log(`Varmuuskopio epäonnistui: ${e}`));
  void run();
  const t = setInterval(run, intervalHours * 3600_000);
  t.unref();
  return t;
}
