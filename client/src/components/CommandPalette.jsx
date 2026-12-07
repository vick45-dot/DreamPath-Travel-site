import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, ImageIcon, LogOut, MapPin, Mountain, Search, Compass } from 'lucide-react';
import { api } from '../api';
import { PLACES } from '../data/places';

const words = (s) => s.toLowerCase().split(/\s+/).filter(Boolean);

/** Quick search: press Ctrl+K (or Cmd+K, or "/") anywhere in the app to jump to a trip, a place or a page. */
export default function CommandPalette({ open, onClose, items, role, logout }) {
  const nav = useNavigate();
  const input = useRef(null);
  const list = useRef(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [trips, setTrips] = useState([]);

  useEffect(() => {
    if (!open) return undefined;
    setQ(''); setActive(0);
    const before = document.activeElement;
    const t = setTimeout(() => input.current && input.current.focus(), 30);
    let live = true;
    if (role === 'traveller') api('/trips').then((r) => { if (live) setTrips(r.trips || []); }).catch(() => {});
    return () => { live = false; clearTimeout(t); if (before && before.focus) before.focus(); };
  }, [open, role]);

  const all = useMemo(() => {
    const go = (to) => () => { onClose(); nav(to); };
    const out = [];
    items.forEach((i) => out.push({ group: 'Go to', label: i.label, hint: '', icon: i.icon, run: go(i.to) }));
    out.push({ group: 'Go to', label: 'Photo credits', hint: 'Where each photo came from', icon: ImageIcon, run: go('/credits') });
    trips.forEach((t) => out.push({ group: 'Your trips', label: t.title, hint: t.destination, icon: Compass, run: go(`/trips/${t.trip_id}`) }));
    Object.entries(PLACES).forEach(([key, p]) => out.push({ group: 'Places', label: p.name, hint: p.region, icon: key === 'kenya' ? Mountain : MapPin, run: go(`/places/${key}`) }));
    out.push({ group: 'Account', label: 'Log out', hint: '', icon: LogOut, run: () => { onClose(); logout(); } });
    return out;
  }, [items, trips, nav, onClose, logout]);

  const shown = useMemo(() => {
    const w = words(q);
    if (!w.length) return all.filter((r) => r.group !== 'Account').slice(0, 14);
    return all.map((r) => {
      const hay = `${r.label} ${r.hint}`.toLowerCase();
      if (!w.every((x) => hay.includes(x))) return null;
      return { r, score: (r.label.toLowerCase().startsWith(w[0]) ? 0 : 1) };
    }).filter(Boolean).sort((a, b) => a.score - b.score).map((x) => x.r).slice(0, 12);
  }, [all, q]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    const el = list.current && list.current.querySelector('[aria-selected="true"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }, [active, shown]);

  if (!open) return null;

  const key = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (shown.length ? (a + 1) % shown.length : 0)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (shown.length ? (a - 1 + shown.length) % shown.length : 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) shown[active].run(); }
    else if (e.key === 'Tab') e.preventDefault();
  };

  let lastGroup = '';
  return createPortal(
    <div className="cmdk-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Quick search" onKeyDown={key}>
        <div className="cmdk-in">
          <Search size={20} aria-hidden="true" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search trips, places and pages" autoComplete="off" spellCheck="false"
            role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={shown[active] ? `cmdk-o-${active}` : undefined} aria-label="Search" />
        </div>
        <ul id="cmdk-list" role="listbox" ref={list} aria-label="Results">
          {shown.length === 0 && <li className="cmdk-empty" role="presentation">Nothing matches &ldquo;{q}&rdquo;. Try a place name or the name of a trip.</li>}
          {shown.map((r, i) => {
            const head = r.group !== lastGroup; lastGroup = r.group;
            const Icon = r.icon;
            return (
              <li key={`${r.group}-${r.label}-${i}`} role="presentation">
                {head && <div className="cmdk-group" role="presentation">{r.group}</div>}
                <div id={`cmdk-o-${i}`} role="option" aria-selected={i === active} className={`cmdk-opt ${i === active ? 'on' : ''}`} onMouseMove={() => active !== i && setActive(i)} onClick={r.run}>
                  <Icon size={18} aria-hidden="true" /><span className="cmdk-label">{r.label}</span>{r.hint && <span className="cmdk-hint">{r.hint}</span>}
                  {i === active && <CornerDownLeft size={15} aria-hidden="true" className="cmdk-enter" />}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="cmdk-foot">Up and down to move. Enter to open. Esc to close.</div>
      </div>
    </div>,
    document.body,
  );
}
