import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { PLACES } from '../data/places';
import { PlacePicture } from '../components/Photo';
import { Reveal, useTilt } from '../components/interact';

function PlaceCard({ place, i }) {
  const tilt = useTilt(4);
  const photos = 1 + place.gallery.length;
  return (
    <Reveal delay={(i % 2) * 80} className="reveal-fill">
      <Link to={`/places/${place.key}`} className="trip-card tilt" {...tilt}>
        <div className="pic banner"><PlacePicture placeKey={place.key} small /></div>
        <div className="trip-body">
          <div className="stack" style={{ '--gap': '4px' }}>
            <h3>{place.name}</h3>
            <span className="meta"><MapPin size={15} aria-hidden="true" />{place.region}</span>
          </div>
          <p className="small muted">{place.note}</p>
          <div className="foot"><span className="small muted">{photos} {photos === 1 ? 'photo' : 'photos'}</span><span className="small" style={{ fontWeight: 650 }}>See the place</span></div>
        </div>
      </Link>
    </Reveal>
  );
}

export default function Places() {
  const places = Object.values(PLACES);
  return (
    <>
      <div className="page-head"><div><h1>Places</h1><p>Where you can go, with real photos. Open one to plan a trip or see what is nearby.</p></div></div>
      <div className="trip-list">{places.map((p, i) => <PlaceCard key={p.key} place={p} i={i} />)}</div>
    </>
  );
}
