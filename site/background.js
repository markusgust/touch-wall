// Shared renderer for the big screen and the phones.
// Blob motion is driven by wall-clock time so every device shows the same scene.
const TAP_LIFE = 2000;
const TRAIL_LIFE = 900;
const MAX_MARKS = 1500;

class Background {
  constructor(canvas, { scale = 0.5 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.scale = scale;
    this.taps = [];
    this.trail = [];
    this.strokes = new Map();
    this.blobs = Array.from({ length: 7 }, (_, i) => ({
      hue: (i * 360) / 7,
      fx: 0.00007 + i * 0.000013,
      fy: 0.00005 + ((i * 7) % 5) * 0.000011,
      phase: i * 1.7,
      size: 0.35 + (i % 3) * 0.1,
    }));
    this.resize();
    window.addEventListener("resize", () => this.resize());
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    this.w = this.canvas.width = Math.ceil(window.innerWidth * this.scale);
    this.h = this.canvas.height = Math.ceil(window.innerHeight * this.scale);
  }

  // key identifies one finger; kind is "d" (down), "m" (move) or "u" (up). x, y in 0..1.
  touch(key, x, y, hue, kind) {
    const now = performance.now();
    if (kind === "u") {
      this.strokes.delete(key);
      return;
    }
    if (kind === "d") {
      this.taps.push({ x, y, hue, born: now });
      this.strokes.set(key, { x, y });
      this.mark(x, y, hue, now);
      return;
    }
    const prev = this.strokes.get(key);
    if (prev && Math.hypot(x - prev.x, y - prev.y) < 0.008) return;
    this.strokes.set(key, { x, y });
    if (!prev) {
      this.mark(x, y, hue, now);
      return;
    }
    const steps = Math.min(24, Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / 0.012)));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      this.mark(prev.x + (x - prev.x) * f, prev.y + (y - prev.y) * f, hue, now);
    }
  }

  mark(x, y, hue, born) {
    this.trail.push({ x, y, hue, born });
    if (this.trail.length > MAX_MARKS) this.trail.splice(0, this.trail.length - MAX_MARKS);
    if (this.taps.length > 300) this.taps.splice(0, this.taps.length - 300);
  }

  glow(x, y, r, hue, alpha, light = 70) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `hsla(${hue}, 100%, ${light}%, ${alpha})`);
    g.addColorStop(1, `hsla(${hue}, 100%, ${light}%, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  frame(now) {
    const { ctx, w, h } = this;
    const t = Date.now();
    const m = Math.max(w, h);
    const shift = (t / 200) % 360;

    this.taps = this.taps.filter((p) => now - p.born < TAP_LIFE);
    this.trail = this.trail.filter((p) => now - p.born < TRAIL_LIFE);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#0b0618";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    for (const b of this.blobs) {
      let x = (0.5 + 0.45 * Math.sin(t * b.fx + b.phase)) * w;
      let y = (0.5 + 0.45 * Math.cos(t * b.fy + b.phase * 1.3)) * h;
      for (const p of this.taps) {
        const age = (now - p.born) / 1500;
        if (age > 1) continue;
        const dx = x - p.x * w;
        const dy = y - p.y * h;
        const d = Math.hypot(dx, dy) || 1;
        const push = (40 * (1 - age)) / (1 + d / m);
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
      this.glow(x, y, b.size * m, (b.hue + shift) % 360, 0.55, 55);
    }

    for (const p of this.trail) {
      const fade = 1 - (now - p.born) / TRAIL_LIFE;
      this.glow(p.x * w, p.y * h, m * (0.025 + 0.03 * (1 - fade)), p.hue, 0.2 * fade, 60);
    }

    for (const p of this.taps) {
      const age = (now - p.born) / TAP_LIFE;
      const fade = 1 - age;
      const x = p.x * w;
      const y = p.y * h;
      this.glow(x, y, m * (0.05 + 0.12 * age), p.hue, 0.85 * fade);
      ctx.strokeStyle = `hsla(${p.hue}, 100%, 75%, ${0.7 * fade * fade})`;
      ctx.lineWidth = Math.max(1, m * 0.006 * fade);
      ctx.beginPath();
      ctx.arc(x, y, m * 0.3 * Math.sqrt(age), 0, Math.PI * 2);
      ctx.stroke();
    }

    requestAnimationFrame((t2) => this.frame(t2));
  }
}
