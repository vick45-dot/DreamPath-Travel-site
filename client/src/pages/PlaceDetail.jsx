import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PHOTOS } from '../data/photos';
import { PLACES, placeKeyFor } from '../data/places';
import { useApi } from '../hooks';
import { Img } from '../components/Photo';
import Lightbox from '../components/Lightbox';
import ListingCard from '../components/ListingCard';
import { Reveal } from '../components/interact';

const toRad = (d) => (d * Math.PI) / 180;
function km(a, b) {
  const dLat = toRad(b.lat - a.lat); const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export default function PlaceDetail() {
  const { key } = useParams();
  const place = PLACES[key];
  const { data } = useApi('/listings');
  const [open, setOpen] = useState(null);

  const ids = useMemo(() => (place ? [place.header, ...place.gallery].filter((id) => PHOTOS[id]) : []), [place]);
  const nearby = useMemo(() => {
    if (!place || !data) return [];
    return data.listings
      .map((l) => ({ l, d: km({ lat: l.latitude, lng: l.longitude }, place) }))
      .filter(({ l, d }) => d <= 120 || placeKeyFor(`${l.name} ${l.town}`) === key)
      .sort((x, y) => x.d - y.d);
  }, [data, place, key]);

  if (!place) return <div className="panel empty"><h3>We don&rsquo;t have that place yet</h3><p>Try one from the list.</p><Link to="/places" className="btn btn-ink">All places</Link></div>;
  const header = PHOTOS[place.header];

  return (
    <>
      <Link to="/places" className="back"><ArrowLeft size={18} aria-hidden="true" />All places</Link>
      <section className="place-hero" aria-label={place.name}>
        <div className="place-hero-text">
          <span className="chip on-dark">{place.region}</span>
          <h1>{place.name}</h1>
          <p className="place-note">{place.note}</p>
          <div className="row wrap" style={{ '--gap': '10px', marginTop: 6 }}>
            <Link to={`/trips/new?place=${key}`} className="btn btn-primary btn-lg">Plan a trip here</Link>
            <Link to={`/explore?q=${encodeURIComponent(place.short)}`} className="btn btn-line btn-lg" style={{ color: '#fff', borderColor: 'rgba(255,255,255,.35)' }}>Find stays and rides</Link>
          </div>
        </div>
        <button className="place-hero-photo pic" onClick={() => setOpen(0)} aria-label={`Open photo: ${header.alt}`}><Img photo={header} eager /></button>
      </section>

      <div className="place-body">
        <section className="stack" style={{ '--gap': '14px' }}>
          <h2>About {place.short}</h2>
          <p className="place-blurb">{place.blurb}</p>
          <div className="type-chips">{place.known.map((k) => <span className="chip" key={k}>{k}</span>)}</div>
          <p className="xs muted">Written for this demo and kept deliberately short. Check details before you travel.</p>
        </section>
      </div>

      {ids.length > 1 && (
        <section className="stack" style={{ '--gap': '12px', marginTop: 30 }} aria-label="Photos">
          <h2>Photos of {place.short}</h2>
          <div className="strip">
            {ids.map((id, i) => (
              <button key={id} className="pic strip-item" onClick={() => setOpen(i)} aria-label={`Open photo: ${PHOTOS[id].alt}`}>
                <Img photo={PHOTOS[id]} small />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="stack" style={{ '--gap': '14px', marginTop: 34 }} aria-label="Nearby">
        <h2>Stays, rides and activities nearby</h2>
        {!data ? <div className="skeleton" style={{ height: 220 }} /> : nearby.length === 0 ? (
          <div className="panel empty"><h3>Nothing listed near here yet</h3><p>Vendors can add listings with a location. Until then you can still plan a trip and add your own stops.</p></div>
        ) : (
          <div className="listings">{nearby.map(({ l, d }, i) => <ListingCard key={l.listing_id} l={l} i={i} extra={d < 3 ? 'Right here' : `${Math.round(d)} km away`} />)}</div>
        )}
        <Reveal><p className="small muted">To add one to a trip, open it from <Link to="/explore" style={{ textDecoration: 'underline' }}>Explore</Link>.</p></Reveal>
      </section>

      {open !== null && <Lightbox ids={ids} index={open} onChange={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}
