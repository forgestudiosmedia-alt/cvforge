import { SlotIcon } from './SlotIcon';
import { PlayingCard } from './PlayingCard';

/** Aulan pelikorttien kuvat: jokaisella pelillä oma värikenttänsä ja aiheensa. */
export function GameArt({ id }: { id: string }) {
  if (id === 'slots') return (
    <div style={{ display: 'flex', gap: 6, padding: 10, background: '#2340d8', borderRadius: 16, border: '2px solid #14151c', boxShadow: '5px 5px 0 #14151c' }}>
      {(['seven', 'wild', 'seven'] as const).map((s, i) => (
        <div key={i} style={{ width: 62, height: 78, background: '#fff', borderRadius: 10, display: 'grid', placeItems: 'center', border: '2px solid #14151c' }}>
          <div style={{ width: 50, height: 50 }}><SlotIcon s={s} /></div>
        </div>
      ))}
    </div>
  );
  if (id === 'roulette') return <MiniWheel />;
  if (id === 'blackjack') return (
    <div className="cards" style={{ transform: 'rotate(-6deg)' }}>
      <PlayingCard c={0} /><PlayingCard c={25} />
    </div>
  );
  return (
    <div style={{ display: 'grid', gap: 14, width: '78%' }}>
      <div style={{ fontFamily: 'var(--display)', fontSize: 72, fontWeight: 700, letterSpacing: '-0.05em', lineHeight: 1, textAlign: 'center', color: '#fff', fontVariantNumeric: 'tabular-nums' }}>49.52</div>
      <div style={{ position: 'relative', height: 12, borderRadius: 999, background: 'linear-gradient(90deg, #17824f 0 50%, #ff5b4d 50% 100%)' }}>
        <span style={{ position: 'absolute', left: '49.5%', width: 24, height: 24, top: -6, borderRadius: 999, background: '#ffc83a', border: '2px solid #fff', transform: 'translateX(-50%)' }} />
      </div>
    </div>
  );
}

function MiniWheel() {
  const n = 37;
  return (
    <svg width="160" height="160" viewBox="-50 -50 100 100" style={{ animation: 'spin 40s linear infinite' }}>
      <circle r="50" fill="#14151c" />
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const p = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
        return <path key={i} d={`M0 0L${p(a0, 46)}A46 46 0 0 1 ${p(a1, 46)}Z`} fill={i === 0 ? '#17824f' : i % 2 ? '#d2322a' : '#14151c'} stroke="#fff" strokeWidth=".4" />;
      })}
      <circle r="24" fill="#ffc83a" stroke="#14151c" strokeWidth="2.5" />
      <circle r="6" fill="#14151c" />
    </svg>
  );
}
