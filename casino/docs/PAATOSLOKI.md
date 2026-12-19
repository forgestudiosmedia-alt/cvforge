# Päätös- ja muutosloki

Jokainen merkittävä päätös: mitä päätettiin, miksi ja miten sen voi perua. Gitin historia sisältää yksityiskohdat.

| Pvm | Päätös | Perustelu | Peruttavuus |
|---|---|---|---|
| 2026-12-19 | Henkilökunnan roolit annetaan vain palvelimen komentoriviltä (`npm run staff`), `ADMIN_EMAIL` poistettiin | Kriittinen löydös F1: ylläpito-oikeudet sai rekisteröitymällä | Git revert. Ei suositella. |
| 2026-12-19 | Henkilökunnalle pakollinen TOTP, roolit support/compliance/finance/admin | Vähimmät oikeudet ja tilien kaappauksen esto | Git revert |
| 2026-12-19 | Oikean rahan tila lukittu `REAL_MONEY_UNLOCK`-lauseella | Toimeksianto: oikea raha estetty, kunnes luvat, sopimukset ja hyväksynnät ovat kunnossa | Lukko avataan vain kriteerien B täyttyessä |
| 2026-12-19 | `TRUST_PROXY` oletuksena 0 | IP-väärennyksen esto | Ympäristömuuttuja |
| 2026-12-19 | Omistusoikeudellinen LICENSE, omistajaksi merkitty "projektin omistaja" ilman nimeä | Repositorio on julkinen. Omistava taho (perustaja vai perustettava Oy) päätetään IP-kartoituksessa. | Tiedoston muokkaus |
| 2026-12-19 | Sijoittaja-, sopimus- ja rahoitusaineistoa ei tallenneta julkiseen repositorioon | Liikesalaisuudet ja neuvotteluasema | Kun repo on yksityinen |
| 2026-12-19 | Ulkoasu: pohjoismainen julistetyyli (Familjen Grotesk, OFL) | Omaperäinen ilme, ei kopioi muiden kasinoiden käyttöliittymiä | Edellinen tyyli on Git-historiassa |
| 2026-12-19 | Leikkirahan aloitussaldo 100 FUN | Ei houkuttelevia "isoja bonuksia", vastuullinen esitys | `PLAY_STARTING_BALANCE` |
