import { Link } from 'react-router-dom';
import { Plus, MapPin, Compass } from 'lucide-react';
import { useApi } from '../hooks';
import { useAuth } from '../auth';
import Trail from '../components/Trail';
import Countdown from '../components/Countdown';
import TripCard from '../components/TripCard';
import HeroArt from '../components/HeroArt';
import { Reveal } from '../components/interact';
import { initial, kes, departureLabel } from '../format';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useApi('/trips');
  const first = user.full_name.split(' ')[0];

  if (loading) return <div className="stack"><div className="skeleton" style={{ height: 40, width: 220 }} /><div className="skeleton" style={{ height: 240 }} /></div>;
  if (error) return <div className="banner bad" role="alert">{error.message}</div>;

  const trips = data.trips;
  const upcoming = trips.filter((t) => t.status !== 'cancelled' && t.my_status !== 'pruned' && new Date(t.departure_at) > new Date());
  const next = upcoming[0];
  const rest = trips.filter((t) => t !== next);

  return (
    <>
      <div className="page-head">
        <div><h1>Jambo, {first}</h1><p>{trips.length ? 'Here is where your trips stand.' : 'Pick a place and a date. Saving starts from there.'}</p></div>
        <Link to="/trips/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" />New trip</Link>
      </div>

      {next && (
        <Link to={`/trips/${next.trip_id}`} className="hero next-up" style={{ display: 'block', color: '#fff', textDecoration: 'none' }} aria-label={`Next trip: ${next.title}`}>
          <HeroArt destination={next.destination} />
          <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
            <div><h1>{next.title}</h1><div className="where"><MapPin size={16} aria-hidden="true" />{next.destination}, leaves {departureLabel(next.departure_at)}</div></div>
            <Countdown to={next.departure_at} />
          </div>
          <div style={{ margin: '14px 0 4px' }}><Trail progress={next.progress} initial={initial(user.full_name)} /></div>
          <div className="saved"><b>{Math.round(next.progress * 100)}%</b>{next.is_group ? `of the group's goal is in. You've paid ${kes(next.my_paid)}.` : `saved. You've put in ${kes(next.my_paid)}.`}</div>
        </Link>
      )}

      {trips.length === 0 ? (
        <div className="panel empty">
          <Compass size={40} color="var(--flamingo-deep)" aria-hidden="true" />
          <h3>No trips yet</h3>
          <p>Start with a destination and a date. You can invite friends and add stays, transport and activities once the trip exists.</p>
          <Link to="/trips/new" className="btn btn-primary btn-lg">Plan a trip</Link>
        </div>
      ) : rest.length > 0 && (
        <>
          <h2 style={{ margin: '4px 0 14px' }}>{next ? 'Other trips' : 'Your trips'}</h2>
          <div className="trip-list">{rest.map((t, i) => <Reveal key={t.trip_id} delay={i * 80} className="reveal-fill"><TripCard trip={t} userName={user.full_name} /></Reveal>)}</div>
        </>
      )}
    </>
  );
}
