import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Modal } from './Modal';

/** Muistuttaa säännöllisesti pelatusta ajasta ja session tuloksesta. */
export function RealityCheck() {
  const { user, money, refresh } = useApp();
  const [show, setShow] = useState<{ minutes: number; net: number; rounds: number } | null>(null);
  const nav = useNavigate();
  const { t } = useLang();

  useEffect(() => {
    if (!user?.realityCheckMinutes) return;
    const every = user.realityCheckMinutes * 60_000;
    const elapsed = Date.now() - user.sessionStartedAt;
    const next = every - (elapsed % every);
    const t = setTimeout(async () => {
      const r = await api.get<{ rounds: any[] }>('/rounds?limit=200').catch(() => ({ rounds: [] }));
      const mine = r.rounds.filter((x) => x.created_at >= user.sessionStartedAt);
      setShow({
        minutes: Math.round((Date.now() - user.sessionStartedAt) / 60_000),
        net: mine.reduce((a, x) => a + x.payout - x.stake, 0),
        rounds: mine.length,
      });
    }, next);
    return () => clearTimeout(t);
  }, [user?.realityCheckMinutes, user?.sessionStartedAt, show]);

  if (!show) return null;
  return (
    <Modal title={t('Muistutus peliajasta', 'Reality check')}>
      <div className="stack">
        <p className="muted">{t('Olet pelannut', 'You have played for')} <b style={{ color: 'var(--text)' }}>{show.minutes} {t('minuuttia', 'minutes')}</b> {t('tämän kirjautumisen aikana.', 'during this session.')}</p>
        <div className="card stat-list">
          <div><span>{t('Kierroksia', 'Rounds')}</span><span>{show.rounds}</span></div>
          <div><span>{t('Tulos', 'Net result')}</span><span style={{ color: show.net >= 0 ? 'var(--green)' : 'var(--red)' }}>{show.net >= 0 ? '+' : ''}{money(show.net)}</span></div>
        </div>
        <div className="row">
          <button className="btn primary block" onClick={() => setShow(null)}>{t('Jatka pelaamista', 'Keep playing')}</button>
          <button className="btn block" onClick={async () => { await api.post('/auth/logout'); await refresh(); setShow(null); nav('/'); }}>{t('Lopeta', 'Stop')}</button>
        </div>
        <button className="btn ghost sm" onClick={() => { setShow(null); nav('/responsible'); }}>{t('Aseta pelirajoja', 'Set limits')}</button>
      </div>
    </Modal>
  );
}
