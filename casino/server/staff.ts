import { type DB } from './db.js';
import { audit, destroySessions, isStaff, STAFF_ROLES, type StaffRole } from './auth.js';
import { newTotpSecret, otpauthUri } from './totp.js';

/**
 * Henkilökunnan roolien hallinta. Käytetään vain palvelimen komentoriviltä (npm run staff), ei verkosta:
 * näin hallintapaneelin oikeuksia ei voi saada rekisteröitymällä tai verkkopyynnöllä.
 */
function findUser(db: DB, email: string) {
  const u = db.prepare('SELECT id, email, role FROM users WHERE email = ?').get(email.trim().toLowerCase()) as { id: number; email: string; role: string } | undefined;
  if (!u) throw new Error(`Käyttäjää ${email} ei löydy. Rekisteröidy ensin sivustolla tavallisena käyttäjänä.`);
  return u;
}

export function grantStaff(db: DB, email: string, role: StaffRole) {
  if (!STAFF_ROLES.includes(role)) throw new Error(`Tuntematon rooli. Sallitut: ${STAFF_ROLES.join(', ')}`);
  const u = findUser(db, email);
  const secret = newTotpSecret();
  db.prepare('UPDATE users SET role = ?, totp_secret = ?, totp_last_counter = NULL WHERE id = ?').run(role, secret, u.id);
  destroySessions(db, u.id);
  audit(db, 'staff.granted', { userId: u.id, details: { role, previous: u.role } });
  return { secret, uri: otpauthUri(secret, u.email) };
}

export function resetStaffMfa(db: DB, email: string) {
  const u = findUser(db, email);
  if (!isStaff(u.role)) throw new Error('Käyttäjä ei ole henkilökuntaa.');
  const secret = newTotpSecret();
  db.prepare('UPDATE users SET totp_secret = ?, totp_last_counter = NULL WHERE id = ?').run(secret, u.id);
  destroySessions(db, u.id);
  audit(db, 'staff.mfa_reset', { userId: u.id });
  return { secret, uri: otpauthUri(secret, u.email) };
}

export function revokeStaff(db: DB, email: string) {
  const u = findUser(db, email);
  db.prepare("UPDATE users SET role = 'player', totp_secret = NULL, totp_last_counter = NULL WHERE id = ?").run(u.id);
  destroySessions(db, u.id);
  audit(db, 'staff.revoked', { userId: u.id, details: { previous: u.role } });
}

export function listStaff(db: DB) {
  return db.prepare("SELECT email, role, totp_secret IS NOT NULL AS mfa FROM users WHERE role != 'player' ORDER BY role, email").all() as { email: string; role: string; mfa: number }[];
}
