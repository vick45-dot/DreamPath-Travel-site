const COLORS = ['#ff5c7a', '#f2b33d', '#1e8a5c', '#ffffff', '#9fc4be'];

/**
 * A short burst of confetti in the app's colours, for moments that earn it: a payment landing or bookings locked in.
 * It draws on a temporary canvas that never blocks clicks, and does nothing when the visitor prefers reduced motion.
 */
export function celebrate({ x = 0.5, y = 0.4, count = 130 } = {}) {
  if (typeof document === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  const W = window.innerWidth; const H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '200' });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const parts = Array.from({ length: count }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.3; const v = 380 + Math.random() * 620;
    return {
      x: x * W, y: y * H, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      w: 6 + Math.random() * 6, h: 3 + Math.random() * 4, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
      c: COLORS[Math.floor(Math.random() * COLORS.length)], round: Math.random() < 0.25,
    };
  });

  let last = performance.now(); const t0 = last;
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, W, H);
    const age = (now - t0) / 1000;
    for (const p of parts) {
      p.vy += 980 * dt; p.vx *= 0.992; p.vy *= 0.992;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, 2.6 - age));
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h, 0, 6.28); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (age < 2.6) requestAnimationFrame(frame); else canvas.remove();
  };
  requestAnimationFrame(frame);
}
