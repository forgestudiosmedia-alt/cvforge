# Julkaisu nettiin (leikkiraha)

Kaksi vaihtoehtoa. Kumpikin on testattu samalla Docker-kuvalla, ja kumpikin antaa HTTPS:n automaattisesti.

| | **A. Fly.io** (suositus aloitukseen) | **B. Oma virtuaalipalvelin** (esim. Hetzner, UpCloud) |
|---|---|---|
| Vaikeus | Helpoin, ei palvelimen ylläpitoa | Vaatii hieman Linux-osaamista |
| Hinta (arvio, tarkista ajantasainen) | Muutama €/kk | Noin 4–6 €/kk |
| Sijainti | Tukholma | Helsinki tai Saksa |
| Päivitys | `fly deploy` | `git pull && docker compose up -d --build` |

Molemmissa tarvitset lisäksi **verkkotunnuksen** (esim. `.fi`-tunnus noin 10–20 €/v miltä tahansa Traficomin rekisteröimältä välittäjältä).

---

## Ennen julkaisua: täytä tiedot

Nämä näkyvät sivuston alatunnisteessa, käyttöehdoissa, tietosuojaselosteessa ja valitusohjeessa.

| Asetus | Esimerkki | Pakollinen |
|---|---|---|
| `COMPANY_NAME` | `Forge Games Oy` | Suositus |
| `COMPANY_BUSINESS_ID` | `1234567-8` | Jos sinulla on yritys |
| `SUPPORT_EMAIL` | `tuki@yritys.fi` | Kyllä (valitukset ja asiakaspalvelu) |
| `PRIVACY_EMAIL` | `tietosuoja@yritys.fi` | Valinnainen, oletuksena tukiosoite |
| `NO_INDEX` | `true` | Valinnainen, piilottaa sivun hakukoneilta testauksen ajaksi |

---

## A. Fly.io

1. Luo tili osoitteessa fly.io ja asenna komentorivityökalu: https://fly.io/docs/flyctl/install/
2. Kirjaudu ja valmistele sovellus kansiossa `casino/`:
   ```bash
   cd casino
   fly auth login
   fly launch --no-deploy --copy-config --name OMA-SOVELLUSNIMI --region arn
   fly volumes create casino_data --region arn --size 1
   ```
3. Aseta tiedot:
   ```bash
   fly secrets set SUPPORT_EMAIL=tuki@yritys.fi \
     COMPANY_NAME="Yrityksesi Oy" COMPANY_BUSINESS_ID=1234567-8
   ```
4. Julkaise:
   ```bash
   fly deploy
   ```
   Sivusto aukeaa osoitteessa `https://OMA-SOVELLUSNIMI.fly.dev`.
5. Oma verkkotunnus:
   ```bash
   fly certs add forge-casino.fi
   ```
   Lisää verkkotunnuksen DNS-asetuksiin tietueet, jotka komento tulostaa (A ja AAAA).
6. Rekisteröidy sivustolla tavallisena käyttäjänä ja anna itsellesi ylläpitäjän rooli:
   ```bash
   fly ssh console -C "node dist/scripts/staff.js grant sinä@yritys.fi admin"
   ```
   Lisää tulostettu TOTP-salaisuus todennussovellukseen heti. Ylläpito löytyy käyttäjävalikosta, ja kirjautuminen vaatii koodin.

> Pidä koneita aina **yksi** (`fly scale count 1`), koska tietokanta on samalla koneella. `fly.toml` on valmiiksi asetettu näin.

## B. Oma virtuaalipalvelin

1. Luo palvelin (Ubuntu 24.04, 2 Gt RAM riittää) ja kirjaudu sisään SSH:lla.
2. Asenna Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
3. Osoita verkkotunnus palvelimeen: lisää DNS-asetuksiin **A-tietue** (`forge-casino.fi` → palvelimen IP-osoite) ja samoin `www`.
4. Hae koodi ja täytä asetukset:
   ```bash
   git clone https://github.com/forgestudiosmedia-alt/cvforge.git
   cd cvforge/casino
   cp .env.production.example .env
   nano .env          # täytä DOMAIN, SUPPORT_EMAIL ym.
   ```
   Jos repo on yksityinen, `git clone` kysyy GitHub-tunnuksia. Käytä salasanan tilalla GitHubin henkilökohtaista käyttötunnusta (token).
5. Käynnistä:
   ```bash
   docker compose up -d --build
   ```
   Caddy hakee HTTPS-varmenteen automaattisesti. Sivusto aukeaa noin minuutissa osoitteessa `https://DOMAIN`.
6. Avaa palomuurista vain portit 22, 80 ja 443:
   ```bash
   ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
   ```
7. Rekisteröidy sivustolla ja anna itsellesi ylläpitäjän rooli. Lisää tulostettu TOTP-salaisuus heti todennussovellukseen:
   ```bash
   docker compose exec casino node dist/scripts/staff.js grant sinä@yritys.fi admin
   ```

Päivitys uuteen versioon:
```bash
cd cvforge && git pull && cd casino && docker compose up -d --build
```

---

## Varmuuskopiot

Palvelin ottaa tietokannasta varmuuskopion automaattisesti 6 tunnin välein kansioon `/data/backups` ja säilyttää 28 viimeisintä (noin 7 päivää). Kopioi ne säännöllisesti myös toiseen paikkaan:

- **Fly.io:** `fly ssh sftp get /data/backups/<tiedosto>`
- **Oma palvelin:** `docker compose cp casino:/data/backups ./backups`. Kopion voi ajastaa cronilla esimerkiksi kerran vuorokaudessa ja siirtää toiselle palvelimelle tai pilvitallennukseen.

Palautus: pysäytä palvelu, korvaa `/data/casino.db` varmuuskopiolla, poista tiedostot `casino.db-wal` ja `casino.db-shm` ja käynnistä palvelu uudelleen.

## Valvonta

- Terveystarkistus: `https://DOMAIN/healthz` palauttaa `{"ok":true}`. Ilmainen ulkoinen valvontapalvelu (esim. UptimeRobot tai Better Stack) voi hälyttää, jos sivu kaatuu.
- Lokit: `fly logs` tai `docker compose logs -f casino`.
- Ylläpidon yleiskuvassa näkyy, täsmäävätkö saldot kirjanpitoon.

## Tarkistuslista julkaisupäivänä

- [ ] Asetukset täytetty (yhtiö, tuki- ja tietosuojasähköposti)
- [ ] Ylläpitäjä luotu komennolla `staff grant` ja TOTP lisätty todennussovellukseen
- [ ] `https://` toimii ja `www` ohjautuu oikein
- [ ] Rekisteröidy testikäyttäjänä ja pelaa jokaista peliä kerran
- [ ] Käyttöehdot, tietosuoja ja valitusohje luettu läpi (`/info/terms`)
- [ ] Varmuuskopio löytyy kansiosta `/data/backups`
- [ ] Ulkoinen valvonta osoitteeseen `/healthz`

> Leikkirahakasino ei ole rahapeliä, koska pelirahaa ei voi ostaa eikä nostaa. Sivustolla ei saa markkinoida rahapelejä tai ohjata oikean rahan kasinoille ennen omaa lupaa.
