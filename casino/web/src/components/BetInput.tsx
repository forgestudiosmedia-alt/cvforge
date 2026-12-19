import { locale, useLang } from '../i18n';
import { useApp } from '../state';
import { sound } from '../sound';

/** Panosvalitsin: arvo minor-yksiköissä (sentteinä). */
export function BetInput({ value, onChange, step = 10, disabled }: { value: number; onChange: (v: number) => void; step?: number; disabled?: boolean }) {
  const { meta, user } = useApp();
  const { t } = useLang();
  const min = Math.max(meta?.limits.minBet ?? 10, step);
  const max = Math.min(meta?.limits.maxBet ?? 50000, user?.balance ?? Infinity);
  const clamp = (v: number) => Math.max(min, Math.min(meta?.limits.maxBet ?? 50000, Math.round(v / step) * step));
  const set = (v: number) => { sound.click(); onChange(clamp(v)); };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="label">{t('Panos', 'Stake')}</span>
      <div className="bet-input">
        <button className="btn icon-btn" disabled={disabled} onClick={() => set(value / 2)} aria-label={t('Puolita', 'Halve')}>½</button>
        <input
          className="input" inputMode="decimal" disabled={disabled}
          value={(value / 100).toFixed(2)}
          onChange={(e) => { const n = Math.round(parseFloat(e.target.value.replace(',', '.')) * 100); if (!Number.isNaN(n)) onChange(n); }}
          onBlur={() => onChange(clamp(value))}
        />
        <button className="btn icon-btn" disabled={disabled} onClick={() => set(value * 2)} aria-label={t('Tuplaa', 'Double')}>2×</button>
      </div>
      <div className="chip-row">
        {[10, 100, 500, 1000, 5000].filter((v) => v >= min).map((v) => (
          <button key={v} className="btn sm" disabled={disabled} onClick={() => set(v)}>{(v / 100).toLocaleString(locale())}</button>
        ))}
        <button className="btn sm" disabled={disabled || max < min} onClick={() => set(Math.floor(max / step) * step)}>Max</button>
      </div>
    </div>
  );
}
