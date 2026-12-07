import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Flag } from 'lucide-react';

const D = 'M 24 112 C 110 112 130 36 220 44 S 330 116 410 86 S 520 24 616 40';
const W = 640;
const H = 140;
// The compact (card) version crops the drawing vertically so it is shorter but still lines up with the marker and flag.
const CROP = { y: 22, h: 104 };

/**
 * Savings progress drawn as a winding trail. The marker is the traveller, the gold dots are
 * quarter milestones and the flag is the destination. It draws itself once when it first appears.
 */
export default function Trail({ progress = 0, initial = 'A', compact = false, animate = true, label }) {
  const ref = useRef(null);
  const [len, setLen] = useState(0);
  const [shown, setShown] = useState(animate ? 0 : progress);
  const [marks, setMarks] = useState([]);
  const [end, setEnd] = useState({ x: 616, y: 40 });
  const [you, setYou] = useState({ x: 24, y: 112 });
  const first = useRef(true);

  useLayoutEffect(() => {
    const p = ref.current;
    const L = p.getTotalLength();
    setLen(L);
    setMarks([0.25, 0.5, 0.75].map((m) => p.getPointAtLength(L * m)));
    setEnd(p.getPointAtLength(L));
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduce || !first.current) { setShown(progress); first.current = false; return undefined; }
    first.current = false;
    let raf; let t0;
    const tick = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / 1100);
      setShown(progress * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress, animate]);

  useLayoutEffect(() => {
    if (len) setYou(ref.current.getPointAtLength(len * Math.min(1, Math.max(0, shown))));
  }, [shown, len]);

  const vbY = compact ? CROP.y : 0;
  const vbH = compact ? CROP.h : H;
  const px = (x) => `${(x / W) * 100}%`;
  const py = (y) => `${((y - vbY) / vbH) * 100}%`;
  const done = Math.min(1, Math.max(0, shown));
  return (
    <div className={`trail ${compact ? 'compact' : ''}`} role="img" aria-label={label || `${Math.round(progress * 100)}% of the trip is saved`}>
      <svg viewBox={`0 ${vbY} ${W} ${vbH}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <path ref={ref} d={D} className="t-rest" fill="none" strokeWidth={compact ? 9 : 7} strokeLinecap="round" strokeDasharray="1 17" />
        {len > 0 && (
          <path d={D} className="t-done" fill="none" strokeWidth={compact ? 12 : 9} strokeLinecap="round"
            strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - done)} opacity={done > 0.004 ? 1 : 0} />
        )}
        {marks.map((m, i) => (
          <circle key={i} className={`t-mile ${progress >= [0.25, 0.5, 0.75][i] ? 'hit' : ''}`} cx={m.x} cy={m.y} r={compact ? 9 : 8} />
        ))}
      </svg>
      <span className="goal" style={{ left: px(end.x), top: py(end.y) }} aria-hidden="true"><Flag size={compact ? 18 : 26} fill="currentColor" /></span>
      <span className="you" style={{ left: px(you.x), top: py(you.y) }} aria-hidden="true">{initial}</span>
    </div>
  );
}
