import { useEffect, useRef } from 'react';

/**
 * A section with a real photograph behind it. The photo stays in view while you scroll through the section
 * (a sticky layer in the same grid cell, so nothing overflows into the next section).
 *
 * `photos` is a list; `active` says which one shows, and the others fade out.
 * `torch` lights up a circle of the photo around the pointer on computers with a mouse. Touch screens and
 * "reduce motion" skip it, and the photo is simply dimmed.
 */
export default function BackdropSection({ photos, active = 0, torch = false, className = '', children, ...rest }) {
  const sec = useRef(null);
  const bk = useRef(null);

  useEffect(() => {
    if (!torch) return undefined;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || calm) return undefined;
    const el = sec.current; const layer = bk.current;
    let raf = 0; let x = 0; let y = 0;
    const paint = () => {
      raf = 0;
      const r = layer.getBoundingClientRect();
      layer.style.setProperty('--mx', `${x - r.left}px`);
      layer.style.setProperty('--my', `${y - r.top}px`);
      layer.classList.add('torch-on');
    };
    const move = (e) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(paint); };
    const leave = () => layer.classList.remove('torch-on');
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); if (raf) cancelAnimationFrame(raf); };
  }, [torch]);

  return (
    <section ref={sec} className={`bks ${className}`} {...rest}>
      <div className="bk" ref={bk} aria-hidden="true">
        {photos.map((p, i) => (
          <div className={`bk-photo ${i === active ? 'on' : ''}`} key={p.src}>
            <img className="bk-dim" src={p.src} alt="" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" style={{ objectPosition: p.pos }} />
            {torch && <img className="bk-lit" src={p.src} alt="" decoding="async" draggable="false" style={{ objectPosition: p.pos }} />}
          </div>
        ))}
        <div className="bk-scrim" />
      </div>
      <div className="bk-content">{children}</div>
    </section>
  );
}
