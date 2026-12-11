import { cardRank, cardSuit } from '../../../shared/games';

export function PlayingCard({ c, delay = 0 }: { c: number; delay?: number }) {
  const hidden = c < 0;
  const suit = hidden ? '♠' : cardSuit(c);
  const rank = hidden ? 'A' : cardRank(c);
  const red = suit === '♥' || suit === '♦';
  return (
    <div className={`pcard ${hidden ? 'hidden' : ''}`} style={{ animationDelay: `${delay}ms` }} aria-label={hidden ? 'Piilotettu kortti' : `${rank}${suit}`}>
      <div className={`face ${red ? 'red' : ''}`}>
        <div className="corner">{rank}<small>{suit}</small></div>
        <div className="pip">{suit}</div>
        <div className="corner br">{rank}<small>{suit}</small></div>
      </div>
      <div className="back" />
    </div>
  );
}
