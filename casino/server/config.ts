import { readFileSync, existsSync } from 'node:fs';
import type { Currency } from '../shared/games.js';

// Lataa .env-tiedoston, jos sellainen on (ei ylikirjoita jo asetettuja muuttujia).
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const env = process.env;

export type MoneyMode = 'play' | 'real';

export const config = {
  port: Number(env.PORT ?? 3000),
  host: env.HOST ?? '0.0.0.0',
  dbPath: env.DB_PATH ?? './data/casino.db',
  production: env.NODE_ENV === 'production',
  moneyMode: (env.MONEY_MODE === 'real' ? 'real' : 'play') as MoneyMode,
  operatorName: env.OPERATOR_NAME || 'Aurora Casino',
  /** Yhtiön ja yhteystiedot näytetään käyttöehdoissa, tietosuojaselosteessa ja valitusohjeessa. */
  company: {
    name: env.COMPANY_NAME || env.OPERATOR_NAME || 'Aurora Casino',
    businessId: env.COMPANY_BUSINESS_ID ?? '',
    address: env.COMPANY_ADDRESS ?? '',
    supportEmail: env.SUPPORT_EMAIL ?? '',
    privacyEmail: env.PRIVACY_EMAIL || env.SUPPORT_EMAIL || '',
  },
  /** Automaattiset varmuuskopiot (tyhjä = pois). */
  backup: { dir: env.BACKUP_DIR ?? '', intervalHours: Number(env.BACKUP_INTERVAL_HOURS ?? 6), keep: Number(env.BACKUP_KEEP ?? 28) },
  /** Estää hakukoneindeksoinnin (esim. testijulkaisussa). */
  noIndex: env.NO_INDEX === 'true',
  license: {
    jurisdiction: env.LICENSE_JURISDICTION ?? '',
    number: env.LICENSE_NUMBER ?? '',
  },
  /** Valvova viranomainen, näytetään sivuston alatunnisteessa (lakisääteinen tieto). */
  supervisor: env.SUPERVISOR_NAME ?? 'Lupa- ja valvontavirasto',
  termsVersion: env.TERMS_VERSION ?? '2026-12',
  compliance: {
    /** Vahva tunnistautuminen (KYC) vaaditaan ennen pelaamista oikealla rahalla. */
    requireKycToPlay: env.REQUIRE_KYC_TO_PLAY !== 'false',
    /** Pelaajan on asetettava talletusrajat ennen ensimmäistä talletusta. */
    requireDepositLimits: env.REQUIRE_DEPOSIT_LIMITS !== 'false',
    /** Talletukset 30 päivän aikana, joiden ylittyessä tehostettu tuntemisvelvollisuus (EDD) käynnistyy. */
    eddThreshold30d: Number(env.AML_EDD_THRESHOLD ?? 200000),
    /** Tilit, joiden 30 päivän nettotappio ylittää tämän, nostetaan riskilistalle. */
    riskLoss30d: Number(env.RISK_LOSS_30D ?? 100000),
  },
  adminEmail: (env.ADMIN_EMAIL ?? '').toLowerCase(),
  playStartingBalance: Number(env.PLAY_STARTING_BALANCE ?? 100000),
  minAge: Number(env.MIN_AGE ?? 18),
  sessionDays: 7,
  /** Panosrajat minor-yksiköissä (sentteinä). */
  limits: { minBet: 10, maxBet: 50000 },
  /** Rajojen nostot astuvat voimaan vasta tämän ajan kuluttua (laskut heti). */
  limitIncreaseDelayHours: 24,
};

export const currency: Currency = config.moneyMode === 'real' ? 'EUR' : 'FUN';

/** Oikean rahan tila vaatii lisenssitiedot; muuten palvelin ei käynnisty. */
export function assertConfigValid() {
  if (config.moneyMode === 'real') {
    const missing: string[] = [];
    if (!config.license.jurisdiction) missing.push('LICENSE_JURISDICTION');
    if (!config.license.number) missing.push('LICENSE_NUMBER');
    if (missing.length) {
      throw new Error(`MONEY_MODE=real vaatii asetukset: ${missing.join(', ')}`);
    }
  }
}
