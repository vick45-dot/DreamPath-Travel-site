import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PLACES } from '../data/places';
import { PHOTOS } from '../data/photos';
import { driveMinutes, hm, km } from '../lib/geo';
import { useSectionProgress } from './useSectionProgress';

const ORIGIN = PLACES.nakuru;
// Every place, ordered by its real straight-line distance from Nakuru.
const WAY = Object.entries(PLACES).map(([key, p]) => ({ key, ...p, km: Math.round(km(ORIGIN, p)) })).sort((a, b) => a.km - b.km);
const N = WAY.length;
const MAX = WAY[N - 1].km;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v) => Math.min(1, Math.max(0, v));

/**
 * Scroll to drive away from Nakuru. The distance counter runs between real places at their real distances,
 * so a long gap between two places is a long run of numbers.
 */
export default function Journey() {
  const ref = useRef(null);
  const p = useSectionProgress(ref);
  const f = p * (N - 1);
  const i = Math.min(N - 2, Math.floor(f));
  const t = f - i;
  const now = Math.round(WAY[i].km + (WAY[i + 1].km - WAY[i].km) * ease(t));
  const cur = WAY[Math.round(f)];
  const ph = PHOTOS[cur.header];
  const intro = clamp(1 - f / 0.45);
  const slides = useMemo(() => WAY.map((w) => ({ ...w, photo: PHOTOS[w.header] })), []);

  return (
    <section className="jn" ref={ref} style={{ height: `calc(${(N - 1) * 82}svh + 100svh)` }} aria-labelledby="jn-h">
      <h2 id="jn-h" className="sr-only">How far each place is from Nakuru</h2>
      <ol className="sr-only">{WAY.map((w) => <li key={w.key}>{w.name}: {w.km} km from Nakuru in a straight line.</li>)}</ol>
      <div className="jn-stage" aria-hidden="true">
        {slides.map((w, j) => {
          const d = Math.abs(f - j);
          if (d > 1.05) return null;
          const o = clamp(1 - (d - 0.4) / 0.2);
          return (
            <div className="jn-slide" key={w.key} style={{ opacity: o }}>
              <div className="jn-bg" style={{ backgroundImage: `url(${w.photo.thumb})` }} />
              <img className="jn-print" src={w.photo.src} alt="" decoding="async" draggable="false"
                style={{ '--w': `${w.photo.w}px`, transform: `translateY(${(j - f) * 10}vh) rotate(${j % 2 ? 1.3 : -1.3}deg)` }} />
            </div>
          );
        })}

        <div className="jn-intro" style={{ opacity: intro, transform: `translateY(${(1 - intro) * -20}px)` }}>
          <b>Scroll to leave Nakuru.</b>
          <span>Every place here is a real distance away. Keep going to drive there.</span>
        </div>

        <div className="jn-cap" key={cur.key}>
          <b>{cur.name}</b>
          <span>{cur.note}</span>
          <Link to={`/register?next=${encodeURIComponent(`/trips/new?place=${cur.key}`)}`}>Plan a trip here</Link>
        </div>

        <div className="jn-odo">
          <span className="jn-km num">{now}</span>
          <span className="jn-unit">km from Nakuru</span>
          <span className="jn-time">{now === 0 ? 'You are here.' : `About ${hm(driveMinutes(now))} at 40 km/h. Real roads are longer.`}</span>
        </div>

        <div className="jn-ruler">
          <div className="jn-line" />
          {WAY.map((w) => <i key={w.key} className={`jn-tick ${w.key === cur.key ? 'on' : ''}`} style={{ left: `${(w.km / MAX) * 100}%` }} title={`${w.short}, ${w.km} km`} />)}
          <span className="jn-mark" style={{ left: `${(now / MAX) * 100}%` }} />
          <span className="jn-end" style={{ left: 0 }}>0 km</span>
          <span className="jn-end" style={{ right: 0 }}>{MAX} km</span>
        </div>
      </div>
    </section>
  );
}
