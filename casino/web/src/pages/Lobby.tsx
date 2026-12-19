import { useNavigate } from 'react-router-dom';
import { useApp } from '../state';
import { GameArt } from '../components/GameArt';
import { HeroArt } from '../components/HeroArt';
import { GAME_LABEL, gameTagline } from '../components/common';
import { useLang } from '../i18n';

const IconSeal = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 4l5 4 6-1 2 6 6 3-2 6 2 6-6 3-2 6-6-1-5 4-5-4-6 1-2-6-6-3 2-6-2-6 6-3 2-6 6 1Z" />
    <path d="M16 24l6 6 11-12" />
  </svg>
);
const IconGauge = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
    <path d="M6 34a18 18 0 1 1 36 0" />
    <path d="M24 34 34 20" />
    <circle cx="24" cy="34" r="3" fill="currentColor" />
    <path d="M10 26h3M24 12v3M38 26h-3" />
  </svg>
);
const IconPhone = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    <rect x="13" y="4" width="22" height="40" rx="4" />
    <path d="M21 38h6" />
    <path d="M19 16h10l-2 8h-6Z" />
  </svg>
);

export function Lobby() {
  const { meta, user, openAuth, money } = useApp();
  const nav = useNavigate();
  const { t, lang } = useLang();
  const rtp = (s: string) => (lang === 'fi' ? s : s.replace(',', '.').replace(' %', '%'));
  const play = meta?.moneyMode === 'play';
  // Aloitussaldo ilman turhia desimaaleja (100 FUN, ei 100.00 FUN).
  const start = meta ? money(meta.playStartingBalance ?? 0).replace(/[.,]00(?=\s)/, '') : '';

  return (
    <div className="stack-lg" style={{ gap: 44 }}>
      <section className="hero-band">
        <div>
          {meta && <p className="kicker">{play ? t('Leikkirahakasino · neljä peliä', 'Play-money casino · four games') : t('Lisensoitu kasino', 'Licensed casino')}</p>}
          <h1>{t('Kasinopelit, reiluksi taottu.', 'Casino games, forged fair.')}</h1>
          <p className="lead">
            {t('Kolikkopeli, ruletti, blackjack ja noppa. Jokaisen tuloksen voi tarkistaa siemenestä, ja omat rajasi ovat aina yhden klikkauksen päässä.',
              'Slots, roulette, blackjack and dice. Every result can be checked against its seed, and your own limits are always one click away.')}
          </p>
          <div className="row wrap">
            {user ? (
              <>
                <button className="btn primary lg" onClick={() => nav('/play/slots')}>{t('Pelaa Forge Gemsiä', 'Play Forge Gems')}</button>
                <span className="balance-note">{t('Saldo', 'Balance')}: <b>{money(user.balance)}</b></span>
              </>
            ) : (
              <>
                <button className="btn primary lg" onClick={() => openAuth('register')}>
                  {play && start ? t(`Aloita – saat ${start}`, `Start with ${start}`) : t('Luo tili', 'Create account')}
                </button>
                <button className="btn lg" onClick={() => openAuth('login')}>{t('Kirjaudu', 'Sign in')}</button>
              </>
            )}
          </div>
        </div>
        <div className="hero-art"><HeroArt /></div>
      </section>

      <section className="stack">
        <div className="section-head">
          <h2>{t('Pelit', 'Games')}</h2>
          <span className="muted small">{t('Palautusprosentti (RTP) näkyy jokaisessa pelissä', 'Each game shows its return to player (RTP)')}</span>
        </div>
        <div className="game-grid">
          {meta?.games.map((g) => (
            <div key={g.id} className="game-card" onClick={() => nav(`/play/${g.id}`)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/play/${g.id}`)}>
              <div className={`art art-${g.id}`}><GameArt id={g.id} /></div>
              <div className="body">
                <h3>{GAME_LABEL[g.id]}</h3>
                <div className="small muted">{gameTagline(g.id, g.tagline)}</div>
                <div className="meta"><span className="tag">RTP {rtp(g.rtp)}</span><span className="play">{t('Pelaa', 'Play')} →</span></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="features">
        <div className="feature">
          <div className="ic"><IconSeal /></div>
          <div>
            <h3>{t('Tarkistettava tulos', 'Results you can check')}</h3>
            <p className="muted">{t('Kasino sitoutuu siemeneen ennen kierrosta. Vaihda siemen milloin vain ja laske tulokset itse uudelleen.', 'The casino commits to a seed before each round. Rotate it any time and recalculate every result yourself.')}</p>
          </div>
        </div>
        <div className="feature">
          <div className="ic"><IconGauge /></div>
          <div>
            <h3>{t('Sinä asetat rajat', 'You set the limits')}</h3>
            <p className="muted">{t('Talletus-, tappio- ja aikarajat, tauko tai pelikielto – tiukennus tulee voimaan heti.', 'Deposit, loss and time limits, a break or self-exclusion – tightening takes effect immediately.')}</p>
          </div>
        </div>
        <div className="feature">
          <div className="ic"><IconPhone /></div>
          <div>
            <h3>{t('Puhelimessa yhtä hyvin', 'Just as good on your phone')}</h3>
            <p className="muted">{t('Kevyt sovellus ilman latauksia. Välilyönti pyöräyttää, ja pelit toimivat kosketuksella.', 'A lightweight app with nothing to install. Space spins, and every game works with touch.')}</p>
          </div>
        </div>
      </section>

      {meta && (
        <section className="cta-band">
          {user ? (
            <>
              <div>
                <h2>{t('Päätä raja ennen kuin pelaat', 'Decide your limit before you play')}</h2>
                <p>{t('Aseta tappio- tai aikaraja – se pitää pelin viihteenä.', 'Set a loss or time limit – it keeps the game entertainment.')}</p>
              </div>
              <button className="btn primary lg" onClick={() => nav('/responsible')}>{t('Aseta rajat', 'Set limits')}</button>
            </>
          ) : (
            <>
              <div>
                <h2>{play ? t(`${start} odottaa`, `${start} is waiting`) : t('Luo tili minuutissa', 'Create an account in a minute')}</h2>
                <p>{play ? t('Vain leikkirahaa: ei talletuksia eikä korttitietoja. Täytä saldo, kun se loppuu.', 'Play money only: no deposits and no card details. Refill whenever you run out.') : t('Tunnistaudu pankkitunnuksilla ja aseta talletusraja.', 'Verify with online banking and set a deposit limit.')}</p>
              </div>
              <button className="btn primary lg" onClick={() => openAuth('register')}>{t('Luo tili', 'Create account')}</button>
            </>
          )}
        </section>
      )}
    </div>
  );
}
