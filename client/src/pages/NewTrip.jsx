import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../toast';
import { fromLocalInput, toLocalInput, kes } from '../format';
import { PLACES, placeKeyFor } from '../data/places';
import { PlacePicture } from '../components/Photo';

const CHIPS = Object.values(PLACES).map((p) => ({ name: p.name, short: p.short, lat: p.lat, lng: p.lng }));

const inDays = (n, h, m = 0) => { const d = new Date(Date.now() + n * 86400000); d.setHours(h, m, 0, 0); return d; };

export default function NewTrip() {
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const preset = PLACES[params.get('place')];
  const [kind, setKind] = useState('group');
  const [destination, setDestination] = useState(preset ? preset.name : '');
  const [coords, setCoords] = useState(preset ? { lat: preset.lat, lng: preset.lng } : null);
  const [title, setTitle] = useState(preset ? `${preset.short} trip` : '');
  const [departure, setDeparture] = useState(toLocalInput(inDays(28, 7)));
  const [buffer, setBuffer] = useState(5);
  const [deposit, setDeposit] = useState('2000');
  const [deadline, setDeadline] = useState(toLocalInput(inDays(14, 18)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const previewKey = destination.trim().length > 1 ? placeKeyFor(destination) : null;

  const problems = useMemo(() => {
    const dep = new Date(departure); const dl = new Date(deadline);
    if (Number.isNaN(dep.getTime()) || dep <= new Date()) return 'Choose a departure date in the future.';
    if (kind === 'group' && (Number.isNaN(dl.getTime()) || dl <= new Date())) return 'The deposit deadline must be in the future.';
    if (kind === 'group' && dl >= dep) return 'The deposit deadline must be before the departure date.';
    return '';
  }, [departure, deadline, kind]);

  const pick = (p) => { setDestination(p.name); setCoords(p); if (!title) setTitle(`${p.short} trip`); };

  const submit = async (e) => {
    e.preventDefault();
    if (destination.trim().length < 2) return setError('Enter a destination.');
    if (problems) return setError(problems);
    setBusy(true); setError('');
    try {
      const body = {
        title: title.trim() || `${destination.trim()} trip`, destination: destination.trim(),
        dest_lat: coords ? coords.lat : null, dest_lng: coords ? coords.lng : null,
        departure_at: fromLocalInput(departure), buffer_percent: buffer,
      };
      if (kind === 'group') body.group = { deposit_amount: Number(deposit) || 0, deposit_deadline: fromLocalInput(deadline) };
      const r = await api('/trips', { method: 'POST', body });
      toast('Trip created. Add stays, transport and activities next.');
      nav(`/trips/${r.trip_id}`);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Plan a trip</h1><p>Where and when first. Everything else can change later.</p></div></div>
      <form className="form-wrap" onSubmit={submit} noValidate>
        <section className="form-section">
          <h2>Where and when</h2>
          <div className="type-chips" role="group" aria-label="Popular destinations">
            {CHIPS.map((p) => <button type="button" key={p.name} className="chip-btn" aria-pressed={destination === p.name} onClick={() => pick(p)}>{p.name}</button>)}
          </div>
          {previewKey && <div className="pic dest-preview"><PlacePicture placeKey={previewKey} eager small /><span className="dest-name">{destination}</span></div>}
          <div className="grid-2">
            <div className="field"><label htmlFor="dest">Destination</label><input id="dest" className="input" value={destination} onChange={(e) => { setDestination(e.target.value); setCoords(null); }} placeholder="Or type any place" /></div>
            <div className="field"><label htmlFor="title">Trip name</label><input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lake Nakuru weekend" /></div>
          </div>
          <div className="field" style={{ maxWidth: 320 }}><label htmlFor="dep">Leaving on</label><input id="dep" type="datetime-local" className="input" value={departure} onChange={(e) => setDeparture(e.target.value)} /></div>
        </section>

        <section className="form-section">
          <h2>Who is coming</h2>
          <div className="seg" role="group" aria-label="Trip type">
            <button type="button" aria-pressed={kind === 'solo'} onClick={() => setKind('solo')}>Just me</button>
            <button type="button" aria-pressed={kind === 'group'} onClick={() => setKind('group')}>With a group</button>
          </div>
          {kind === 'group' ? (
            <>
              <p className="muted small">Everyone who joins pays a commitment deposit by the deadline. Anyone who doesn&rsquo;t is removed, and anything they paid is refunded. The group&rsquo;s shares are then recalculated.</p>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="dep-amt">Commitment deposit</label>
                  <div className="input-affix"><span>KES</span><input id="dep-amt" className="input num" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ''))} /></div>
                  <span className="hint">{Number(deposit) ? `${kes(Number(deposit))} each to confirm a place.` : 'Leave at 0 for no deposit.'}</span>
                </div>
                <div className="field"><label htmlFor="dl">Deposit due by</label><input id="dl" type="datetime-local" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
              </div>
            </>
          ) : <p className="muted small">Save towards the trip at your own pace. You can turn on group features by creating a group trip instead.</p>}
        </section>

        <section className="form-section">
          <h2>Safety buffer</h2>
          <p className="muted small">Prices often rise while you save. A buffer adds a little extra to the budget so a price change doesn&rsquo;t leave you short.</p>
          <div className="field">
            <label htmlFor="buf">Buffer: {buffer}%</label>
            <input id="buf" type="range" min="0" max="10" step="1" value={buffer} onChange={(e) => setBuffer(Number(e.target.value))} />
            <div className="row between xs muted"><span>None</span><span>10%</span></div>
          </div>
        </section>

        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="row wrap"><button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Creating' : 'Create trip'}</button><button type="button" className="btn btn-line btn-lg" onClick={() => nav(-1)}>Cancel</button></div>
      </form>
    </>
  );
}
