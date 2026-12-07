import { useEffect, useRef, useState } from 'react';

/** Eases a number toward its new value. Jumps straight there when the visitor prefers reduced motion. */
export function useCountUp(target, ms = 650) {
  const [val, setVal] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || from.current === target) { from.current = target; setVal(target); return undefined; }
    const start = from.current; let raf; let t0;
    const tick = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / ms);
      const v = Math.round(start + (target - start) * (1 - (1 - k) ** 3));
      setVal(v); from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return val;
}
