'use strict';
// Bugs: tunnel through the garden, their glowing rear swells as they eat,
// same species merge, bigger bugs (and spiders) eat other species.

const SPECIES = [
  { id: 'grub', name: 'Glowgrub', c: '#ffb43a', body: '#f1dcb4', ripe: 1.0, max: 90, speed: 1.0, bite: 0.95, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.45,
    blurb: 'Steady digger. Chews wood once it gets big.' },
  { id: 'ant', name: 'Ember Ant', c: '#ff4a3d', body: '#5a1a14', ripe: 0.65, max: 45, speed: 1.45, bite: 0.8, gain: 1.0, blast: 1.0, legs: 3, legLen: 1.15,
    blurb: 'Fast and tiny. Glows quickly, small pop.' },
  { id: 'beetle', name: 'Rhino Beetle', c: '#2fd3ff', body: '#173a5c', ripe: 1.3, max: 100, speed: 0.7, bite: 1.0, gain: 1.0, blast: 1.15, legs: 3, legLen: 0.9, chewer: true,
    blurb: 'Slow tank. Chews wood, and rock when big.' },
  { id: 'firefly', name: 'Firefly', c: '#c6ff3a', body: '#3a2a1a', ripe: 0.8, max: 65, speed: 1.15, bite: 0.85, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.6, flies: true,
    blurb: 'Flies over gaps. Never falls.' },
  { id: 'spider', name: 'Glow Spider', c: '#d05cff', body: '#2a1638', ripe: 1.0, max: 95, speed: 1.15, bite: 0.6, gain: 0.6, blast: 1.05, legs: 4, legLen: 1.6, hunter: true,
    blurb: 'Hunter! Pounces on other bugs its size.' },
  { id: 'bombard', name: 'Bombardier', c: '#ff7a1a', body: '#1d2a1a', ripe: 1.1, max: 95, speed: 0.85, bite: 0.95, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.9, chewer: true,
    blurb: 'Sprays a long blast out of its rear. Aim it!' },
  { id: 'queen', name: 'Queen Ant', c: '#ff8fc8', body: '#4a1430', ripe: 1.4, max: 115, speed: 0.6, bite: 1.0, gain: 1.0, blast: 1.05, legs: 3, legLen: 1.1,
    blurb: 'Slow and huge. Bursts into three new ants.' },
  { id: 'moth', name: 'Dust Moth', c: '#9fb4ff', body: '#4a4466', ripe: 0.9, max: 70, speed: 1.05, bite: 0.85, gain: 1.0, blast: 0.85, legs: 3, legLen: 0.6, flies: true, bigWings: true,
    blurb: 'Its dust makes nearby bugs glow instantly.' }
];

const GRAV = 900;
const EAT_GAIN = 0.12;   // mass gained per soft cell eaten
const START_MASS = 5;
const ABD_LEVELS = 6;    // pre-rendered rear brightness steps

// ---------- sprites ----------
const SPR_U = 40, SPR_W = 140, SPR_H = 120, SPR_OX = 50, SPR_OY = 60; // front (head+thorax), origin = thorax
const ABD_A = 48, ABD_S = 128;                                        // rear bulb sprite
const FRONT = [], ABD = [], GLOW = [];

function buildBugSprites() {
  SPECIES.forEach(sp => {
    FRONT.push(drawFront(sp));
    const levels = [];
    for (let l = 0; l < ABD_LEVELS; l++) levels.push(drawAbdomen(sp, l / (ABD_LEVELS - 1)));
    ABD.push(levels);
    const gv = document.createElement('canvas'); gv.width = gv.height = 128;
    const gc = gv.getContext('2d');
    const gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
    gg.addColorStop(0, rgba(sp.c, 0.9)); gg.addColorStop(0.3, rgba(sp.c, 0.42)); gg.addColorStop(1, rgba(sp.c, 0));
    gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
    GLOW.push(gv);
  });
}

function eyes(c, x, y, r, gap) {
  for (const s of [-1, 1]) {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, s * gap, r, 0, TAU); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(x + r * 0.35, s * gap, r * 0.55, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.15, s * gap - r * 0.35, r * 0.22, 0, TAU); c.fill();
  }
}
function shell(c, x, y, rx, ry, col, light = 0.35) {
  const g = c.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, Math.max(rx, ry));
  g.addColorStop(0, shade(col, light)); g.addColorStop(1, shade(col, -0.45));
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke();
}

function drawFront(sp) {
  const cv = document.createElement('canvas'); cv.width = SPR_W; cv.height = SPR_H;
  const c = cv.getContext('2d'); c.translate(SPR_OX, SPR_OY);
  const u = SPR_U, b = sp.body;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (sp.id === 'grub') {
    shell(c, 0, 0, u * 0.5, u * 0.5, b, 0.3);
    c.strokeStyle = 'rgba(120,80,40,0.35)'; c.lineWidth = 2;
    c.beginPath(); c.arc(-u * 0.55, 0, u * 0.5, -0.9, 0.9); c.stroke();
    c.beginPath(); c.arc(-u * 0.2, 0, u * 0.5, -0.9, 0.9); c.stroke();
    shell(c, u * 0.62, 0, u * 0.36, u * 0.36, '#9a5a2a', 0.3);
    c.strokeStyle = '#2a1408'; c.lineWidth = 3;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 0.9, s * u * 0.14); c.quadraticCurveTo(u * 1.08, s * u * 0.1, u * 1.04, 0); c.stroke(); }
    eyes(c, u * 0.72, 0, u * 0.09, u * 0.16);
  } else if (sp.id === 'ant') {
    c.strokeStyle = '#1a0806'; c.lineWidth = 2.6;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 1.0, s * u * 0.15); c.lineTo(u * 1.35, s * u * 0.2); c.lineTo(u * 1.7, s * u * 0.55); c.stroke(); }
    shell(c, -u * 0.05, 0, u * 0.45, u * 0.26, b, 0.45);
    shell(c, -u * 0.55, 0, u * 0.14, u * 0.14, b, 0.45);
    shell(c, u * 0.8, 0, u * 0.4, u * 0.36, b, 0.45);
    c.fillStyle = '#1a0806';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 1.1, s * u * 0.2); c.quadraticCurveTo(u * 1.45, s * u * 0.18, u * 1.38, s * u * 0.02); c.lineTo(u * 1.15, s * u * 0.08); c.fill(); }
    eyes(c, u * 0.9, 0, u * 0.08, u * 0.2);
  } else if (sp.id === 'beetle') {
    shell(c, 0, 0, u * 0.58, u * 0.62, b, 0.5);
    c.strokeStyle = 'rgba(160,230,255,0.35)'; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(0, 0, u * 0.4, u * 0.45, 0, -1.2, 1.2); c.stroke();
    shell(c, u * 0.68, 0, u * 0.3, u * 0.3, '#0f2438', 0.4);
    // horn
    c.fillStyle = '#0c1a28';
    c.beginPath(); c.moveTo(u * 0.8, -u * 0.12); c.quadraticCurveTo(u * 1.4, -u * 0.15, u * 1.55, -u * 0.02); c.quadraticCurveTo(u * 1.35, u * 0.02, u * 0.8, u * 0.12); c.fill();
    c.beginPath(); c.moveTo(u * 1.25, -u * 0.06); c.lineTo(u * 1.4, -u * 0.3); c.lineTo(u * 1.34, -u * 0.04); c.fill();
    c.fillStyle = 'rgba(160,230,255,0.4)'; c.beginPath(); c.ellipse(u * 1.15, -u * 0.08, u * 0.18, u * 0.03, 0, 0, TAU); c.fill();
    eyes(c, u * 0.72, 0, u * 0.07, u * 0.2);
  } else if (sp.id === 'firefly') {
    c.strokeStyle = '#1a1208'; c.lineWidth = 2.4;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 0.75, s * u * 0.1); c.quadraticCurveTo(u * 1.2, s * u * 0.2, u * 1.55, s * u * 0.6); c.stroke(); }
    shell(c, 0, 0, u * 0.42, u * 0.5, '#e8823a', 0.35);
    c.fillStyle = '#c42a2a'; c.beginPath(); c.arc(u * 0.05, -u * 0.18, u * 0.1, 0, TAU); c.arc(u * 0.05, u * 0.18, u * 0.1, 0, TAU); c.fill();
    shell(c, u * 0.55, 0, u * 0.24, u * 0.24, b, 0.3);
    eyes(c, u * 0.6, 0, u * 0.08, u * 0.14);
  } else if (sp.id === 'bombard') {
    shell(c, 0, 0, u * 0.55, u * 0.58, b, 0.5);
    c.strokeStyle = 'rgba(255,160,90,0.35)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-u * 0.4, 0); c.lineTo(u * 0.4, 0); c.stroke();
    shell(c, u * 0.68, 0, u * 0.32, u * 0.3, '#d8401a', 0.45);
    c.strokeStyle = '#1a0e06'; c.lineWidth = 2.4;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 0.95, s * u * 0.12); c.lineTo(u * 1.3, s * u * 0.35); c.lineTo(u * 1.45, s * u * 0.32); c.stroke(); }
    eyes(c, u * 0.78, 0, u * 0.08, u * 0.17);
  } else if (sp.id === 'queen') {
    c.strokeStyle = '#1a0610'; c.lineWidth = 2.6;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 1.05, s * u * 0.15); c.lineTo(u * 1.4, s * u * 0.2); c.lineTo(u * 1.75, s * u * 0.6); c.stroke(); }
    c.fillStyle = 'rgba(230,220,255,0.35)';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(-u * 0.35, s * u * 0.35, u * 0.45, u * 0.16, s * 0.5, 0, TAU); c.fill(); }
    shell(c, -u * 0.05, 0, u * 0.5, u * 0.32, b, 0.45);
    shell(c, u * 0.85, 0, u * 0.45, u * 0.4, b, 0.45);
    c.fillStyle = '#ffd23f'; c.strokeStyle = '#8a5a00'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(u * 0.65, -u * 0.22); c.lineTo(u * 0.6, -u * 0.42); c.lineTo(u * 0.72, -u * 0.3); c.lineTo(u * 0.8, -u * 0.48); c.lineTo(u * 0.88, -u * 0.3); c.lineTo(u * 1.0, -u * 0.42); c.lineTo(u * 0.95, -u * 0.22); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#1a0610';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 1.18, s * u * 0.2); c.quadraticCurveTo(u * 1.5, s * u * 0.18, u * 1.42, s * u * 0.02); c.lineTo(u * 1.22, s * u * 0.08); c.fill(); }
    eyes(c, u * 0.95, 0, u * 0.09, u * 0.21);
  } else if (sp.id === 'moth') {
    c.strokeStyle = '#d8d0f0'; c.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(u * 0.7, s * u * 0.1); c.quadraticCurveTo(u * 1.1, s * u * 0.2, u * 1.4, s * u * 0.55); c.stroke();
      c.lineWidth = 1;
      for (let k = 0.2; k < 1; k += 0.2) { const x = u * (0.7 + k * 0.7), y = s * u * (0.1 + k * k * 0.45); c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * 0.08, y + s * u * 0.12); c.stroke(); }
      c.lineWidth = 1.8;
    }
    c.fillStyle = '#e8e2fa';
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; c.beginPath(); c.arc(Math.cos(a) * u * 0.38, Math.sin(a) * u * 0.38, u * 0.14, 0, TAU); c.fill(); }
    shell(c, 0, 0, u * 0.42, u * 0.42, '#cfc6e8', 0.3);
    shell(c, u * 0.55, 0, u * 0.24, u * 0.24, b, 0.35);
    eyes(c, u * 0.6, 0, u * 0.08, u * 0.13);
  } else if (sp.id === 'spider') {
    shell(c, 0, 0, u * 0.55, u * 0.48, b, 0.45);
    c.fillStyle = rgba(sp.c, 0.55); c.beginPath(); c.ellipse(-u * 0.05, 0, u * 0.25, u * 0.12, 0, 0, TAU); c.fill();
    c.fillStyle = '#1a0c24';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 0.5, s * u * 0.12); c.quadraticCurveTo(u * 0.78, s * u * 0.14, u * 0.72, s * u * 0.02); c.lineTo(u * 0.55, s * u * 0.04); c.fill(); }
    c.strokeStyle = '#1a0c24'; c.lineWidth = 3;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(u * 0.45, s * u * 0.2); c.lineTo(u * 0.75, s * u * 0.32); c.stroke(); }
    eyes(c, u * 0.38, 0, u * 0.08, u * 0.1);
    c.fillStyle = '#fff';
    for (const s of [-1, 1]) { c.beginPath(); c.arc(u * 0.28, s * u * 0.24, u * 0.045, 0, TAU); c.arc(u * 0.45, s * u * 0.24, u * 0.04, 0, TAU); c.fill(); }
  }
  return cv;
}

// glossy, glowing rear bulb; b = brightness 0..1
function drawAbdomen(sp, bright) {
  const cv = document.createElement('canvas'); cv.width = cv.height = ABD_S;
  const c = cv.getContext('2d'); c.translate(ABD_S / 2, ABD_S / 2);
  const A = ABD_A, ry = A * 0.82, col = sp.c;
  const g = c.createRadialGradient(-A * 0.05, 0, 0, 0, 0, A);
  g.addColorStop(0, shade(col, clamp(-0.65 + bright * 1.35, -0.65, 0.7)));
  g.addColorStop(0.55, shade(col, -0.72 + bright * 0.82));
  g.addColorStop(1, shade(col, -0.88 + bright * 0.45));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, A, ry, 0, 0, TAU); c.fill();
  // segment bands
  c.strokeStyle = `rgba(0,0,0,${(0.32 - bright * 0.2).toFixed(2)})`; c.lineWidth = 3;
  const bands = sp.id === 'grub' ? [-0.55, -0.2, 0.15, 0.5] : [-0.45, -0.05, 0.35];
  for (const k of bands) {
    const hh = ry * Math.sqrt(Math.max(0, 1 - k * k));
    c.beginPath(); c.moveTo(k * A, -hh); c.quadraticCurveTo(k * A - A * 0.16, 0, k * A, hh); c.stroke();
  }
  if (sp.id === 'spider') {
    c.fillStyle = `rgba(255,255,255,${(0.15 + bright * 0.3).toFixed(2)})`;
    c.beginPath(); c.moveTo(A * 0.5, 0); c.lineTo(A * 0.1, -ry * 0.25); c.lineTo(-A * 0.3, 0); c.lineTo(A * 0.1, ry * 0.25); c.fill();
  }
  // glassy highlight + rim
  c.fillStyle = 'rgba(255,255,255,0.32)';
  c.beginPath(); c.ellipse(A * 0.05, -ry * 0.48, A * 0.5, ry * 0.16, -0.08, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath(); c.ellipse(A * 0.3, -ry * 0.5, A * 0.12, ry * 0.07, -0.1, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 2.5;
  c.beginPath(); c.ellipse(0, 0, A, ry, 0, 0, TAU); c.stroke();
  return cv;
}

// ---------- the bug ----------
let BUG_ID = 0;
class Bug {
  constructor(x, y, si, mass = START_MASS) {
    this.id = ++BUG_ID;
    this.si = si; this.sp = SPECIES[si];
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.mass = mass;
    this.state = this.sp.flies ? 'fly' : 'air'; this.airT = 0;
    this.heading = Math.PI / 2; this.angle = Math.PI / 2;
    this.t = Math.random() * 10;
    this.eatT = 0; this.steerT = 0; this.idle = 0; this.pounceCD = 1;
    this.ripe = false; this.ripeT = 0;
    this.dead = false; this.held = false; this.primed = false;
    this.squash = 0; this.flash = 0; this.prey = null;
    this.displayR = this.r; this.displayFill = 0;
  }
  get r() { return 6 + Math.sqrt(this.mass) * 2; }
  ripeAt(G) { return G.ripeMass() * this.sp.ripe; }
  fill(G) { const rm = this.ripeAt(G); return rm <= 0 ? 1 : clamp(this.mass / rm, 0, 1.3); }
  // which tiers this bug can chew: 1 soft, 2 wood, 3 rock
  chewLevel() {
    const m = this.mass, ch = this.sp.chewer;
    if ((ch && m >= 38) || m >= 62) return 3;
    if (ch || m >= 28) return 2;
    return 1;
  }
  // world position of the glowing rear
  rearPos() {
    const R = this.displayR, ar = R * 0.6 * (0.8 + 0.95 * this.displayFill);
    const d = R * 0.78 * 0.45 + ar * 0.82;
    return { x: this.x - Math.cos(this.angle) * d, y: this.y - Math.sin(this.angle) * d, r: ar };
  }

  supported(T) {
    if (this.y >= T.H - this.r - 2) return true;
    const r = this.r + 3;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      if (T.solidAt(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r)) return true;
    }
    return false;
  }
  touching(T) {
    if (this.y >= T.H - this.r - 1) return true;
    const r = this.r * 0.95;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      if (T.solidAt(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r)) return true;
    }
    return false;
  }

  update(dt, G) {
    const T = G.terrain, sp = this.sp;
    this.t += dt;
    this.displayR += (this.r - this.displayR) * Math.min(1, dt * 7);
    this.displayFill += (this.fill(G) - this.displayFill) * Math.min(1, dt * 5);
    this.squash = Math.max(0, this.squash - dt * 4);
    this.flash = Math.max(0, this.flash - dt * 3);
    this.pounceCD -= dt;
    if (this.held || this.primed) return;

    // a bug that can't find food for a while glows anyway, so a level never stalls
    if (!this.ripe && (this.mass >= this.ripeAt(G) || this.starve > 8)) { this.ripe = true; this.ripeT = 0; G.onRipe(this); }
    if (this.ripe) {
      this.ripeT += dt;
      if (this.ripeT > G.cfg.ripeTime) { G.molt(this); return; }
    }
    const lvl = this.chewLevel();
    if (lvl > (this.lastLvl || 1)) G.onChewUp(this, lvl);
    this.lastLvl = lvl;

    const r = this.r;
    if (this.state === 'air') {
      this.airT += dt;
      this.vy = Math.min(this.vy + GRAV * dt, 650);
      this.vx *= 1 - 0.35 * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      if (this.x < r) { this.x = r; this.vx = Math.abs(this.vx) * 0.5; }
      if (this.x > T.W - r) { this.x = T.W - r; this.vx = -Math.abs(this.vx) * 0.5; }
      if (this.y < -300) { this.y = -300; this.vy = Math.max(0, this.vy); }
      if (Math.hypot(this.vx, this.vy) > 50) this.angle += angDiff(this.angle, Math.atan2(this.vy, this.vx)) * Math.min(1, dt * 8);
      if (sp.flies && this.airT > 0.35) { this.state = 'fly'; this.heading = this.angle; this.steerT = 0; return; }
      if (this.y >= T.H - r) { this.y = T.H - r; this.land(); }
      else if (this.airT > 0.12 && this.touching(T)) this.land();
      return;
    }

    // ---- crawling / flying ----
    const flying = this.state === 'fly';
    this.steerT -= dt; this.eatT -= dt; this.idle += dt; this.starve = (this.starve || 0) + dt;
    if (!flying && !this.supported(T)) {
      this.state = 'air'; this.airT = 0.2;
      this.vx = Math.cos(this.heading) * 30; this.vy = 0;
      return;
    }
    const onFloor = !flying && this.y >= T.H - r - 2;
    if (this.steerT <= 0) { this.steer(G, onFloor, lvl); this.steerT = 0.22 + Math.random() * 0.2; }

    // spiders pounce on nearby prey
    if (sp.hunter && this.prey && !this.prey.dead && this.pounceCD <= 0 && !flying) {
      const dx = this.prey.x - this.x, dy = this.prey.y - this.y, d = Math.hypot(dx, dy);
      if (d < 150 && d > r) {
        this.pounceCD = 1.6;
        const t = clamp(d / 420, 0.25, 0.6);
        this.launch(dx / t, (dy - 0.5 * GRAV * t * t) / t);
        G.onPounce(this);
        return;
      }
    }

    let speed = 44 * sp.speed * clamp(1.25 - r / 60, 0.6, 1.1) * (this.ripe ? 0.7 : 1);
    if (flying) this.heading += Math.sin(this.t * 3.1) * 0.6 * dt;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    const nx = this.x + cos * speed * dt, ny = this.y + sin * speed * dt + (flying ? Math.sin(this.t * 6) * 8 * dt : 0);
    const fx = nx + cos * r * 0.75, fy = ny + sin * r * 0.75;
    const minY = flying ? G.hudBottom + 50 : -100;
    if (flying && this.y < minY) this.heading = Math.PI / 2;
    if (T.blocked(fx, fy, lvl) || fx < 2 || fx > T.W - 2 || fy > T.H || fy < minY) {
      this.heading += (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.9);
      this.steerT = 0.35;
    } else { this.x = nx; this.y = ny; }
    this.x = clamp(this.x, r, T.W - r);
    this.y = Math.min(this.y, T.H - r);
    this.angle += angDiff(this.angle, this.heading) * Math.min(1, dt * 9);

    if (this.eatT <= 0) {
      this.eatT = 0.05;
      const res = T.eat(this.x + cos * r * 0.35, this.y + sin * r * 0.35, r * 0.9 * sp.bite, lvl);
      if (res.n > 0) {
        const mul = this.ripe ? 0.5 : 1;
        this.mass = Math.min(sp.max, this.mass + res.food * EAT_GAIN * sp.gain * mul);
        this.idle = 0; this.starve = 0;
        G.onEat(this, res.n);
      }
    }
    if (this.idle > (sp.hunter ? 3.5 : 2.2)) {
      if (flying) { this.idle = 0; this.steerT = 0; }
      else this.hop(G, lvl);
    }
  }

  findPrey(G) {
    let best = null, bd = 220 * 220;
    for (const o of G.bugs) {
      if (o === this || o.dead || o.primed || o.si === this.si) continue;
      if (o.mass > this.mass) continue;
      const d = (o.x - this.x) ** 2 + (o.y - this.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  steer(G, onFloor, lvl) {
    const T = G.terrain, r = this.r, look = r * 1.6 + 6;
    if (this.sp.hunter) {
      this.prey = this.findPrey(G);
      if (this.prey) { this.heading = Math.atan2(this.prey.y - this.y, this.prey.x - this.x); return; }
    }
    // bugs smell the honey in a hive and crowd around it
    const hv = G.hive;
    if (hv && !hv.dead && !this.sp.hunter) {
      const d = Math.hypot(hv.x - this.x, hv.y - this.y);
      if (d < 190 && d > hv.r + r * 0.8 && Math.random() < 0.55) { this.heading = Math.atan2(hv.y - this.y, hv.x - this.x) + (Math.random() - 0.5) * 0.6; return; }
    }
    // nectar nearby is irresistible
    for (const it of G.items) {
      if (it.dead || it.type !== 'nectar') continue;
      if ((it.x - this.x) ** 2 + (it.y - this.y) ** 2 < 120 * 120) { this.heading = Math.atan2(it.y - this.y, it.x - this.x); return; }
    }
    let best = this.heading, bestS = -9;
    const tryA = (a, bonus) => {
      const px = this.x + Math.cos(a) * look, py = this.y + Math.sin(a) * look;
      let s = T.foodAround(px, py, r * 0.9, lvl) + bonus + Math.sin(a) * 0.12 + Math.random() * 0.05;
      if (py > T.H - r * 0.5) s -= 1;
      if (T.blocked(px, py, lvl)) s -= 0.6;
      if (px < 0 || px > T.W) s -= 1;
      if (s > bestS) { bestS = s; best = a; }
    };
    for (let k = -3; k <= 3; k++) tryA(this.heading + k * 0.45, k === 0 ? 0.08 : 0);
    tryA(Math.random() * TAU, -0.05);
    if (bestS < 0.06) {
      const tgt = T.nearestFood(this.x, this.y, lvl);
      if (tgt) best = Math.atan2(tgt.y - this.y, tgt.x - this.x);
    }
    if (onFloor) {
      const px = this.x + Math.cos(best) * look, py = this.y + Math.sin(best) * look;
      if (!T.solidAt(px, py)) best = Math.cos(best) >= 0 ? 0 : Math.PI;
    }
    this.heading = best;
  }

  land() {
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

  hop(G, lvl) {
    this.idle = 0;
    const tgt = G.terrain.nearestFood(this.x, this.y, lvl);
    if (!tgt) { this.launch((Math.random() - 0.5) * 200, -300); return; }
    const dx = tgt.x - this.x, dy = tgt.y - this.y;
    const t = clamp(Math.hypot(dx, dy) / 380, 0.45, 1.1);
    this.launch(dx / t, (dy - 0.5 * GRAV * t * t) / t);
  }

  draw(c, G) {
    const sp = this.sp, R = this.displayR, u = R * 0.78, f = this.displayFill;
    const ar = R * 0.6 * (0.8 + 0.95 * f), arY = ar * 0.82;
    const rearX = -(u * 0.45 + ar * 0.82);
    const rear = this.rearPos();
    // halo: faint while charging, strong + pulsing when ripe
    if (f > 0.45 || this.ripe) {
      let a, size;
      if (this.ripe) {
        const late = this.ripeT > G.cfg.ripeTime * 0.65;
        const pulse = 1 + Math.sin(this.t * (late ? 15 : 6)) * 0.14;
        a = 0.9; size = ar * 5.2 * pulse;
      } else { a = (f - 0.45) * 0.9; size = ar * 3.4; }
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
      c.drawImage(GLOW[this.si], rear.x - size / 2, rear.y - size / 2, size, size);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    c.save();
    c.translate(this.x, this.y); c.rotate(this.angle);
    const sq = this.squash;
    if (sq > 0) c.scale(1 + sq * 0.2, 1 - sq * 0.2);
    const moving = (this.state === 'crawl' || this.state === 'fly') && !this.held;
    const ph = this.t * (moving ? 16 * sp.speed : 5);
    // legs
    c.strokeStyle = '#140e1a'; c.lineWidth = Math.max(1.2, u * (sp.id === 'spider' ? 0.13 : 0.16));
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    const n = sp.legs, L = sp.legLen * u, tuck = this.state === 'fly' ? 0.4 : 1;
    for (let s = -1; s <= 1; s += 2) for (let k = 0; k < n; k++) {
      const sw = Math.sin(ph + k * 2.1 + (s > 0 ? Math.PI : 0)) * (moving ? 0.3 : 0.1);
      const spread = n > 1 ? k / (n - 1) - 0.5 : 0;
      const bx = u * (0.15 - spread * 0.5), by = s * u * 0.3;
      const kx = bx + u * (-spread * 0.9 + sw * 0.6) * tuck, ky = s * (u * 0.4 + L * 0.7 * tuck);
      const fx2 = kx + u * (-spread * 0.9 + sw) * tuck, fy2 = ky + s * L * 0.45 * tuck;
      c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(fx2, fy2);
    }
    c.stroke();
    // glowing rear
    const lvl = this.ripe ? ABD_LEVELS - 1 : Math.min(ABD_LEVELS - 2, Math.floor(f * (ABD_LEVELS - 1)));
    const sx = ar / ABD_A;
    c.drawImage(ABD[this.si][lvl], rearX - (ABD_S / 2) * sx, -(ABD_S / 2) * sx, ABD_S * sx, ABD_S * sx);
    if (this.ripe) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.35 + Math.sin(this.t * 8) * 0.15;
      c.fillStyle = sp.c; c.beginPath(); c.ellipse(rearX, 0, ar * 0.7, arY * 0.65, 0, 0, TAU); c.fill();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // wings (firefly)
    if (sp.bigWings) {
      const flap = this.state === 'fly' || this.state === 'air' ? Math.abs(Math.sin(this.t * 14)) : 0.3;
      for (const s of [-1, 1]) {
        c.fillStyle = 'rgba(200,205,240,0.75)'; c.strokeStyle = 'rgba(80,70,120,0.6)'; c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(-u * 0.2, s * u * (0.35 + flap * 0.45), u * 0.95, u * (0.3 + flap * 0.35), s * (0.6 + flap * 0.3), 0, TAU); c.fill(); c.stroke();
        c.fillStyle = rgba(sp.c, 0.8);
        c.beginPath(); c.arc(-u * 0.25, s * u * (0.45 + flap * 0.5), u * 0.14, 0, TAU); c.fill();
      }
    } else if (sp.flies) {
      const flap = this.state === 'fly' || this.state === 'air' ? Math.abs(Math.sin(this.t * 30)) : 0.15;
      c.fillStyle = 'rgba(220,240,255,0.35)'; c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1;
      for (const s of [-1, 1]) {
        c.beginPath(); c.ellipse(-u * 0.6, s * u * (0.2 + flap * 0.5), u * 0.95, u * (0.18 + flap * 0.25), s * (0.15 + flap * 0.4), 0, TAU); c.fill(); c.stroke();
      }
    }
    // head + thorax
    const fs = u / SPR_U;
    c.drawImage(FRONT[this.si], -SPR_OX * fs, -SPR_OY * fs, SPR_W * fs, SPR_H * fs);
    if (this.flash > 0 || this.primed) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,255,255,${this.primed ? 0.6 : this.flash * 0.6})`;
      c.beginPath(); c.ellipse(rearX * 0.6, 0, ar + u, arY + u * 0.3, 0, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();

    if (this.ripe && !this.primed) {
      const left = 1 - this.ripeT / G.cfg.ripeTime;
      c.strokeStyle = left < 0.3 ? 'rgba(255,90,90,0.95)' : 'rgba(255,255,255,0.85)';
      c.lineWidth = 2.5; c.lineCap = 'round';
      c.beginPath(); c.arc(rear.x, rear.y, ar * 1.25 + 5, -Math.PI / 2, -Math.PI / 2 + TAU * left); c.stroke();
    }
  }
}
