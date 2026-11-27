'use strict';
// Particles, shockwave rings, floating text, moths, screen shake.
class FX {
  constructor() { this.p = []; this.rings = []; this.texts = []; this.moths = []; this.shake = 0; }

  shards(x, y, color, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = power * (0.35 + Math.random() * 0.85);
      this.p.push({ k: 0, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, life: 0, max: 0.6 + Math.random() * 0.8,
        s: 2 + Math.random() * 4.5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 22, c: color });
    }
  }
  leaves(x, y, colors, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = power * (0.3 + Math.random() * 0.9);
      this.p.push({ k: 1, x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0, max: 1 + Math.random() * 1.2, s: 2.5 + Math.random() * 4, rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 10, c: colors[(Math.random() * colors.length) | 0], ph: Math.random() * TAU });
    }
  }
  crumbs(x, y, colors, n) {
    for (let i = 0; i < n; i++) {
      this.p.push({ k: 3, x, y, vx: (Math.random() - 0.5) * 70, vy: -Math.random() * 70, life: 0, max: 0.4 + Math.random() * 0.3,
        s: 1 + Math.random() * 1.8, c: colors[(Math.random() * colors.length) | 0] });
    }
  }
  sparks(x, y, color, n, power = 120) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = power * (0.3 + Math.random());
      this.p.push({ k: 2, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.35 + Math.random() * 0.5,
        s: 1.2 + Math.random() * 2.2, c: color });
    }
  }
  ring(x, y, r, color, max = 0.45) { this.rings.push({ x, y, r, life: 0, max, c: color }); }
  text(x, y, str, color = '#fff', size = 18, max = 1.1) { this.texts.push({ x, y, str, c: color, size, life: 0, max }); }
  moth(x, y, color) { this.moths.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -40, life: 0, max: 2.6, c: color, ph: 0 }); }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 30);
    const P = this.p;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      q.life += dt;
      if (q.life >= q.max) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (q.k === 1) { // leaf: drag + flutter
        q.vx *= 1 - 2.2 * dt; q.vy = q.vy * (1 - 2.2 * dt) + 160 * dt;
        q.ph += dt * 6; q.x += (q.vx + Math.sin(q.ph) * 30) * dt; q.y += q.vy * dt;
      } else {
        const g = q.k === 2 ? 60 : 620;
        q.vy += g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.k === 2) { q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt; }
      }
      if (q.rot !== undefined) q.rot += q.vr * dt;
    }
    if (P.length > 1100) P.splice(0, P.length - 1100);
    for (const L of [this.rings, this.texts, this.moths]) {
      for (let i = L.length - 1; i >= 0; i--) { L[i].life += dt; if (L[i].life >= L[i].max) L.splice(i, 1); }
    }
    for (const t of this.texts) t.y -= 38 * dt;
    for (const m of this.moths) { m.ph += dt * 22; m.vy -= 40 * dt; m.x += (m.vx + Math.sin(m.ph * 0.2) * 50) * dt; m.y += m.vy * dt; }
  }

  draw(c) {
    for (const q of this.p) {
      const a = 1 - q.life / q.max;
      if (q.k === 0) {
        c.globalAlpha = Math.min(1, a * 1.6);
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
        c.fillStyle = q.c;
        c.beginPath(); c.moveTo(0, -q.s); c.lineTo(q.s * 0.6, 0); c.lineTo(0, q.s); c.lineTo(-q.s * 0.6, 0); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.beginPath(); c.moveTo(0, -q.s); c.lineTo(q.s * 0.6, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.restore();
      } else if (q.k === 1) {
        c.globalAlpha = Math.min(1, a * 2);
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
        c.fillStyle = q.c; c.beginPath(); c.ellipse(0, 0, q.s, q.s * 0.45, 0, 0, TAU); c.fill();
        c.restore();
      } else if (q.k === 2) {
        c.globalAlpha = a; c.globalCompositeOperation = 'lighter';
        c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s, 0, TAU); c.fill();
        c.globalCompositeOperation = 'source-over';
      } else {
        c.globalAlpha = a; c.fillStyle = q.c; c.fillRect(q.x, q.y, q.s, q.s);
      }
    }
    c.globalAlpha = 1;
    for (const r of this.rings) {
      const t = r.life / r.max, e = 1 - (1 - t) * (1 - t);
      c.globalAlpha = 1 - t;
      c.strokeStyle = r.c; c.lineWidth = 6 * (1 - t) + 1;
      c.beginPath(); c.arc(r.x, r.y, r.r * (0.3 + e * 0.85), 0, TAU); c.stroke();
    }
    for (const m of this.moths) {
      const a = 1 - m.life / m.max, flap = Math.abs(Math.sin(m.ph));
      c.globalAlpha = a;
      c.save(); c.translate(m.x, m.y);
      c.fillStyle = rgba(m.c, 0.85);
      c.beginPath(); c.ellipse(-7 * flap, -2, 8 * flap + 1, 6, -0.4, 0, TAU); c.ellipse(7 * flap, -2, 8 * flap + 1, 6, 0.4, 0, TAU); c.fill();
      c.fillStyle = '#1a1222'; c.beginPath(); c.ellipse(0, 0, 2.5, 7, 0, 0, TAU); c.fill();
      c.restore();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const t of this.texts) {
      const k = t.life / t.max, pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.5 : 1.1 - Math.min(0.1, (k - 0.12));
      c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      c.font = `900 ${Math.round(t.size * pop)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      c.lineWidth = 4; c.strokeStyle = 'rgba(10,5,20,0.75)'; c.strokeText(t.str, t.x, t.y);
      c.fillStyle = t.c; c.fillText(t.str, t.x, t.y);
    }
    c.globalAlpha = 1;
  }
}
