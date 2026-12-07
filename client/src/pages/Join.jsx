import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { api } from '../api';
import { useApi } from '../hooks';
import { useAuth } from '../auth';
import { useToast } from '../toast';
import Brand from '../components/Logo';
import HeroArt from '../components/HeroArt';
import { departureLabel, dueIn, kes } from '../format';

export default function Join() {
  const { code } = useParams();
  const { user, ready } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const { data, error, loading } = useApi(`/join/${code}`);
  const [busy, setBusy] = useState(false);
  const next = encodeURIComponent(`/join/${code}`);

  const join = async () => {
    setBusy(true);
    try { const r = await api(`/join/${code}`, { method: 'POST' }); toast(r.already ? 'You are already in this trip.' : 'You joined. Pay the deposit to confirm your place.'); nav(`/trips/${r.trip_id}`); }
    catch (err) { toast(err.message, 'bad'); setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100dvh', padding: '24px 16px 48px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto 24px' }}><Brand /></div>
      <div className="join-card stack" style={{ '--gap': '16px' }}>
        {loading || !ready ? <div className="skeleton" style={{ height: 280 }} /> : error ? (
          <div className="panel empty"><h3>This invite link is not valid</h3><p>Ask the organiser to send it again.</p><Link to="/" className="btn btn-ink">Go to DreamPath</Link></div>
        ) : (
          <>
            <section className="hero">
              <HeroArt destination={data.destination} />
              <span className="chip on-dark">Invitation</span>
              <h1 style={{ marginTop: 12 }}>{data.title}</h1>
              <div className="where"><MapPin size={16} aria-hidden="true" />{data.destination}</div>
              <p style={{ marginTop: 14, color: '#d9e8e5' }}>{data.admin_name} is organising this trip. Leaves {departureLabel(data.departure_at)}.</p>
            </section>
            <div className="panel stack" style={{ '--gap': '14px' }}>
              <div className="facts" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div><b className="num">{kes(data.deposit_amount)}</b><span>Deposit to confirm your place</span></div>
                <div><b>{data.members}</b><span>{data.members === 1 ? 'person' : 'people'} in so far</span></div>
              </div>
              {data.quota > 0 && <p className="small muted">The trip costs about {kes(data.quota)} each at the current group size. It changes as people join or leave.</p>}
              {data.closed
                ? <div className="banner bad" role="alert"><span>This group is closed. The deposit deadline has passed or the trip is locked.</span></div>
                : <div className="banner warn"><span>Pay the deposit within {dueIn(data.deposit_deadline)}. Members who haven&rsquo;t paid by then are removed, and anything they paid is refunded.</span></div>}
              {!data.closed && (user
                ? <button className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={join}>{busy ? 'Joining' : 'Join this trip'}</button>
                : <div className="stack" style={{ '--gap': '10px' }}>
                    <Link className="btn btn-primary btn-lg btn-block" to={`/register?next=${next}`}>Create an account to join</Link>
                    <Link className="btn btn-line btn-block" to={`/login?next=${next}`}>I already have an account</Link>
                  </div>)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
