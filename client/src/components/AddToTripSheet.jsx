import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useToast } from '../toast';
import Sheet from './Sheet';
import { ListingPicture } from './Photo';
import { kes, fromLocalInput, toLocalInput, dayLabel } from '../format';

function defaults(type, departure, quantity) {
  const d = new Date(departure);
  const at = (days, h, m = 0) => { const x = new Date(d); x.setDate(x.getDate() + days); x.setHours(h, m, 0, 0); return x; };
  if (type === 'stay') return [at(0, 14), at(quantity, 10)];
  if (type === 'transport') return [new Date(d), new Date(d.getTime() + 2 * 3600000)];
  return [at(0, 9), at(0, 12)];
}

/** Add a marketplace listing to one of the viewer's own trips. */
export default function AddToTripSheet({ listing, trips, defaultTripId, onClose, onAdded }) {
  const toast = useToast();
  const [tripId, setTripId] = useState(String(defaultTripId || (trips[0] && trips[0].trip_id) || ''));
  const trip = trips.find((t) => String(t.trip_id) === tripId);
  const [quantity, setQuantity] = useState(listing.type === 'stay' ? 2 : 1);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!trip) return;
    const [s, e] = defaults(listing.type, trip.departure_at, quantity);
    setStart(toLocalInput(s)); setEnd(toLocalInput(e));
  }, [tripId]); // eslint-disable-line react-hooks/exhaustive-deps

  const perPerson = listing.price_basis === 'per_person';
  const preview = useMemo(() => listing.price * quantity, [listing, quantity]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api(`/trips/${tripId}/itinerary`, { method: 'POST', body: { listing_id: listing.listing_id, start_at: fromLocalInput(start), end_at: fromLocalInput(end), quantity } });
      toast(`Added ${listing.name} to ${trip.title}.`);
      onAdded && onAdded(tripId);
      onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };

  if (!trips.length) {
    return (
      <Sheet title="Add to a trip" onClose={onClose}>
        <p>You don&rsquo;t organise any open trips yet. Create a trip first, then come back to add this.</p>
      </Sheet>
    );
  }
  return (
    <Sheet title="Add to itinerary" onClose={onClose}>
      <form className="stack" style={{ '--gap': '16px' }} onSubmit={submit} noValidate>
        <div className="pic sheet-pic"><ListingPicture listing={listing} /></div>
        <div><h3>{listing.name}</h3><p className="muted small">{listing.business_name}, {listing.town}</p></div>
        {trips.length > 1 && (
          <div className="field"><label htmlFor="trip-pick">Trip</label>
            <select id="trip-pick" className="select" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              {trips.map((t) => <option key={t.trip_id} value={t.trip_id}>{t.title}</option>)}
            </select>
          </div>
        )}
        <div className="grid-2">
          <div className="field"><label htmlFor="st">Starts</label><input id="st" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div className="field"><label htmlFor="en">Ends</label><input id="en" type="datetime-local" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        </div>
        <div className="field" style={{ maxWidth: 200 }}>
          <label htmlFor="qty">{listing.type === 'stay' ? 'Nights' : 'Quantity'}</label>
          <input id="qty" className="input num" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(60, Number(e.target.value.replace(/\D/g, '')) || 1)))} />
        </div>
        <div className="share">
          <span className="small muted">{perPerson ? 'Adds to each person\u2019s share' : 'Shared across the group'}</span>
          <b>{kes(preview)}{perPerson ? ' each' : ' in total'}</b>
          {start && <span className="xs muted">Starts {dayLabel(fromLocalInput(start))}</span>}
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Adding' : 'Add to itinerary'}</button>
      </form>
    </Sheet>
  );
}
