import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { api } from '../api';
import { getSocket } from '../socket';
import { stamp } from '../format';

export default function Notifications() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const box = useRef(null);

  const load = useCallback(() => api('/notifications').then(setData).catch(() => {}), []);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    const s = getSocket();
    if (s) s.on('notification', load);
    return () => { clearInterval(t); if (s) s.off('notification', load); };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && data.unread) { await api('/notifications/read', { method: 'POST' }).catch(() => {}); setTimeout(load, 1500); }
  };

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`} aria-expanded={open}>
        <Bell size={22} />
        {data.unread > 0 && <span className="dot">{data.unread}</span>}
      </button>
      {open && (
        <div className="pop" role="dialog" aria-label="Notifications">
          <header><h3>Notifications</h3></header>
          {data.notifications.length === 0 ? (
            <p className="muted small" style={{ padding: 20 }}>Nothing yet. Deposit confirmations and reminders show up here.</p>
          ) : (
            <ul>
              {data.notifications.map((n) => (
                <li key={n.notification_id} className={n.read_at ? '' : 'unread'}>
                  {n.trip_id ? <Link to={`/trips/${n.trip_id}`} onClick={() => setOpen(false)} style={{ textDecoration: 'none' }}>{n.body}</Link> : n.body}
                  <div className="xs muted" style={{ marginTop: 2 }}>{stamp(n.created_at)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
