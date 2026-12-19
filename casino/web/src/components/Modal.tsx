import { useEffect, type ReactNode } from 'react';
import { useLang } from '../i18n';

export function Modal({ title, onClose, children, width }: { title: ReactNode; onClose?: () => void; children: ReactNode; width?: number }) {
  const { t } = useLang();
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" style={width ? { width: `min(${width}px, 100%)` } : undefined} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>{title}</h2>
          {onClose && <button className="btn ghost icon-btn" onClick={onClose} aria-label={t('Sulje', 'Close')}>✕</button>}
        </div>
        {children}
      </div>
    </div>
  );
}
