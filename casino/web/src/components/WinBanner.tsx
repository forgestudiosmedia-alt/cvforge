import { useApp } from '../state';

export function WinBanner({ amount, label }: { amount: number; label?: string }) {
  const { money } = useApp();
  return (
    <div className="result-banner">
      <div className="small muted">{label ?? 'Voitit'}</div>
      <div className="amount">{money(amount)}</div>
    </div>
  );
}
