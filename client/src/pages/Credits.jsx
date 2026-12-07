import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PHOTOS } from '../data/photos';
import { photoUsage } from '../data/places';
import Brand from '../components/Logo';

export default function Credits() {
  const usage = photoUsage();
  const rows = Object.entries(PHOTOS);
  return (
    <div className="credits-page">
      <div className="credits-wrap">
        <Brand />
        <Link to="/" className="back" style={{ marginTop: 18 }}><ArrowLeft size={18} aria-hidden="true" />Back</Link>
        <h1>Photo credits</h1>
        <p className="place-blurb">Every picture on this site is a photograph. They were supplied by the project author. Where the supplied file named a business, that name is shown as the source. The author is confirming the licence for each photo, so none of them should be treated as cleared for public or commercial use yet.</p>
        <p className="small muted">Vendors who upload their own photos own those photos. Photos of stays, rides and activities are shown as examples, with a label, until a vendor adds their own.</p>
        <p className="small muted">The outline of Kenya on the route map comes from Natural Earth country shapes, which are in the public domain, supplied through the world-atlas package.</p>
        <ul className="credit-list">
          {rows.map(([id, p]) => (
            <li key={id} className="credit-row">
              <img src={p.thumb} alt={p.alt} loading="lazy" width="96" height="64" />
              <div className="credit-text">
                <b>{p.alt}</b>
                <span>{usage[id] || 'Not shown on the site'}</span>
                <span className="muted">Source: {p.source}</span>
              </div>
              <span className="chip warn">Licence to confirm</span>
            </li>
          ))}
        </ul>
        <p className="small muted" style={{ marginTop: 18 }}>{rows.length} photos. Photos that carried another site&rsquo;s watermark or licence notice, and photos of people who have not agreed to appear, were left out.</p>
      </div>
    </div>
  );
}
