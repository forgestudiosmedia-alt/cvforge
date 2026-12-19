import { translateError } from './i18n';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(translateError(message)); }
}

/** Esittelyversio (VITE_DEMO=1): kaikki toimii selaimessa ilman palvelinta. */
export const DEMO = import.meta.env.VITE_DEMO === '1';

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  if (DEMO) {
    const { mockRequest } = await import('./demo/mockApi');
    try { return await mockRequest(method, url, body); }
    catch (e: any) { throw new ApiError(e.status ?? 500, e.code ?? 'ERROR', e.message); }
  }
  const res = await fetch(`/api${url}`, {
    method,
    credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'content-type': 'application/json', 'x-requested-with': 'forge' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'ERROR', data.message ?? 'Jokin meni pieleen');
  return data as T;
}

export const api = {
  get: <T = any>(url: string) => request<T>('GET', url),
  post: <T = any>(url: string, body?: unknown) => request<T>('POST', url, body),
};

export interface Meta {
  operatorName: string;
  moneyMode: 'play' | 'real';
  currency: 'FUN' | 'EUR';
  license: { jurisdiction: string; number: string };
  minAge: number;
  playStartingBalance: number;
  limits: { minBet: number; maxBet: number };
  supervisor: string;
  company: { name: string; businessId: string; address: string; supportEmail: string; privacyEmail: string };
  termsVersion: string;
  compliance: { requireKycToPlay: boolean; requireDepositLimits: boolean };
  games: { id: string; name: string; tagline: string; rtp: string }[];
}

export interface User {
  id: number;
  email: string;
  displayName: string;
  role: 'player' | 'support' | 'compliance' | 'finance' | 'admin';
  /** Henkilökunnan oikeudet (pelaajalla tyhjä). Palvelin tarkistaa ne joka pyynnöllä; tämä vain piilottaa turhat painikkeet. */
  permissions: string[];
  kycStatus: string;
  country: string;
  createdAt: number;
  sessionStartedAt: number;
  balance: number;
  currency: 'FUN' | 'EUR';
  realityCheckMinutes: number | null;
  sessionMinutes: number | null;
  marketingConsent: boolean;
  hasDepositLimits: boolean;
}
