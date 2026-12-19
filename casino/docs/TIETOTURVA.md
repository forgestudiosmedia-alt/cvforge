# Tietoturvasuunnitelma, uhkamalli ja häiriötilanteiden toimintaohje

Tila 12/2026: leikkirahademo, ei julkaistu palvelimelle. Kohdat, joissa lukee **[omistaja]**, ovat tilien asetuksia, joita koodilla ei voi tehdä. Ne ovat maksuttomia.

## 1. Suojattavat kohteet

| Kohde | Miksi tärkeä |
|---|---|
| Lähdekoodi ja repositorio | Yhtiön tärkein omaisuus. Jos joku pääsee muuttamaan koodia, se voi lisätä takaoven. |
| Omistajan tilit (GitHub, sähköposti, verkkotunnuksen rekisteröijä, pilvipalvelu) | Sähköpostin kautta voi palauttaa kaikkien muiden tilien salasanat. |
| Verkkotunnus ja DNS | Kaappaaja voi ohjata käyttäjät huijaussivulle. |
| Palvelin ja tietokanta | Pelaajatiedot, kirjanpito ja lokit. |
| Hallintapaneeli | Sen kautta voi muuttaa saldoja ja estää tilejä, ja oikean rahan tilassa myös hyväksyä nostoja. |
| Salaisuudet (API-avaimet, TOTP-salaisuudet) | Antavat pääsyn ulkoisiin palveluihin. |

## 2. Uhkamalli (STRIDE, tiivistetty)

| Uhka | Esimerkki | Nykyinen suojaus | Puute / seuraava askel |
|---|---|---|---|
| **Väärä identiteetti** (Spoofing) | Salasanan arvaus, istunnon kaappaus, hallintatunnuksen anastus | scrypt-tiivisteet, 10 merkin minimipituus, kirjautumisen pyyntöraja, httpOnly- ja SameSite-evästeet, Secure tuotannossa, henkilökunnalle pakollinen TOTP ja koodin uudelleenkäytön esto | Tilikohtainen lukitus, vuotaneiden salasanojen tarkistus, WebAuthn-avaimet henkilökunnalle |
| **Tietojen muokkaus** (Tampering) | Panoksen tai voiton muuttaminen pyynnössä, SQL-injektio | Kaikki laskenta on palvelimella. Syötteet validoidaan zodilla, SQL-kyselyt ovat parametroituja, ja kirjanpito on transaktioissa ja idempotentti. | Koodikatselmointi jokaiseen muutokseen (PR-käytäntö) |
| **Kiistäminen** (Repudiation) | Ylläpitäjä kiistää muuttaneensa saldoa | `audit_log` kirjaa kirjautumiset, henkilökunnan toimet, saldokorjaukset ja roolimuutokset | Loki kirjoituskertaiseen ulkoiseen säilöön |
| **Tietovuoto** (Information disclosure) | XSS, tietokannan vuoto, repositorion julkisuus | React suojaa tulosteet automaattisesti, CSP rajaa skriptit omaan lähteeseen, ja helmet asettaa turvaotsakkeet. Virheviestit eivät paljasta sisäisiä tietoja. | **Repo yksityiseksi [omistaja]**, salaus levossa, henkilötietojen minimointi |
| **Palvelunesto** (DoS) | Pyyntötulva | Yleinen pyyntöraja (600/min/IP) ja reittikohtaiset rajat, 64 kB rungon enimmäiskoko | CDN tai palvelunestosuojaus ennen julkista lanseerausta |
| **Oikeuksien korotus** (Elevation of privilege) | Pelaaja saa ylläpito-oikeudet | Roolit annetaan vain komentoriviltä, RBAC tarkistetaan palvelimella joka pyynnössä, ja CSRF-suojana toimii pakollinen otsake | Neljän silmän periaate saldokorjauksiin ja nostoihin (oikean rahan vaihe) |

## 3. Toteutetut tekniset suojaukset

- **Tunnistautuminen:** scrypt (satunnainen suola), istuntotunniste 256 bittiä ja tietokannassa vain sen SHA-256-tiiviste.
- **Henkilökunta:** TOTP (RFC 6238) on pakollinen. Istunto kestää 8 h ja katkeaa 30 min käyttämättömyyden jälkeen. Roolin poisto sulkee istunnot välittömästi.
- **RBAC:** roolit `support`, `compliance`, `finance` ja `admin`; oikeudet on lueteltu `server/auth.ts`:n `PERMISSIONS`-taulukossa.
- **Syötteet:** zod-skeemat kaikissa reiteissä ja parametroidut SQL-kyselyt.
- **CSRF:** muuttavat pyynnöt vaativat `x-requested-with: forge`-otsakkeen, ja evästeet ovat `SameSite=Lax`.
- **XSS:** Reactin automaattinen suojaus. CSP: `script-src 'self'`.
- **Pyyntörajat:** yleinen raja sekä tiukemmat rajat rekisteröitymiseen, kirjautumiseen, salasanatoimintoihin, peleihin ja maksuihin. IP luetaan välityspalvelimelta vain, jos `TRUST_PROXY` on asetettu.
- **Oikean rahan lukko:** `MONEY_MODE=real` ei toimi ilman tarkkaa lukituslausetta.
- **Varmuuskopiot:** SQLiten online-backup 6 tunnin välein, 28 kopiota. Palautus on testattu automaattisesti.
- **Riippuvuudet:** CI ajaa `npm audit`- ja lisenssitarkistuksen, ja Dependabot ehdottaa päivityksiä viikoittain.

## 4. Omistajan tilien suojaus [omistaja], kaikki maksuttomia

1. **GitHub:** ota käyttöön 2FA (mieluiten todennussovellus tai fyysinen avain, ei tekstiviesti) ja tallenna palautuskoodit paperille tai salasanojen hallintaan. Muuta repositorio yksityiseksi. Asetuksissa:
   - Branch protection `main`-haaralle: PR vaaditaan, CI:n on mentävä läpi, eikä force pushia sallita.
   - Secret scanning ja push protection päälle.
   - Private vulnerability reporting päälle.
   - Tarkista Settings → Applications, ja poista sovellukset ja käyttöoikeustunnukset (tokenit), joita et käytä.
2. **Sähköposti:** 2FA ja vahva yksilöllinen salasana. Tämä on tärkein tili, koska kaikki palautukset kulkevat sen kautta.
3. **Salasanojen hallinta:** käytä ilmaista salasanojen hallintaa (esim. Bitwarden). Jokaiselle palvelulle oma salasana.
4. **Verkkotunnus (kun hankitaan):** käytä rekisteröijää, jossa on 2FA ja siirtolukko (registrar lock), ja rekisteröi verkkotunnus yhtiön nimiin heti yhtiön perustamisen jälkeen.
5. **Palvelin (kun julkaistaan):**
   - SSH vain avaimilla, salasanakirjautuminen pois.
   - Palomuurissa vain portit 22, 80 ja 443.
   - Automaattiset tietoturvapäivitykset.
   - Salaisuudet palvelun salaisuushallintaan (`fly secrets`) tai `.env`-tiedostoon oikeuksilla 600. Ei koskaan Gitiin.

## 5. Salaisuuksien hallinta

- `.env` on `.gitignore`-tiedostossa. Repositoriossa on vain esimerkkitiedostot ilman arvoja.
- TOTP-salaisuus näytetään kerran komentorivillä. Sitä ei lähetetä verkossa eikä tallenneta lokiin.
- Tuotannossa: `fly secrets set` tai palvelimen `.env` (chmod 600). Avaimet kierrätetään, jos ne ovat voineet vuotaa ja aina henkilöstömuutoksissa.
- Jos salaisuus päätyy Gitiin, se on vuotanut, vaikka commit poistettaisiin: vaihda salaisuus heti.

## 6. Varmuuskopiot ja palautus

| Asia | Nyt | Tavoite ennen ensimmäisiä ulkopuolisia käyttäjiä |
|---|---|---|
| Tiheys | 6 h | 6 h + ennen jokaista julkaisua |
| Sijainti | Sama levy kuin tietokanta | Lisäksi salattu kopio toiseen palveluun tai paikkaan |
| Palautustesti | Automaattinen testi (`tests/backup.test.ts`) | Lisäksi kuukausittainen palautus tuotantokopiosta erilliseen ympäristöön, tulos kirjataan |
| Palautustavoite | – | RPO ≤ 6 h, RTO ≤ 4 h (demovaihe) |

## 7. Häiriötilanteiden toimintaohje (incident response)

**Esimerkkejä häiriöistä:** epäilty tunkeutuminen, vuotanut salasana tai avain, outo saldomuutos, palvelun kaatuminen, haavoittuvuusilmoitus.

1. **Havaitse ja kirjaa** (heti): kirjaa aika, havainto ja kuka havaitsi. Älä poista lokeja.
2. **Rajaa** (1 h sisällä):
   - Vaihda vuotaneet salasanat ja avaimet.
   - Sulje henkilökunnan istunnot ja poista epäillyn tunnuksen oikeudet (`npm run staff -- revoke`).
   - Ota tarvittaessa palvelu pois verkosta (`fly scale count 0` tai `docker compose stop`).
3. **Selvitä:** käy läpi `audit_log`, palvelimen lokit, GitHubin security log ja tuoreet commitit. Aja täsmäytys (`/api/admin/reconcile`).
4. **Palauta:** asenna puhdas versio Gitistä ja palauta tarvittaessa viimeisin ehjä varmuuskopio. Vaihda kaikki salaisuudet.
5. **Ilmoita:**
   - **Henkilötietojen tietoturvaloukkaus:** GDPR artikla 33 edellyttää ilmoitusta tietosuojavaltuutetulle 72 tunnin kuluessa havaitsemisesta, jos loukkaus todennäköisesti aiheuttaa riskin ihmisille. Korkean riskin tapauksissa myös asianomaisille ilmoitetaan (artikla 34).
   - **Oikean rahan vaiheessa:** lisäksi lupaviranomaiselle ja operaattorikumppanille sopimuksen ja lupaehtojen mukaan.
   - **Demovaiheessa:** testidataa käyttävä demo ei yleensä aiheuta ilmoitusvelvollisuutta, mutta arvioi tilanne aina.
6. **Opi:** kirjoita lyhyt jälkiraportti (mitä tapahtui, juurisyy, korjaukset) tiedostoon `docs/PAATOSLOKI.md` tai erilliseen raporttiin.

Yhteystiedot (täytetään): vastuuhenkilö, varahenkilö, juristi, hosting-palvelun tuki, operaattorikumppanin yhteyshenkilö.

## 8. Testaus

- Testaa vain omia järjestelmiä tai järjestelmiä, joihin on kirjallinen lupa.
- Automaattiset tietoturvatestit: `tests/security.test.ts` (roolit, MFA, CSRF, pyyntörajat, IP-väärennys, istuntojen vanheneminen).
- Ennen julkaisua oikeille käyttäjille: ulkopuolinen tietoturvatestaus (ks. tiekartta).
