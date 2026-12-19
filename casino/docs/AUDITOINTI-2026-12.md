# Forge Casino – tekninen auditointi, joulukuu 2026

Tarkastuksen kohde: `casino/`-hakemisto haarassa `claude/cool-ritchie-jxskmz` (palvelin, käyttöliittymä, testit, julkaisutiedostot).
Tarkastaja: tekoälyavusteinen koodikatselmointi. Ulkopuolista tietoturvatestausta (pentest) ei ole tehty.
**Tämä raportti ei osoita tuotetta turvalliseksi.** Se kertoo, mitä tarkastettiin, mitä löytyi ja mitä korjattiin.

## 1. Mitä on oikeasti varmistettu

| Tarkistus | Tulos | Miten varmistettu |
|---|---|---|
| Tyyppitarkistus (palvelin ja käyttöliittymä) | Ei virheitä | `npm run typecheck` |
| Automaattiset testit | 25/25 läpi (6 tiedostoa) | `npm test`: pelilogiikka, API, pelaajansuoja, oikean rahan sandbox-virta, oikean rahan lukko, MFA ja roolit, varmuuskopion palautus |
| Tuotantobuild ja selainversio | Onnistuvat | `npm run build`, `npm run build:demo` |
| Riippuvuuksien tunnetut haavoittuvuudet | 0 (tuotanto ja kehitys) | `npm audit`, 19.12.2026 |
| Tuotantoriippuvuuksien lisenssit | 87 pakettia, kaikki sallivia (MIT, ISC, BSD, Apache-2.0, BlueOak) | `npm run licenses` → `licenses/THIRD_PARTY_LICENSES.md` |
| Selaintesti, työpöytä | Rekisteröityminen, kaikki 4 peliä, lompakko, käyttäjävalikon sivut, infosivut, kielenvaihto: ei konsolivirheitä | Playwright, Chromium |
| Mobiili 390 px | Ei vaakavieritystä | Playwright |
| Henkilökunnan kirjautuminen | Koodikenttä tulee esiin, väärä koodi hylätään, oikealla koodilla hallintapaneeli aukeaa roolin oikeuksin | Playwright tuotantobuildia vastaan sekä `tests/security.test.ts` |
| TOTP-toteutus | Vastaa RFC 6238:n testivektoreita | `tests/security.test.ts` |
| Varmuuskopion palautus | Palautettu kopio läpäisee `integrity_check`-tarkistuksen, ja kirjanpito täsmää | `tests/backup.test.ts` |

**Ei ole varmistettu:** saavutettavuus työkaluilla (axe, ruudunlukija), suorituskyky (Lighthouse, kuormitus), selainyhteensopivuus Safarissa ja Firefoxissa, tuotantopalvelimen asetukset (palvelinta ei ole julkaistu) sekä pelien RTP-laskelmien riippumaton sertifiointi.

## 2. Arkkitehtuuri lyhyesti

- **Palvelin:** Node 22, Fastify 5, Noden sisäänrakennettu SQLite ja zod-validointi. Kirjanpito on kokonaislukusentteinä ja idempotentti, ja täsmäytys on automaattinen.
- **Pelit:** kolikkopeli, ruletti, blackjack ja noppa. Satunnaisuus on todistettavasti reilu (HMAC-SHA256, palvelin- ja asiakassiemen).
- **Pelaajansuoja:** tappio-, talletus-, aika- ja panosrajat, tauko ja itsensä sulkeminen. Rajojen nostoon liittyy 24 tunnin viive, ja tuotteessa on tietosisältömuistutus (reality check), GDPR-vienti ja tilin sulkeminen.
- **Käyttöliittymä:** React 19, Vite 8 ja kaksikielisyys (en/fi). Selainversiossa (`VITE_DEMO=1`) kaikki tiedot ovat vain selaimen localStoragessa.
- **Oikean rahan tila:** maksu-, KYC- ja pelikieltorekisteriliittymät ovat valmiina rajapintoina (sandbox), mutta mihinkään oikeaan palveluun ei ole yhteyttä.

Arvio: rakenne on demolle selkeä ja testattava. SQLite ja yksi palvelin sopivat demoon. Oikean rahan toiminnassa pelialusta tulisi joka tapauksessa lisensoidulta operaattorilta tai B2B-toimittajalta (ks. tiekartta).

## 3. Löydökset ja korjaukset

Vakavuus: Kriittinen / Korkea / Keskitaso / Matala.

| # | Vakavuus | Löydös | Tila |
|---|---|---|---|
| F1 | **Kriittinen** | Kuka tahansa, joka rekisteröityi `ADMIN_EMAIL`-osoitteella, sai ylläpito-oikeudet. Sähköpostia ei vahvistettu. Jos osoite oli arvattavissa ja julkaisun ja ylläpitäjän rekisteröitymisen välillä oli viive, hyökkääjä olisi voinut ottaa koko hallintapaneelin haltuunsa. | **Korjattu.** Rekisteröityminen luo aina pelaajan. Roolit annetaan vain palvelimen komentoriviltä (`npm run staff`). Testi varmistaa tämän. |
| F2 | Korkea | Hallintapaneelissa ei ollut kaksivaiheista tunnistautumista. | **Korjattu.** Henkilökunnalle on pakollinen TOTP: koodia pyydetään vasta oikean salasanan jälkeen, saman koodin uudelleenkäyttö on estetty, ja epäonnistumiset kirjataan lokiin. |
| F3 | Korkea | Henkilökunnalla oli vain yksi kaikkivoipa `admin`-rooli. | **Korjattu.** Roolit ovat `support`, `compliance`, `finance` ja `admin`, ja niillä on vähimmät oikeudet (`server/auth.ts`, `PERMISSIONS`). Käyttöliittymä piilottaa toiminnot, joihin roolilla ei ole oikeutta, ja palvelin tarkistaa oikeuden jokaisessa pyynnössä. |
| F4 | Keskitaso | `trustProxy: true`: asiakas pystyi väärentämään IP-osoitteensa `X-Forwarded-For`-otsakkeella ja kiertämään pyyntörajat. Lokiin tallentui väärä IP. | **Korjattu.** Asetus `TRUST_PROXY` on oletuksena 0. Fly.io- ja Caddy-julkaisussa se on 1. |
| F5 | Keskitaso | Henkilökunnan istunto kesti 7 päivää eikä vanhentunut käyttämättömänä. | **Korjattu.** Istunnon kokonaiskesto on 8 tuntia, ja se katkeaa 30 minuutin käyttämättömyyden jälkeen. Roolin poisto sulkee istunnot heti. |
| F6 | Keskitaso | Salasanaa vaativilla toiminnoilla (salasanan vaihto, tilin sulkeminen) oli vain yleinen pyyntöraja. Kaapatulla istunnolla olisi voinut arvata salasanaa. | **Korjattu.** Raja on 5 yritystä 15 minuutissa. |
| F7 | Keskitaso | Oikean rahan tilan sai päälle pelkillä ympäristömuuttujilla. | **Korjattu.** Tila vaatii lisäksi tarkan lukituslauseen (`REAL_MONEY_UNLOCK`). Ilman sitä palvelin pysyy leikkirahassa eikä käynnisty real-asetuksilla. Testi varmistaa tämän. |
| F8 | Matala | Virheellinen salasanatiiviste kaatoi tarkistuksen poikkeukseen. | **Korjattu.** |
| F9 | **Korkea** | **GitHub-repositorio on julkinen** eikä sille ollut lisenssiä. Lähdekoodi, julkaisuohjeet ja liiketoimintasuunnitelmat näkyvät kaikille. Commit-tiedoissa näkyy sähköpostiosoite. | **Avoin, vaatii omistajan päätöksen.** Suositus: muuta repositorio yksityiseksi (GitHubin ilmainen tili riittää). Huom: jo kopioitua koodia ei saa takaisin. Lisätty omistusoikeudellinen `LICENSE`. Sijoittaja- ja sopimusmateriaaleja ei pidä tallentaa julkiseen repositorioon. |
| F10 | Keskitaso | Kolmansien osapuolten lisenssitiedot ja fontin OFL-lisenssi puuttuivat. Fonttilisenssi edellyttää, että lisenssiteksti toimitetaan fontin mukana. | **Korjattu.** `licenses/` sisältää lisenssiluettelon ja OFL-tekstin, ja luettelo päivittyy komennolla `npm run licenses`. |
| F11 | Keskitaso | Varmuuskopiot tallentuvat samalle levylle kuin tietokanta. Jos levy hajoaa, katoavat molemmat. | Avoin. Tarvitaan salattu kopio toiseen paikkaan ja säännöllinen palautustesti tuotannossa (ks. TIETOTURVA.md). Palautuksen toimivuus on nyt testattu automaattisesti. |
| F12 | Keskitaso | TOTP-salaisuudet ja henkilötiedot ovat SQLitessa salaamattomina. | Avoin. Suunnitelma: sovellustason salaus TOTP-salaisuudelle ja levysalaus palvelimelle. |
| F13 | Matala | CSP sallii inline-tyylit (`style-src 'unsafe-inline'`) komponenttien tyylimääritysten vuoksi. | Avoin. Riski on pieni, koska skriptit on rajattu omaan lähteeseen. |
| F14 | Matala | Rekisteröityminen kertoo, onko sähköposti jo käytössä. Tämä mahdollistaa tilien kartoittamisen. | Avoin. Demossa hyväksyttävä. Oikean rahan versiossa tarvitaan sähköpostivahvistus ja yleinen vastausviesti. |
| F15 | Matala | Sähköpostin vahvistus ja salasanan palautus puuttuvat, koska ne vaativat sähköpostipalvelun. | Avoin. Tulee lisensoidun operaattorin alustalta tai myöhemmin omana toteutuksena. |
| F16 | Matala | Leikkirahatilassa tallennetaan syntymäaika ja IP-osoitteet. Ne ovat demossa tarpeettoman tarkkoja henkilötietoja. | Avoin. Suunnitelma: leikkirahatilassa tallennetaan vain "18+ vahvistettu" ja syntymävuosi, ja IP-osoitteille asetetaan säilytysaika. Selainversio ei lähetä tietoja mihinkään. |
| F17 | Matala | Pyyntörajat ovat IP-kohtaisia. Hajautettua salasanan arvailua yhtä tiliä vastaan ei rajoiteta tilikohtaisesti. | Avoin. |
| F18 | Matala | Selainversiossa ei ole hallintapaneelia, joten sijoittajaesittelyssä sitä ei voi näyttää. | Avoin. Suunnitelma: esittelytila, jossa hallintapaneeli näytetään testidatalla. |
| F19 | Tieto | Riippuvuudet päivitettiin uusimpiin patch-versioihin (`npm update`). Pääversiot ovat ajan tasalla. | Tehty. |
| F20 | Tieto | Repositoriossa on myös erillinen CV-sovellus (`index.html`, juuren `README.md`), joka ei liity kasinoon. | Suositus: kasinolle oma yksityinen repositorio. |

## 4. Lisätyt tarkistukset ja prosessit

- `.github/workflows/casino-ci.yml`: jokainen push ajaa tyyppitarkistuksen, testit, molemmat buildit, haavoittuvuustarkistuksen ja lisenssitarkistuksen. GitHub Actions on julkisissa repositorioissa maksuton, ja yksityisissäkin sen ilmaiskiintiö riittää tähän.
- `.github/dependabot.yml`: viikoittaiset riippuvuuspäivitykset. Ne tulevat voimaan vasta, kun tiedosto on oletushaarassa.
- `SECURITY.md`: ohje haavoittuvuuksista ilmoittamiseen.

## 5. Asiat, jotka vaativat ammattilaisen

- Ulkopuolinen tietoturvatestaus ennen kuin oikeita käyttäjiä on. Viimeistään ennen oikeaa rahaa se on käytännössä pakollinen ja yleensä myös lupaehto.
- Pelien RNG- ja RTP-sertifiointi akkreditoidussa testilaboratoriossa ennen oikean rahan käyttöä.
- Omistusoikeuksien, lisenssiehtojen ja tekoälyllä tuotetun aineiston oikeudellinen arvio (juristi).
- Tietosuojaseloste ja käsittelyn perusteet (tietosuojajuristi) ennen kuin palveluun tallennetaan oikeiden ihmisten tietoja.
