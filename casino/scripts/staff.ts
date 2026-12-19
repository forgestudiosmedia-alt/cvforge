/**
 * Henkilökunnan hallinta palvelimen komentoriviltä.
 *   npm run staff -- list
 *   npm run staff -- grant <email> <support|compliance|finance|admin>
 *   npm run staff -- reset-mfa <email>
 *   npm run staff -- revoke <email>
 * Tuotannossa: fly ssh console -C "node dist/scripts/staff.js grant ..." tai docker compose exec app ...
 * Tulostettu TOTP-salaisuus näytetään vain kerran: lisää se todennussovellukseen heti äläkä tallenna sitä muualle.
 */
import { openDb } from '../server/db.js';
import { config } from '../server/config.js';
import { grantStaff, listStaff, resetStaffMfa, revokeStaff } from '../server/staff.js';
import type { StaffRole } from '../server/auth.js';

const [cmd, email, role] = process.argv.slice(2);
const db = openDb(config.dbPath);
try {
  if (cmd === 'list') {
    for (const s of listStaff(db)) console.log(`${s.role.padEnd(11)} ${s.email}${s.mfa ? '' : '  (MFA puuttuu: aja reset-mfa)'}`);
  } else if ((cmd === 'grant' && email && role) || (cmd === 'reset-mfa' && email)) {
    const r = cmd === 'grant' ? grantStaff(db, email, role as StaffRole) : resetStaffMfa(db, email);
    console.log(`Valmis. Lisää tämä todennussovellukseen (näytetään vain kerran):\n  Salaisuus: ${r.secret}\n  URI: ${r.uri}`);
  } else if (cmd === 'revoke' && email) {
    revokeStaff(db, email);
    console.log('Oikeudet poistettu ja istunnot suljettu.');
  } else {
    console.log('Käyttö: staff list | grant <email> <support|compliance|finance|admin> | reset-mfa <email> | revoke <email>');
    process.exitCode = 1;
  }
} catch (e) {
  console.error(String((e as Error).message));
  process.exitCode = 1;
}
