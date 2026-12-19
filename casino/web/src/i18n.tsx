import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Kieliversiot: englanti (oletus) ja suomi. Tekstit kirjoitetaan komponentteihin pareina t('suomeksi', 'in English'),
 * jolloin molemmat kielet pysyvät samassa paikassa eikä käännöksiä unohdu.
 */
export type Lang = 'en' | 'fi';
const KEY = 'forge_lang';

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'fi') return saved;
  } catch { /* localStorage ei käytettävissä */ }
  return 'en';
}

let current: Lang = initial();
/** Nykyinen kieli komponenttien ulkopuolisille apufunktioille (päivämäärät, rahasummat). */
export const currentLang = () => current;
export const locale = () => (current === 'fi' ? 'fi-FI' : 'en-GB');
/** Valitsee tekstin nykyisellä kielellä. Komponenteissa käytä useLang().t, jotta näkymä päivittyy kieltä vaihdettaessa. */
export const tr = (fi: string, en: string) => (current === 'fi' ? fi : en);

interface LangState { lang: Lang; setLang: (l: Lang) => void; t: (fi: string, en: string) => string }
const Ctx = createContext<LangState>({ lang: current, setLang: () => {}, t: tr });
export const useLang = () => useContext(Ctx);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(current);
  const setLang = useCallback((l: Lang) => {
    current = l;
    try { localStorage.setItem(KEY, l); } catch { /* ohitetaan */ }
    setLangState(l);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const value = useMemo(() => ({ lang, setLang, t: (fi: string, en: string) => (lang === 'fi' ? fi : en) }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ---------------------------------------------------------------------------
// Palvelimen virheilmoitukset tulevat suomeksi; englanninkielisessä näkymässä ne käännetään tässä.

const EXACT: Record<string, string> = {
  'Syötä todennussovelluksen koodi': 'Enter the code from your authenticator app',
  'Koodi on väärin tai vanhentunut': 'The code is wrong or has expired',
  'Ylläpito vaatii kaksivaiheisen tunnistautumisen': 'The admin panel requires two-factor authentication',
  'Anna asiakassiemen': 'Enter a client seed',
  'Aseta talletusraja ennen ensimmäistä talletusta.': 'Set a deposit limit before your first deposit.',
  'Aseta vähintään yksi veto': 'Place at least one bet',
  'Ei käytössä oikean rahan tilassa': 'Not available in real-money mode',
  'Ei löytynyt': 'Not found',
  'Ei oikeuksia': 'Access denied',
  'Esittelyversio toimii vain leikkirahalla.': 'The demo works with play money only.',
  'Et voi muuttaa omaa tilaasi': 'You cannot change your own status',
  'Hyväksy käyttöehdot jatkaaksesi': 'Accept the terms to continue',
  'Jokin meni pieleen': 'Something went wrong',
  'Kasino toimii nyt leikkirahalla. Oikean rahan talletukset avautuvat lisenssin myötä.':
    'The casino currently runs on play money. Real-money deposits open once licensed.',
  'Kierrosta ei löytynyt': 'Round not found',
  'Kirjaudu sisään jatkaaksesi': 'Sign in to continue',
  'Kirjoita merkintä': 'Write a note',
  'Kirjoita syy': 'Write a reason',
  'Liian monta pyyntöä, hetki...': 'Too many requests, one moment...',
  'Maksupalvelua ei ole kytketty': 'No payment provider connected',
  'Maksupalvelua ei ole vielä kytketty.': 'No payment provider has been connected yet.',
  'Nimimerkki on liian lyhyt': 'Display name is too short',
  'Nimimerkki on liian pitkä': 'Display name is too long',
  'Nostoa ei voi enää perua': 'The withdrawal can no longer be cancelled',
  'Nosta saldosi ennen tilin sulkemista.': 'Withdraw your balance before closing the account.',
  'Nosto on jo käsitelty': 'The withdrawal has already been processed',
  'Nykyinen salasana on väärin': 'Current password is incorrect',
  'Odottamaton virhe': 'Unexpected error',
  'Odottamaton virhe. Yritä uudelleen.': 'Unexpected error. Please try again.',
  'Olet keskitetyssä pelikieltorekisterissä, joten et voi pelata.': 'You are in the national self-exclusion register, so you cannot play.',
  'Olet keskitetyssä pelikieltorekisterissä, joten et voi tallettaa.': 'You are in the national self-exclusion register, so you cannot deposit.',
  'Olet sulkenut itseltäsi tämän pelin.': 'You have excluded yourself from this game.',
  'Panoksen on oltava jaollinen voittolinjojen määrällä': 'The stake must be divisible by the number of paylines',
  'Pelaa keskeneräinen kierros loppuun ennen siemenen vaihtoa': 'Finish the open round before rotating the seed',
  'Pelikieltorekisteriin ei saada yhteyttä. Yritä myöhemmin.': 'The self-exclusion register cannot be reached. Try again later.',
  'Pienin nosto on 10 €': 'The minimum withdrawal is €10',
  'Pienin talletus on 10 €': 'The minimum deposit is €10',
  'Pyyntö hylättiin': 'Request rejected',
  'Rajan on oltava positiivinen kokonaisluku': 'The limit must be a positive whole number',
  'Saldo ei riitä': 'Insufficient balance',
  'Saldon voi täyttää, kun se on alle 10': 'You can refill once your balance is below 10',
  'Salasana on väärin': 'Incorrect password',
  'Salasanassa on oltava vähintään 10 merkkiä': 'The password must be at least 10 characters',
  'Sinulla on jo keskeneräinen kierros': 'You already have an open round',
  'Summa ei voi olla nolla': 'The amount cannot be zero',
  'Suurin talletus on 5 000 €': 'The maximum deposit is €5,000',
  'Syötä syntymäaika': 'Enter your date of birth',
  'Sähköposti tai salasana on väärin': 'Incorrect email or password',
  'Sähköpostilla on jo tili. Kirjaudu sisään.': 'An account already exists for this email. Please sign in.',
  'Tarkista syntymäaika': 'Check your date of birth',
  'Tarkista sähköpostiosoite': 'Check the email address',
  'Tili on suljettu pysyvästi pelaajan omasta pyynnöstä.': 'The account has been closed permanently at the player’s request.',
  'Tili on suljettu pyynnöstäsi.': 'The account was closed at your request.',
  'Tili on suljettu. Ota yhteyttä asiakaspalveluun.': 'The account is closed. Please contact support.',
  'Tunnistaudu vahvasti ennen pelaamista.': 'Verify your identity before playing.',
  'Tunnistuspalvelua ei ole vielä kytketty.': 'No identity verification provider has been connected yet.',
  'Tuntematon toiminto': 'Unknown action',
  'Tämä toiminto ei ole käytössä esittelyversiossa.': 'This feature is not available in the demo.',
  'Uudessa salasanassa on oltava vähintään 10 merkkiä': 'The new password must be at least 10 characters',
  'Vahvista henkilöllisyytesi ennen talletusta tai nostoa.': 'Verify your identity before depositing or withdrawing.',
  'Vahvista sulkeminen': 'Confirm the closure',
  'Virheellinen pyyntö': 'Invalid request',
  'Virheellinen summa': 'Invalid amount',
  'Virheellinen syöte': 'Invalid input',
  'Virheellinen tavoite': 'Invalid target',
  'Virheellinen veto': 'Invalid bet',
  // Ylläpidon riskihavainnot
  'Suuri nettotappio 30 päivän aikana': 'Large net loss in 30 days',
  'Talletukset yli kaksinkertaistuneet edelliseen jaksoon': 'Deposits more than doubled from the previous period',
  'Toistuvia rajojen nostopyyntöjä': 'Repeated requests to raise limits',
  'Merkittävä osa pelaamisesta yöllä (00–05)': 'Significant share of play at night (00–05)',
  'Talletukset ylittävät tehostetun tuntemisen rajan – selvitä varojen alkuperä': 'Deposits exceed the enhanced due diligence threshold – check source of funds',
  'Talletuksia nostetaan ilman vastaavaa pelaamista': 'Deposits withdrawn without corresponding play',
};

/** Suomalainen aikaleima ("19.12.2026 klo 14.03.00") englanninkieliseen muotoon ("19/12/2026, 14:03"). */
const fiDate = (s: string) => s.replace(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?: klo)? (\d{1,2})\.(\d{2})(?:\.\d{2})?$/, (_m, d, mo, y, h, mi) => `${d.padStart(2, '0')}/${mo.padStart(2, '0')}/${y}, ${h.padStart(2, '0')}:${mi}`);

const PERIOD: Record<string, string> = { vuorokausi: 'daily', viikko: 'weekly', kuukausi: 'monthly' };

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+) peruttua nostoa 30 päivässä$/, (n) => `${n} cancelled withdrawals in 30 days`],
  [/^Panoksen on oltava (.+)–(.+)$/, (a, b) => `The stake must be between ${a} and ${b}`],
  [/^Pelaaminen on sallittu vain (\d+) vuotta täyttäneille\.$/, (a) => `You must be at least ${a} years old to play.`],
  [/^Olet sulkenut tilisi pelaamiselta (.+) asti\.$/, (d) => `You have excluded yourself from gambling until ${fiDate(d)}.`],
  [/^Pelitauko on voimassa (.+) asti\.$/, (d) => `Your break is active until ${fiDate(d)}.`],
  [/^Asettamasi pelisession aikaraja \((\d+) min\) on täynnä\./, (m) => `Your session time limit (${m} min) has been reached. Sign out and take a break.`],
  [/^Panos ylittäisi asettamasi tappiorajan \((.+)\)\.$/, (p) => `This stake would exceed your ${PERIOD[p] ?? p} loss limit.`],
  [/^Talletus ylittäisi asettamasi talletusrajan \((.+)\)\.$/, (p) => `This deposit would exceed your ${PERIOD[p] ?? p} deposit limit.`],
];

/** Kääntää palvelimen suomenkielisen virheilmoituksen, kun käyttöliittymä on englanniksi. */
export function translateError(msg: string): string {
  if (current === 'fi' || !msg) return msg;
  if (EXACT[msg]) return EXACT[msg];
  for (const [re, fn] of PATTERNS) {
    const m = msg.match(re);
    if (m) return fn(...m.slice(1));
  }
  return msg;
}
