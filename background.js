// Shared renderer for the big screen and the phones.
// Blob motion is driven by wall-clock time so every device shows the same scene.
const TAP_LIFE = 2000;
const TRAIL_LIFE = 900;
const MAX_MARKS = 1500;

// LavinMQ brand colors, used for players' touches.
const PLAYER_COLORS = [
  [84, 190, 126],
  [68, 252, 112],
  [247, 245, 242],
  [69, 137, 255],
  [43, 212, 192],
  [199, 244, 100],
  [156, 245, 184],
  [120, 170, 255],
];
const playerColor = (i) => PLAYER_COLORS[((i | 0) % PLAYER_COLORS.length + PLAYER_COLORS.length) % PLAYER_COLORS.length];
const BASE = "#141414";
const BLOBS = [
  [84, 190, 126],
  [24, 110, 70],
  [43, 160, 140],
  [91, 169, 125],
  [30, 70, 150],
  [68, 200, 112],
  [20, 90, 90],
];

class Background {
  constructor(canvas, { scale = 0.5 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.scale = scale;
    this.taps = [];
    this.trail = [];
    this.strokes = new Map();
    this.blobs = BLOBS.map((color, i) => ({
      color,
      fx: 0.00007 + i * 0.000013,
      fy: 0.00005 + ((i * 7) % 5) * 0.000011,
      phase: i * 1.7,
      size: 0.35 + (i % 3) * 0.1,
    }));
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    this.w = this.canvas.width = Math.max(1, Math.ceil(this.canvas.clientWidth * this.scale));
    this.h = this.canvas.height = Math.max(1, Math.ceil(this.canvas.clientHeight * this.scale));
  }

  // key identifies one finger; kind is "d" (down), "m" (move) or "u" (up). x, y in 0..1.
  touch(key, x, y, color, kind) {
    const now = performance.now();
    if (kind === "u") {
      this.strokes.delete(key);
      return;
    }
    if (kind === "d") {
      this.taps.push({ x, y, color, born: now });
      this.strokes.set(key, { x, y });
      this.mark(x, y, color, now);
      return;
    }
    const prev = this.strokes.get(key);
    if (prev && Math.hypot(x - prev.x, y - prev.y) < 0.008) return;
    this.strokes.set(key, { x, y });
    if (!prev) {
      this.mark(x, y, color, now);
      return;
    }
    const steps = Math.min(24, Math.max(1, Math.ceil(Math.hypot(x - prev.x, y - prev.y) / 0.012)));
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      this.mark(prev.x + (x - prev.x) * f, prev.y + (y - prev.y) * f, color, now);
    }
  }

  mark(x, y, color, born) {
    this.trail.push({ x, y, color, born });
    if (this.trail.length > MAX_MARKS) this.trail.splice(0, this.trail.length - MAX_MARKS);
    if (this.taps.length > 300) this.taps.splice(0, this.taps.length - 300);
  }

  glow(x, y, r, [cr, cg, cb], alpha) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alpha})`);
    g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  frame(now) {
    const { ctx, w, h } = this;
    const t = Date.now();
    const m = Math.max(w, h);

    this.taps = this.taps.filter((p) => now - p.born < TAP_LIFE);
    this.trail = this.trail.filter((p) => now - p.born < TRAIL_LIFE);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = BASE;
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
      this.glow(x, y, b.size * m, b.color, 0.32 + 0.12 * Math.sin(t * 0.0004 + b.phase));
    }

    for (const p of this.trail) {
      const fade = 1 - (now - p.born) / TRAIL_LIFE;
      this.glow(p.x * w, p.y * h, m * (0.025 + 0.03 * (1 - fade)), p.color, 0.22 * fade);
    }

    for (const p of this.taps) {
      const age = (now - p.born) / TAP_LIFE;
      const fade = 1 - age;
      const x = p.x * w;
      const y = p.y * h;
      this.glow(x, y, m * (0.05 + 0.12 * age), p.color, 0.85 * fade);
      ctx.strokeStyle = `rgba(${p.color.join(",")}, ${0.7 * fade * fade})`;
      ctx.lineWidth = Math.max(1, m * 0.006 * fade);
      ctx.beginPath();
      ctx.arc(x, y, m * 0.3 * Math.sqrt(age), 0, Math.PI * 2);
      ctx.stroke();
    }

    requestAnimationFrame((t2) => this.frame(t2));
  }
}
