import { useNavigate } from 'react-router-dom';
import { useApp } from '../state';
import { GameArt } from '../components/GameArt';
import { SlotIcon } from '../components/SlotIcon';
import { PlayingCard } from '../components/PlayingCard';
import { GAME_LABEL, gameTagline } from '../components/common';
import { useLang } from '../i18n';

export function Lobby() {
  const { meta, user, openAuth, money } = useApp();
  const nav = useNavigate();
  const { t, lang } = useLang();
  const rtp = (s: string) => (lang === 'fi' ? s : s.replace(',', '.').replace(' %', '%'));
  return (
    <div className="stack-lg">
      <section className="hero">
        <div>
          {meta && <span className="tag mint">{meta.moneyMode === 'play' ? t('Pelaa ilmaiseksi leikkirahalla', 'Play free with play money') : t('Lisensoitu kasino', 'Licensed casino')}</span>}
          <h1 style={{ marginTop: meta ? 14 : 0 }}>{t('Taottu pelaamisen', 'Forged for play.')}<br /><span className="grad">{t('iloon – ja reiluksi.', 'Built to be fair.')}</span></h1>
          <p className="lead">
            {t('Kolikkopelit, ruletti, blackjack ja noppa. Jokaisen kierroksen tuloksen voit todentaa itse, ja rajat ja tauot ovat aina käytettävissä.',
              'Slots, roulette, blackjack and dice. You can verify the outcome of every round yourself, and limits and breaks are always one click away.')}
          </p>
          <div className="row wrap">
            {user ? (
              <>
                <button className="btn primary lg" onClick={() => nav('/play/slots')}>{t('Pelaa nyt', 'Play now')}</button>
                <span className="muted">{t('Saldo', 'Balance')}: <b style={{ color: 'var(--text)' }}>{money(user.balance)}</b></span>
              </>
            ) : (
              <>
                <button className="btn primary lg" onClick={() => openAuth('register')}>{meta?.moneyMode === 'play' ? t('Aloita – saat 1 000 FUN', 'Start – get 1,000 FUN') : t('Luo tili', 'Create account')}</button>
                <button className="btn lg" onClick={() => openAuth('login')}>{t('Kirjaudu', 'Sign in')}</button>
              </>
            )}
          </div>
        </div>
        <div className="hero-art" aria-hidden>
          <div className="floaty" style={{ left: '8%', top: '8%', width: 110, height: 110 }}><SlotIcon s="wild" /></div>
          <div className="floaty" style={{ right: '6%', top: '0%', animationDelay: '-2s' }}><div className="cards"><PlayingCard c={0} /><PlayingCard c={12} /></div></div>
          <div className="floaty" style={{ left: '30%', bottom: '0%', width: 90, height: 90, animationDelay: '-4s' }}><SlotIcon s="diamond" /></div>
          <div className="floaty" style={{ right: '22%', bottom: '8%', width: 80, height: 80, animationDelay: '-3s' }}><SlotIcon s="seven" /></div>
        </div>
      </section>

      <section className="stack">
        <div className="row spread"><h2>{t('Pelit', 'Games')}</h2><span className="muted small">{t('Palautusprosentit näkyvät pelikorteissa', 'Return-to-player rates are shown on each game')}</span></div>
        <div className="game-grid">
          {meta?.games.map((g) => (
            <div key={g.id} className="game-card" onClick={() => nav(`/play/${g.id}`)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/play/${g.id}`)}>
              <div className={`art art-${g.id}`}><GameArt id={g.id} /></div>
              <span className="btn primary sm play">{t('Pelaa', 'Play')}</span>
              <h3>{GAME_LABEL[g.id]}</h3>
              <div className="small muted">{gameTagline(g.id, g.tagline)}</div>
              <div style={{ marginTop: 8 }}><span className="tag">RTP {rtp(g.rtp)}</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="features">
        <div className="card feature">
          <div className="ic">🔐</div>
          <div><h3>{t('Todennettavasti reilu', 'Provably fair')}</h3><p className="small muted" style={{ marginTop: 4 }}>{t('Jokaisen tuloksen voi laskea uudelleen kryptografisista siemenistä.', 'Every outcome can be recalculated from cryptographic seeds.')}</p></div>
        </div>
        <div className="card feature">
          <div className="ic">🛡️</div>
          <div><h3>{t('Sinä päätät rajat', 'You set the limits')}</h3><p className="small muted" style={{ marginTop: 4 }}>{t('Talletus-, tappio- ja aikarajat, aikalisä ja tilin sulkeminen muutamalla klikkauksella.', 'Deposit, loss and time limits, breaks and self-exclusion in a few clicks.')}</p></div>
        </div>
        <div className="card feature">
          <div className="ic">⚡</div>
          <div><h3>{t('Sulava kaikilla laitteilla', 'Smooth on every device')}</h3><p className="small muted" style={{ marginTop: 4 }}>{t('Kevyt sovellus, joka toimii yhtä hyvin puhelimessa kuin tietokoneella.', 'A lightweight app that works just as well on your phone as on your computer.')}</p></div>
        </div>
      </section>
    </div>
  );
}
