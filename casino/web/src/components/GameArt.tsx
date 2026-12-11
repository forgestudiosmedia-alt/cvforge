import { SlotIcon } from './SlotIcon';
import { PlayingCard } from './PlayingCard';

export function GameArt({ id }: { id: string }) {
  if (id === 'slots') return (
    <div style={{ display: 'flex', gap: 6, transform: 'translateY(-18%)' }}>
      {(['seven', 'wild', 'seven'] as const).map((s, i) => (
        <div key={i} style={{ width: 66, height: 66, background: 'rgba(0,0,0,.25)', borderRadius: 14, display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 52, height: 52 }}><SlotIcon s={s} /></div>
        </div>
      ))}
    </div>
  );
  if (id === 'roulette') return (
    <div style={{ transform: 'translateY(-18%)' }}><MiniWheel /></div>
  );
  if (id === 'blackjack') return (
    <div className="cards" style={{ transform: 'translateY(-18%) rotate(-6deg)' }}>
      <PlayingCard c={0} /><PlayingCard c={25} />
    </div>
  );
  return (
    <div style={{ transform: 'translateY(-18%)', fontSize: 64, fontWeight: 800, letterSpacing: '-0.04em', textShadow: '0 10px 40px rgba(0,0,0,.4)' }}>
      49.52
    </div>
  );
}

function MiniWheel() {
  const n = 37;
  return (
    <svg width="150" height="150" viewBox="-50 -50 100 100" style={{ animation: 'spin 30s linear infinite' }}>
      {Array.from({ length: n }, (_, i) => {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const p = (a: number, r: number) => `${Math.sin(a) * r} ${-Math.cos(a) * r}`;
        return <path key={i} d={`M0 0L${p(a0, 48)}A48 48 0 0 1 ${p(a1, 48)}Z`} fill={i === 0 ? '#13945f' : i % 2 ? '#c9303f' : '#1b1f2e'} stroke="#d4af37" strokeWidth=".4" />;
      })}
      <circle r="22" fill="#0b1512" stroke="#d4af37" strokeWidth="1.5" />
    </svg>
  );
}
