import { openDb } from './db.js';
import { assertConfigValid, config } from './config.js';
import { buildApp } from './app.js';
import { scheduleBackups } from './backup.js';
import { exclusionRegistry, kycProvider, paymentProvider } from './providers.js';

assertConfigValid();
if (config.moneyMode === 'real') {
  const pay = paymentProvider();
  const kyc = kycProvider();
  const reg = exclusionRegistry();
  if (config.production && (!pay?.productionReady || !kyc?.productionReady || !reg?.productionReady)) {
    throw new Error('Tuotannon oikean rahan tila vaatii tuotantokelpoisen maksupalvelun, vahvan tunnistautumisen ja pelikieltorekisterin (PAYMENT_PROVIDER, KYC_PROVIDER, SELF_EXCLUSION_REGISTRY).');
  }
}

const db = openDb(config.dbPath);
const app = await buildApp(db, { logger: true });
await app.listen({ port: config.port, host: config.host });
if (config.backup.dir) scheduleBackups(db, config.backup.dir, config.backup.intervalHours, config.backup.keep, (m) => app.log.info(m));
else app.log.warn('Varmuuskopiot eivät ole käytössä (aseta BACKUP_DIR)');
app.log.info(`${config.operatorName} käynnissä – tila: ${config.moneyMode === 'play' ? 'leikkiraha' : 'OIKEA RAHA'}`);

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => { await app.close(); db.close(); process.exit(0); });
}
