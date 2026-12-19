# Tiekartta 2027 ja hyväksymiskriteerit

Periaate: turvallisuus, laillisuus ja todellinen toimivuus menevät ulkonäön ja nopean julkaisun edelle. Mikään vaihe ei sisällä rahan käyttöä, sopimuksia tai julkaisua ilman perustajan erillistä lupaa.

## Vaiheet

### Vaihe 0 – Perusta kuntoon (joulukuu 2026–tammikuu 2027) · 0 €
- [x] Tekninen auditointi ja kriittisten löydösten korjaus (ks. AUDITOINTI-2026-12.md)
- [x] MFA, RBAC, istuntojen aikakatkaisut, oikean rahan lukko, varmuuskopion palautustesti
- [x] Lisenssiluettelo, fontin OFL-lisenssi, omistusoikeudellinen LICENSE, CI ja Dependabot
- [ ] **[omistaja]** Repositorio yksityiseksi tai kasinolle oma yksityinen repositorio; GitHub 2FA ja branch protection
- [ ] Omistajuus- ja IP-kartoitus (OMISTAJUUS-JA-IP.md)
- [ ] Päätös: tehdäänkö sijoittaja-aineisto ennen repositorion yksityistämistä (suositus: ei)

### Vaihe 1 – Sijoittajakelpoinen demo (helmi–huhtikuu 2027) · 0 €
- [ ] Hallintapaneelin esittelytila selainversioon testidatalla (henkilökunnan roolit näkyvissä)
- [ ] Saavutettavuustarkastus (axe, näppäimistö, ruudunlukija) ja korjaukset, tavoite WCAG 2.2 AA
- [ ] Suorituskykymittaus (Lighthouse mobiili ≥ 90) ja korjaukset
- [ ] Henkilötietojen minimointi leikkirahatilassa (F16) ja tietosuojaseloste demolle
- [ ] Selkeä erottelu toimivan demon ja tulevien ominaisuuksien välillä kaikessa materiaalissa
- [ ] Englanninkielinen sijoittaja- ja kumppaniaineisto (pitch deck, executive summary, kumppanuusehdotus, yhteydenottoluonnos, perustajaesittely, kilpailija-analyysi, liiketoimintamalli, rahoitus- ja riskisuunnitelma)

### Vaihe 2 – Selvitykset ja kumppanikartoitus (huhti–kesäkuu 2027) · 0 € omalla työllä
- [ ] Sääntelykartoitus kohdemarkkinoittain viranomaislähteistä (LAINSAADANTO.md)
- [ ] Veroriskikartoitus ja ennakkoratkaisun tarpeen arviointi (VEROTUS.md)
- [ ] Budjetti, kassavirta, stressitestit (RAHOITUS.md)
- [ ] Operaattori- ja B2B-toimittajakartoitus rekistereistä, due diligence -kysely (KUMPPANIT.md)
- [ ] Sopimusvaatimuslista juristin tarkastettavaksi (SOPIMUSVAATIMUKSET.md)
- [ ] Tavaramerkkihaku (EUIPO TMview ja PRH, maksuton haku) nimelle ennen kuin nimeen investoidaan

### Vaihe 3 – Yhtiö ja ensimmäiset keskustelut (kesä–syyskuu 2027) · vaatii luvan ja pientä rahoitusta
- [ ] Osakeyhtiön perustaminen ja IP:n siirtosopimus yhtiölle (juristin tarkastama)
- [ ] Juristin ja veroasiantuntijan konsultaatio
- [ ] Ensimmäiset yhteydenotot kumppaneihin vasta perustajan hyväksynnällä ja NDA:lla

### Vaihe 4 – Kumppanisopimus ja integraatio (Q4 2027 →) · kumppanin tai sijoittajan rahoittama
- [ ] Sopimus lisensoidun operaattorin kanssa (lisenssi on operaattorilla, perustaja säilyttää IP:n)
- [ ] Ulkopuolinen tietoturvatestaus, pelien sertifiointi, operaattorin alustaintegraatio

## Hyväksymiskriteerit

### A. Ennen kuin demo esitellään sijoittajille tai operaattoreille
1. Kaikki automaattiset testit, CI ja buildit menevät läpi. `npm audit` ei näytä korkeita tai kriittisiä haavoittuvuuksia.
2. Ei avoimia kriittisiä tai korkeita löydöksiä. Poikkeuksena F9, jos repositorio on yksityistetty.
3. Demossa näkyy kaikkialla DEMO-merkintä. Saldo on rahaksi vaihtamatonta, eikä talletuksia, nostoja tai palkintoja ole.
4. Kaikki materiaali erottaa toimivan demon ja tulevaisuuden suunnitelmat. Keksittyjä lukuja, kumppanuuksia tai lupia ei ole.
5. Saavutettavuus- ja suorituskykymittaukset on tehty ja tulokset kirjattu.
6. Omistusoikeus koodiin ja grafiikoihin on kartoitettu, ja kolmansien osapuolten lisenssit ovat kunnossa.
7. Demossa ei ole oikeiden ihmisten henkilötietoja.

### B. Ennen oikean rahan julkaisua (yhdessäkään maassa)
1. Voimassa oleva toimilupa kohdemaahan lisensoidulla operaattorilla, ja lupa kattaa tämän tuotteen ja toimintamallin. Laillisuus on vahvistettu juristin kirjallisella lausunnolla.
2. Allekirjoitettu operaattorisopimus, jonka juristi on tarkastanut (IP, rajattu käyttöoikeus, vastuunrajaus, ei henkilökohtaisia takauksia).
3. Riippumaton RNG- ja RTP-sertifiointi akkreditoidussa laboratoriossa.
4. Ulkopuolinen tietoturvatestaus tehty ja kriittiset sekä korkeat löydökset korjattu.
5. AML/KYC-prosessit, pelikieltorekisteri, ikätarkistus, pelaajien varojen suojaus, raportointi ja tietosuoja on toteutettu operaattorin vastuulla ja hyväksytty.
6. Rahoitus kattaa vähintään 12 kuukauden kulut stressiskenaariossa. Pelaajien varoja ei käytetä käyttöpääomana.
7. Veroasiantuntijan arvio ja tarvittaessa Verohallinnon ennakkoratkaisu.
8. Perustajan kirjallinen hyväksyntä. Vasta tämän jälkeen `REAL_MONEY_UNLOCK` asetetaan.

## Mitä voi tehdä ilman kustannuksia
Koodin kehitys ja testaus, GitHubin ilmaiset ominaisuudet (yksityinen repo, Actions-kiintiö, Dependabot, secret scanning), selainversion esittely, rekisteri- ja viranomaislähteiden selvitykset, asiakirjaluonnokset, tavaramerkkien ennakkohaku ja maksuttomat neuvontapalvelut (esim. kunnan yrityspalvelut, Uusyrityskeskus).

## Mitä ei voi tehdä ilmaiseksi
Yhtiön perustaminen (PRH:n maksu), juristin ja veroasiantuntijan tarkastukset, tavaramerkin rekisteröinti, verkkotunnus, julkinen palvelin, tietoturvatestaus, pelien sertifiointi ja kaikki oikean rahan toimintaan liittyvä. Tarkat summat selvitetään rahoitusvaiheessa ajantasaisista hinnastoista.
