'use strict';
// Jewel bugs: tunnel through the soft layer, grow, merge with same color, glow when ripe.

const BUG_COLORS = [
  { name: 'Ruby', c: '#ff2f5b' },
  { name: 'Sapphire', c: '#2f7bff' },
  { name: 'Emerald', c: '#1fd17a' },
  { name: 'Topaz', c: '#ffbf1f' },
  { name: 'Amethyst', c: '#b35cff' },
  { name: 'Aqua', c: '#22e3e0' }
];

const GRAV = 900;
const EAT_GAIN = 0.12;   // mass gained per soft cell eaten
const MAX_MASS = 90;
const START_MASS = 5;

// ---------- sprites (pre-rendered once for speed) ----------
const SPR_R = 40, SPR_W = 150, SPR_H = 110, SPR_OX = 70, SPR_OY = 55;
const BODY = [], GLOW = [];

function buildBugSprites() {
  BUG_COLORS.forEach(col => {
    const cv = document.createElement('canvas'); cv.width = SPR_W; cv.height = SPR_H;
    const c = cv.getContext('2d'); c.translate(SPR_OX, SPR_OY);
    const r = SPR_R, base = col.c;
    c.lineCap = 'round'; c.lineJoin = 'round';

    // antennae
    c.strokeStyle = '#1a1222'; c.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(r * 1.0, s * r * 0.12); c.quadraticCurveTo(r * 1.35, s * r * 0.12, r * 1.6, s * r * 0.5); c.stroke();
      c.fillStyle = base; c.beginPath(); c.arc(r * 1.6, s * r * 0.5, 3.4, 0, TAU); c.fill();
    }

    // abdomen
    c.save(); c.translate(-r * 0.62, 0);
    let g = c.createRadialGradient(-r * 0.15, -r * 0.25, r * 0.1, 0, 0, r * 0.85);
    g.addColorStop(0, shade(base, -0.1)); g.addColorStop(1, shade(base, -0.72));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r * 0.8, r * 0.62, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.38)'; c.lineWidth = 2.2;
    for (const k of [-0.42, -0.05, 0.36]) {
      const hh = r * 0.62 * Math.sqrt(1 - (k / 0.8) ** 2);
      c.beginPath(); c.moveTo(k * r, -hh); c.quadraticCurveTo(k * r - r * 0.14, 0, k * r, hh); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.2)';
    c.beginPath(); c.ellipse(-r * 0.1, -r * 0.3, r * 0.42, r * 0.13, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, r * 0.8, r * 0.62, 0, 0, TAU); c.stroke();
    c.restore();

    // head
    g = c.createRadialGradient(r * 0.85, -r * 0.1, 1, r * 0.9, 0, r * 0.34);
    g.addColorStop(0, '#4a3a58'); g.addColorStop(1, '#0d0a12');
    c.fillStyle = g; c.beginPath(); c.arc(r * 0.9, 0, r * 0.33, 0, TAU); c.fill();
    // mandibles
    c.strokeStyle = '#0d0a12'; c.lineWidth = 2.6;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(r * 1.12, s * r * 0.12); c.quadraticCurveTo(r * 1.32, s * r * 0.1, r * 1.28, s * r * 0.01); c.stroke(); }
    // eyes
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(r * 1.0, s * r * 0.17, r * 0.11, 0, TAU); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(r * 1.04, s * r * 0.17, r * 0.06, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(r * 1.02, s * r * 0.17 - 2, 1.4, 0, TAU); c.fill();
    }

    // jewel thorax: faceted octagon
    const cx = r * 0.12, R = r * 0.6, N = 8, LIGHT = -2.3;
    const outer = [], inner = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + Math.PI / 8;
      outer.push([cx + Math.cos(a) * R, Math.sin(a) * R * 0.92, a]);
      inner.push([cx - R * 0.08 + Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.46 - R * 0.08]);
    }
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); outer.forEach(([x, y], i) => i ? c.lineTo(x + 2, y + 3) : c.moveTo(x + 2, y + 3)); c.closePath(); c.fill();
    for (let i = 0; i < N; i++) {
      const o1 = outer[i], o2 = outer[(i + 1) % N], i1 = inner[i], i2 = inner[(i + 1) % N];
      const mid = o1[2] + Math.PI / N;
      c.fillStyle = shade(base, Math.cos(mid - LIGHT) * 0.48 - 0.05);
      c.beginPath(); c.moveTo(o1[0], o1[1]); c.lineTo(o2[0], o2[1]); c.lineTo(i2[0], i2[1]); c.lineTo(i1[0], i1[1]); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 0.9; c.stroke();
    }
    g = c.createLinearGradient(cx - R * 0.5, -R * 0.5, cx + R * 0.4, R * 0.4);
    g.addColorStop(0, shade(base, 0.7)); g.addColorStop(0.5, shade(base, 0.2)); g.addColorStop(1, shade(base, -0.1));
    c.fillStyle = g;
    c.beginPath(); inner.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1; c.stroke();
    c.strokeStyle = 'rgba(10,5,20,0.65)'; c.lineWidth = 2.2;
    c.beginPath(); outer.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke();
    // sparkle
    const sx = cx - R * 0.38, sy = -R * 0.42, ss = R * 0.34;
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath();
    c.moveTo(sx, sy - ss); c.quadraticCurveTo(sx, sy, sx + ss * 0.6, sy);
    c.quadraticCurveTo(sx, sy, sx, sy + ss * 0.6); c.quadraticCurveTo(sx, sy, sx - ss * 0.6, sy);
    c.quadraticCurveTo(sx, sy, sx, sy - ss); c.fill();
    BODY.push(cv);

    // glow halo
    const gv = document.createElement('canvas'); gv.width = gv.height = 128;
    const gc = gv.getContext('2d');
    const gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
    gg.addColorStop(0, rgba(base, 0.9)); gg.addColorStop(0.3, rgba(base, 0.45)); gg.addColorStop(1, rgba(base, 0));
    gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
    GLOW.push(gv);
  });
}

let BUG_ID = 0;
class Bug {
  constructor(x, y, ci, mass = START_MASS) {
    this.id = ++BUG_ID;
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.ci = ci; this.mass = mass;
    this.state = 'air'; this.airT = 0;
    this.heading = Math.PI / 2; this.angle = Math.PI / 2;
    this.t = Math.random() * 10;
    this.eatT = 0; this.steerT = 0; this.idle = 0;
    this.ripe = false; this.ripeT = 0;
    this.dead = false; this.held = false; this.primed = false;
    this.squash = 0; this.flash = 0;
    this.displayR = this.r;
  }
  get r() { return 6 + Math.sqrt(this.mass) * 2; }

  supported(T) {
    const r = this.r + 3;
    if (this.y >= T.H - this.r - 2) return true;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      if (T.solidAt(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r)) return true;
    }
    return false;
  }
  touching(T) {
    const r = this.r * 0.95;
    if (this.y >= T.H - this.r - 1) return true;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      if (T.solidAt(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r)) return true;
    }
    return false;
  }

  update(dt, G) {
    const T = G.terrain;
    this.t += dt;
    this.displayR += (this.r - this.displayR) * Math.min(1, dt * 7);
    this.squash = Math.max(0, this.squash - dt * 4);
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.held || this.primed) return;

    if (!this.ripe && this.mass >= G.ripeMass()) { this.ripe = true; this.ripeT = 0; G.onRipe(this); }
    if (this.ripe) {
      this.ripeT += dt;
      if (this.ripeT > G.cfg.ripeTime) { G.molt(this); return; }
    }

    const r = this.r;
    if (this.state === 'air') {
      this.airT += dt;
      this.vy = Math.min(this.vy + GRAV * dt, 650);
      this.vx *= 1 - 0.35 * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.x < r) { this.x = r; this.vx = Math.abs(this.vx) * 0.5; }
      if (this.x > T.W - r) { this.x = T.W - r; this.vx = -Math.abs(this.vx) * 0.5; }
      if (this.y < -300) { this.y = -300; this.vy = Math.max(0, this.vy); }
      const sp = Math.hypot(this.vx, this.vy);
      if (sp > 50) this.angle += angDiff(this.angle, Math.atan2(this.vy, this.vx)) * Math.min(1, dt * 8);
      if (this.y >= T.H - r) { this.y = T.H - r; this.land(G); }
      else if (this.airT > 0.12 && this.touching(T)) this.land(G);
      return;
    }

    // ---- crawling / tunnelling ----
    this.steerT -= dt; this.eatT -= dt; this.idle += dt;
    if (!this.supported(T)) {
      this.state = 'air'; this.airT = 0.2;
      this.vx = Math.cos(this.heading) * 30; this.vy = 0;
      return;
    }
    const onFloor = this.y >= T.H - r - 2;
    if (this.steerT <= 0) { this.steer(T, onFloor); this.steerT = 0.22 + Math.random() * 0.2; }

    const speed = (this.ripe ? 30 : 44) * clamp(1.25 - r / 60, 0.6, 1.1);
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const nx = this.x + cos * speed * dt, ny = this.y + sin * speed * dt;
    const fx = nx + cos * r * 0.75, fy = ny + sin * r * 0.75;
    if (T.hardAt(fx, fy) || fx < 2 || fx > T.W - 2 || fy > T.H) {
      this.heading += (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.9);
      this.steerT = 0.35;
    } else { this.x = nx; this.y = ny; }
    this.x = clamp(this.x, r, T.W - r);
    this.y = Math.min(this.y, T.H - r);
    this.angle += angDiff(this.angle, this.heading) * Math.min(1, dt * 9);

    if (this.eatT <= 0) {
      this.eatT = 0.05;
      const n = T.eat(this.x + cos * r * 0.35, this.y + sin * r * 0.35, r * 0.9);
      if (n > 0) {
        this.mass = Math.min(MAX_MASS, this.mass + n * EAT_GAIN * (this.ripe ? 0.5 : 1));
        this.idle = 0;
        G.onEat(this, n);
      }
    }
    if (this.idle > 2.2) this.hop(G);
  }

  steer(T, onFloor) {
    const r = this.r, look = r * 1.6 + 6;
    let best = this.heading, bestS = -9;
    const tryA = (a, bonus) => {
      const px = this.x + Math.cos(a) * look, py = this.y + Math.sin(a) * look;
      let s = T.foodAround(px, py, r * 0.9) + bonus + Math.sin(a) * 0.07 + Math.random() * 0.05;
      if (py > T.H - r * 0.5) s -= 1;
      if (T.hardAt(px, py)) s -= 0.6;
      if (px < 0 || px > T.W) s -= 1;
      if (s > bestS) { bestS = s; best = a; }
    };
    for (let k = -3; k <= 3; k++) tryA(this.heading + k * 0.45, k === 0 ? 0.08 : 0);
    tryA(Math.random() * TAU, -0.05);
    if (bestS < 0.06) {
      const tgt = T.nearestFood(this.x, this.y);
      if (tgt) best = Math.atan2(tgt.y - this.y, tgt.x - this.x);
    }
    if (onFloor) {
      const px = this.x + Math.cos(best) * look, py = this.y + Math.sin(best) * look;
      if (!T.solidAt(px, py)) best = Math.cos(best) >= 0 ? 0 : Math.PI;
    }
    this.heading = best;
  }

  land(G) {
    this.state = 'crawl';
    if (Math.abs(this.vx) > 10) this.heading = this.vx > 0 ? 0.3 : Math.PI - 0.3;
    else this.heading = Math.PI / 2 + (Math.random() - 0.5);
    this.vx = this.vy = 0; this.squash = 1; this.idle = 0; this.steerT = 0;
  }

  launch(vx, vy) {
    this.state = 'air'; this.airT = 0;
    const m = Math.hypot(vx, vy), cap = 850;
    if (m > cap) { vx *= cap / m; vy *= cap / m; }
    this.vx = vx; this.vy = vy;
  }

  hop(G) {
    this.idle = 0;
    const tgt = G.terrain.nearestFood(this.x, this.y);
    if (!tgt) { this.launch((Math.random() - 0.5) * 200, -300); return; }
    const dx = tgt.x - this.x, dy = tgt.y - this.y;
    const t = clamp(Math.hypot(dx, dy) / 380, 0.45, 1.1);
    this.launch(dx / t, (dy - 0.5 * GRAV * t * t) / t);
  }

  draw(c, G) {
    const r = this.displayR, sc = r / SPR_R;
    if (this.ripe) {
      const late = this.ripeT > G.cfg.ripeTime * 0.65;
      const pulse = 1 + Math.sin(this.t * (late ? 15 : 6)) * 0.14;
      const gs = r * 5.2 * pulse;
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.85;
      c.drawImage(GLOW[this.ci], this.x - gs / 2, this.y - gs / 2, gs, gs);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    c.save();
    c.translate(this.x, this.y); c.rotate(this.angle);
    const sq = this.squash;
    if (sq > 0) c.scale(1 + sq * 0.22, 1 - sq * 0.22);
    const walking = this.state === 'crawl' && !this.held;
    const ph = this.t * (walking ? 16 : 5);
    c.strokeStyle = '#140e1a'; c.lineWidth = Math.max(1.3, r * 0.1);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 3; k++) {
      const sw = Math.sin(ph + k * 2.1 + (s > 0 ? Math.PI : 0)) * (walking ? 0.28 : 0.12);
      const bx = r * (0.32 - k * 0.38), by = s * r * 0.3;
      const kx = bx + r * (0.15 - k * 0.18 + sw * 0.6), ky = s * r * 0.85;
      const fx = kx + r * (0.35 - k * 0.3 + sw), fy = s * r * 1.12;
      c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(fx, fy);
    }
    c.stroke();
    c.drawImage(BODY[this.ci], -SPR_OX * sc, -SPR_OY * sc, SPR_W * sc, SPR_H * sc);
    if (this.flash > 0 || this.primed) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,255,255,${this.primed ? 0.6 : this.flash * 0.6})`;
      c.beginPath(); c.ellipse(-r * 0.1, 0, r * 1.2, r * 0.75, 0, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();

    if (this.ripe && !this.primed) {
      const left = 1 - this.ripeT / G.cfg.ripeTime;
      c.strokeStyle = left < 0.3 ? 'rgba(255,90,90,0.95)' : 'rgba(255,255,255,0.85)';
      c.lineWidth = 2.5; c.lineCap = 'round';
      c.beginPath(); c.arc(this.x, this.y, r * 1.35 + 4, -Math.PI / 2, -Math.PI / 2 + TAU * left); c.stroke();
    }
  }
}
