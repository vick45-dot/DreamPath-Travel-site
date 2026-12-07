import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const STOPS = ['Pick a place', 'Pay in', 'Commit', 'Lock in'];
const D = 'M 40 62 C 140 14 190 110 300 62 S 460 14 560 62 S 700 108 760 58';
const W = 800;
const H = 120;

/**
 * A trail docked to the bottom of the screen while the four steps scroll past. The traveller walks it as you
 * scroll, each stop lights up when you reach it, and pressing a stop jumps to that step.
 */
export default function StepsTrail() {
  const root = useRef(null);
  const path = useRef(null);
  const [len, setLen] = useState(0);
  const [stops, setStops] = useState([]);
  const [p, setP] = useState(0);
  const [on, setOn] = useState(false);

  useLayoutEffect(() => {
    const el = path.current; const L = el.getTotalLength();
    setLen(L); setStops(STOPS.map((_, i) => el.getPointAtLength((L * i) / (STOPS.length - 1))));
  }, []);

  useEffect(() => {
    const parent = root.current && root.current.parentElement;
    if (!parent) return undefined;
    const update = () => {
      const r = parent.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setP(total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0);
      // Only show the trail while the steps fill the screen.
      setOn(r.top < window.innerHeight * 0.45 && r.bottom > window.innerHeight * 0.55);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);

  const jump = (i) => {
    const step = root.current.parentElement.querySelectorAll('.lp-step')[i];
    if (step) step.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  };

  const you = len ? path.current.getPointAtLength(len * p) : { x: 40, y: 62 };
  const active = Math.round(p * (STOPS.length - 1));
  return (
    <div className={`lp-trail ${on ? 'on' : ''}`} ref={root} aria-hidden={on ? undefined : 'true'}>
      <div className="lp-trail-in">
        <div className="lt-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <path ref={path} d={D} className="lt-rest" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 15" />
          {len > 0 && <path d={D} className="lt-done" fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)} />}
        </svg>
        {stops.map((s, i) => (
          <button type="button" key={STOPS[i]} className={`lt-stop ${p >= i / (STOPS.length - 1) - 0.02 ? 'hit' : ''} ${active === i ? 'now' : ''}`}
            style={{ left: `${(s.x / W) * 100}%`, top: `${(s.y / H) * 100}%` }} onClick={() => jump(i)} aria-label={`Go to step ${i + 1}: ${STOPS[i]}`}>
            <i aria-hidden="true" /><span>{STOPS[i]}</span>
          </button>
        ))}
        <span className="lt-you" style={{ left: `${(you.x / W) * 100}%`, top: `${(you.y / H) * 100}%` }} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
