# Omistajuus ja immateriaalioikeudet: kartoitus (luonnos)

**Juristin tarkastettava.** Tämä on tekninen kartoitus, ei oikeudellinen lausunto.

## 1. Mitä projektissa on ja kenen se on

| Osa | Alkuperä | Oikeustilanne (arvio) | Toimenpide |
|---|---|---|---|
| Lähdekoodi (`server/`, `shared/`, `web/src/`, `scripts/`, `tests/`) | Kirjoitettu tässä projektissa tekoälyavusteisesti, perustajan ohjauksessa ja hyväksymänä | Tekijänoikeussuoja tekoälyn tuottamalle sisällölle on epävarma: suoja edellyttää ihmisen luovaa panosta. Palvelun käyttöehdot voivat antaa käyttäjälle oikeudet tuotokseen, mutta ne eivät takaa yksinoikeutta tai suojaa. | Juristin arvio. Perustajan omat suunnitteluratkaisut, valinnat ja muutokset dokumentoidaan. Liikesalaisuussuoja edellyttää, että koodi pidetään luottamuksellisena (repo yksityiseksi). |
| SVG-grafiikat (logo, pelisymbolit, etusivun kuvitus, pelikorttien kuvat) | Piirretty koodina tässä projektissa, ei kopioitu kuvapankeista | Kuten edellä | Sama kuin edellä |
| Fontti Familjen Grotesk | Kolmas osapuoli, SIL Open Font License 1.1 | Käyttö ja jakelu sallittu. Lisenssiteksti on toimitettava mukana (tehty: `licenses/`). Fonttia ei saa myydä erikseen. | Ei toimenpiteitä |
| npm-riippuvuudet (React, Fastify, zod ym.) | Kolmannet osapuolet | Sallivat lisenssit (`licenses/THIRD_PARTY_LICENSES.md`) | Pidä luettelo ajan tasalla (`npm run licenses`, CI tarkistaa) |
| Pelimekaniikat (kolikkopeli, ruletti, blackjack, noppa) | Yleisiä pelityyppejä | Pelisäännöt ja yleiset mekaniikat eivät yleensä ole suojattuja. Toisen pelin nimi, grafiikka, äänet ja tarkka ilme voivat olla. | Ei kopioida muiden pelien nimiä, grafiikkaa tai käyttöliittymiä (nykyinen toteutus on oma) |
| Nimi "Forge Casino" ja pelin nimi "Forge Gems" | Valittu tässä projektissa | **Tavaramerkkihakua ei ole tehty.** "Forge" on yleinen sana, ja samankaltaisia merkkejä voi olla. | Maksuton ennakkohaku (EUIPO TMview, PRH) ennen kuin nimeen investoidaan. Rekisteröinti maksaa, joten se vaatii luvan. |
| Verkkotunnus | Ei hankittu | – | Rekisteröidään yhtiön nimiin (maksullinen) |
| Dokumentaatio (`docs/`, README, JULKAISU, LAKIVAATIMUKSET) | Tässä projektissa | Kuten lähdekoodi | – |
| Erillinen CV-sovellus repositorion juuressa | Ei liity kasinoon | – | Erotetaan omaan repositorioonsa |

## 2. Suositeltu omistusrakenne

1. **Nyt:** oikeudet ovat perustajalla henkilökohtaisesti. Repositorio, tilit ja aineisto pidetään perustajan hallinnassa.
2. **Kun osakeyhtiö perustetaan:** perustaja siirtää IP:n kirjallisella siirtosopimuksella yhtiölle (apporttina tai kauppana; verovaikutukset tarkistettava). Yhtiö omistaa koodin, nimet, verkkotunnukset ja grafiikat. Perustaja omistaa yhtiön.
3. **Kumppanille ei siirretä omistusta.** Kumppani saa sopimuksessa rajatun, ei-yksinomaisen ja maantieteellisesti sekä ajallisesti rajatun käyttöoikeuden. Oikeus päättyy sopimuksen päättyessä. Kumppanin tekemät muutokset tuotteeseen: oikeudet sovitaan sopimuksessa, ja tavoite on, että ne kuuluvat yhtiölle tai yhtiö saa niihin pysyvän käyttöoikeuden.
4. **Ulkopuoliset tekijät** (freelancerit, mahdolliset työntekijät): kirjallinen sopimus, jolla oikeudet siirtyvät yhtiölle, ennen kuin työ alkaa.

## 3. Avoimet kysymykset juristille

- Miten tekoälyavusteisesti tuotettu koodi ja grafiikka suojataan parhaiten (tekijänoikeus, liikesalaisuus, sopimukset)?
- Mitkä käytettyjen tekoälypalvelujen ehdot koskevat tuotosten omistusta ja kaupallista käyttöä tämän projektin käyttämillä tileillä?
- IP:n siirto osakeyhtiölle: apportti vai kauppa, ja miten se arvostetaan ja verotetaan?
- Riittääkö julkisen repositorion historia jo heikentämään liikesalaisuussuojaa, ja mitä sille voi tehdä?
