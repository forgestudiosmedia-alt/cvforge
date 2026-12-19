import { describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { buildApp } from '../server/app.js';
import { backupNow } from '../server/backup.js';
import { reconcile } from '../server/ledger.js';
import { client, player } from './helpers.js';

describe('varmuuskopiointi ja palautustesti', () => {
  it('varmuuskopio palautuu ehjänä ja kirjanpito täsmää', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'forge-backup-'));
    try {
      const db = openDb(join(dir, 'live.db'));
      const app = await buildApp(db, { staticDir: '/nonexistent' });
      const c = client(app);
      await c.post('/api/auth/register', player());
      for (let i = 0; i < 5; i++) await c.post('/api/games/dice', { bet: 100, target: 50, mode: 'under' });
      const live = (db.prepare('SELECT COUNT(*) AS n FROM game_rounds').get() as { n: number }).n;

      await backupNow(db, join(dir, 'backups'), 2);
      await backupNow(db, join(dir, 'backups'), 2);
      const file = await backupNow(db, join(dir, 'backups'), 2);
      expect(readdirSync(join(dir, 'backups')).length).toBe(2); // vanhimmat poistetaan

      const restored = openDb(file);
      expect((restored.prepare('PRAGMA integrity_check').get() as Record<string, string>).integrity_check).toBe('ok');
      expect((restored.prepare('SELECT COUNT(*) AS n FROM game_rounds').get() as { n: number }).n).toBe(live);
      expect(reconcile(restored)).toEqual([]);
      restored.close(); db.close(); await app.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
