import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, Plus, X as XIcon } from 'lucide-react';
import { MAP, project } from '../data/kenya';
import { PLACES } from '../data/places';
import { PHOTOS } from '../data/photos';
import { driveMinutes, hm, km } from '../lib/geo';
import contours from '../assets/contours.svg';

const PLACE_LIST = Object.entries(PLACES).map(([key, p]) => ({ key, ...p, pt: project(p.lat, p.lng) }));
const BY_KEY = Object.fromEntries(PLACE_LIST.map((p) => [p.key, p]));

// These four sit within about 60 km of each other, so their names stay hidden until you zoom in or pick them.
const CLUSTER = new Set(['nakuru', 'menengai', 'naivasha', 'hellsgate']);

const PRESETS = [
  { name: 'Rift Valley loop', keys: ['nakuru', 'menengai', 'naivasha', 'hellsgate'], zoom: 'rift' },
  { name: 'Safari circuit', keys: ['mara', 'amboseli', 'taita'], zoom: 'all' },
  { name: 'Coast', keys: ['diani', 'lamu'], zoom: 'all' },
];

const WHOLE = { x: 0, y: 0, w: MAP.W, h: MAP.H };
const RIFT = (() => {
  const [cx, cy] = project(-0.55, 36.2);
  const w = 210; const h = (w * MAP.H) / MAP.W;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
})();
const VIEWS = { all: WHOLE, rift: RIFT };

const calm = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Eases the visible part of the map toward a new rectangle, so zooming glides instead of jumping. */
function useView(target) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (calm()) { cur.current = target; setV(target); return undefined; }
    const a = cur.current; let raf; let t0;
    const tick = (t) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / 750); const e = 1 - (1 - k) ** 3;
      const nv = { x: a.x + (target.x - a.x) * e, y: a.y + (target.y - a.y) * e, w: a.w + (target.w - a.w) * e, h: a.h + (target.h - a.h) * e };
      cur.current = nv; setV(nv);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

/** A gently bowed line through the stops, so the route reads as a road rather than a ruler line. */
function routePath(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
    const dx = x1 - x0; const dy = y1 - y0; const len = Math.hypot(dx, dy) || 1;
    const off = Math.min(26, len * 0.14) * (i % 2 ? 1 : -1);
    d += ` Q${((x0 + x1) / 2 - (dy / len) * off).toFixed(1)},${((y0 + y1) / 2 + (dx / len) * off).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

export default function RouteMap() {
  const [route, setRoute] = useState([]);
  const [focus, setFocus] = useState('nakuru');
  const [zoom, setZoom] = useState('all');
  const view = useView(VIEWS[zoom]);
  const pathRef = useRef(null);
  const runner = useRef(null);

  const toggle = (key) => { setRoute((r) => (r.includes(key) ? r.filter((k) => k !== key) : [...r, key])); setFocus(key); };
  const move = (i, d) => setRoute((r) => { const n = [...r]; const j = i + d; if (j < 0 || j >= n.length) return r; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const choose = (preset) => { setRoute(preset.keys); setZoom(preset.zoom); setFocus(preset.keys[0]); };

  const pts = useMemo(() => route.map((k) => BY_KEY[k].pt), [route]);
  const d = useMemo(() => routePath(pts), [pts]);

  const legs = useMemo(() => route.slice(1).map((k, i) => {
    const dist = km(BY_KEY[route[i]], BY_KEY[k]);
    return { km: dist, mins: driveMinutes(dist) };
  }), [route]);
  const totalKm = legs.reduce((s, l) => s + l.km, 0);
  const totalMins = legs.reduce((s, l) => s + l.mins, 0);

  // A small traveller that keeps driving the route, so a drawn route feels alive.
  useEffect(() => {
    const el = runner.current; const path = pathRef.current;
    if (!el || !path || !d || calm()) { if (el) el.style.opacity = 0; return undefined; }
    const len = path.getTotalLength();
    let raf; let t0;
    const loop = (t) => {
      if (!t0) t0 = t;
      const k = (((t - t0) / 1000) * 95 / len) % 1.25;
      const p = path.getPointAtLength(Math.min(1, k) * len);
      el.dataset.x = p.x; el.dataset.y = p.y;
      el.style.opacity = k > 1 ? Math.max(0, 1 - (k - 1) * 4) : 1;
      el.style.left = `${((p.x - view.x) / view.w) * 100}%`; el.style.top = `${((p.y - view.y) / view.h) * 100}%`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [d, view.x, view.y, view.w, view.h]);

  const f = BY_KEY[focus];
  const fp = PHOTOS[f.header];
  const first = route[0];
  const next = first ? `/trips/new?place=${first}` : null;

  return (
    <div className="rm">
      <div className="rm-mapcol">
        <div className="rm-bar">
          <div className="seg on-dark" role="group" aria-label="Zoom">
            <button type="button" aria-pressed={zoom === 'all'} onClick={() => setZoom('all')}>All of Kenya</button>
            <button type="button" aria-pressed={zoom === 'rift'} onClick={() => setZoom('rift')}>Around Nakuru</button>
          </div>
          <div className="rm-presets" role="group" aria-label="Ready-made routes">
            {PRESETS.map((p) => <button type="button" key={p.name} className="rm-preset" onClick={() => choose(p)}>{p.name}</button>)}
          </div>
        </div>

        <div className="rm-map" role="group" aria-label="Map of Kenya. Each pin is a place you can add to your route.">
          <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs><clipPath id="rm-kenya"><path d={MAP.kenya} /></clipPath></defs>
            {MAP.neighbours.map((n, i) => <path key={i} d={n} className="rm-neigh" vectorEffect="non-scaling-stroke" />)}
            <path d={MAP.kenya} className="rm-land" vectorEffect="non-scaling-stroke" />
            <image href={contours} x="0" y="0" width={MAP.W} height={MAP.H} preserveAspectRatio="xMidYMid slice" clipPath="url(#rm-kenya)" className="rm-contours" style={{ opacity: zoom === 'all' ? 0.55 : 0.16 }} />
            <path d={MAP.kenya} className="rm-coast" vectorEffect="non-scaling-stroke" />
            <g className="rm-names" style={{ opacity: zoom === 'all' ? 1 : 0 }}>
              <text x="14" y="236">Uganda</text><text x="96" y="104">South Sudan</text><text x="446" y="120">Ethiopia</text>
              <text x="716" y="360">Somalia</text><text x="410" y="926">Tanzania</text><text x="740" y="800" className="sea">Indian Ocean</text>
            </g>
            {d && <path ref={pathRef} d={d} className="rm-route" vectorEffect="non-scaling-stroke" />}
          </svg>

          {PLACE_LIST.map((p) => {
            const left = ((p.pt[0] - view.x) / view.w) * 100; const top = ((p.pt[1] - view.y) / view.h) * 100;
            if (left < -4 || left > 104 || top < -4 || top > 104) return null;
            const order = route.indexOf(p.key) + 1;
            const showName = order > 0 || focus === p.key || zoom === 'rift' || !CLUSTER.has(p.key);
            return (
              <button type="button" key={p.key} className={`rm-pin ${order ? 'on' : ''} ${focus === p.key ? 'focus' : ''} ${left > 62 ? 'flip' : ''}`}
                style={{ left: `${left}%`, top: `${top}%` }} aria-pressed={order > 0}
                aria-label={`${p.short}. ${order ? `Stop ${order} of your route. Press to remove.` : 'Press to add to your route.'}`}
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setFocus(p.key); }} onFocus={() => setFocus(p.key)} onClick={() => toggle(p.key)}>
                <span className="rm-dot" aria-hidden="true">{order || ''}</span>
                <span className={`rm-name ${showName ? 'show' : ''}`} aria-hidden="true">{p.short}</span>
              </button>
            );
          })}
          <span ref={runner} className="rm-runner" aria-hidden="true" />
        </div>
        <p className="rm-note">Outlines from Natural Earth. Pins are at each place&rsquo;s approximate position.</p>
      </div>

      <div className="rm-side">
        <article className="rm-focus" aria-live="polite">
          <div className="rm-focus-img"><img key={f.header} src={fp.thumb} alt={fp.alt} style={{ objectPosition: fp.pos }} decoding="async" draggable="false" /></div>
          <div className="rm-focus-body">
            <h3>{f.name}</h3>
            <p>{f.note}</p>
            <button type="button" className={`btn btn-sm ${route.includes(focus) ? 'btn-line' : 'btn-primary'}`} onClick={() => toggle(focus)}>
              {route.includes(focus) ? <><Check size={16} aria-hidden="true" />In your route. Remove</> : <><Plus size={16} aria-hidden="true" />Add to route</>}
            </button>
          </div>
        </article>

        <section className="rm-route-card" aria-labelledby="rm-route-h">
          <div className="rm-route-head">
            <h3 id="rm-route-h">Your route</h3>
            {route.length > 0 && <button type="button" className="rm-clear" onClick={() => setRoute([])}>Clear</button>}
          </div>
          {route.length === 0 ? (
            <p className="rm-empty">Press places on the map, or pick a ready-made route above. The drive between stops shows up here.</p>
          ) : (
            <ol className="rm-stops">
              {route.map((k, i) => {
                const p = BY_KEY[k]; const ph = PHOTOS[p.header]; const leg = legs[i - 1];
                return (
                  <li key={k} className="rm-stop">
                    <img src={ph.thumb} alt="" style={{ objectPosition: ph.pos }} decoding="async" draggable="false" />
                    <div className="rm-stop-text">
                      <b>{i + 1}. {p.short}</b>
                      <span>{leg ? `${Math.round(leg.km)} km, about ${hm(leg.mins)} from ${BY_KEY[route[i - 1]].short}` : 'Start'}</span>
                    </div>
                    <div className="rm-stop-btns">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.short} earlier`}><ArrowUp size={16} aria-hidden="true" /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === route.length - 1} aria-label={`Move ${p.short} later`}><ArrowDown size={16} aria-hidden="true" /></button>
                      <button type="button" onClick={() => toggle(k)} aria-label={`Remove ${p.short}`}><XIcon size={16} aria-hidden="true" /></button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {route.length > 1 && (
            <p className="rm-total"><b>{Math.round(totalKm)} km</b>, about <b>{hm(totalMins)}</b> of driving. A rough estimate: straight-line distance at an average of 40 km/h. Real roads are longer.</p>
          )}
          {next ? (
            <div className="rm-cta">
              <Link to={`/register?next=${encodeURIComponent(next)}`} className="btn btn-primary" data-cursor="Plan">Plan a trip to {BY_KEY[first].short}</Link>
              {route.length > 1 && <span>The first stop becomes your destination. Add the rest to the itinerary.</span>}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
