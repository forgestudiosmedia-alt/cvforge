import { SlotIcon } from './SlotIcon';
import { PlayingCard } from './PlayingCard';

/** Aulan pelikorttien kuvat: jokaisella pelillä oma värikenttänsä ja aiheensa. */
export function GameArt({ id }: { id: string }) {
  if (id === 'slots') return (
    <div style={{ display: 'flex', gap: 6, padding: 10, background: '#ff4d2e', borderRadius: 8, boxShadow: 'inset 0 -5px 0 #b8321a, 0 14px 24px -14px rgba(0,0,0,.6)' }}>
      {(['seven', 'wild', 'seven'] as const).map((s, i) => (
        <div key={i} style={{ width: 62, height: 78, background: '#efe7da', borderRadius: 3, display: 'grid', placeItems: 'center', boxShadow: 'inset 0 0 0 2px rgba(28,12,6,.3)' }}>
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
      <div style={{ fontFamily: 'var(--display)', fontSize: 76, fontWeight: 900, lineHeight: 1, textAlign: 'center', color: '#efe7da', fontVariantNumeric: 'tabular-nums' }}>49.52</div>
      <div style={{ position: 'relative', height: 10, borderRadius: 2, background: 'linear-gradient(90deg, #3e9c68 0 50%, #ff4d2e 50% 100%)' }}>
        <span style={{ position: 'absolute', left: '49.5%', top: -7, width: 10, height: 24, borderRadius: 2, background: '#efe7da', transform: 'translateX(-50%)' }} />
      </div>
    </div>
  );
}

function MiniWheel() {
  const n = 37;
  return (
    <svg width="160" height="160" viewBox="-50 -50 100 100" style={{ animation: 'spin 40s linear infinite' }}>
      <circle r="50" fill="#3a2a17" />
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const p = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
        return <path key={i} d={`M0 0L${p(a0, 46)}A46 46 0 0 1 ${p(a1, 46)}Z`} fill={i === 0 ? '#0d7a4c' : i % 2 ? '#c21a2c' : '#1a1714'} stroke="#b58e4c" strokeWidth=".4" />;
      })}
      <circle r="24" fill="#1a1613" stroke="#b58e4c" strokeWidth="1.5" />
      <circle r="6" fill="#b58e4c" />
    </svg>
  );
}
