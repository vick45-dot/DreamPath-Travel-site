import { useState } from 'react';
import { Plus, Check, X as XIcon } from 'lucide-react';
import { api } from '../api';
import { useApi } from '../hooks';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import Sheet from '../components/Sheet';
import ConfirmSheet from '../components/ConfirmSheet';
import { TYPE_LABEL } from '../components/icons';
import { ListingPicture } from '../components/Photo';
import { kes, stamp, shortDate, timeOf } from '../format';

const PLACES = [
  ['Nakuru town', -0.3031, 36.08], ['Lake Nakuru gate', -0.3667, 36.0833], ['Menengai Crater', -0.2, 36.07],
  ['Naivasha', -0.7716, 36.3636], ['Hell\u2019s Gate', -0.9, 36.317], ['Nairobi', -1.2864, 36.8272],
];

/** Shrink a chosen photo in the browser so uploads stay small and quick on mobile data. */
async function shrinkPhoto(file, maxWidth = 1400) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPEG, PNG or WebP photo.');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bmp.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function ListingSheet({ listing, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(listing ? { ...listing, price: String(listing.price), latitude: String(listing.latitude), longitude: String(listing.longitude) } : { type: 'stay', name: '', description: '', price: '', price_basis: 'per_person', town: '', latitude: '', longitude: '' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null); const [dropPhoto, setDropPhoto] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const choosePhoto = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { setPhoto(await shrinkPhoto(file)); setDropPhoto(false); setError(''); } catch (err) { setError(err.message); }
  };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const body = { type: f.type, name: f.name, description: f.description, price: Number(f.price), price_basis: f.price_basis, town: f.town, latitude: Number(f.latitude), longitude: Number(f.longitude) };
    if (!f.latitude || !f.longitude || Number.isNaN(body.latitude) || Number.isNaN(body.longitude)) { setBusy(false); return setError('Choose a location so travellers can see it on the map.'); }
    try {
      const saved = await api(listing ? `/listings/${listing.listing_id}` : '/listings', { method: listing ? 'PATCH' : 'POST', body });
      const id = listing ? listing.listing_id : saved.listing_id;
      if (photo) await api(`/listings/${id}/image`, { method: 'POST', body: { data: photo } });
      else if (dropPhoto && listing && listing.image_path) await api(`/listings/${id}/image`, { method: 'DELETE' });
      toast(listing ? 'Listing updated.' : 'Listing added.'); onSaved(); onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Sheet title={listing ? 'Edit listing' : 'New listing'} onClose={onClose} wide>
      <form className="stack" style={{ '--gap': '14px' }} onSubmit={submit} noValidate>
        <div className="seg block" role="group" aria-label="Type">{['stay', 'transport', 'activity'].map((t) => <button type="button" key={t} aria-pressed={f.type === t} onClick={() => setF((x) => ({ ...x, type: t }))}>{TYPE_LABEL[t]}</button>)}</div>
        <div className="field">
          <span className="label">Photo</span>
          <div className="photo-pick">
            <div className="pic photo-preview">
              {photo ? <img className="pic-img" src={photo} alt="Your new photo" />
                : !dropPhoto && listing && listing.image_path ? <img className="pic-img" src={listing.image_path} alt={listing.name} />
                : <ListingPicture listing={{ type: f.type, name: f.name, listing_id: listing && listing.listing_id }} small />}
            </div>
            <div className="stack" style={{ '--gap': '8px' }}>
              <label className="btn btn-quiet btn-sm" htmlFor="l-photo">{photo || (listing && listing.image_path && !dropPhoto) ? 'Change photo' : 'Add a photo'}</label>
              <input id="l-photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
              {(photo || (listing && listing.image_path && !dropPhoto)) && <button type="button" className="btn btn-line btn-sm" onClick={() => { setPhoto(null); setDropPhoto(true); }}>Remove photo</button>}
              <span className="hint">Show travellers your real place, vehicle or activity. Without your own photo they see a real example photo of that kind of thing, clearly labelled.</span>
            </div>
          </div>
        </div>
        <div className="field"><label htmlFor="l-name">Name</label><input id="l-name" className="input" value={f.name} onChange={set('name')} /></div>
        <div className="field"><label htmlFor="l-desc">Description</label><textarea id="l-desc" className="textarea" value={f.description} onChange={set('description')} /></div>
        <div className="grid-2">
          <div className="field"><label htmlFor="l-price">Price</label><div className="input-affix"><span>KES</span><input id="l-price" className="input num" inputMode="numeric" value={f.price} onChange={(e) => setF((x) => ({ ...x, price: e.target.value.replace(/\D/g, '') }))} /></div></div>
          <div className="field"><label htmlFor="l-basis">Price applies</label><select id="l-basis" className="select" value={f.price_basis} onChange={set('price_basis')}><option value="per_person">Per person</option><option value="flat">To the whole group</option></select></div>
        </div>
        <div className="field"><label htmlFor="l-town">Town or area</label><input id="l-town" className="input" value={f.town} onChange={set('town')} /></div>
        <div className="field">
          <span className="label">Location</span>
          <div className="type-chips">{PLACES.map(([n, la, lo]) => <button type="button" key={n} className="chip-btn" aria-pressed={Number(f.latitude) === la && Number(f.longitude) === lo} onClick={() => setF((x) => ({ ...x, latitude: String(la), longitude: String(lo), town: x.town || n }))}>{n}</button>)}</div>
          <div className="grid-2"><input className="input num" aria-label="Latitude" placeholder="Latitude, e.g. -0.3031" value={f.latitude} onChange={set('latitude')} /><input className="input num" aria-label="Longitude" placeholder="Longitude, e.g. 36.0800" value={f.longitude} onChange={set('longitude')} /></div>
          <span className="hint">Tip: right-click your premises on Google Maps or OpenStreetMap to copy exact coordinates.</span>
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Saving' : 'Save listing'}</button>
      </form>
    </Sheet>
  );
}

export default function Vendor() {
  const { user } = useAuth();
  const toast = useToast();
  const me = useApi('/auth/me');
  const bookings = useApi('/vendor/bookings');
  const listings = useApi('/listings/mine');
  const [tab, setTab] = useState('requests');
  const [editing, setEditing] = useState(undefined);
  const [removing, setRemoving] = useState(null);

  const status = me.data ? me.data.user.vendor_status : user.vendor_status;
  const list = bookings.data ? bookings.data.bookings : [];
  const waiting = list.filter((b) => b.status === 'requested').length;

  const respond = async (id, decision) => {
    try { await api(`/vendor/bookings/${id}/respond`, { method: 'POST', body: { decision } }); toast(decision === 'confirm' ? 'Booking confirmed.' : 'Booking declined.'); bookings.reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };
  const remove = async () => {
    try { await api(`/listings/${removing.listing_id}`, { method: 'DELETE' }); toast('Listing removed.'); setRemoving(null); listings.reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };

  return (
    <>
      <div className="page-head"><div><h1>{user.business_name}</h1><p>Booking requests from groups, and the listings travellers see.</p></div><button className="btn btn-primary" onClick={() => setEditing(null)}><Plus size={18} aria-hidden="true" />New listing</button></div>
      {status === 'pending' && <div className="banner warn" style={{ marginBottom: 18 }}><span><b>Waiting for approval.</b> Your listings are hidden from travellers until a DreamPath admin approves your business.</span></div>}
      {status === 'suspended' && <div className="banner bad" style={{ marginBottom: 18 }}><span>Your business is suspended. Contact DreamPath support.</span></div>}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'requests'} onClick={() => setTab('requests')}>Requests{waiting > 0 ? ` (${waiting})` : ''}</button>
        <button role="tab" aria-selected={tab === 'listings'} onClick={() => setTab('listings')}>Listings</button>
      </div>

      {tab === 'requests' && (list.length === 0
        ? <div className="panel empty"><h3>No booking requests yet</h3><p>When a group locks in a trip that includes one of your listings, the request shows up here.</p></div>
        : <div className="stack">{list.map((b) => (
            <div className="panel" key={b.booking_id}>
              <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
                <div><h3>{b.title}</h3><p className="small muted">{b.trip_title}, {b.group_size} {b.group_size === 1 ? 'person' : 'people'}</p><p className="small muted">{shortDate(b.start_at)}, {timeOf(b.start_at)} to {shortDate(b.end_at)}, {timeOf(b.end_at)}</p></div>
                <div className="center" style={{ textAlign: 'right' }}><b className="display num" style={{ fontSize: '1.3rem' }}>{kes(b.amount)}</b><div className="xs muted">Requested {stamp(b.requested_at)}</div></div>
              </div>
              {b.status === 'requested'
                ? <div className="row wrap" style={{ marginTop: 14, '--gap': '10px' }}><button className="btn btn-ink" onClick={() => respond(b.booking_id, 'confirm')}><Check size={18} aria-hidden="true" />Confirm</button><button className="btn btn-danger" onClick={() => respond(b.booking_id, 'decline')}><XIcon size={18} aria-hidden="true" />Decline</button></div>
                : <span className={`chip ${b.status === 'confirmed' ? 'ok' : 'bad'}`} style={{ marginTop: 12 }}>{b.status === 'confirmed' ? 'Confirmed' : 'Declined'}</span>}
            </div>))}</div>)}

      {tab === 'listings' && ((listings.data && listings.data.listings.length === 0)
        ? <div className="panel empty"><h3>No listings yet</h3><p>Add a room, a vehicle or an activity with a price and a location.</p><button className="btn btn-primary" onClick={() => setEditing(null)}>Add a listing</button></div>
        : <div className="panel flush scroll-x"><table className="table"><thead><tr><th><span className="sr-only">Photo</span></th><th>Name</th><th>Type</th><th>Price</th><th>Town</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {((listings.data && listings.data.listings) || []).map((l) => (
              <tr key={l.listing_id}><td style={{ width: 84 }}><div className="pic table-thumb"><ListingPicture listing={l} small tag={false} /></div></td><td><b>{l.name}</b></td><td>{TYPE_LABEL[l.type]}</td><td className="num">{kes(l.price)} {l.price_basis === 'per_person' ? 'pp' : 'flat'}</td><td>{l.town}</td>
                <td><div className="row" style={{ '--gap': '6px', justifyContent: 'flex-end' }}><button className="btn btn-quiet btn-sm" onClick={() => setEditing(l)}>Edit</button><button className="btn btn-danger btn-sm" onClick={() => setRemoving(l)}>Remove</button></div></td></tr>))}
          </tbody></table></div>)}

      {editing !== undefined && <ListingSheet listing={editing} onClose={() => setEditing(undefined)} onSaved={listings.reload} />}
      {removing && <ConfirmSheet title="Remove this listing?" message={`${removing.name} will no longer be offered to travellers. Trips that already include it are not affected.`} confirmLabel="Remove" danger onConfirm={remove} onClose={() => setRemoving(null)} />}
    </>
  );
}
