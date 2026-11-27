'use strict';
// Particles, shockwave rings, floating text, moths, screen shake.
class FX {
  constructor() { this.p = []; this.rings = []; this.texts = []; this.moths = []; this.bursts = []; this.sprites = []; this.shake = 0; this.lightning = null; }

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
  sprite(img, x, y, size, max = 0.32) { this.sprites.push({ img, x, y, size, life: 0, max }); }
  ring(x, y, r, color, max = 0.45) { this.rings.push({ x, y, r, life: 0, max, c: color }); }
  text(x, y, str, color = '#fff', size = 18, max = 1.1, key = null) {
    if (key) this.texts = this.texts.filter(t => t.key !== key);
    if (this.texts.length > 14) this.texts.shift();
    this.texts.push({ x, y, str, c: color, size, life: 0, max, key });
  }
  moth(x, y, color) { this.moths.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -40, life: 0, max: 2.6, c: color, ph: 0 }); }

  // bright light flash with spinning rays
  burst(x, y, R, color) { this.bursts.push({ x, y, R, c: color, life: 0, max: 0.38, rot: Math.random() * TAU, n: 10 + ((Math.random() * 6) | 0) }); }
  clods(x, y, colors, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = power * (0.3 + Math.random() * 0.8);
      this.p.push({ k: 4, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 0, max: 0.9 + Math.random() * 0.6,
        s: 2.5 + Math.random() * 4.5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, c: colors[(Math.random() * colors.length) | 0] });
    }
  }
  trail(x, y, color, s) { this.p.push({ k: 5, x, y, vx: 0, vy: 0, life: 0, max: 0.35, s, c: color }); }
  confetti(x, y, n, spread = 1) {
    const cols = ['#ff4a6e', '#ffd23f', '#3ae374', '#3ab4ff', '#c86bff', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2 * spread, sp = 250 + Math.random() * 420;
      this.p.push({ k: 6, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 1.6 + Math.random() * 1.2,
        s: 3 + Math.random() * 4, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 16, c: cols[i % cols.length], ph: Math.random() * TAU });
    }
  }
  mote(x, y, color) { this.p.push({ k: 7, x, y, vx: (Math.random() - 0.5) * 8, vy: -6 - Math.random() * 10, life: 0, max: 4 + Math.random() * 3, s: 1 + Math.random() * 1.8, c: color, ph: Math.random() * TAU }); }

  update(dt) {
    if (this.lightning) { this.lightning.t -= dt; if (this.lightning.t <= 0) this.lightning = null; }
    this.shake = Math.max(0, this.shake - dt * 30);
    const P = this.p;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      q.life += dt;
      if (q.life >= q.max) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (q.k === 5) { continue; }
      if (q.k === 7) { q.ph += dt * 2; q.x += (q.vx + Math.sin(q.ph) * 6) * dt; q.y += q.vy * dt; continue; }
      if (q.k === 1 || q.k === 6) { // leaf / confetti: drag + flutter
        q.vx *= 1 - 2.2 * dt; q.vy = q.vy * (1 - 2.2 * dt) + 160 * dt;
        q.ph += dt * 6; q.x += (q.vx + Math.sin(q.ph) * 30) * dt; q.y += q.vy * dt;
      } else {
        const g = q.k === 2 ? 60 : q.k === 4 ? 900 : 620;
        q.vy += g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.k === 2) { q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt; }
      }
      if (q.rot !== undefined) q.rot += q.vr * dt;
    }
    if (P.length > 1400) P.splice(0, P.length - 1400);
    for (const L of [this.rings, this.texts, this.moths, this.bursts, this.sprites]) {
      for (let i = L.length - 1; i >= 0; i--) { L[i].life += dt; if (L[i].life >= L[i].max) L.splice(i, 1); }
    }
    for (const t of this.texts) t.y -= 38 * dt;
    for (const m of this.moths) { m.ph += dt * 22; m.vy -= 40 * dt; m.x += (m.vx + Math.sin(m.ph * 0.2) * 50) * dt; m.y += m.vy * dt; }
  }

  draw(c) {
    if (this.lightning) {
      const L = this.lightning, a = L.t / 0.25;
      c.strokeStyle = `rgba(255,250,180,${a.toFixed(2)})`; c.lineWidth = 3 + a * 3; c.lineJoin = 'round';
      c.beginPath(); let x = L.x + (Math.random() - 0.5) * 60, y = -20; c.moveTo(x, y);
      while (y < L.y) { y += 18 + Math.random() * 22; x += (Math.random() - 0.5) * 34; if (y > L.y) { x = L.x; y = L.y; } c.lineTo(x, y); }
      c.stroke();
      c.strokeStyle = `rgba(255,255,255,${a.toFixed(2)})`; c.lineWidth = 1.5; c.stroke();
    }
    c.globalCompositeOperation = 'lighter';
    for (const b of this.bursts) {
      const t = b.life / b.max, a = 1 - t;
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.R * (0.6 + t * 0.8));
      g.addColorStop(0, `rgba(255,255,255,${(0.9 * a).toFixed(3)})`);
      g.addColorStop(0.25, rgba(b.c, 0.7 * a)); g.addColorStop(1, rgba(b.c, 0));
      c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, b.R * (0.6 + t * 0.8), 0, TAU); c.fill();
      c.fillStyle = rgba(b.c, 0.5 * a);
      const len = b.R * (1 + t * 1.4), w = 0.07 * (1 - t * 0.5);
      c.beginPath();
      for (let i = 0; i < b.n; i++) {
        const ang = b.rot + t * 0.6 + (i / b.n) * TAU, l = len * (i % 2 ? 0.7 : 1);
        c.moveTo(b.x, b.y);
        c.lineTo(b.x + Math.cos(ang - w) * l, b.y + Math.sin(ang - w) * l);
        c.lineTo(b.x + Math.cos(ang + w) * l, b.y + Math.sin(ang + w) * l);
      }
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    for (const s of this.sprites) {
      const t = s.life / s.max, k = 0.7 + t * 0.7;
      c.globalAlpha = t < 0.5 ? 1 : 1 - (t - 0.5) * 2;
      c.drawImage(s.img, s.x - s.size * k / 2, s.y - s.size * k / 2, s.size * k, s.size * k);
    }
    c.globalAlpha = 1;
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
      } else if (q.k === 4) {
        c.globalAlpha = Math.min(1, a * 2.5);
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
        c.fillStyle = q.c;
        c.beginPath(); c.moveTo(-q.s, -q.s * 0.4); c.lineTo(-q.s * 0.2, -q.s); c.lineTo(q.s, -q.s * 0.3); c.lineTo(q.s * 0.6, q.s * 0.8); c.lineTo(-q.s * 0.6, q.s * 0.7); c.closePath(); c.fill();
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-q.s * 0.2, 0, q.s * 0.8, q.s * 0.5);
        c.restore();
      } else if (q.k === 5) {
        c.globalAlpha = a * 0.55; c.globalCompositeOperation = 'lighter';
        c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * a, 0, TAU); c.fill();
        c.globalCompositeOperation = 'source-over';
      } else if (q.k === 6) {
        c.globalAlpha = Math.min(1, a * 3);
        c.save(); c.translate(q.x, q.y); c.rotate(q.rot);
        c.fillStyle = q.c; c.fillRect(-q.s / 2, -q.s * 0.3 * Math.abs(Math.sin(q.ph * 2)) - 0.5, q.s, q.s * 0.6 * Math.abs(Math.sin(q.ph * 2)) + 1);
        c.restore();
      } else if (q.k === 7) {
        const fade = Math.min(1, q.life * 2, a * 2);
        c.globalAlpha = fade * 0.6; c.globalCompositeOperation = 'lighter';
        c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, q.s * 2.2, 0, TAU); c.fill();
        c.globalAlpha = fade; c.beginPath(); c.arc(q.x, q.y, q.s * 0.7, 0, TAU); c.fill();
        c.globalCompositeOperation = 'source-over';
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
