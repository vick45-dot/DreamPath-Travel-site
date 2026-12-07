import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApi } from '../hooks';
import { useAuth } from '../auth';
import MapView from '../components/MapView';
import AddToTripSheet from '../components/AddToTripSheet';
import ListingCard from '../components/ListingCard';
import { kes } from '../format';

export const priceLabel = (l) => `${kes(l.price)} ${l.price_basis === 'per_person' ? 'per person' : 'for the group'}`;

export default function Explore() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const tripParam = params.get('trip');
  const [type, setType] = useState('all');
  const [q, setQ] = useState(params.get('q') || '');
  const [dq, setDq] = useState(params.get('q') || '');
  const [view, setView] = useState('list');
  const [adding, setAdding] = useState(null);

  useEffect(() => { const t = setTimeout(() => setDq(q), 250); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams();
  if (type !== 'all') qs.set('type', type);
  if (dq.trim()) qs.set('q', dq.trim());
  const { data, loading } = useApi(`/listings?${qs}`);
  const trips = useApi(user.role === 'traveller' ? '/trips' : null);
  const mine = ((trips.data && trips.data.trips) || []).filter((t) => t.is_admin && t.status === 'saving' && t.my_status !== 'pruned');
  const target = mine.find((t) => String(t.trip_id) === tripParam);
  const listings = data ? data.listings : [];
  const canAdd = user.role === 'traveller';
  const points = useMemo(() => listings.map((l, i) => ({ id: l.listing_id, n: i + 1, lat: l.latitude, lng: l.longitude, label: l.name, type: l.type })), [listings]);

  const choose = (l) => setAdding(l);

  return (
    <>
      <div className="page-head"><div><h1>Explore</h1><p>Stays, rides and activities from approved local vendors.</p></div></div>
      {target && <div className="banner info" style={{ marginBottom: 18 }}><span>Adding to <b>{target.title}</b>. Pick something and set the time.</span><Link to={`/trips/${target.trip_id}`} className="end" style={{ fontWeight: 650 }}>Back to trip</Link></div>}
      <div className="filters">
        <div className="seg" role="group" aria-label="Type">
          {[['all', 'All'], ['stay', 'Stays'], ['transport', 'Transport'], ['activity', 'Activities']].map(([k, l]) => <button key={k} aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>)}
        </div>
        <div className="search"><Search size={18} aria-hidden="true" /><input className="input" type="search" aria-label="Search listings" placeholder="Search by name or town" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="seg end" role="group" aria-label="View">
          <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          <button aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
        </div>
      </div>

      {view === 'map' && listings.length > 0 && <div style={{ marginBottom: 18 }}><MapView tall points={points} legs={[]} onSelect={(p) => canAdd && choose(listings.find((l) => l.listing_id === p.id))} /></div>}

      {loading && !data ? <div className="listings">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}</div>
        : listings.length === 0 ? (
          <div className="panel empty"><h3>No matches</h3><p>Try a different word or clear the filters to see everything.</p><button className="btn btn-quiet" onClick={() => { setType('all'); setQ(''); }}>Clear filters</button></div>
        ) : (
          <div className="listings">
            {listings.map((l, i) => <ListingCard key={l.listing_id} l={l} i={i} canAdd={canAdd} onAdd={choose} />)}
          </div>
        )}

      {adding && <AddToTripSheet listing={adding} trips={mine} defaultTripId={target ? target.trip_id : undefined} onClose={() => setAdding(null)} onAdded={(id) => { if (tripParam) nav(`/trips/${id}`); }} />}
    </>
  );
}
