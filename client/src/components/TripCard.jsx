import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import Trail from './Trail';
import { PlacePicture } from './Photo';
import { useTilt } from './interact';
import { initial, kes, relativeDays, departureLabel } from '../format';

const statusChip = (t) => {
  if (t.status === 'cancelled') return <span className="chip bad">Cancelled</span>;
  if (t.status === 'locked') return <span className="chip ok">Locked in</span>;
  if (t.my_status === 'pruned') return <span className="chip bad">Removed</span>;
  if (t.my_status === 'joined' && t.is_group) return <span className="chip warn">Deposit due</span>;
  return null;
};

export default function TripCard({ trip, userName }) {
  const pct = Math.round(trip.progress * 100);
  const tilt = useTilt(4);
  const chip = statusChip(trip);
  return (
    <Link to={`/trips/${trip.trip_id}`} className="trip-card tilt" aria-label={`${trip.title}, ${pct}% saved`} {...tilt}>
      <div className="pic banner">
        <PlacePicture destination={trip.destination} label={trip.destination} small />
        {chip && <span className="banner-chip">{chip}</span>}
      </div>
      <div className="trip-body">
        <div className="stack" style={{ '--gap': '4px' }}>
          <h3>{trip.title}</h3>
          <span className="meta"><MapPin size={15} aria-hidden="true" />{trip.destination}</span>
        </div>
        <Trail compact progress={trip.progress} initial={initial(userName)} animate={false} />
        <div className="foot">
          <span className="small muted">Leaves {relativeDays(trip.departure_at)}, {departureLabel(trip.departure_at)}</span>
          <span className="small"><span className="pct">{pct}%</span> <span className="muted">{trip.is_group ? `of ${trip.members} people` : 'saved'}</span></span>
        </div>
        {trip.is_group && trip.my_status !== 'pruned' && <div className="small muted">You&rsquo;ve paid {kes(trip.my_paid)}</div>}
      </div>
    </Link>
  );
}
