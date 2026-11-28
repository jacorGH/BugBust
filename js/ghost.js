'use strict';
// BugBust — the rival's garden, drawn with the real art.
// Online: a copy of your friend's garden built from the same seed and their screen size, then kept
//   in step by the bites, blasts and rocks their phone reports, plus their bugs' positions and moods.
// CPU: the same garden as yours, played by real bugs that the CPU drops and busts.

const MOODS = ['', 'happy', 'scared', 'excited', 'dizzy', 'hungry', 'angry'];
const EV_EAT = 0, EV_BLAST = 1, EV_ROCK = 2, EV_POP = 3;

class GhostBoard {
  constructor(o) {
    this.W = o.W; this.H = o.H; this.top = o.top;
    this.cfg = vsConfigFor(o.area, o.seed, o.charSi);
    this.T = new Terrain(o.W, o.H, 1, o.top, this.cfg, mulberry32(o.seed));
    this.items = spawnItems(this.T, this.cfg, mulberry32(o.seed + 77));
    this.items.forEach((it, i) => it.id = i);
    this.bugs = []; this.byId = new Map(); this.fx = new FX(); this.rocks = [];
    this.dark = 0; this.dangler = null; this.shake = 0; this.time = 0;
    this.dangBugs = new Map();
    const me = this;
    // the slice of "G" that Bug.update / Bug.draw use, pointed at this garden
    this.ctx = {
      terrain: this.T, cfg: this.cfg, bugs: this.bugs, items: this.items, hive: null, hudBottom: o.top - 84,
      state: 'play', fx: this.fx, time: 0, stats: { molts: 0 }, drag: null,
      ripeMass() { return me.T.softCount < 40 ? 0 : 45; },
      onRipe(b) { b.emote('excited', 1.5); me.fx.sparks(b.x, b.y, b.col, 10, 80); },
      onEat(b) { if (Math.random() < 0.15) me.fx.crumbs(b.x + Math.cos(b.heading) * b.r, b.y + Math.sin(b.heading) * b.r, [me.T.theme.soil[0], ...me.T.theme.leaves], 2); },
      onPounce() { }, onChewUp() { },
      molt(b) { b.dead = true; me.fx.moth(b.x, b.y, b.col); }
    };
  }

  // ---------- effects ----------
  burst(x, y, R, col) {
    this.fx.ring(x, y, R, col, 0.5); this.fx.sparks(x, y, col, 26, R * 2.4);
    this.fx.shards(x, y, col, 10, R * 2); this.fx.clods(x, y, [this.T.theme.soil[0], shade(this.T.theme.soil[0], -0.3)], 10, R * 2.5);
    this.shake = Math.max(this.shake, Math.min(10, R / 10));
  }
  rockHit(x, y, s) {
    this.fx.clods(x, y, [this.T.theme.pebble, shade(this.T.theme.pebble, -0.3)], s > 30 ? 20 : 7, s > 30 ? 320 : 180);
    this.shake = Math.max(this.shake, s > 30 ? 12 : 4);
  }

  // ---------- online: replay the friend's garden ----------
  applyEvents(e) {
    if (!e) return;
    const T = this.T;
    for (let i = 0; i < e.length;) {
      const k = e[i];
      if (k === EV_EAT) { T.eat(e[i + 1], e[i + 2], e[i + 3], e[i + 4]); i += 5; }
      else if (k === EV_BLAST) { T.blast(e[i + 1], e[i + 2], e[i + 3]); i += 4; }
      else if (k === EV_ROCK) { T.addRock(e[i + 1], e[i + 2], e[i + 3], mulberry32(e[i + 4])); this.rockHit(e[i + 1], e[i + 2], e[i + 3]); i += 5; }
      else if (k === EV_POP) { this.burst(e[i + 1], e[i + 2], e[i + 3], (SPECIES[e[i + 4]] || SPECIES[0]).c); i += 5; }
      else break;
    }
  }
  setState(m) {
    if (m.b) {
      const seen = new Set();
      for (const q of m.b) {
        const [id, x, y, a, r, f, si, fl, mix, mood] = q;
        seen.add(id);
        let b = this.byId.get(id);
        if (!b) {
          b = new Bug(x, y, si, 10); b.puppet = true; b.x = x; b.y = y; b.angle = a / 100;
          this.byId.set(id, b); this.bugs.push(b);
        }
        b.tx = x; b.ty = y; b.ta = a / 100; b.displayR = r / 10; b.displayFill = f / 100;
        b.mass = Math.max(1, ((r / 10 - 6) / 2) ** 2);
        const ripe = !!(fl & 1); if (ripe && !b.ripe) b.ripeT = 0; b.ripe = ripe;
        b.flip = !!(fl & 2); b.state = fl & 4 ? 'air' : fl & 32 ? 'fly' : 'crawl'; b.primed = !!(fl & 8); b.webT = fl & 16 ? 1 : 0;
        if (mix) b.addMix([...mix].map(Number));
        if (mood) b.emote(MOODS[mood], 0.6);
      }
      for (const [id, b] of this.byId) if (!seen.has(id)) { b.dead = true; this.byId.delete(id); }
      for (let i = this.bugs.length - 1; i >= 0; i--) if (this.bugs[i].dead) this.bugs.splice(i, 1);
    }
    if (m.i) {
      const alive = new Map(m.i.map(q => [q[0], q]));
      for (const it of this.items) {
        const q = alive.get(it.id);
        if (!q) { if (!it.dead) { it.dead = true; this.fx.sparks(it.x, it.y, it.type === 'pod' ? POD_COLOR : NECTAR_COLOR, 12, 120); } }
        else { it.x = q[1]; it.y = q[2]; }
      }
    }
    this.dangler = m.d ? { x: m.d[0], y: m.d[1], si: m.d.slice(2) } : null;
    if (m.k) this.rocks = m.k.map(q => ({ x: q[0], y: q[1], s: q[2] }));
    this.dark = m.dk ? 1 : Math.max(0, this.dark - 0.1);
  }
  tickPuppets(dt) {
    const k = Math.min(1, dt * 14);
    for (const b of this.bugs) {
      if (!b.puppet) continue;
      if (b.tx !== undefined) {
        if (Math.hypot(b.tx - b.x, b.ty - b.y) > 120) { b.x = b.tx; b.y = b.ty; }
        b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k;
        b.angle += angDiff(b.angle, b.ta) * k;
      }
      b.t += dt; if (b.ripe) b.ripeT += dt;
      b.blinkT = (b.blinkT === undefined ? Math.random() * 6 : b.blinkT) - dt;
      if (b.blinkT < -0.13) b.blinkT = 6 + Math.random() * 8;
      if (b.moodT > 0) { b.moodT -= dt; b.moodAge += dt; }
      b.squash = Math.max(0, (b.squash || 0) - dt * 3); b.flash = Math.max(0, (b.flash || 0) - dt * 3);
    }
  }

  // ---------- rocks falling (CPU garden) ----------
  spawnRocks(n, big) {
    for (let i = 0; i < n; i++) {
      const s = big ? 46 : 16 + Math.random() * 8;
      this.rocks.push({ x: s + Math.random() * (this.W - s * 2), y: this.top - 120 - i * 26, vy: 60 + Math.random() * 80, s, delay: i * 0.07, seed: (Math.random() * 1e9) | 0, sim: true });
    }
  }
  updateRocks(dt) {
    const T = this.T;
    for (const r of this.rocks) {
      if (!r.sim) continue;
      if (r.delay > 0) { r.delay -= dt; continue; }
      r.vy += GRAV * 1.2 * dt; r.y += r.vy * dt;
      if (r.y < T.topY - 40) continue;
      if (T.solidAt(r.x, r.y + r.s * 0.6) || r.y >= T.H - r.s * 0.7) {
        r.dead = true;
        T.addRock(r.x, r.y, r.s, mulberry32(r.seed));
        this.rockHit(r.x, r.y, r.s);
        for (const b of this.bugs) {
          if (b.dead || b.sp.shell) continue;
          if (Math.hypot(b.x - r.x, b.y - r.y) < r.s * 1.9 + b.r) { const a = Math.atan2(b.y - r.y, b.x - r.x); b.launch(Math.cos(a) * 260, -200); b.emote('dizzy', 1.3); }
        }
      }
    }
    this.rocks = this.rocks.filter(r => !r.dead);
  }

  update(dt) {
    this.time += dt; this.ctx.time = this.time;
    this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 30);
    for (const [, b] of this.dangBugs) { b.t += dt; b.blinkT = (b.blinkT || 4) - dt; if (b.blinkT < -0.13) b.blinkT = 6 + Math.random() * 8; }
  }

  // ---------- drawing ----------
  render(cv, cssW, maxH) {
    const cropY = Math.max(0, this.top - 70), sc = cssW / this.W, chh = Math.min(maxH, Math.round((this.H - cropY) * sc));
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(cssW * d) || cv.height !== Math.round(chh * d)) {
      cv.width = Math.round(cssW * d); cv.height = Math.round(chh * d); cv.style.width = cssW + 'px'; cv.style.height = chh + 'px';
    }
    const c = cv.getContext('2d'), T = this.T;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = T.theme.soil[1]; c.fillRect(0, 0, cssW, chh);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    c.setTransform(d * sc, 0, 0, d * sc, d * sx * sc, d * (sy - cropY) * sc);
    T.drawBg(c); T.drawFg(c);
    for (const it of this.items) if (!it.dead) it.draw(c);
    const list = this.bugs.filter(b => !b.dead).sort((a, b) => a.mass - b.mass);
    for (const b of list) b.draw(c, this.ctx);
    for (const b of list) if (b.webT > 0) drawWeb(c, b);
    if (this.dangler) this.drawDangler(c);
    for (const r of this.rocks) {
      if (r.delay > 0) continue;
      drawRock(c, r.x, r.y, r.s, T.theme.pebble, this.time * 3 + r.x);
    }
    this.fx.draw(c);
    if (this.dark > 0) {
      c.fillStyle = `rgba(4,2,10,${(Math.min(1, this.dark) * 0.9).toFixed(2)})`;
      c.beginPath(); c.rect(-20, cropY - 20, this.W + 40, this.H + 40);
      for (const b of list) { if (!b.ripe) continue; const rp = b.rearPos(); c.moveTo(rp.x + rp.r * 2.6, rp.y); c.arc(rp.x, rp.y, rp.r * 2.6, 0, TAU); }
      c.fill('evenodd');
    }
  }
  drawDangler(c) {
    const d = this.dangler;
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(d.x, d.y - 60); c.lineTo(d.x, d.y - 10); c.stroke();
    d.si.forEach((si, i) => {
      const key = i + ':' + si;
      let b = this.dangBugs.get(key);
      if (!b) { b = new Bug(0, 0, si); this.dangBugs.set(key, b); }
      const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
      b.x = d.x + side * b.r * 2.2; b.y = d.y; b.angle = Math.PI / 2; b.displayR = b.r; b.displayFill = 0.3;
      b.draw(c, this.ctx);
    });
  }
}

function drawRock(c, x, y, s, col, rot) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const g = c.createRadialGradient(-s * 0.3, -s * 0.35, s * 0.1, 0, 0, s);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.45));
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, s, s * 0.8, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(20,24,32,0.8)'; c.lineWidth = 1.6; c.stroke();
  c.restore();
}
function drawWeb(c, b) {
  c.save(); c.globalAlpha = Math.min(1, b.webT) * 0.85; c.strokeStyle = '#f2ecff'; c.lineWidth = 1.2;
  const R = b.r * 1.6;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + b.x * 0.01; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + Math.cos(a) * R, b.y + Math.sin(a) * R); c.stroke(); }
  for (const f of [0.45, 0.8]) { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU + b.x * 0.01, px = b.x + Math.cos(a) * R * f, py = b.y + Math.sin(a) * R * f; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
  c.restore();
}

// ---------- the CPU: a real player on a copy of your garden ----------
class CpuPlayer {
  constructor(seed, myT, area, diff) {
    const R = this.R = mulberry32(seed ^ 0x5eed1);
    this.L = CPU_LEVELS[diff] || CPU_LEVELS[1];
    this.ch = VS_CHARS[(R() * VS_CHARS.length) | 0];
    this.g = new GhostBoard({ W: myT.W, H: myT.H, top: myT.topY, area, seed, charSi: this.ch.si });
    this.dCD = 1.2; this.inc = []; this.atk = 0; this.atkIdle = 0; this.charge = 0; this.pending = []; this.stun = 0; this.slow = 0;
  }
  progress() { return this.g.T.progress(); }
  species() { const s = this.g.cfg.species; return s[(this.R() * s.length) | 0]; }
  alive() { return this.g.bugs.filter(b => !b.dead).length; }
  chooseX() {
    const g = this.g, T = g.T;
    if (this.R() > this.L.aim) return 30 + this.R() * (g.W - 60);
    let best = g.W / 2, bf = -1;
    for (let i = 0; i < 9; i++) {
      const x = 30 + (g.W - 60) * (i / 8), f = T.foodAround(x, T.topY + 70, 80, 1) + T.foodAround(x, T.topY + 160, 80, 1) * 0.5;
      if (f > bf) { bf = f; best = x; }
    }
    return best + (this.R() - 0.5) * 40;
  }
  newDangler() {
    const g = this.g, cfg = g.cfg, r = this.R(), lead = this.species();
    const n = r < cfg.triples ? 3 : r < cfg.triples + cfg.pairs ? 2 : 1;
    const si = [lead]; for (let i = 1; i < n; i++) si.push(this.R() < 0.45 ? lead : this.species());
    g.dangler = { x: g.W / 2, y: g.top - 50, si, phase: this.R() * TAU, base: g.W * (0.3 + this.R() * 0.4), t: 0, aim: this.chooseX() };
  }
  drop() {
    const g = this.g, d = g.dangler;
    d.si.forEach((si, i) => {
      const b = new Bug(d.x, d.y, si), side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
      b.x = clamp(d.x + side * b.r * 2.2, b.r + 2, g.W - b.r - 2); b.y = d.y;
      b.vx = side * 40; b.vy = 90; b.state = 'air'; b.airT = 0; b.angle = Math.PI / 2;
      g.bugs.push(b);
    });
    g.dangler = null; this.dCD = g.cfg.dropCD * (0.85 + this.R() * 0.4) * this.L.dropK;
  }
  bust(b, depth, hooks) {
    const g = this.g, T = g.T;
    if (b.dead) return;
    b.dead = true; b.primed = false;
    const rp = b.rearPos(), R = (b.r * 3.6 + 18) * b.sp.blast * (g.cfg.blastMul || 1) * hybridK(b);
    T.blast(rp.x, rp.y, R);
    g.burst(rp.x, rp.y, R, b.col);
    this.atk += 1 + depth * 1.5 + (b.mass >= 60 ? 0.5 : 0) + (b.mix ? b.mix.length : 0); this.atkIdle = 0;
    this.charge += (0.1 + depth * 0.05) * this.ch.rate;
    if (depth >= 1) hooks.chain(depth + 1);
    for (const o of g.bugs) {
      if (o.dead || o.primed) continue;
      const orp = o.rearPos(), dd = Math.min(Math.hypot(o.x - rp.x, o.y - rp.y), Math.hypot(orp.x - rp.x, orp.y - rp.y));
      if (dd >= R + o.r * 0.5) continue;
      if (o.ripe) { o.primed = true; this.pending.push({ bug: o, t: 0.13, depth: depth + 1 }); }
      else if (!o.sp.shell) { const a = Math.atan2(o.y - rp.y, o.x - rp.x), f = (1 - dd / (R + o.r)) * 550 + 220; o.launch(Math.cos(a) * f, Math.sin(a) * f - 160); o.emote('dizzy', 1.3); }
    }
    for (const it of g.items) {
      if (it.dead || it.armed || Math.hypot(it.x - rp.x, it.y - rp.y) > R + it.r) continue;
      if (it.type === 'pod') { it.armed = true; this.pending.push({ item: it, t: 0.16, depth: depth + 1 }); }
      else it.dead = true;
    }
  }
  pod(it, depth, hooks) {
    const g = this.g, R = POD_BLAST * (g.cfg.blastMul || 1);
    it.dead = true; g.T.blast(it.x, it.y, R); g.burst(it.x, it.y, R, POD_COLOR);
    this.atk += 0.3;
    for (const o of g.bugs) if (!o.dead && !o.primed && o.ripe && Math.hypot(o.x - it.x, o.y - it.y) < R + o.r * 0.5) { o.primed = true; this.pending.push({ bug: o, t: 0.13, depth: depth + 1 }); }
  }
  update(dt, hooks) {
    const g = this.g, T = g.T, cfg = g.cfg, L = this.L;
    g.update(dt);
    // rocks I sent: warning, then they fall
    for (const e of this.inc) e.t -= dt;
    while (this.inc.length && this.inc[0].t <= 0) { const e = this.inc.shift(); g.spawnRocks(e.n, e.big); hooks.landed(e.n, e.big); }
    g.updateRocks(dt);
    g.dark = Math.max(0, g.dark - dt);
    const k = (this.slow > 0 ? 0.3 : 1); this.slow -= dt;
    const thinking = this.stun <= 0; if (this.stun > 0) this.stun -= dt;
    // the swinging dangler: wait for a good spot, then drop
    if (!g.dangler) { this.dCD -= dt; if (this.dCD <= 0 && thinking) this.newDangler(); }
    else {
      const d = g.dangler; d.phase += dt * 1.1; d.t += dt;
      d.x = clamp(d.base + Math.sin(d.phase) * g.W * 0.28, 20, g.W - 20);
      const room = this.alive() < cfg.maxAlive;
      if ((room && thinking && Math.abs(d.x - d.aim) < 22 && d.t > 0.5) || d.t >= cfg.dropTime) this.drop();
    }
    // real bugs, real garden
    for (const b of g.bugs) if (!b.dead) b.update(dt, g.ctx);
    for (let i = g.bugs.length - 1; i >= 0; i--) if (g.bugs[i].dead) g.bugs.splice(i, 1);
    for (const it of g.items) if (!it.dead && it.update) it.update(dt, T);
    // bust ripe bugs after a reaction delay; Hard waits a moment for chains
    if (thinking) for (const b of g.bugs) {
      if (b.dead || !b.ripe || b.primed) continue;
      if (b.cpuReact === undefined) b.cpuReact = L.react * (0.6 + this.R() * 0.8);
      b.cpuT = (b.cpuT || 0) + dt * k;
      if (b.cpuT < b.cpuReact) continue;
      if (L.chainy && b.ripeT < cfg.ripeTime * 0.55) {
        const R = (b.r * 3.6 + 18) * b.sp.blast * (cfg.blastMul || 1), rp = b.rearPos();
        const partner = g.bugs.some(o => o !== b && !o.dead && Math.hypot(o.x - rp.x, o.y - rp.y) < R + o.r && (o.ripe || o.fill(g.ctx) > 0.75));
        const linked = g.bugs.some(o => o !== b && !o.dead && o.ripe && Math.hypot(o.x - rp.x, o.y - rp.y) < R + o.r * 0.5);
        if (partner && !linked) continue;
      }
      this.bust(b, 0, hooks);
    }
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i]; p.t -= dt;
      if (p.t > 0) continue;
      this.pending.splice(i, 1);
      if (p.item) this.pod(p.item, p.depth, hooks); else this.bust(p.bug, p.depth, hooks);
    }
    for (let i = g.bugs.length - 1; i >= 0; i--) if (g.bugs[i].dead) g.bugs.splice(i, 1);
    // send rocks once a chain settles, countering what's coming first
    this.atkIdle += dt;
    if (!this.pending.length && this.atk >= 1 && this.atkIdle > 0.45) {
      let n = Math.floor(this.atk); this.atk -= n;
      while (n > 0 && this.inc.length) { const e = this.inc[0], w = e.big ? 5 : 1; if (e.big && n < 5) break; n -= w; if (--e.n <= 0) this.inc.shift(); }
      if (n > 0) hooks.attack(n);
    }
    if (this.charge >= 1 && thinking) {
      this.charge = 0;
      const id = this.ch.id;
      hooks.event(`${this.ch.icon} ${this.ch.abil}!`);
      if (id === 'beetle' || id === 'firefly' || id === 'spider') hooks.ability(id);
      else if (id === 'ant') { this.inc = []; for (let i = 0; i < 3; i++) { const a = new Bug(g.W * (0.25 + i * 0.25), g.top - 50, 1, 12); a.launch((i - 1) * 120, 120); g.bugs.push(a); } }
      else if (id === 'grub') { for (const b of g.bugs.filter(b => !b.ripe).sort((a, b) => b.mass - a.mass).slice(0, 3)) { b.mass = Math.min(b.sp.max, Math.max(b.mass, b.ripeAt(g.ctx) + 2)); } }
      else for (let i = 0; i < 3; i++) { const x = 40 + this.R() * (g.W - 80), y = T.topY + 60 + this.R() * (T.H - T.topY - 100); T.blast(x, y, 86 * (cfg.blastMul || 1)); g.burst(x, y, 70, '#ff7a3d'); }
    }
  }
}
