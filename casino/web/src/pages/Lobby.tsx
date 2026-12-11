import { useNavigate } from 'react-router-dom';
import { useApp } from '../state';
import { GameArt } from '../components/GameArt';
import { SlotIcon } from '../components/SlotIcon';
import { PlayingCard } from '../components/PlayingCard';

export function Lobby() {
  const { meta, user, openAuth, money } = useApp();
  const nav = useNavigate();
  return (
    <div className="stack-lg">
      <section className="hero">
        <div>
          <span className="tag mint">{meta?.moneyMode === 'play' ? 'Pelaa ilmaiseksi leikkirahalla' : 'Lisensoitu kasino'}</span>
          <h1 style={{ marginTop: 14 }}>Pohjoisen valoissa<br /><span className="grad">pelattu kasino.</span></h1>
          <p className="lead">
            Kolikkopelit, ruletti, blackjack ja noppa. Jokaisen kierroksen tuloksen voit todentaa itse, ja rajat ja tauot ovat aina käytettävissä.
          </p>
          <div className="row wrap">
            {user ? (
              <>
                <button className="btn primary lg" onClick={() => nav('/play/slots')}>Pelaa nyt</button>
                <span className="muted">Saldo: <b style={{ color: 'var(--text)' }}>{money(user.balance)}</b></span>
              </>
            ) : (
              <>
                <button className="btn primary lg" onClick={() => openAuth('register')}>{meta?.moneyMode === 'play' ? 'Aloita – saat 1 000 FUN' : 'Luo tili'}</button>
                <button className="btn lg" onClick={() => openAuth('login')}>Kirjaudu</button>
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
        <div className="row spread"><h2>Pelit</h2><span className="muted small">Palautusprosentit näkyvät pelikorteissa</span></div>
        <div className="game-grid">
          {meta?.games.map((g) => (
            <div key={g.id} className="game-card" onClick={() => nav(`/play/${g.id}`)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/play/${g.id}`)}>
              <div className={`art art-${g.id}`}><GameArt id={g.id} /></div>
              <span className="btn primary sm play">Pelaa</span>
              <h3>{g.name}</h3>
              <div className="small muted">{g.tagline}</div>
              <div style={{ marginTop: 8 }}><span className="tag">RTP {g.rtp}</span></div>
            </div>
          ))}
        </div>
      </section>

      <section className="features">
        <div className="card feature">
          <div className="ic">🔐</div>
          <div><h3>Todennettavasti reilu</h3><p className="small muted" style={{ marginTop: 4 }}>Jokaisen tuloksen voi laskea uudelleen kryptografisista siemenistä.</p></div>
        </div>
        <div className="card feature">
          <div className="ic">🛡️</div>
          <div><h3>Sinä päätät rajat</h3><p className="small muted" style={{ marginTop: 4 }}>Talletus-, tappio- ja aikarajat, aikalisä ja tilin sulkeminen muutamalla klikkauksella.</p></div>
        </div>
        <div className="card feature">
          <div className="ic">⚡</div>
          <div><h3>Sulava kaikilla laitteilla</h3><p className="small muted" style={{ marginTop: 4 }}>Kevyt sovellus, joka toimii yhtä hyvin puhelimessa kuin tietokoneella.</p></div>
        </div>
      </section>
    </div>
  );
}
