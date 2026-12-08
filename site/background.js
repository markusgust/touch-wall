// Shared renderer for the big screen and the phones.
// Blob motion is driven by wall-clock time so every device shows the same scene.
class Background {
  constructor(canvas, { scale = 0.5 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scale = scale;
    this.pulses = [];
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

  // x, y in 0..1, hue 0..360, strength 0..1
  pulse(x, y, hue, strength = 1) {
    this.pulses.push({ x, y, hue, strength, born: performance.now() });
    if (this.pulses.length > 600) this.pulses.splice(0, this.pulses.length - 600);
  }

  frame(now) {
    const { ctx, w, h } = this;
    const t = Date.now();
    const m = Math.max(w, h);
    const shift = (t / 200) % 360;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#0b0618";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    for (const b of this.blobs) {
      let x = (0.5 + 0.45 * Math.sin(t * b.fx + b.phase)) * w;
      let y = (0.5 + 0.45 * Math.cos(t * b.fy + b.phase * 1.3)) * h;
      for (const p of this.pulses) {
        const age = (now - p.born) / 1000;
        if (age > 1.5) continue;
        const dx = x - p.x * w;
        const dy = y - p.y * h;
        const d = Math.hypot(dx, dy) || 1;
        const push = (p.strength * 40 * (1 - age / 1.5)) / (1 + d / m);
        x += (dx / d) * push;
        y += (dy / d) * push;
      }
      const r = b.size * m;
      const hue = (b.hue + shift) % 360;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `hsla(${hue}, 90%, 55%, 0.55)`);
      g.addColorStop(1, `hsla(${hue}, 90%, 55%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    this.pulses = this.pulses.filter((p) => now - p.born < 2200);
    for (const p of this.pulses) {
      const age = (now - p.born) / 2200;
      const x = p.x * w;
      const y = p.y * h;
      const fade = 1 - age;

      const glowR = m * (0.04 + 0.12 * age) * (0.6 + p.strength * 0.4);
      const g = ctx.createRadialGradient(x, y, 0, x, y, glowR);
      g.addColorStop(0, `hsla(${p.hue}, 100%, 70%, ${0.8 * fade * p.strength})`);
      g.addColorStop(1, `hsla(${p.hue}, 100%, 60%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `hsla(${p.hue}, 100%, 75%, ${0.7 * fade * fade * p.strength})`;
      ctx.lineWidth = Math.max(1, m * 0.006 * fade);
      ctx.beginPath();
      ctx.arc(x, y, m * 0.3 * Math.sqrt(age), 0, Math.PI * 2);
      ctx.stroke();
    }

    requestAnimationFrame((t2) => this.frame(t2));
  }
}
