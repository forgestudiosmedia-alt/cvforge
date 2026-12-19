// Luo licenses/THIRD_PARTY_LICENSES.md package-lock.jsonin tuotantoriippuvuuksista.
// Aja riippuvuuksien päivityksen jälkeen: npm run licenses
import { readFileSync, writeFileSync } from 'node:fs';
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const ALLOWED = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD|BlueOak-1\.0\.0)$/;
const rows = []; const flagged = [];
for (const [path, p] of Object.entries(lock.packages)) {
  if (!path || p.dev) continue;
  const name = path.replace(/^.*node_modules\//, '');
  const license = p.license ?? 'UNKNOWN';
  rows.push(`| ${name} | ${p.version} | ${license} |`);
  if (!ALLOWED.test(license)) flagged.push(`${name}@${p.version}: ${license}`);
}
rows.sort();
const out = `# Kolmansien osapuolten lisenssit (tuotanto)

Luotu automaattisesti tiedostosta package-lock.json komennolla \`npm run licenses\`. Älä muokkaa käsin.
Kehitystyökalut (Vite, TypeScript, Vitest ym.) eivät päädy julkaistuun sovellukseen, joten niitä ei ole listattu.

Fontti: Familjen Grotesk, SIL Open Font License 1.1, ks. [OFL-FamiljenGrotesk.txt](OFL-FamiljenGrotesk.txt).

Hyväksytyt lisenssit: MIT, ISC, BSD-2/3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0.
${flagged.length ? `\n**Tarkistettavat:**\n${flagged.map((f) => `- ${f}`).join('\n')}\n` : '\nKaikki tuotantoriippuvuudet käyttävät hyväksyttyä lisenssiä.\n'}
| Paketti | Versio | Lisenssi |
|---|---|---|
${rows.join('\n')}
`;
writeFileSync('licenses/THIRD_PARTY_LICENSES.md', out);
console.log(`${rows.length} pakettia, ${flagged.length} tarkistettavaa`);
if (flagged.length) process.exitCode = 1;
