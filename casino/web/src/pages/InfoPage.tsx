import { Link, useParams } from 'react-router-dom';
import { useApp } from '../state';
import { PAYLINES, SCATTER_PAYS } from '../../../shared/games';
import { useLang } from '../i18n';

// HUOM: Nämä ovat pohjatekstejä (suomeksi ja englanniksi). Juristin on tarkistettava ja täydennettävä ne
// lisenssimaan vaatimusten mukaisiksi ennen oikean rahan toimintaa.

export default function InfoPage() {
  const { page } = useParams();
  const { meta } = useApp();
  const { t, lang } = useLang();
  const op = meta?.operatorName ?? 'Forge Casino';
  const co = meta?.company;
  const companyLine = [co?.name, co?.businessId && `${t('Y-tunnus', 'Business ID')} ${co.businessId}`, co?.address].filter(Boolean).join(', ');
  const support = co?.supportEmail || t('asiakaspalvelu (yhteystieto lisätään)', 'customer support (contact to be added)');
  const privacy = co?.privacyEmail || support;
  const real = meta?.moneyMode === 'real';
  const tabs: [string, string][] = [
    ['terms', t('Käyttöehdot', 'Terms')], ['privacy', t('Tietosuoja', 'Privacy')], ['help', t('Pelisäännöt', 'Game rules')], ['complaints', t('Valitukset', 'Complaints')],
  ];

  return (
    <div className="stack-lg">
      <div className="tabs" style={{ maxWidth: 560 }}>
        {tabs.map(([k, l]) => <Link key={k} to={`/info/${k}`} className={page === k ? 'on' : ''} style={{ flex: 1, textAlign: 'center', padding: 9, borderRadius: 9, background: page === k ? 'rgba(255,255,255,.1)' : undefined, color: page === k ? 'var(--text)' : 'var(--muted)', fontWeight: 600 }}>{l}</Link>)}
      </div>
      <div className="card prose" style={{ maxWidth: 860 }}>
{lang === 'fi' ? (
<>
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
            <h2>Forge Gems (RTP 96,0 %)</h2>
            <p>5 kiekkoa, 3 riviä ja {PAYLINES.length} kiinteää voittolinjaa. Linjapanos on kokonaispanos jaettuna {PAYLINES.length}:llä. Linjavoitot maksetaan vasemmalta oikealle vähintään kolmesta samasta symbolista, ja jokaiselta linjalta maksetaan vain suurin voitto. Villi alasin korvaa kaikki symbolit paitsi kipinän. Kipinät maksavat missä tahansa kohdassa: 3 kipinää {SCATTER_PAYS[3]}×, 4 kipinää {SCATTER_PAYS[4]}× ja 5 kipinää {SCATTER_PAYS[5]}× kokonaispanos.</p>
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
</>
) : (
<>
        {page === 'terms' && (
          <>
            <h1>Terms and Conditions</h1>
            <p className="dim small">Version {meta?.termsVersion}</p>
            <h2>1. Service provider</h2>
            <p>The service is provided by {companyLine || op}. {real && meta?.license.number ? `It operates under gambling licence ${meta.license.number} (${meta.license.jurisdiction}) and is supervised by ${meta.supervisor}.` : 'The service currently runs on play money. Play money has no monetary value and cannot be exchanged for money or withdrawn.'}</p>
            <h2>2. Player account</h2>
            <p>An account may only be opened by an adult ({meta?.minAge ?? 18} years or older) natural person in their own name. Each player may have only one account. {real ? 'Playing requires strong electronic identification.' : ''}</p>
            <p>Your login details are personal. You may not let anyone else use your account.</p>
            {real && (
              <>
                <h2>3. Deposits and withdrawals</h2>
                <p>Deposits and withdrawals are made only from and to payment methods and accounts in the player’s own name. Winnings cannot be withdrawn before identity verification. Cryptocurrencies are not accepted.</p>
                <p>To prevent money laundering and terrorist financing, we may ask for information on the source of funds. Deposits and withdrawals may be suspended while this is reviewed.</p>
                <p>Player funds are held separately from the company’s own funds.</p>
              </>
            )}
            <h2>{real ? 4 : 3}. Playing</h2>
            <p>Game rules and return-to-player rates are listed in the <Link to="/info/help" className="grad">game rules</Link>. The outcome of each round is determined on the server and can be verified on the <Link to="/fair" className="grad">fairness page</Link>. In the event of a technical fault, an unfinished round is voided and the stake refunded, or the round is completed according to the rules.</p>
            <h2>{real ? 5 : 4}. Responsible gaming</h2>
            <p>You can set deposit, loss and time limits, exclude individual games, take a break or exclude yourself from gambling. Tightening a limit takes effect immediately and loosening after 24 hours. {real ? 'A deposit limit must be set before the first deposit.' : ''} We monitor play and may contact you or restrict play if we see signs of harmful gambling.</p>
            <h2>{real ? 6 : 5}. Closing the account</h2>
            <p>You can close your account at any time in the account settings. We may close an account if these terms are breached, the account was opened with incorrect information or the law requires it.</p>
            <h2>{real ? 7 : 6}. Changes</h2>
            <p>We will notify you of material changes to these terms in advance. Changes apply to a player once they have accepted them.</p>
          </>
        )}
        {page === 'privacy' && (
          <>
            <h1>Privacy Policy</h1>
            <h2>Data controller</h2>
            <p>{companyLine || op}. Privacy enquiries: {privacy}.</p>
            <h2>What data we process</h2>
            <p>Identity data (name, date of birth, country of residence, email), the result of identity verification, game transactions, payment transactions, limits and exclusions, login data and IP addresses, and customer support messages.</p>
            <h2>Legal basis</h2>
            <p>Performance of a contract (player account), legal obligations (gambling, anti-money-laundering and accounting legislation: identification, age, the self-exclusion register, monitoring of play) and consent (marketing).</p>
            <h2>Retention</h2>
            <p>Customer due diligence and transaction data are kept for 5 years after the customer relationship ends, as required by anti-money-laundering law, and accounting records as required by accounting law. Marketing consent is deleted as soon as it is withdrawn.</p>
            <h2>Cookies</h2>
            <p>We use a single strictly necessary cookie to keep you signed in. We do not use tracking or advertising cookies.</p>
            <h2>Your rights</h2>
            <p>You can view your data and download it in a machine-readable format in the account settings. You can request rectification, restriction of processing and erasure to the extent the law does not require us to keep the data. You can lodge a complaint with the Office of the Data Protection Ombudsman (tietosuoja.fi).</p>
          </>
        )}
        {page === 'help' && (
          <>
            <h1>Game rules and return to player</h1>
            <p>The return-to-player rate (RTP) tells how large a share of stakes a game pays back as winnings over the long term. The result of a single session can differ greatly from it.</p>
            <h2>Forge Gems (RTP 96.0%)</h2>
            <p>5 reels, 3 rows and {PAYLINES.length} fixed paylines. The line bet is the total stake divided by {PAYLINES.length}. Line wins pay left to right for three or more matching symbols, and only the highest win is paid per line. The wild anvil substitutes for every symbol except the spark. Sparks pay anywhere: 3 sparks pay {SCATTER_PAYS[3]}×, 4 sparks {SCATTER_PAYS[4]}× and 5 sparks {SCATTER_PAYS[5]}× the total stake.</p>
            <h2>Roulette (RTP 97.3%)</h2>
            <p>European roulette with numbers 0–36. A straight-up bet pays 35:1, dozen and column bets 2:1, and red/black, even/odd and 1–18/19–36 bets 1:1. When the result is zero, all outside bets lose.</p>
            <h2>Blackjack (RTP about 99.4% with optimal strategy)</h2>
            <p>Each card is drawn independently from a full deck (infinite deck). The dealer stands on soft 17 and checks for blackjack when the up-card is an ace or a ten. Blackjack pays 3:2. You can double on your first two cards, also after a split. One split per hand is allowed, and split aces receive one card. A 21 after a split is not a blackjack. There is no insurance.</p>
            <h2>Dice (RTP 99.0%)</h2>
            <p>The roll is between 0.00 and 99.99. Choose whether the result must be under the target or at least the target. The multiplier is 99 divided by the win chance (%).</p>
            <h2>Stake limits</h2>
            <p>Minimum stake {((meta?.limits.minBet ?? 10) / 100).toFixed(2)} and maximum {((meta?.limits.maxBet ?? 50000) / 100).toFixed(2)} per round.</p>
          </>
        )}
        {page === 'complaints' && (
          <>
            <h1>Feedback and complaints</h1>
            <p>If you are unhappy with the service or the outcome of a game, please contact our support first: {support}. Include your account email, the round ID (from your game history) and a description of the issue.</p>
            <p>We handle complaints within 14 days and reply in writing.</p>
            {real ? (
              <p>If you are not satisfied with the resolution, you can take the matter to the Finnish Consumer Disputes Board (kuluttajariita.fi) or report it to the supervisory authority: {meta?.supervisor}.</p>
            ) : (
              <p>The service runs on play money, so matters relating to play money have no monetary value.</p>
            )}
          </>
        )}
</>
)}
      </div>
    </div>
  );
}
