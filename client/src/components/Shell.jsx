import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Compass, Map as MapIcon, Mountain, Plus, CalendarCheck, ShieldCheck, LogOut, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { initial, hue } from '../format';
import Brand from './Logo';
import Notifications from './Notifications';
import CommandPalette from './CommandPalette';

function navFor(role) {
  if (role === 'vendor') return [{ to: '/vendor', label: 'Bookings', icon: CalendarCheck }, { to: '/places', label: 'Places', icon: Mountain }, { to: '/explore', label: 'Marketplace', icon: MapIcon }];
  if (role === 'admin') return [{ to: '/admin', label: 'Admin', icon: ShieldCheck }, { to: '/places', label: 'Places', icon: Mountain }, { to: '/explore', label: 'Marketplace', icon: MapIcon }];
  return [
    { to: '/', label: 'Trips', icon: Compass, end: true },
    { to: '/places', label: 'Places', icon: Mountain },
    { to: '/explore', label: 'Explore', icon: MapIcon },
    { to: '/trips/new', label: 'New trip', icon: Plus },
  ];
}

export default function Shell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const items = navFor(user.role);
  const [palette, setPalette] = useState(false);
  const closePalette = useCallback(() => setPalette(false), []);
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
  useEffect(() => {
    const onKey = (e) => {
      const typing = e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((o) => !o); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const onTrip = /^\/trips\/\d+/.test(pathname);
  const link = ({ to, label, icon: Icon, end }) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Icon size={22} aria-hidden="true" /><span>{label}</span>
    </NavLink>
  );
  return (
    <div className={`app ${onTrip ? 'no-tabbar' : ''}`}>
      <aside className="rail on-ink">
        <Brand />
        <button type="button" className="rail-search" onClick={() => setPalette(true)} aria-label="Search trips, places and pages"><Search size={18} aria-hidden="true" /><span>Search</span><kbd aria-hidden="true">{mac ? '\u2318 K' : 'Ctrl K'}</kbd></button>
        <nav aria-label="Main">{items.map(link)}</nav>
        <div className="rail-foot">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="rail-user">
              <span className={`avatar ${hue(user.user_id)}`} style={{ borderColor: 'var(--ink)' }}>{initial(user.full_name)}</span>
              <div className="who"><b>{user.full_name}</b><span>{user.role === 'vendor' ? user.business_name : user.role === 'admin' ? 'Administrator' : 'Traveller'}</span></div>
            </div>
            <div style={{ color: '#fff' }}><Notifications /></div>
          </div>
          <button className="btn btn-line btn-sm" onClick={logout}><LogOut size={16} aria-hidden="true" />Log out</button>
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <span className="grow" />
        <button className="icon-btn" onClick={() => setPalette(true)} aria-label="Search"><Search size={22} /></button>
        <Notifications />
        <button className="icon-btn" onClick={logout} aria-label="Log out"><LogOut size={22} /></button>
      </header>

      <main className="main"><div key={pathname} className="page-in"><Outlet /></div><footer className="app-foot"><Link to="/credits">Photo credits</Link></footer></main>

      <nav className="tabbar" aria-label="Main">{items.map(link)}</nav>
      <CommandPalette open={palette} onClose={closePalette} items={items} role={user.role} logout={logout} />
    </div>
  );
}
