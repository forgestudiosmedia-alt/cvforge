import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { type DB, now, tx } from '../db.js';
import { config, currency } from '../config.js';
import { AppError, bad, forbidden } from '../errors.js';
import { ageOn, audit, createSession, currentUser, hashPassword, isStaff, permissionsOf, requireUser, verifyPassword, COOKIE } from '../auth.js';
import { verifyTotp } from '../totp.js';
import { balanceOf, post } from '../ledger.js';
import { activeSeed, publicSeedInfo, rotateSeed } from '../fair.js';
import { exclusionStatus, getRg } from '../rg.js';
import { GAMES } from '../../shared/games.js';
import { exclusionRegistry } from '../providers.js';
import { sha256 } from '../fair.js';

const Register = z.object({
  email: z.string().trim().toLowerCase().email('Tarkista sähköpostiosoite').max(200),
  password: z.string().min(10, 'Salasanassa on oltava vähintään 10 merkkiä').max(200),
  displayName: z.string().trim().min(2, 'Nimimerkki on liian lyhyt').max(24, 'Nimimerkki on liian pitkä'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Syötä syntymäaika'),
  country: z.string().length(2),
  acceptTerms: z.literal(true, { message: 'Hyväksy käyttöehdot jatkaaksesi' }),
  marketingConsent: z.boolean().optional(),
});

/** Tarkistaa keskitetyn pelikieltorekisterin. Rekisterin puuttuessa oikean rahan tilassa pelaaminen estetään. */
async function assertNotInRegistry(u: { id: number; email: string; dateOfBirth: string; country: string }) {
  const reg = exclusionRegistry();
  if (!reg) {
    if (config.moneyMode === 'real') throw new AppError(503, 'NO_REGISTRY', 'Pelikieltorekisteriin ei saada yhteyttä. Yritä myöhemmin.');
    return;
  }
  if (await reg.isExcluded({ ...u, userId: u.id })) throw forbidden('REGISTRY_EXCLUDED', 'Olet keskitetyssä pelikieltorekisterissä, joten et voi pelata.');
}

const Login = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200), totp: z.string().trim().max(10).optional() });

/** Salasanaa vaativat tilitoiminnot: tiukka raja estää salasanan arvaamisen kaapatulla istunnolla. */
const sensitive = { config: { rateLimit: { max: 5, timeWindow: '15 minutes' } } };

export function publicUser(db: DB, u: { id: number; email: string; display_name: string; role: string; kyc_status: string; country: string; created_at: number; session_created_at: number; marketing_consent?: number }) {
  const rg = getRg(db, u.id);
  return {
    id: u.id, email: u.email, displayName: u.display_name, role: u.role, kycStatus: u.kyc_status, country: u.country,
    createdAt: u.created_at, sessionStartedAt: u.session_created_at,
    permissions: permissionsOf(u.role),
    balance: balanceOf(db, u.id, currency), currency,
    realityCheckMinutes: rg.limits.realityCheckMinutes ?? null,
    sessionMinutes: rg.limits.sessionMinutes ?? null,
    marketingConsent: !!u.marketing_consent,
    hasDepositLimits: !!(rg.limits.depositDay || rg.limits.depositWeek || rg.limits.depositMonth),
  };
}

export function authRoutes(app: FastifyInstance, db: DB) {
  app.get('/meta', async () => ({
    operatorName: config.operatorName,
    moneyMode: config.moneyMode,
    currency,
    license: config.license,
    minAge: config.minAge,
    playStartingBalance: config.moneyMode === 'play' ? config.playStartingBalance : 0,
    limits: config.limits,
    supervisor: config.supervisor,
    company: config.company,
    termsVersion: config.termsVersion,
    compliance: { requireKycToPlay: config.compliance.requireKycToPlay, requireDepositLimits: config.compliance.requireDepositLimits },
    games: GAMES,
  }));

  app.post('/auth/register', { config: { rateLimit: { max: 10, timeWindow: '1 hour' } } }, async (req, reply) => {
    const b = Register.parse(req.body);
    if (ageOn(b.dateOfBirth) < config.minAge) throw forbidden('UNDERAGE', `Pelaaminen on sallittu vain ${config.minAge} vuotta täyttäneille.`);
    if (ageOn(b.dateOfBirth) > 120) throw bad('BAD_DOB', 'Tarkista syntymäaika');
    const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(b.email);
    if (exists) throw new AppError(409, 'EMAIL_TAKEN', 'Sähköpostilla on jo tili. Kirjaudu sisään.');
    await assertNotInRegistry({ id: 0, email: b.email, dateOfBirth: b.dateOfBirth, country: b.country });
    const hash = await hashPassword(b.password);
    const userId = tx(db, () => {
      // Rekisteröityminen luo aina pelaajatilin. Henkilökunnan roolit annetaan vain palvelimella: npm run staff.
      const r = db.prepare(
        'INSERT INTO users (email, password_hash, display_name, role, date_of_birth, country, created_at, marketing_consent, terms_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(b.email, hash, b.displayName, 'player', b.dateOfBirth, b.country.toUpperCase(), now(), b.marketingConsent ? 1 : 0, config.termsVersion);
      const id = Number(r.lastInsertRowid);
      getRg(db, id);
      activeSeed(db, id);
      if (config.moneyMode === 'play') {
        post(db, { userId: id, currency, type: 'PLAY_REFILL', amount: config.playStartingBalance, idempotencyKey: `welcome:${id}` });
      }
      audit(db, 'user.register', { userId: id, ip: req.ip });
      return id;
    });
    createSession(db, reply, userId, req.ip);
    return { ok: true };
  });

  app.post('/auth/login', { config: { rateLimit: { max: 20, timeWindow: '15 minutes' } } }, async (req, reply) => {
    const b = Login.parse(req.body);
    const u = db.prepare('SELECT id, email, password_hash, status, date_of_birth, country, role, totp_secret, totp_last_counter FROM users WHERE email = ?').get(b.email) as
      | { id: number; email: string; password_hash: string; status: string; date_of_birth: string; country: string; role: string; totp_secret: string | null; totp_last_counter: number | null } | undefined;
    // Vertaillaan aina, jotta vastausaika ei paljasta tilin olemassaoloa.
    const ok = await verifyPassword(b.password, u?.password_hash ?? 'scrypt$00$00'.padEnd(140, '0')).catch(() => false);
    if (!u || !ok) {
      audit(db, 'user.login_failed', { userId: u?.id, ip: req.ip });
      throw new AppError(401, 'BAD_CREDENTIALS', 'Sähköposti tai salasana on väärin');
    }
    // Henkilökunta tunnistautuu aina kahdella tekijällä. Koodia pyydetään vasta, kun salasana on oikein.
    let mfa = false;
    if (isStaff(u.role) && u.totp_secret) {
      if (!b.totp) throw new AppError(401, 'TOTP_REQUIRED', 'Syötä todennussovelluksen koodi');
      const counter = verifyTotp(u.totp_secret, b.totp);
      if (counter === null || counter <= (u.totp_last_counter ?? -1)) {
        audit(db, 'staff.totp_failed', { userId: u.id, ip: req.ip });
        throw new AppError(401, 'BAD_TOTP', 'Koodi on väärin tai vanhentunut');
      }
      db.prepare('UPDATE users SET totp_last_counter = ? WHERE id = ?').run(counter, u.id);
      mfa = true;
    }
    if (u.status === 'blocked') throw forbidden('BLOCKED', 'Tili on suljettu. Ota yhteyttä asiakaspalveluun.');
    if (u.status === 'closed') throw forbidden('CLOSED', 'Tili on suljettu pyynnöstäsi.');
    await assertNotInRegistry({ id: u.id, email: u.email, dateOfBirth: u.date_of_birth, country: u.country });
    const ex = exclusionStatus(db, u.id);
    if (ex.blocked) throw forbidden('EXCLUDED', ex.message!);
    createSession(db, reply, u.id, req.ip, { staff: isStaff(u.role), mfa });
    audit(db, mfa ? 'staff.login' : 'user.login', { userId: u.id, ip: req.ip });
    return { ok: true };
  });

  app.post('/auth/logout', async (req, reply) => {
    const token = req.cookies[COOKIE];
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/me', async (req) => {
    const u = currentUser(db, req);
    return { user: u ? publicUser(db, u) : null };
  });

  app.post('/me/password', sensitive, async (req) => {
    const u = requireUser(db, req);
    const b = z.object({ current: z.string(), next: z.string().min(10, 'Uudessa salasanassa on oltava vähintään 10 merkkiä').max(200) }).parse(req.body);
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(u.id) as { password_hash: string };
    if (!(await verifyPassword(b.current, row.password_hash))) throw bad('BAD_PASSWORD', 'Nykyinen salasana on väärin');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(b.next), u.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(u.id, u.token_hash);
    audit(db, 'user.password_changed', { userId: u.id, ip: req.ip });
    return { ok: true };
  });

  app.post('/me/marketing', async (req) => {
    const u = requireUser(db, req);
    const { consent } = z.object({ consent: z.boolean() }).parse(req.body);
    db.prepare('UPDATE users SET marketing_consent = ? WHERE id = ?').run(consent ? 1 : 0, u.id);
    audit(db, 'user.marketing_consent', { userId: u.id, details: { consent }, ip: req.ip });
    return { ok: true };
  });

  /** GDPR art. 15 ja 20: pelaaja saa kaikki itseään koskevat tiedot koneluettavassa muodossa. */
  app.get('/me/export', async (req, reply) => {
    const u = requireUser(db, req);
    const q = (sql: string) => db.prepare(sql).all(u.id);
    const data = {
      exportedAt: new Date().toISOString(),
      operator: config.operatorName,
      profile: db.prepare('SELECT id, email, display_name, role, status, kyc_status, date_of_birth, country, created_at, marketing_consent, terms_version FROM users WHERE id = ?').get(u.id),
      wallets: q('SELECT currency, balance FROM wallets WHERE user_id = ?'),
      transactions: q('SELECT id, type, amount, balance_after, ref_type, ref_id, created_at FROM transactions WHERE user_id = ? ORDER BY id'),
      gameRounds: q('SELECT id, game, currency, stake, payout, status, nonce, params, outcome, created_at FROM game_rounds WHERE user_id = ? ORDER BY id'),
      payments: q('SELECT id, provider, direction, amount, currency, status, created_at FROM payments WHERE user_id = ? ORDER BY id'),
      responsibleGaming: getRg(db, u.id),
      sessions: q('SELECT created_at, expires_at, ip FROM sessions WHERE user_id = ?'),
      auditLog: q('SELECT action, details, ip, created_at FROM audit_log WHERE user_id = ? ORDER BY id'),
    };
    audit(db, 'user.data_export', { userId: u.id, ip: req.ip });
    reply.header('content-disposition', `attachment; filename="tietoni-${u.id}.json"`);
    return data;
  });

  /** Tilin sulkeminen. Kirjanpito- ja rahanpesulain vuoksi tapahtumatiedot säilytetään säilytysajan loppuun. */
  app.post('/me/close', sensitive, async (req, reply) => {
    const u = requireUser(db, req);
    const b = z.object({ password: z.string(), confirm: z.literal(true, { message: 'Vahvista sulkeminen' }) }).parse(req.body);
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(u.id) as { password_hash: string };
    if (!(await verifyPassword(b.password, row.password_hash))) throw bad('BAD_PASSWORD', 'Salasana on väärin');
    if (config.moneyMode === 'real' && balanceOf(db, u.id, currency) > 0) throw bad('HAS_BALANCE', 'Nosta saldosi ennen tilin sulkemista.');
    db.prepare("UPDATE users SET status = 'closed', closed_at = ?, marketing_consent = 0 WHERE id = ?").run(now(), u.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
    audit(db, 'user.closed', { userId: u.id, ip: req.ip });
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/fair', async (req) => publicSeedInfo(db, requireUser(db, req).id));

  app.post('/fair/rotate', { config: { rateLimit: { max: 30, timeWindow: '10 minutes' } } }, async (req) => {
    const u = requireUser(db, req);
    const b = z.object({ clientSeed: z.string().trim().min(1, 'Anna asiakassiemen').max(64) }).parse(req.body);
    return rotateSeed(db, u.id, b.clientSeed);
  });

}
