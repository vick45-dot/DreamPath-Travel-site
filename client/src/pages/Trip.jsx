import { celebrate } from '../components/celebrate';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, Copy, Lock, MapPin, MessageCircle, Plus, Send, Trash2, UserMinus } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useApi, useTripEvents } from '../hooks';
import { useToast } from '../toast';
import Trail from '../components/Trail';
import Countdown from '../components/Countdown';
import MapView from '../components/MapView';
import Sheet from '../components/Sheet';
import PayDialog from '../components/PayDialog';
import ConfirmSheet from '../components/ConfirmSheet';
import { TYPE_LABEL } from '../components/icons';
import { ListingPicture } from '../components/Photo';
import { PHOTOS } from '../data/photos';
import { PLACES, placeKeyFor } from '../data/places';
import HeroArt from '../components/HeroArt';
import { dayKey, dayLabel, departureLabel, dueIn, duration, fromLocalInput, hue, initial, kes, stamp, timeOf, toLocalInput } from '../format';

/* ------------------------------------------------------------------ hero */
function Hero({ d, user, children }) {
  const { trip, me, summary } = d;
  const pct = Math.round(summary.progress * 100);
  const removed = me.status === 'pruned' || me.status === 'left';
  const chip =
    trip.status === 'cancelled' ? <span className="chip bad">Cancelled</span>
    : trip.status === 'locked' ? <span className="chip ok">Locked in</span>
    : <span className="chip on-dark">{trip.is_group ? `${summary.n} ${summary.n === 1 ? 'person' : 'people'}` : 'Solo trip'}</span>;
  return (
    <section className="hero" aria-label="Trip progress">
      <HeroArt destination={trip.destination} />
      <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
        <div><h1>{trip.title}</h1><div className="where"><MapPin size={16} aria-hidden="true" />{trip.destination}</div></div>
        {chip}
      </div>
      {removed ? (
        <div className="saved" style={{ marginTop: 14 }}>
          <div className="xs" style={{ color: '#b9d2cd' }}>Was leaving {departureLabel(trip.departure_at)}</div>
        </div>
      ) : (
        <>
          <div style={{ margin: '16px 0 4px' }}><Trail progress={summary.progress} initial={initial(user.full_name)} label={`${pct}% of the group's goal is saved`} /></div>
          <div className="hero-foot">
            <div className="saved">
              {summary.target > 0 ? <><b>{kes(summary.covered || 0)}</b>saved of {kes(summary.target)}</> : <span>Add something to the itinerary to set a goal.</span>}
              <div className="xs" style={{ color: '#b9d2cd', marginTop: 4 }}>Leaves {departureLabel(trip.departure_at)}</div>
            </div>
            <Countdown to={trip.departure_at} />
          </div>
        </>
      )}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ cost / share card */
function ShareCard({ d, onPay }) {
  const { trip, me, summary } = d;
  const lines = summary.items.map((it) => ({ ...it, total: (summary.item_lines.find((l) => l.item_id === it.item_id) || {}).line_total || 0 }));
  const canPay = trip.status === 'saving' && me.remaining > 0 && (me.status === 'joined' || me.status === 'committed');
  const depositDue = trip.group && me.status === 'joined' && !me.deposit_paid;
  return (
    <aside className="trip-aside stack" style={{ '--gap': '14px' }}>
      <div className="panel stack" style={{ '--gap': '14px' }}>
        <h3>Your share</h3>
        {summary.quota > 0 ? (
          <div className="share">
            <b>{kes(me.quota)}</b>
            <span className="small muted">each for {summary.n} {summary.n === 1 ? 'person' : 'people'}{trip.buffer_percent ? `, including a ${trip.buffer_percent}% buffer` : ''}</span>
            <div className="bar" aria-hidden="true"><i style={{ width: `${Math.round(me.progress * 100)}%` }} /></div>
            <span className="small">You&rsquo;ve paid {kes(me.paid)}. {me.remaining > 0 ? `${kes(me.remaining)} to go.` : 'Your share is complete.'}</span>
          </div>
        ) : <p className="muted small">Your share appears once the itinerary has something in it.</p>}
        {depositDue && (
          <div className="banner warn" role="note">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>Pay the {kes(trip.group.deposit_amount)} deposit within {dueIn(trip.group.deposit_deadline)} to keep your place. If you don&rsquo;t, you&rsquo;re removed and anything you paid is refunded.</span>
          </div>
        )}
        {canPay && <button className="btn btn-primary btn-lg btn-block" onClick={onPay}>{depositDue ? 'Pay deposit' : 'Add to savings'}</button>}
        {trip.status === 'saving' && me.remaining === 0 && summary.quota > 0 && <span className="chip ok" style={{ alignSelf: 'flex-start' }}><Check size={14} aria-hidden="true" />Paid in full</span>}
      </div>

      <div className="panel">
        <h3 style={{ marginBottom: 12 }}>What it costs</h3>
        {lines.length === 0 ? <p className="muted small">Add stays, transport and activities to see what each person owes.</p> : (
          <div className="costs">
            {lines.map((l) => <div className="line" key={l.item_id}><span>{l.title}</span><span className="num">{kes(l.total)}</span></div>)}
            <hr className="divider" />
            <div className="line"><span>Subtotal</span><span className="num">{kes(summary.items_total)}</span></div>
            {summary.buffer_amount > 0 && <div className="line"><span>Buffer ({trip.buffer_percent}%)</span><span className="num">{kes(summary.buffer_amount)}</span></div>}
            <div className="line total"><span>Group total</span><span className="num">{kes(summary.target)}</span></div>
          </div>
        )}
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ plan tab */
function CustomStopSheet({ trip, onClose, onAdded }) {
  const toast = useToast();
  const base = new Date(trip.departure_at);
  const [f, setF] = useState({ title: '', type: 'activity', start: toLocalInput(base), end: toLocalInput(new Date(base.getTime() + 3600000)), price: '0', basis: 'per_person' });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api(`/trips/${trip.trip_id}/itinerary`, { method: 'POST', body: { title: f.title, type: f.type, start_at: fromLocalInput(f.start), end_at: fromLocalInput(f.end), unit_price: Number(f.price) || 0, price_basis: f.basis } });
      toast(`Added ${f.title}.`); onAdded(); onClose();
    } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Sheet title="Add your own stop" onClose={onClose}>
      <form className="stack" style={{ '--gap': '14px' }} onSubmit={submit} noValidate>
        <div className="field"><label htmlFor="cs-t">What is it?</label><input id="cs-t" className="input" value={f.title} onChange={set('title')} placeholder="Lunch at the lakeshore" /></div>
        <div className="grid-2">
          <div className="field"><label htmlFor="cs-ty">Type</label><select id="cs-ty" className="select" value={f.type} onChange={set('type')}>{['activity', 'stay', 'transport', 'other'].map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></div>
          <div className="field"><label htmlFor="cs-p">Cost</label><div className="input-affix"><span>KES</span><input id="cs-p" className="input num" inputMode="numeric" value={f.price} onChange={(e) => setF((x) => ({ ...x, price: e.target.value.replace(/\D/g, '') }))} /></div></div>
        </div>
        <div className="field"><label htmlFor="cs-b">Cost applies</label><select id="cs-b" className="select" value={f.basis} onChange={set('basis')}><option value="per_person">Per person</option><option value="flat">To the whole group</option></select></div>
        <div className="grid-2">
          <div className="field"><label htmlFor="cs-s">Starts</label><input id="cs-s" type="datetime-local" className="input" value={f.start} onChange={set('start')} /></div>
          <div className="field"><label htmlFor="cs-e">Ends</label><input id="cs-e" type="datetime-local" className="input" value={f.end} onChange={set('end')} /></div>
        </div>
        <p className="hint">Your own stops count toward the cost but do not appear on the map. Add a marketplace listing to see it on the map.</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Adding' : 'Add stop'}</button>
      </form>
    </Sheet>
  );
}

/** A short "about this place" panel with photos, shown under the itinerary when we know the destination. */
function PlaceStrip({ destination }) {
  const key = placeKeyFor(destination);
  const place = key && PLACES[key];
  if (!place) return null;
  const ids = [place.header, ...place.gallery].filter((id) => PHOTOS[id]).slice(0, 4);
  return (
    <section className="panel stack" style={{ '--gap': '12px' }} aria-label={`About ${place.short}`}>
      <div className="row between wrap"><h3>About {place.short}</h3><Link to={`/places/${key}`} className="small" style={{ fontWeight: 650 }}>See the place page</Link></div>
      <p className="small muted">{place.blurb}</p>
      <div className="strip-mini">
        {ids.map((id) => <Link key={id} to={`/places/${key}`} className="pic" aria-label={PHOTOS[id].alt}><img className="pic-img" src={PHOTOS[id].thumb} alt="" loading="lazy" style={{ objectPosition: PHOTOS[id].pos }} /></Link>)}
      </div>
    </section>
  );
}

function PlanTab({ d, version, reload }) {
  const { trip, me } = d;
  const toast = useToast();
  const { data, loading } = useApi(`/trips/${trip.trip_id}/itinerary`, [version]);
  const bookings = useApi(trip.status === 'locked' ? `/trips/${trip.trip_id}/bookings` : null, [version]);
  const [custom, setCustom] = useState(false);
  const canEdit = me.is_admin && trip.status === 'saving';

  const items = data ? data.items : [];
  const legsFrom = useMemo(() => new Map((data ? data.legs : []).map((l) => [l.from_item_id, l])), [data]);
  const points = useMemo(() => items.map((it, i) => ({ id: it.item_id, n: i + 1, lat: it.latitude, lng: it.longitude, label: it.title, type: it.type })).filter((p) => p.lat != null), [items]);
  const byDay = useMemo(() => {
    const groups = [];
    items.forEach((it, i) => {
      const k = dayKey(it.start_at); let g = groups[groups.length - 1];
      if (!g || g.key !== k) { g = { key: k, label: dayLabel(it.start_at), items: [] }; groups.push(g); }
      g.items.push({ ...it, n: i + 1 });
    });
    return groups;
  }, [items]);
  const bookingOf = new Map(((bookings.data && bookings.data.bookings) || []).map((b) => [b.item_id, b]));

  const remove = async (it) => {
    try { await api(`/trips/${trip.trip_id}/itinerary/${it.item_id}`, { method: 'DELETE' }); toast(`Removed ${it.title}.`); reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };

  if (loading && !data) return <div className="skeleton" style={{ height: 320 }} />;
  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      {points.length > 0 && <MapView points={points} legs={data.legs} />}
      {data.warnings.length > 0 && (
        <div className="banner warn" role="alert"><AlertTriangle size={18} aria-hidden="true" /><span><b>{data.warnings.length === 1 ? 'One timing problem' : `${data.warnings.length} timing problems`}.</b> Check the highlighted gaps below.</span></div>
      )}
      {canEdit && (
        <div className="row wrap" style={{ '--gap': '10px' }}>
          <Link to={`/explore?trip=${trip.trip_id}`} className="btn btn-ink"><Plus size={18} aria-hidden="true" />Add from marketplace</Link>
          <button className="btn btn-line" onClick={() => setCustom(true)}>Add your own stop</button>
        </div>
      )}
      {items.length === 0 ? (
        <div className="panel empty">
          <MapPin size={36} color="var(--flamingo-deep)" aria-hidden="true" />
          <h3>Nothing planned yet</h3>
          <p>{me.is_admin ? 'Add a stay, a ride and an activity from the marketplace. Prices fill in the cost for everyone.' : 'The organiser hasn\u2019t added anything yet.'}</p>
        </div>
      ) : byDay.map((g) => (
        <div key={g.key}>
          <div className="day-head">{g.label}</div>
          <div className="tl">
            {g.items.map((it) => {
              const leg = legsFrom.get(it.item_id);
              const next = items[it.n]; // following item overall
              const b = bookingOf.get(it.item_id);
              return (
                <div key={it.item_id}>
                  <div className="tl-item">
                    <div className="tl-time"><b>{timeOf(it.start_at)}</b>{timeOf(it.end_at)}</div>
                    <div className="tl-card">
                      <div className="thumb pic"><ListingPicture listing={{ listing_id: it.listing_id, type: it.type, name: it.title, image_path: it.image_path }} small tag={false} /><i className="num-badge">{it.n}</i></div>
                      <div className="grow">
                        <span className="xs muted">{TYPE_LABEL[it.type]}</span>
                        <h3>{it.title}</h3>
                        <div className="small muted num">{kes(it.unit_price)}{it.quantity > 1 ? ` \u00d7 ${it.quantity}` : ''}{it.price_basis === 'per_person' ? ' per person' : ' for the group'}</div>
                        {b && <span className={`chip ${b.status === 'confirmed' ? 'ok' : b.status === 'declined' ? 'bad' : 'warn'}`} style={{ marginTop: 6 }}>{b.status === 'requested' ? 'Waiting for vendor' : b.status === 'confirmed' ? 'Confirmed' : 'Declined'}</span>}
                      </div>
                      {canEdit && <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Remove ${it.title}`} onClick={() => remove(it)}><Trash2 size={18} /></button>}
                    </div>
                  </div>
                  {leg && next && (
                    <div className="leg">
                      <div className="travel">{duration(leg.minutes)} and {leg.distance_km} km{leg.method === 'estimate' ? ' in a straight line' : ' by road'} to {next.title}</div>
                      {leg.message && <div className={`banner ${leg.status === 'overlap' ? 'bad' : 'warn'}`} role="note"><AlertTriangle size={16} aria-hidden="true" /><span>{leg.message}</span></div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <PlaceStrip destination={trip.destination} />
      {custom && <CustomStopSheet trip={trip} onClose={() => setCustom(false)} onAdded={reload} />}
    </div>
  );
}

/* ------------------------------------------------------------------ group tab */
function Chat({ trip, version, user }) {
  const toast = useToast();
  const { data } = useApi(`/trips/${trip.trip_id}/messages`, [version]);
  const [text, setText] = useState('');
  const end = useRef(null);
  const msgs = data ? data.messages : [];
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [msgs.length]);
  const send = async (e) => {
    e.preventDefault();
    const body = text.trim(); if (!body) return;
    setText('');
    try { await api(`/trips/${trip.trip_id}/messages`, { method: 'POST', body: { body } }); }
    catch (err) { toast(err.message, 'bad'); setText(body); }
  };
  return (
    <div className="panel">
      <h3 style={{ marginBottom: 12 }}>Group chat</h3>
      <div className="chat" ref={end} role="log" aria-live="polite" aria-label="Group messages">
        {msgs.map((m) => m.is_system
          ? <div key={m.message_id} className="msg sys">{m.body}</div>
          : <div key={m.message_id} className={`msg ${m.user_id === user.user_id ? 'me' : ''}`}>{m.user_id !== user.user_id && <b>{m.full_name}</b>}{m.body}</div>)}
      </div>
      <form className="composer" onSubmit={send}>
        <input className="input" aria-label="Message" placeholder="Message the group" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
        <button className="btn btn-ink" aria-label="Send message"><Send size={18} /></button>
      </form>
    </div>
  );
}

function GroupTab({ d, version, user, reload }) {
  const { trip, me, summary } = d;
  const toast = useToast();
  const nav = useNavigate();
  const [leave, setLeave] = useState(false); const [busy, setBusy] = useState(false);
  const closed = trip.group && new Date(trip.group.deposit_deadline) < new Date();
  const link = trip.group && trip.group.invite_code ? `${window.location.origin}/join/${trip.group.invite_code}` : '';
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast('Invite link copied.'); } catch { toast('Copy failed. Select the link and copy it.', 'bad'); } };
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Join our trip "${trip.title}" on DreamPath. Pay a ${kes(trip.group.deposit_amount)} deposit by ${departureLabel(trip.group.deposit_deadline)} to confirm your place: ${link}`)}`;
  const doLeave = async () => {
    setBusy(true);
    try { await api(`/trips/${trip.trip_id}/leave`, { method: 'POST' }); toast('You left the trip. Anything you paid is being refunded.'); nav('/'); }
    catch (err) { toast(err.message, 'bad'); setBusy(false); setLeave(false); }
  };
  const label = (m) => {
    if (m.status === 'pruned') return <span className="chip bad">Removed</span>;
    if (m.status === 'left') return <span className="chip">Left</span>;
    if (m.status === 'committed') return <span className="chip ok"><Check size={12} aria-hidden="true" />Committed</span>;
    return <span className="chip warn">Deposit due in {dueIn(trip.group.deposit_deadline)}</span>;
  };
  const people = summary.members.filter((m) => m.status === 'joined' || m.status === 'committed');
  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      {trip.status === 'saving' && link && closed && (
        <div className="banner info"><span>The deposit deadline has passed, so the group is closed to new members.</span></div>
      )}
      {trip.status === 'saving' && link && !closed && (
        <div className="panel invite">
          <div><h3>Invite friends</h3><p className="muted small">Anyone with the link can join until {departureLabel(trip.group.deposit_deadline)}. They pay a {kes(trip.group.deposit_amount)} deposit to confirm their place.</p></div>
          <div className="row wrap" style={{ '--gap': '10px' }}>
            <span className="code" aria-label={`Invite code ${trip.group.invite_code}`}>{trip.group.invite_code}</span>
            <button className="btn btn-quiet" onClick={copy}><Copy size={16} aria-hidden="true" />Copy link</button>
            <a className="btn btn-primary" href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" />Invite on WhatsApp</a>
          </div>
        </div>
      )}
      <div className="panel">
        <h3>People ({people.length})</h3>
        <div className="members">
          {people.map((m) => (
            <div className="member" key={m.user_id}>
              <span className={`avatar ${hue(m.user_id)}`}>{initial(m.full_name)}</span>
              <div className="grow">
                <div className="nm">{m.full_name}{m.user_id === user.user_id && <span className="xs muted">you</span>}{m.is_admin && <span className="chip">Organiser</span>}{label(m)}</div>
                <div className="bar" aria-hidden="true"><i style={{ width: `${Math.round(m.progress * 100)}%` }} /></div>
                <div className="line">{kes(m.paid)} of {kes(m.quota)}</div>
              </div>
              <span className="pct">{Math.round(m.progress * 100)}%</span>
            </div>
          ))}
        </div>
        {!me.is_admin && trip.status === 'saving' && <button className="btn btn-line btn-sm" style={{ marginTop: 12 }} onClick={() => setLeave(true)}><UserMinus size={16} aria-hidden="true" />Leave trip</button>}
      </div>
      <Chat trip={trip} version={version} user={user} />
      {leave && <ConfirmSheet title="Leave this trip?" message="Anything you've paid is refunded to your M-Pesa, and everyone else's share is recalculated." confirmLabel="Leave trip" danger busy={busy} onConfirm={doLeave} onClose={() => setLeave(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ ledger tab */
function LedgerTab({ d, version }) {
  const { trip, summary } = d;
  const { data } = useApi(`/trips/${trip.trip_id}/ledger`, [version]);
  const entries = data ? data.entries : [];
  const name = { deposit: 'Deposit', refund: 'Refund', booking_payment: 'Booking' };
  return (
    <div className="stack" style={{ '--gap': '16px' }}>
      <div className="sum3">
        <div><b className="num">{kes(summary.collected)}</b><span>Held for the trip</span></div>
        <div><b className="num">{kes(summary.spent)}</b><span>Paid to vendors</span></div>
        <div><b className="num">{kes(summary.balance)}</b><span>Balance</span></div>
      </div>
      <div className="panel">
        <div className="row between wrap" style={{ marginBottom: 6 }}><h3>Every payment</h3><span className="chip"><Lock size={12} aria-hidden="true" />Entries can&rsquo;t be edited or deleted</span></div>
        {entries.length === 0 ? <p className="muted small" style={{ padding: '12px 0' }}>No payments yet. Deposits appear here the moment M-Pesa confirms them.</p> : (
          <div className="ledger">
            {entries.map((e) => (
              <div className="entry" key={e.txn_id}>
                <span><b>{e.full_name || 'Trip funds'}</b> <span className="muted">{name[e.type]}</span></span>
                <span className={`amt num ${e.amount > 0 ? 'in' : 'out'}`}>{e.amount > 0 ? '+' : '-'}{kes(Math.abs(e.amount))}</span>
                <span className="sub"><span>{stamp(e.created_at)}</span>{e.mpesa_ref && <span>M-Pesa {e.mpesa_ref}</span>}{!e.mpesa_ref && e.note && <span>{e.note}</span>}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ page */
export default function Trip() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { data: d, error, loading, reload } = useApi(`/trips/${id}`);
  const [tab, setTab] = useState('plan');
  const [version, setVersion] = useState(0);
  const [paying, setPaying] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [buf, setBuf] = useState(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => { reload(); setVersion((v) => v + 1); };
  useTripEvents(id, refresh);

  if (loading) return <div className="stack"><div className="skeleton" style={{ height: 260 }} /><div className="skeleton" style={{ height: 200 }} /></div>;
  if (error) return (
    <div className="panel empty"><h3>{error.status === 404 ? 'Trip not found' : 'Could not load this trip'}</h3><p>{error.status === 404 ? 'It may have been removed, or you may not be a member.' : error.message}</p><Link to="/" className="btn btn-ink">Back to trips</Link></div>
  );

  const { trip, me, summary } = d;
  const active = me.status === 'joined' || me.status === 'committed';
  const unpaid = summary.members.filter((m) => (m.status === 'joined' || m.status === 'committed') && m.paid < m.quota).length;
  const canLock = me.is_admin && trip.status === 'saving';
  const canPayNow = active && trip.status === 'saving' && me.remaining > 0 && summary.quota > 0;
  const depositDueNow = trip.group && me.status === 'joined' && !me.deposit_paid;

  const act = async (fn, done) => {
    setBusy(true);
    try { await fn(); toast(done); setConfirm(null); refresh(); return true; }
    catch (err) { toast(err.message, 'bad'); return false; }
    finally { setBusy(false); }
  };
  const saveBuffer = () => act(() => api(`/trips/${trip.trip_id}`, { method: 'PATCH', body: { buffer_percent: buf } }), `Buffer set to ${buf}%.`).then(() => setBuf(null));

  return (
    <>
      <Link to="/" className="back"><ArrowLeft size={18} aria-hidden="true" />All trips</Link>
      <Hero d={d} user={user}>
        {me.status === 'pruned' && <div className="banner bad" style={{ marginTop: 16 }} role="alert"><span>You were removed from this trip because the deposit wasn&rsquo;t paid by the deadline. Anything you paid is being refunded to your M-Pesa.</span></div>}
        {trip.status === 'locked' && <div className="banner ok" style={{ marginTop: 16 }}><Check size={18} aria-hidden="true" /><span>Bookings are locked in. Vendors are confirming, and each confirmation shows on the itinerary.</span></div>}
        {trip.status === 'cancelled' && <div className="banner bad" style={{ marginTop: 16 }}><span>This trip was cancelled. Everyone is refunded in full.</span></div>}
        {active && canLock && (
          <div className="hero-actions">
            {summary.all_paid && summary.items.length > 0
              ? <button className="btn btn-primary btn-lg" onClick={() => setConfirm('lock')}><Lock size={18} aria-hidden="true" />Lock in bookings</button>
              : <p className="hero-note">{summary.items.length === 0 ? 'Add something to the itinerary, then you can lock in bookings.' : `Lock-in opens when everyone has paid their share. ${unpaid} ${unpaid === 1 ? 'person has' : 'people have'} still to pay.`}</p>}
            <button className="btn btn-line btn-sm" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.3)' }} onClick={() => setBuf(trip.buffer_percent)}>Change buffer</button>
            <button className="btn btn-line btn-sm" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.3)' }} onClick={() => setConfirm('cancel')}>Cancel trip</button>
          </div>
        )}
      </Hero>

      {active && (
        <div className="trip-grid">
          <div style={{ minWidth: 0 }}>
            <div className="tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'plan'} onClick={() => setTab('plan')}>Plan</button>
              {trip.is_group && <button role="tab" aria-selected={tab === 'group'} onClick={() => setTab('group')}>Group</button>}
              <button role="tab" aria-selected={tab === 'ledger'} onClick={() => setTab('ledger')}>Payments</button>
            </div>
            {tab === 'plan' && <PlanTab d={d} version={version} reload={refresh} />}
            {tab === 'group' && trip.is_group && <GroupTab d={d} version={version} user={user} reload={refresh} />}
            {tab === 'ledger' && <LedgerTab d={d} version={version} />}
          </div>
          <ShareCard d={d} onPay={() => setPaying(true)} />
        </div>
      )}

      {canPayNow && (
        <div className="actionbar">
          <div className="grow"><b>{kes(me.remaining)}</b><span className="xs muted">still to pay</span></div>
          <button className="btn btn-primary" onClick={() => setPaying(true)}>{depositDueNow ? 'Pay deposit' : 'Add to savings'}</button>
        </div>
      )}
      {paying && <PayDialog detail={d} onClose={() => { setPaying(false); refresh(); }} onPaid={refresh} />}
      {confirm === 'lock' && <ConfirmSheet title="Lock in the bookings?" message={`Everyone has paid. Each vendor on the itinerary gets a booking request for ${summary.n} ${summary.n === 1 ? 'person' : 'people'}. After this the itinerary can't change.`} confirmLabel="Lock in" busy={busy} onClose={() => setConfirm(null)} onConfirm={() => act(() => api(`/trips/${trip.trip_id}/lock`, { method: 'POST' }), 'Bookings sent to vendors.').then((ok) => { if (ok) celebrate(); })} />}
      {confirm === 'cancel' && <ConfirmSheet title="Cancel this trip?" message="Every member is refunded in full to their M-Pesa. This can't be undone." confirmLabel="Cancel trip" danger busy={busy} onClose={() => setConfirm(null)} onConfirm={() => act(() => api(`/trips/${trip.trip_id}/cancel`, { method: 'POST' }), 'Trip cancelled. Refunds are on their way.')} />}
      {buf !== null && (
        <Sheet title="Safety buffer" onClose={() => setBuf(null)}>
          <div className="stack" style={{ '--gap': '16px' }}>
            <p className="muted small">Extra added to the total so a price rise doesn&rsquo;t leave the group short. Everyone&rsquo;s share is recalculated.</p>
            <div className="field"><label htmlFor="buf2">Buffer: {buf}%</label><input id="buf2" type="range" min="0" max="10" value={buf} onChange={(e) => setBuf(Number(e.target.value))} /></div>
            <button className="btn btn-ink btn-lg" disabled={busy} onClick={saveBuffer}>Save buffer</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
