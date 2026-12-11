import { Link, useParams } from 'react-router-dom';
import { useApp } from '../state';
import { PAYLINES, SCATTER_PAYS } from '../../../shared/games';

// HUOM: Nämä ovat pohjatekstejä. Juristin on tarkistettava ja täydennettävä ne
// lisenssimaan vaatimusten mukaisiksi ennen oikean rahan toimintaa.

export default function InfoPage() {
  const { page } = useParams();
  const { meta } = useApp();
  const op = meta?.operatorName ?? 'Aurora Casino';
  const co = meta?.company;
  const companyLine = [co?.name, co?.businessId && `Y-tunnus ${co.businessId}`, co?.address].filter(Boolean).join(', ');
  const support = co?.supportEmail || 'asiakaspalvelu (yhteystieto lisätään)';
  const privacy = co?.privacyEmail || support;
  const real = meta?.moneyMode === 'real';
  const tabs: [string, string][] = [['terms', 'Käyttöehdot'], ['privacy', 'Tietosuoja'], ['help', 'Pelisäännöt'], ['complaints', 'Valitukset']];

  return (
    <div className="stack-lg">
      <div className="tabs" style={{ maxWidth: 560 }}>
        {tabs.map(([k, l]) => <Link key={k} to={`/info/${k}`} className={page === k ? 'on' : ''} style={{ flex: 1, textAlign: 'center', padding: 9, borderRadius: 9, background: page === k ? 'rgba(255,255,255,.1)' : undefined, color: page === k ? 'var(--text)' : 'var(--muted)', fontWeight: 600 }}>{l}</Link>)}
      </div>
      <div className="card prose" style={{ maxWidth: 860 }}>
        {page === 'terms' && (
          <>
            <h1>Käyttöehdot</h1>
            <p className="dim small">Versio {meta?.termsVersion}</p>
            <h2>1. Palveluntarjoaja</h2>
            <p>Palvelua tarjoaa {companyLine || op}. {real && meta?.license.number ? `Toiminta perustuu rahapelilupaan ${meta.license.number} (${meta.license.jurisdiction}), ja sitä valvoo ${meta.supervisor}.` : 'Palvelu toimii tällä hetkellä leikkirahalla. Pelirahalla ei ole rahallista arvoa, eikä sitä voi vaihtaa rahaksi tai nostaa.'}</p>
            <h2>2. Pelaajatili</h2>
            <p>Tilin voi avata vain täysi-ikäinen ({meta?.minAge ?? 18} vuotta) luonnollinen henkilö omissa nimissään. Kullakin pelaajalla voi olla vain yksi tili. {real ? 'Pelaaminen edellyttää vahvaa sähköistä tunnistautumista.' : ''}</p>
            <p>Tilin tunnukset ovat henkilökohtaisia. Et saa luovuttaa tiliä toisen käyttöön.</p>
            {real && (
              <>
                <h2>3. Talletukset ja nostot</h2>
                <p>Talletukset ja nostot tehdään vain pelaajan omissa nimissä olevilta maksuvälineiltä ja tileille. Voittoja ei voi nostaa ennen tunnistautumista. Kryptovaluuttoja ei hyväksytä.</p>
                <p>Rahanpesun ja terrorismin rahoittamisen estämiseksi saatamme pyytää selvitystä varojen alkuperästä. Tällöin talletukset ja nostot voidaan keskeyttää selvityksen ajaksi.</p>
                <p>Pelaajien varat pidetään erillään yhtiön omista varoista.</p>
              </>
            )}
            <h2>{real ? 4 : 3}. Pelaaminen</h2>
            <p>Pelien säännöt ja palautusprosentit on kerrottu <Link to="/info/help" className="grad">pelisäännöissä</Link>. Kierroksen tulos määräytyy palvelimella, ja sen voi todentaa <Link to="/fair" className="grad">reiluussivulla</Link>. Teknisen vian sattuessa keskeneräinen kierros mitätöidään ja panos palautetaan, tai kierros viedään loppuun sääntöjen mukaisesti.</p>
            <h2>{real ? 5 : 4}. Vastuullinen pelaaminen</h2>
            <p>Voit asettaa talletus-, tappio- ja aikarajoja, sulkea yksittäisiä pelejä, pitää pelitauon tai sulkea tilisi pelaamiselta. Rajan tiukennus tulee voimaan heti ja löysennys 24 tunnin kuluttua. {real ? 'Ennen ensimmäistä talletusta on asetettava talletusraja.' : ''} Seuraamme pelaamista ja voimme ottaa yhteyttä tai rajoittaa pelaamista, jos havaitsemme merkkejä haitallisesta pelaamisesta.</p>
            <h2>{real ? 6 : 5}. Tilin sulkeminen</h2>
            <p>Voit sulkea tilisi milloin tahansa tilin asetuksista. Voimme sulkea tilin, jos käyttöehtoja rikotaan, tili on avattu virheellisin tiedoin tai lainsäädäntö sitä edellyttää.</p>
            <h2>{real ? 7 : 6}. Muutokset</h2>
            <p>Ilmoitamme ehtojen olennaisista muutoksista etukäteen. Muutokset koskevat pelaajaa, kun hän on hyväksynyt ne.</p>
          </>
        )}
        {page === 'privacy' && (
          <>
            <h1>Tietosuojaseloste</h1>
            <h2>Rekisterinpitäjä</h2>
            <p>{companyLine || op}. Tietosuojaa koskevat yhteydenotot: {privacy}.</p>
            <h2>Mitä tietoja käsittelemme</h2>
            <p>Tunnistetiedot (nimi, syntymäaika, asuinmaa, sähköposti), tunnistautumisen tulos, pelitapahtumat, maksutapahtumat, pelirajat ja pelikiellot, kirjautumistiedot ja IP-osoitteet sekä asiakaspalvelun viestit.</p>
            <h2>Käsittelyn perusteet</h2>
            <p>Sopimuksen täyttäminen (pelaajatili), lakisääteiset velvoitteet (rahapelilaki, rahanpesulaki, kirjanpitolaki: tunnistaminen, ikä, pelikieltorekisteri, pelaamisen seuranta) ja suostumus (markkinointi).</p>
            <h2>Säilytysajat</h2>
            <p>Asiakkaan tuntemistiedot ja tapahtumatiedot säilytetään rahanpesulain mukaisesti 5 vuotta asiakassuhteen päättymisestä ja kirjanpitoaineisto kirjanpitolain mukaisesti. Markkinointisuostumus poistetaan heti, kun se perutaan.</p>
            <h2>Evästeet</h2>
            <p>Käytämme vain yhtä välttämätöntä evästettä kirjautumisen ylläpitämiseen. Emme käytä seuranta- tai mainosevästeitä.</p>
            <h2>Oikeutesi</h2>
            <p>Voit tarkastaa tietosi ja ladata ne koneluettavassa muodossa tilin asetuksista. Voit pyytää tietojen oikaisua, käsittelyn rajoittamista ja poistamista siltä osin kuin laki ei velvoita säilyttämään niitä. Voit tehdä valituksen tietosuojavaltuutetun toimistolle (tietosuoja.fi).</p>
          </>
        )}
        {page === 'help' && (
          <>
            <h1>Pelisäännöt ja palautusprosentit</h1>
            <p>Palautusprosentti (RTP) kertoo, kuinka suuren osan panoksista peli maksaa pitkällä aikavälillä takaisin voittoina. Yksittäisen pelisession tulos voi poiketa siitä paljon.</p>
            <h2>Aurora Gems (RTP 96,0 %)</h2>
            <p>5 kiekkoa, 3 riviä ja {PAYLINES.length} kiinteää voittolinjaa. Linjapanos on kokonaispanos jaettuna {PAYLINES.length}:llä. Linjavoitot maksetaan vasemmalta oikealle vähintään kolmesta samasta symbolista, ja jokaiselta linjalta maksetaan vain suurin voitto. Villi kruunu korvaa kaikki symbolit paitsi tähden. Tähdet maksavat missä tahansa kohdassa: 3 tähteä {SCATTER_PAYS[3]}×, 4 tähteä {SCATTER_PAYS[4]}× ja 5 tähteä {SCATTER_PAYS[5]}× kokonaispanos.</p>
            <h2>Ruletti (RTP 97,3 %)</h2>
            <p>Eurooppalainen ruletti, jossa on numerot 0–36. Numerovedon voitto on 35:1, tusina- ja sarakevetojen 2:1 sekä punainen/musta-, parillinen/pariton- ja 1–18/19–36-vetojen 1:1. Kun tulos on nolla, kaikki ulkovedot häviävät.</p>
            <h2>Blackjack (RTP noin 99,4 % optimaalisella strategialla)</h2>
            <p>Jokainen kortti arvotaan erikseen täydestä pakasta (ääretön pakka). Jakaja jää pehmeään 17:ään ja tarkistaa blackjackin, kun näkyvä kortti on ässä tai kymppi. Blackjack maksaa 3:2. Tuplata voi kahdella ensimmäisellä kortilla, myös jaon jälkeen. Kädellä voi tehdä yhden jaon, ja jaetut ässät saavat yhden kortin. Jaon jälkeinen 21 ei ole blackjack. Vakuutusta ei ole.</p>
            <h2>Noppa (RTP 99,0 %)</h2>
            <p>Heittotulos on välillä 0,00–99,99. Valitse, pitääkö tuloksen olla alle rajan vai vähintään raja. Voittokerroin on 99 jaettuna voittotodennäköisyydellä (%).</p>
            <h2>Panosrajat</h2>
            <p>Pienin panos {((meta?.limits.minBet ?? 10) / 100).toFixed(2)} ja suurin {((meta?.limits.maxBet ?? 50000) / 100).toFixed(2)} kierrosta kohden.</p>
          </>
        )}
        {page === 'complaints' && (
          <>
            <h1>Palaute ja valitukset</h1>
            <p>Jos olet tyytymätön palveluun tai pelin lopputulokseen, ota ensin yhteyttä asiakaspalveluumme: {support}. Kerro tilisi sähköpostiosoite, kierroksen tunniste (pelihistoriasta) ja kuvaus asiasta.</p>
            <p>Käsittelemme valitukset 14 päivän kuluessa ja vastaamme kirjallisesti.</p>
            {real ? (
              <p>Jos et ole tyytyväinen ratkaisuun, voit viedä asian kuluttajariitalautakunnan käsiteltäväksi (kuluttajariita.fi) tai tehdä ilmoituksen valvovalle viranomaiselle: {meta?.supervisor}.</p>
            ) : (
              <p>Palvelu toimii leikkirahalla, joten pelirahaan liittyvillä asioilla ei ole rahallista arvoa.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
