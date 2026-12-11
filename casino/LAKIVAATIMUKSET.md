# Lakivaatimukset ja niiden toteutus

Tämä on tekninen tarkistuslista, ei oikeudellinen neuvo. Vaatimukset perustuvat Suomen
uuteen rahapelilakiin (hyväksytty 16.12.2025, luvanvarainen toiminta alkaa 1.7.2027),
rahanpesulakiin, kirjanpitolakiin ja EU:n tietosuoja-asetukseen (GDPR). Pelialaan
erikoistunut juristi tarkistaa listan ja Lupa- ja valvontaviraston ohjeet ennen lupahakemusta.
Jos lisenssi haetaan toisesta maasta, vaatimukset tarkistetaan sen maan mukaan.

Merkinnät: ✅ toteutettu koodissa · 🔌 liitäntä valmis, vaatii sopimuksen palveluntarjoajan kanssa · 🏢 toimijan omaa toimintaa (ei koodia)

## 1. Rahapelilaki: pelaajansuoja

| Vaatimus | Tila | Toteutus |
|---|---|---|
| Ikäraja 18 vuotta | ✅ | Syntymäajan tarkistus rekisteröitymisessä (`routes/auth.ts`) ja ikävahvistus KYC:ssä |
| Vahva tunnistautuminen ennen pelaamista | ✅ 🔌 | Oikean rahan tilassa panos, talletus ja nosto estetään ilman tunnistautumista (`rg.ts` `assertCanBet`, `routes/wallet.ts`). Pankkitunnistuksen liitäntä: `KycProvider` |
| Keskitetty pelikieltorekisteri | ✅ 🔌 | Tarkistus rekisteröitymisessä, kirjautumisessa ja talletuksessa. Ilman rekisteriyhteyttä oikean rahan tila estää pelaamisen. Liitäntä: `SelfExclusionRegistry` |
| Pelaaja voi sulkea itseltään yksittäisiä pelejä | ✅ | Pelaajan rajat -sivu, `POST /api/rg/excluded-games` |
| Siirtorajat (talletusrajat) | ✅ | Päivä-, viikko- ja kuukausirajat. Raja on asetettava ennen ensimmäistä talletusta (`REQUIRE_DEPOSIT_LIMITS`) |
| Tappio- ja aikarajat | ✅ | Tappiorajat 24 h / 7 pv / 30 pv ja pelisession enimmäiskesto |
| Rajojen löysennys viiveellä | ✅ | Tiukennus tulee voimaan heti, löysennys 24 tunnin kuluttua |
| Pelitauko ja itsensä sulkeminen | ✅ | Tauot 24 h – 30 pv. Sulkeminen 6 kk / 1 v / 5 v / pysyvä, eikä sitä voi perua ennen määräajan päättymistä. Pikatauko käyttäjävalikossa |
| Muistutus peliajasta | ✅ | Ponnahdusikkuna valitun ajan välein: peliaika, kierrokset ja tulos. Sessiokello näkyy yläpalkissa |
| Avoimuus: pelaaja näkee varansa ja tapahtumansa | ✅ | Lompakko: saldo, kaikki tapahtumat, maksut ja yhteenveto (24 h / 30 pv / 12 kk). Pelihistoria |
| Pelaamisen seuranta ja haittoihin puuttuminen | ✅ 🏢 | `risk.ts`: suuret tappiot, talletusten kasvu, tiheät talletukset, perutut nostot, toistuvat rajojen nostot, yöpelaaminen ja intensiivinen pelaaminen. Ylläpidon riskiseurannassa toimenpidemerkinnät. Toimijan on määriteltävä toimintamallit ja kynnysarvot |
| Pelisäännöt ja palautusprosentit näkyvillä | ✅ | Pelisivut ja Pelisäännöt-sivu |
| Luvan tiedot ja valvova viranomainen näkyvillä | ✅ | Alatunniste ja käyttöehdot (`LICENSE_NUMBER`, `SUPERVISOR_NAME`) |
| 18+-merkintä ja tieto avun saamisesta | ✅ | Alatunniste kaikilla sivuilla: Peluuri ja Peliklinikka |
| Ei kryptovaluuttoja | ✅ | Ei tuettu |
| Satunnaislukugeneraattorin ja pelien sertifiointi | 🏢 | Akkreditoitu testauslaboratorio. RNG on dokumentoitu (`shared/fair.ts`) ja pelien matematiikka tarkistettavissa (`npm run rtp`) |
| Markkinointisäännöt | ✅ 🏢 | Markkinointi vain erillisellä suostumuksella (oletuksena pois, peruttavissa). Markkinointiaineistoissa oltava ikäraja, haittojen hallinnan työkalut sekä luvan ja valvojan tiedot. Bonuksia ei ole toteutettu |
| Raportointi valvojalle ja rahapeliveron perusteet | ✅ 🏢 | Ylläpidossa pelikate (GGR) pelikohtaisesti. Viralliset raportit tehdään valvojan määrittämässä muodossa |

## 2. Rahanpesulaki (AML/CTF)

| Vaatimus | Tila | Toteutus |
|---|---|---|
| Asiakkaan tunteminen (KYC) | ✅ 🔌 | Talletus ja nosto vain tunnistetulle. Henkilöllisyys tarkistetaan KYC-palvelulla |
| Poliittisesti vaikutusvaltaiset henkilöt (PEP) ja pakoteseulonta | 🔌 | Tehdään KYC-palvelun kautta (useimmat palveluntarjoajat tekevät sen samassa yhteydessä) |
| Tehostettu tuntemisvelvollisuus (EDD) | ✅ | Riskiseuranta merkitsee pelaajan, kun 30 päivän talletukset ylittävät `AML_EDD_THRESHOLD`-rajan. Selvitys kirjataan toimenpidemerkinnäksi |
| Epätavallisten liiketoimien tunnistaminen | ✅ | Talletus ja nosto ilman vastaavaa pelaamista nostetaan riskilistalle |
| Ilmoitus rahanpesun selvittelykeskukselle | 🏢 | Toimijan prosessi. Järjestelmä tuottaa havainnot ja lokit |
| Suljettu kierto (nosto samalle maksuvälineelle) | 🔌 🏢 | Maksupalvelun ominaisuus. Ehdot kertovat periaatteen |
| Nostojen käsittely | ✅ | Nostopyynnöt hyväksytään ylläpidossa ja kirjautuvat lokiin |
| Tietojen säilytys 5 vuotta | ✅ | Tilin sulkeminen ei poista tapahtumia tai lokeja |
| Riskiarvio, toimintaohjeet ja nimetty vastuuhenkilö | 🏢 | Pakollisia lupahakemuksessa |

## 3. Tietosuoja (GDPR)

| Vaatimus | Tila | Toteutus |
|---|---|---|
| Tietosuojaseloste | ✅ 🏢 | Pohja: `/info/privacy`. Juristi täydentää |
| Oikeus saada tiedot ja siirtää ne (art. 15 ja 20) | ✅ | "Lataa tietoni" → JSON (`GET /api/me/export`) |
| Suostumuksen peruminen | ✅ | Markkinointilupa tilin asetuksissa |
| Tilin sulkeminen | ✅ | `POST /api/me/close`. Lakisääteisesti säilytettävät tiedot pysyvät |
| Evästeet | ✅ | Vain yksi välttämätön kirjautumiseväste (httpOnly, SameSite). Ei seurantaa, joten suostumusbanneria ei tarvita |
| Tietoturva | ✅ 🏢 | Salasanat scrypt-tiivisteinä, istuntotunnisteet tiivisteinä, CSRF-suoja, tiukka CSP, kutsumäärien rajoitus, syötteiden validointi ja tapahtumaloki. Tuotannossa HTTPS, varmuuskopiot ja tietoturvatestaus |
| Henkilötietojen käsittelysopimukset | 🏢 | Jokaisen palveluntarjoajan kanssa (maksut, KYC, hosting) |

## 4. Kuluttajansuoja ja kirjanpito

| Vaatimus | Tila | Toteutus |
|---|---|---|
| Käyttöehdot ja niiden versiointi | ✅ | Hyväksytty versio tallentuu käyttäjälle (`terms_version`) |
| Valitusmenettely | ✅ 🏢 | `/info/complaints`. Kuluttajariitalautakunta ja valvoja mainittu |
| Pelaajavarojen erillään pito | 🏢 | Erillinen pankkitili. Ylläpito näyttää pelaajavarojen kokonaismäärän |
| Kirjanpidon täsmäytys | ✅ | Jokainen saldo on laskettavissa tapahtumista. Täsmäytys ylläpidossa ja testeissä |

## 5. Ennen lupahakemusta (toimijan tehtävät)

- [ ] Suomalainen tai ETA-alueella toimiva yhtiö sekä omistajien ja johdon luotettavuusselvitykset
- [ ] Riittävä pääoma ja vakavaraisuuden osoittaminen
- [ ] Vastuullisen pelaamisen ohjelma ja seurannan toimintamalli (kynnysarvot `risk.ts`:ään)
- [ ] AML-riskiarvio, toimintaohjeet ja vastuuhenkilö
- [ ] Sopimukset: maksunvälittäjä, KYC/pankkitunnistus, pelikieltorekisteri, hosting (EU)
- [ ] Pelien ja RNG:n sertifiointi
- [ ] Ehtojen, tietosuojaselosteen ja valitusohjeen juridinen tarkistus
- [ ] Tietoturvatestaus ja jatkuvuussuunnitelma
- [ ] Asiakaspalvelu suomeksi (ja ruotsiksi tarvittaessa)
