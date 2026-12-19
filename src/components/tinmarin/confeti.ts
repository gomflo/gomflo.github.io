/** Dos cañones desde las esquinas de abajo y un remate que cae desde arriba. */
export function confetti(canvas: HTMLCanvasElement, colors: string[]) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d")!;
  type P = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    vr: number;
    s: number;
    c: string;
    born: number;
  };
  const pieces: P[] = [];
  const power = Math.max(900, h * 2.1);
  const burst = (x: number, y: number, count: number, angle: number, spread: number, speed: number, delay: number) => {
    for (let i = 0; i < count; i++) {
      const a = ((angle + (Math.random() - 0.5) * spread) * Math.PI) / 180;
      const v = speed * (0.45 + Math.random() * 0.55);
      pieces.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 14,
        s: 7 + Math.random() * 7,
        c: colors[i % colors.length],
        born: delay,
      });
    }
  };
  burst(0, h, 60, -62, 46, power, 200);
  burst(w, h, 60, -118, 46, power, 200);
  burst(w / 2, -20, 50, 90, 150, power * 0.3, 460);
  let start = 0;
  let last = 0;
  let raf = 0;
  const frame = (now: number) => {
    if (!start) start = last = now;
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    const t = now - start;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let alive = false;
    for (const p of pieces) {
      if (t < p.born) {
        alive = true;
        continue;
      }
      p.vy += 1500 * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vy *= 1 - 1.2 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      if (p.y < h + 30) alive = true;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.scale(1, Math.cos(p.r * 1.7));
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
      ctx.restore();
    }
    if (alive && t < 6000) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, w, h);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
