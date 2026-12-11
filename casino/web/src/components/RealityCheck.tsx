import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../state';
import { Modal } from './Modal';

/** Muistuttaa säännöllisesti pelatusta ajasta ja session tuloksesta. */
export function RealityCheck() {
  const { user, money, refresh } = useApp();
  const [show, setShow] = useState<{ minutes: number; net: number; rounds: number } | null>(null);
  const nav = useNavigate();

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
    <Modal title="Muistutus peliajasta">
      <div className="stack">
        <p className="muted">Olet pelannut <b style={{ color: 'var(--text)' }}>{show.minutes} minuuttia</b> tämän kirjautumisen aikana.</p>
        <div className="card stat-list">
          <div><span>Kierroksia</span><span>{show.rounds}</span></div>
          <div><span>Tulos</span><span style={{ color: show.net >= 0 ? 'var(--green)' : '#ffb3bf' }}>{show.net >= 0 ? '+' : ''}{money(show.net)}</span></div>
        </div>
        <div className="row">
          <button className="btn primary block" onClick={() => setShow(null)}>Jatka pelaamista</button>
          <button className="btn block" onClick={async () => { await api.post('/auth/logout'); await refresh(); setShow(null); nav('/'); }}>Lopeta</button>
        </div>
        <button className="btn ghost sm" onClick={() => { setShow(null); nav('/responsible'); }}>Aseta pelirajoja</button>
      </div>
    </Modal>
  );
}
