import { timeLeft } from '../format';
import { useNow } from '../hooks';

export default function Countdown({ to }) {
  const now = useNow(30000);
  const t = timeLeft(to, now);
  if (t.done) return <b className="display">This trip has departed</b>;
  return (
    <div className="countdown" role="timer" aria-label={`${t.days} days, ${t.hours} hours and ${t.minutes} minutes to departure`}>
      <div><b>{t.days}</b><span>{t.days === 1 ? 'day' : 'days'}</span></div>
      <div><b>{String(t.hours).padStart(2, '0')}</b><span>hours</span></div>
      <div><b>{String(t.minutes).padStart(2, '0')}</b><span>min</span></div>
    </div>
  );
}
