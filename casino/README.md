# Forge Casino

Nettikasinoalusta, joka toimii nyt **leikkirahalla** ja on rakennettu valmiiksi **oikeaa rahaa** varten.
Oikean rahan tila otetaan käyttöön asetuksella, kun lisenssi, maksupalvelu, vahva tunnistautuminen
ja pelikieltorekisteri on kytketty.

- **Pelit:** Forge Gems -kolikkopeli (RTP 96,0 %), eurooppalainen ruletti (97,3 %), blackjack (~99,4 %) ja noppa (99 %)
- **Reiluus:** jokaisen tuloksen voi todentaa (HMAC-SHA256, palvelin- ja asiakassiemen sekä nonce)
- **Raha:** kirjanpito, jossa jokainen saldomuutos on oma rivinsä, saldo ei voi mennä negatiiviseksi ja toistuvat maksuviestit eivät kirjaudu kahdesti (idempotenssi). Ylläpidossa on täsmäytys.
- **Pelaajansuoja:** talletus-, tappio- ja aikarajat, pelikohtainen sulkeminen, pelitauot, tilin sulkeminen pelaamiselta, muistutukset peliajasta, sessiokello ja pikatauko
- **Ulkoasu:** pohjoismainen julistetyyli: paperinvalkoinen pohja, musteenmusta teksti ja kolme tasaista painoväriä (koboltti, aurinko, koralli), paksut ääriviivat ja geometriset muodot. Kolikkopelin symbolit ja etusivun kuvitus on piirretty itse SVG:nä. Fontti Familjen Grotesk on mukana tiedostona (`web/src/fonts`, SIL Open Font License), joten ulkoisia latauksia ei tarvita.
- **Aloitusbonus:** uusi leikkirahatili saa 100 FUN (`PLAY_STARTING_BALANCE=10000`).
- **Kielet:** englanti (oletus) ja suomi. Kielivalitsin on yläpalkissa, ja valinta muistetaan selaimessa. Tekstit ovat komponenteissa pareina `t('suomeksi', 'in English')` (`web/src/i18n.tsx`), ja palvelimen virheilmoitukset käännetään englanniksi samassa tiedostossa.
- **Ylläpito:** tunnusluvut, riskiseuranta (pelihaitat ja rahanpesu), pelaajahallinta, toimenpidemerkinnät, nostojen hyväksyntä ja tapahtumaloki

Lakivaatimukset ja niiden toteutus: **[LAKIVAATIMUKSET.md](./LAKIVAATIMUKSET.md)**.
Julkaisu nettiin (Fly.io tai oma palvelin): **[JULKAISU.md](./JULKAISU.md)**.

## Käynnistys

Vaatii Node.js:n version 22.13 tai uudemman (käyttää sisäänrakennettua SQLitea, joten erillistä tietokantapalvelinta ei tarvita).

```bash
cd casino
npm install
cp .env.example .env        # muokkaa tarvittaessa
npm run dev                 # kehitys: http://localhost:5173
```

Tuotanto:

```bash
npm run build
npm start                   # http://localhost:3000
```

Docker:

```bash
docker build -t forge-casino .
docker run -p 3000:3000 -v forge-data:/data forge-casino
```

Henkilökunnan tunnukset luodaan palvelimen komentoriviltä, ei rekisteröitymällä. Rekisteröidy ensin sivustolla tavallisena käyttäjänä ja anna sitten rooli komennolla `npm run staff -- grant sinä@esimerkki.fi admin`. Komento tulostaa TOTP-salaisuuden. Lisää se heti todennussovellukseen, sillä kirjautuminen hallintaan vaatii aina koodin. Roolit: `support`, `compliance`, `finance` ja `admin`; oikeudet on lueteltu tiedostossa `server/auth.ts` (`PERMISSIONS`).

## Dokumentaatio

- [docs/AUDITOINTI-2026-12.md](docs/AUDITOINTI-2026-12.md): tekninen auditointi, löydökset ja korjaukset
- [docs/TIETOTURVA.md](docs/TIETOTURVA.md): uhkamalli, suojaukset ja häiriötilanteiden toimintaohje
- [docs/TIEKARTTA-2027.md](docs/TIEKARTTA-2027.md): vaiheet ja hyväksymiskriteerit (sijoittajaesittely, oikea raha)
- [docs/OMISTAJUUS-JA-IP.md](docs/OMISTAJUUS-JA-IP.md): omistajuus- ja lisenssikartoitus
- [docs/PAATOSLOKI.md](docs/PAATOSLOKI.md): päätökset ja niiden perustelut

## Testit

```bash
npm test          # pelilogiikka, API, pelaajansuoja ja oikean rahan virta (sandbox)
npm run rtp       # kolikkopelin teoreettinen RTP + simulaatio
npm run typecheck
```

## Rakenne

```
shared/          Pelien matematiikka ja reiluusalgoritmi (sama koodi palvelimella ja selaimessa)
server/
  db.ts          SQLite-skeema ja migraatiot
  ledger.ts      Kirjanpito: saldot ja tapahtumat
  fair.ts        Siemenet ja satunnaisluvut
  games.ts       Pelikierrokset transaktioina
  blackjack.ts   Blackjack-moottori
  rg.ts          Vastuullinen pelaaminen (rajat, tauot, sulkemiset)
  risk.ts        Pelaamisen seuranta ja AML-havainnot
  providers.ts   Liitännät: maksut, KYC ja pelikieltorekisteri
  routes/        HTTP-rajapinta
web/             React-käyttöliittymä
tests/           Automaattitestit
```

## Oikean rahan käyttöönotto

1. Hanki lisenssi (Suomi: Lupa- ja valvontavirasto, toiminta alkaen 1.7.2027).
2. Tee sopimukset maksunvälittäjän, vahvan tunnistautumisen (KYC) ja pelikieltorekisterin kanssa. Toteuta niiden liitännät tiedostoon `server/providers.ts` valmiisiin rajapintoihin (`PaymentProvider`, `KycProvider`, `SelfExclusionRegistry`) ja merkitse ne `productionReady: true`.
3. Teetä pelien satunnaislukugeneraattorin ja matematiikan sertifiointi akkreditoidulla testauslaboratoriolla (esim. GLI tai BMM), tai korvaa omat pelit sertifioidulla pelitoimittajalla.
4. Aseta `.env`-tiedostoon:
   ```
   NODE_ENV=production
   MONEY_MODE=real
   LICENSE_JURISDICTION=FI
   LICENSE_NUMBER=...
   PAYMENT_PROVIDER=...
   KYC_PROVIDER=...
   SELF_EXCLUSION_REGISTRY=...
   ```
   Palvelin kieltäytyy käynnistymästä oikean rahan tilassa, jos jokin näistä puuttuu tai on testiversio.
5. Juristi tarkistaa käyttöehdot, tietosuojaselosteen ja valitusohjeen (`web/src/pages/InfoPage.tsx`).
6. Tee ennen julkaisua tietoturvatestaus (penetraatiotestaus).

Tuotannossa SQLiten voi vaihtaa PostgreSQL:ään, kun liikennettä on paljon. Kirjanpito on kirjoitettu niin, että tietokannan vaihto koskee vain tiedostoja `db.ts` ja `ledger.ts`.
