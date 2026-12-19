import { useApp } from '../state';
import { useLang } from '../i18n';

export function WinBanner({ amount, label }: { amount: number; label?: string }) {
  const { money } = useApp();
  const { t } = useLang();
  return (
    <div className="result-banner">
      <div className="small muted">{label ?? t('Voitit', 'You won')}</div>
      <div className="amount">{money(amount)}</div>
    </div>
  );
}
