// Ulkoisten palveluiden liitäntäpisteet. Kun lisenssi ja sopimukset ovat kunnossa,
// tänne lisätään oikean maksunvälittäjän (esim. Trustly, Brite, Zimpler) ja
// KYC-palvelun (esim. Sumsub, Onfido, pankkitunnistus) toteutukset samaan rajapintaan.
import { randomBytes } from 'node:crypto';

export interface PaymentResult {
  /** Palveluntarjoajan viite. */
  providerRef: string;
  /** completed = rahat liikkuivat heti; pending = odotetaan webhookia tai käsittelyä. */
  status: 'completed' | 'pending' | 'failed';
  /** Jos maksu jatkuu palveluntarjoajan sivulla (pankkimaksu). */
  redirectUrl?: string;
}

export interface PaymentProvider {
  id: string;
  /** Saako tätä käyttää tuotannossa (sandbox ei saa). */
  productionReady: boolean;
  deposit(input: { userId: number; amount: number; currency: string; paymentId: number }): Promise<PaymentResult>;
  payout(input: { userId: number; amount: number; currency: string; paymentId: number }): Promise<PaymentResult>;
}

export interface KycProvider {
  id: string;
  productionReady: boolean;
  /** Käynnistää tunnistuksen; palauttaa tilan tai linkin tunnistussivulle. */
  start(input: { userId: number; email: string; country: string }): Promise<{ status: 'verified' | 'pending' | 'rejected'; url?: string }>;
}

/** Testikäyttöön: talletukset onnistuvat heti, ei oikeaa rahaa. */
export const sandboxPayments: PaymentProvider = {
  id: 'sandbox',
  productionReady: false,
  async deposit() { return { providerRef: `sbx_${randomBytes(6).toString('hex')}`, status: 'completed' }; },
  async payout() { return { providerRef: `sbx_${randomBytes(6).toString('hex')}`, status: 'completed' }; },
};

/** Testikäyttöön: tunnistus hyväksytään heti. */
export const sandboxKyc: KycProvider = {
  id: 'sandbox',
  productionReady: false,
  async start() { return { status: 'verified' }; },
};

const paymentProviders: Record<string, PaymentProvider> = { sandbox: sandboxPayments };
const kycProviders: Record<string, KycProvider> = { sandbox: sandboxKyc };

export function paymentProvider(): PaymentProvider | null {
  return paymentProviders[process.env.PAYMENT_PROVIDER ?? ''] ?? null;
}
export function kycProvider(): KycProvider | null {
  return kycProviders[process.env.KYC_PROVIDER ?? ''] ?? null;
}

/**
 * Keskitetty pelikieltorekisteri (Suomessa uuden rahapelilain mukainen valtakunnallinen
 * rekisteri; vastaava kuin Ruotsin Spelpaus). Tarkistetaan rekisteröitymisessä,
 * kirjautumisessa ja talletuksissa.
 */
export interface SelfExclusionRegistry {
  id: string;
  productionReady: boolean;
  isExcluded(input: { userId: number; email: string; dateOfBirth: string; country: string }): Promise<boolean>;
}

export const sandboxRegistry: SelfExclusionRegistry = {
  id: 'sandbox',
  productionReady: false,
  // Testausta varten: sähköposti, joka sisältää "+excluded", on rekisterissä.
  async isExcluded({ email }) { return email.includes('+excluded'); },
};

const registries: Record<string, SelfExclusionRegistry> = { sandbox: sandboxRegistry };
export function exclusionRegistry(): SelfExclusionRegistry | null {
  return registries[process.env.SELF_EXCLUSION_REGISTRY ?? (process.env.MONEY_MODE === 'real' ? '' : 'sandbox')] ?? null;
}
