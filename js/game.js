'use strict';
// BugBust — main game: levels, loop, input, UI.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const UI = {
  hud: $('hud'), lvl: $('lvl'), score: $('score'), fill: $('progFill'), ptext: $('progText'), supply: $('supply'),
  banner: $('banner'), bTitle: $('bannerTitle'), bSub: $('bannerSub'),
  menu: $('menu'), how: $('how'), pause: $('pause'), result: $('result'),
  btnPlay: $('btnPlay'), btnNew: $('btnNew'), btnHow: $('btnHow'), btnHowBack: $('btnHowBack'),
  btnPause: $('btnPause'), btnResume: $('btnResume'), btnRestart: $('btnRestart'), btnSound: $('btnSound'), btnQuit: $('btnQuit'),
  resTitle: $('resTitle'), resStars: $('resStars'), resStats: $('resStats'), btnNext: $('btnNext'), btnResMenu: $('btnResMenu'),
  menuBest: $('menuBest'), combo: $('combo'), comboText: $('comboText'), comboBar: $('comboBar')
};

const DPR = Math.min(2, window.devicePixelRatio || 1);
let CW = 0, CH = 0;
const view = { s: 1, ox: 0, oy: 0 };
const save = Store.get('gb.save', { level: 1, best: 0, hints: {} });
if (!save.hints) save.hints = {};

const G = {
  state: 'menu', demo: false, level: 1, score: 0, runStart: 0, levelScore: 0,
  terrain: null, cfg: null, bugs: [], fx: new FX(), pending: [],
  supply: 0, dangler: null, danglerCD: 0, hudBottom: 60,
  endT: 0, clearT: 0, resultShown: false, chainBest: 0, drag: null, time: 0,
  items: [], queue: [], combo: 0, comboT: 0, comboBest: 0, hitStop: 0, slowT: 0,
  punch: { v: 0, x: 0, y: 0 }, flash: { a: 0, c: '#fff' }, milestone: 0, moteT: 0,
  ripeMass() {
    if (this.terrain && this.terrain.softCount < 40) return 0; // nothing left to eat: everyone is ready
    return this.supply > 0 ? 45 : 26;                          // last bugs ripen sooner
  },
  onRipe(b) {
    sfx('ripe');
    this.fx.sparks(b.x, b.y, SPECIES[b.si].c, 14, 90);
    if (this.fx.texts.length < 6) this.fx.text(b.x, b.y - b.r - 12, 'RIPE!', SPECIES[b.si].c, 15, 0.9);
    hint('ripe', 'Tap a glowing bug to BUST it!', 'Bigger bugs blast bigger holes');
  },
  onEat(b, n) {
    addScore(n);
    if (Math.random() < 0.3) {
      const T = this.terrain;
      this.fx.crumbs(b.x + Math.cos(b.heading) * b.r, b.y + Math.sin(b.heading) * b.r, [T.theme.soil[0], ...T.theme.leaves], 2);
    }
    sfx('munch');
  },
  onPounce(b) { sfx('fling'); },
  onChewUp(b, lvl) {
    const col = SPECIES[b.si].c;
    this.fx.text(b.x, b.y - b.r - 14, lvl === 3 ? 'ROCK CRUNCHER!' : 'WOOD CHEWER!', col, 13, 1.1);
    if (lvl === 2) hint('wood', 'Big bugs can chew wood', 'Twigs, acorns, bark and roots');
    else hint('rock', 'Huge bugs crunch rocks!', 'Beetles get there first');
  },
  molt(b) {
    b.dead = true;
    const col = SPECIES[b.si].c;
    this.fx.moth(b.x, b.y, col);
    this.fx.sparks(b.x, b.y, col, 10, 80);
    this.fx.text(b.x, b.y - 18, 'Flew away!', '#ffc2d4', 15);
    sfx('molt');
    if (this.drag && this.drag.bug === b) this.drag = null;
  }
};

const sfx = (name, ...a) => { if (!G.demo) Sfx[name](...a); };
const W = () => G.terrain.W, H = () => G.terrain.H;

function levelConfig(n, area) {
  const k = clamp(area / 240000, 0.75, 2.6), sk = Math.sqrt(k);
  const species = n === 1 ? [0, 1] : n === 2 ? [0, 1, 2] : n === 3 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4];
  const rocks = n < 2 ? 0 : Math.round(Math.min(3 + n * 1.3, 18) * sk);
  const wood = Math.round(Math.min(3 + n, 12) * sk), roots = Math.min(1 + Math.floor(n / 2), 5);
  return {
    n, theme: THEMES[(n - 1) % THEMES.length], species, rocks, wood, roots,
    pods: Math.round((n < 2 ? 1 : Math.min(2 + Math.floor(n / 2), 6)) * sk),
    nectar: Math.round((2 + (n > 3 ? 1 : 0)) * sk),
    objects: Math.round((6 + Math.min(n, 8)) * sk),
    supply: Math.round((16 + species.length * 0.8 + rocks * 0.2 + wood * 0.1) * k),
    goal: Math.min(0.82 + n * 0.008, 0.92),
    ripeTime: Math.max(5.5, 10 - n * 0.3),
    dropTime: Math.max(2.2, 3.6 - n * 0.1),
    maxAlive: Math.round(7 + k * 2)
  };
}

// ---------- sizing ----------
// Measure what's actually visible. On iPhone, innerHeight / 100% can include space
// behind Safari's toolbar or the home indicator, which pushed the bottom off screen.
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);pointer-events:none;visibility:hidden';
document.body.appendChild(safeProbe);
let SAFE_B = 0, PH = 0; // bottom safe inset, playable height

function resize() {
  const vv = window.visualViewport;
  CW = Math.round(vv ? Math.min(vv.width, window.innerWidth) : window.innerWidth);
  CH = Math.round(vv ? Math.min(vv.height, window.innerHeight) : window.innerHeight);
  const de = document.documentElement;
  if (de.clientHeight > 0) CH = Math.min(CH, de.clientHeight);
  document.body.style.height = CH + 'px';
  document.body.style.width = CW + 'px';
  SAFE_B = Math.min(40, safeProbe.offsetHeight || 0);
  PH = CH - SAFE_B;
  canvas.width = Math.round(CW * DPR); canvas.height = Math.round(CH * DPR);
  canvas.style.width = CW + 'px'; canvas.style.height = CH + 'px';
  buildVignette();
  fitView();
}
function fitView() {
  if (!G.terrain) { view.s = 1; view.ox = view.oy = 0; return; }
  view.s = Math.min(CW / W(), PH / H());
  view.ox = (CW - W() * view.s) / 2; view.oy = 0; // keep the top aligned with the HUD
}
let resizeT = 0;
function onResize() {
  const oldW = CW, oldH = CH;
  resize();
  // the menu's background scene just rebuilds to fit
  if (G.demo && (Math.abs(oldW - CW) > 2 || Math.abs(oldH - CH) > 2)) {
    clearTimeout(resizeT); resizeT = setTimeout(startDemo, 200);
  }
}

// ---------- level flow ----------
function startLevel(n, demo = false) {
  G.level = n; G.demo = demo;
  const hb = UI.hud.getBoundingClientRect().bottom;
  G.hudBottom = hb > 0 ? hb : 60;
  resize();
  const top = Math.max(PH * 0.22, G.hudBottom + 84);
  G.cfg = levelConfig(n, CW * (PH - top));
  const seed = demo ? (Math.random() * 1e9) | 0 : n * 7919 + 13;
  G.terrain = new Terrain(CW, PH, DPR, top, G.cfg, mulberry32(seed));
  G.items = spawnItems(G.terrain, G.cfg, mulberry32(seed + 77));
  fitView();
  G.bugs = []; G.fx = new FX(); G.pending = [];
  G.supply = G.cfg.supply; G.dangler = null; G.danglerCD = 0.5;
  G.levelScore = 0; G.endT = 0; G.clearT = 0; G.resultShown = false; G.chainBest = 0; G.drag = null; G.time = 0;
  G.combo = 0; G.comboT = 0; G.comboBest = 0; G.hitStop = 0; G.slowT = 0; G.punch.v = 0; G.flash.a = 0; G.milestone = 0;
  G.queue = []; fillQueue();
  G.runStart = G.score;
  G.state = demo ? 'demo' : 'play';
  if (!demo) {
    showBanner(`Level ${n}`, `${G.cfg.theme.name} · clear ${Math.round(G.cfg.goal * 100)}%`);
    if (n === 1) setTimeout(() => hint('drop', 'Tap anywhere to drop a bug', 'Watch its rear glow as it eats'), 1800);
    if (n === 2) setTimeout(() => hint('pebble', 'Rocks need a huge bug or a BUST', 'Wood needs a big bug'), 3600);
    if (n === 1) setTimeout(() => hint('pod', 'Hit spore pods with a blast', 'They explode too. Nectar makes bugs swell!'), 7000);
  }
  hudCache = {};
  updateHud();
}
function startDemo() { startLevel(1 + ((Math.random() * 6) | 0), true); }

function aliveCount() { let n = 0; for (const b of G.bugs) if (!b.dead) n++; return n; }

function pickSpecies() {
  const list = G.cfg.species, alive = G.bugs.filter(b => !b.dead && list.includes(b.si));
  return alive.length && Math.random() < 0.35 ? alive[(Math.random() * alive.length) | 0].si : list[(Math.random() * list.length) | 0];
}
function fillQueue() { while (G.queue.length < 3) G.queue.push(new Bug(0, 0, pickSpecies())); }
function newDangler() {
  fillQueue();
  const bug = G.queue.shift(); fillQueue();
  bug.angle = Math.PI / 2;
  G.dangler = { bug, t: 0, baseX: W() * (0.25 + Math.random() * 0.5), x: W() / 2, phase: Math.random() * TAU };
  const sp = SPECIES[bug.si];
  if (!G.demo && !save.hints['sp_' + sp.id]) {
    save.hints['sp_' + sp.id] = 1; Store.set('gb.save', save);
    showBanner(`New bug: ${sp.name}`, sp.blurb, 3000, true);
  }
}
function danglerY() { return G.hudBottom + 36; }

function dropBug(x) {
  const d = G.dangler; if (!d) return;
  const b = d.bug;
  b.x = clamp(x, b.r + 2, W() - b.r - 2); b.y = danglerY();
  b.vx = 0; b.vy = 90; b.state = 'air'; b.airT = 0; b.angle = Math.PI / 2;
  G.bugs.push(b);
  G.supply--; G.dangler = null; G.danglerCD = 0.45;
  sfx('drop');
}

function addScore(p) { G.score += p; G.levelScore += p; }

function blastR(b) { return (b.r * 3.6 + 18) * b.sp.blast; }

// screen juice for any explosion
function juice(x, y, R, color, depth, big = 1) {
  G.hitStop = Math.max(G.hitStop, Math.min(0.13, (0.035 + depth * 0.025 + R / 3500) * big));
  G.punch.v = Math.max(G.punch.v, Math.min(0.07, 0.018 + depth * 0.012 + R / 6000)); G.punch.x = x; G.punch.y = y;
  G.flash.a = Math.max(G.flash.a, Math.min(0.4, 0.08 + depth * 0.06 + R / 1200)); G.flash.c = color;
  G.fx.shake = Math.min(18, 5 + R * 0.05 + depth * 2.5);
}

function bumpCombo() {
  G.combo = G.comboT > 0 ? G.combo + 1 : 1;
  G.comboT = 3.2;
  G.comboBest = Math.max(G.comboBest, G.combo);
  if (G.combo >= 2) { sfx('combo', G.combo); hudCache.comboPop = true; }
  return 1 + Math.min(3, (G.combo - 1) * 0.25);
}

// blast at (x,y): terrain, bugs, items. Returns cleared cells.
function explode(x, y, R, depth, originSi) {
  const T = G.terrain;
  const cleared = T.blast(x, y, R);
  for (const o of G.bugs) {
    if (o.dead || o.primed) continue;
    const rp = o.rearPos();
    const d = Math.min(Math.hypot(o.x - x, o.y - y), Math.hypot(rp.x - x, rp.y - y));
    if (d < R + o.r * 0.5) {
      if (o.ripe) {
        o.primed = true; o.held = false;
        if (G.drag && G.drag.bug === o) G.drag = null;
        G.pending.push({ bug: o, t: 0.13, depth: depth + 1, originSi });
      } else {
        const a = Math.atan2(o.y - y, o.x - x), f = (1 - d / (R + o.r)) * 550 + 220;
        if (o.held && G.drag) { G.drag = null; o.held = false; }
        o.launch(Math.cos(a) * f, Math.sin(a) * f - 160);
      }
    }
  }
  for (const it of G.items) {
    if (it.dead || it.armed) continue;
    if (Math.hypot(it.x - x, it.y - y) > R + it.r) continue;
    if (it.type === 'pod') { it.armed = true; G.pending.push({ item: it, t: 0.16, depth: depth + 1, originSi }); }
    else {
      it.dead = true;
      G.fx.sparks(it.x, it.y, NECTAR_COLOR, 16, 120);
      G.fx.text(it.x, it.y - 14, 'splat', '#ffcf7a', 12, 0.7);
    }
  }
  return cleared;
}

function bust(b, depth = 0, originSi = b.si) {
  if (b.dead) return;
  b.dead = true; b.primed = false;
  if (G.drag && G.drag.bug === b) G.drag = null;
  const T = G.terrain, R = blastR(b);
  const rp = b.rearPos(), bx = rp.x, by = rp.y;
  const cleared = explode(bx, by, R, depth, originSi);
  const col = SPECIES[b.si].c;
  const cm = G.demo ? 1 : bumpCombo();
  const mult = (1 + depth * 0.5) * (depth > 0 && b.si === originSi ? 2 : 1) * cm;
  const pts = Math.round((50 + b.mass * 4 + cleared * 2) * mult);
  addScore(pts);
  const fx = G.fx;
  fx.burst(bx, by, R * 1.1, col);
  fx.shards(bx, by, col, 26 + ((b.mass / 3) | 0), 240 + R * 2);
  fx.shards(bx, by, '#ffffff', 8, 200 + R * 2);
  fx.leaves(bx, by, [...T.theme.leaves, ...T.theme.accent], Math.min(70, 12 + ((cleared / 12) | 0)), 180 + R * 2.2);
  fx.clods(bx, by, [T.theme.soil[0], shade(T.theme.soil[0], 0.15), T.theme.pebble], Math.min(30, 6 + ((cleared / 30) | 0)), 200 + R * 2);
  fx.sparks(bx, by, col, 26, R * 3);
  fx.ring(bx, by, R, col, 0.5);
  fx.ring(bx, by, R * 0.7, '#ffffff', 0.3);
  fx.text(bx, by - 10, '+' + pts, depth || cm > 1 ? '#ffe066' : '#ffffff', 16 + Math.min(18, depth * 3 + b.mass / 10 + (cm - 1) * 4));
  if (!G.demo) juice(bx, by, R, col, depth);
  sfx('pop', depth, b.mass / 45);
  if (depth > 0) {
    G.chainBest = Math.max(G.chainBest, depth + 1);
    fx.text(W() / 2, H() * 0.42, `CHAIN ×${depth + 1}!`, col, 30 + depth * 3, 1.2, 'chain');
    sfx('chain', depth);
  }
}

function podExplode(it, depth, originSi) {
  if (it.dead) return;
  it.dead = true;
  const T = G.terrain, R = POD_BLAST;
  const cleared = explode(it.x, it.y, R, depth, originSi);
  const cm = G.demo ? 1 : bumpCombo();
  const pts = Math.round((150 + cleared * 2) * cm);
  addScore(pts);
  const fx = G.fx;
  fx.burst(it.x, it.y, R * 1.2, POD_COLOR);
  fx.sparks(it.x, it.y, POD_COLOR, 40, R * 3.4);
  fx.sparks(it.x, it.y, '#f4ffd0', 14, R * 2);
  fx.clods(it.x, it.y, [T.theme.soil[0], '#2f5a14', T.theme.pebble], 14, 260 + R * 2);
  fx.leaves(it.x, it.y, T.theme.leaves, 24, 260 + R * 2);
  fx.ring(it.x, it.y, R, POD_COLOR, 0.5);
  fx.text(it.x, it.y - 12, '+' + pts, POD_COLOR, 17);
  if (!G.demo) juice(it.x, it.y, R, POD_COLOR, depth);
  sfx('boom');
}

function merge(big, small) {
  big.mass = Math.min(big.sp.max, big.mass + small.mass * 0.9);
  small.dead = true;
  if (G.drag && G.drag.bug === small) G.drag = null;
  big.squash = 1; big.flash = 1;
  if (big.ripe) big.ripeT = Math.max(0, big.ripeT - 2.5);
  const col = SPECIES[big.si].c;
  G.fx.ring(big.x, big.y, big.r * 2.2, col, 0.35);
  G.fx.sparks(big.x, big.y, col, 12, 100);
  G.fx.text(big.x, big.y - big.r - 10, 'GULP!', col, 14, 0.8);
  addScore(25);
  sfx('gulp');
  hint('merge', 'Same bugs merge into one!', 'Drag a bug to fling it at a match');
}

function devour(pred, prey) {
  pred.mass = Math.min(pred.sp.max, pred.mass + prey.mass * (pred.sp.hunter ? 0.55 : 0.7));
  prey.dead = true;
  if (G.drag && G.drag.bug === prey) G.drag = null;
  pred.squash = 1; pred.flash = 0.8;
  if (pred.ripe) pred.ripeT = Math.max(0, pred.ripeT - 2);
  G.fx.shards(prey.x, prey.y, SPECIES[prey.si].c, 10, 140);
  G.fx.text(pred.x, pred.y - pred.r - 10, 'CHOMP!', '#ffffff', 15, 0.8);
  addScore(15);
  sfx('chomp');
  hint('eat', 'Big bugs eat smaller ones!', 'Spiders hunt anything their size');
}

// can a eat b (different species)?
function canEat(a, b) {
  if (a.sp.hunter) return a.mass >= b.mass;
  const armor = b.sp.chewer ? 1.9 : 1.6;
  return a.mass >= b.mass * armor;
}

function interact() {
  const B = G.bugs;
  for (let i = 0; i < B.length; i++) {
    const a = B[i]; if (a.dead || a.primed) continue;
    for (let j = i + 1; j < B.length; j++) {
      const b = B[j]; if (b.dead || b.primed || a.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, rs = (a.r + b.r) * 0.78, d2 = dx * dx + dy * dy;
      if (d2 > rs * rs) continue;
      const d = Math.sqrt(d2) || 0.01;
      if (a.si === b.si) {
        if (a.mass >= b.mass) merge(a, b); else merge(b, a);
        continue;
      }
      const ab = canEat(a, b), ba = canEat(b, a);
      if (ab && (!ba || a.mass >= b.mass)) { devour(a, b); continue; }
      if (ba) { devour(b, a); continue; }
      {
        const ov = (rs - d) * 0.5, nx = dx / d, ny = dy / d;
        if (!a.held) { a.x -= nx * ov; a.y -= ny * ov; }
        if (!b.held) { b.x += nx * ov; b.y += ny * ov; }
        if (a.state === 'crawl') a.heading = Math.atan2(-ny, -nx) + rand(-0.5, 0.5);
        if (b.state === 'crawl') b.heading = Math.atan2(ny, nx) + rand(-0.5, 0.5);
      }
    }
  }
}

function levelClear() {
  G.state = 'clear'; G.clearT = 0; G.dangler = null;
  if (G.drag && G.drag.bug) G.drag.bug.held = false;
  G.drag = null;
  G.leftover = G.supply;
  G.bonus = G.supply * 300;
  addScore(G.bonus);
  G.bugs.filter(b => !b.dead).forEach((b, i) => {
    b.primed = true; b.held = false;
    G.pending.push({ bug: b, t: 0.35 + i * 0.16, depth: 0, originSi: b.si });
  });
  sfx('clear');
  G.slowT = 0.9; G.flash.a = 0.55; G.flash.c = '#ffffff';
  G.fx.confetti(W() * 0.2, H() * 0.55, 50); G.fx.confetti(W() * 0.8, H() * 0.55, 50);
  showBanner('Cleared!', `${G.cfg.theme.name} is sparkling`);
}

function levelFail() {
  G.state = 'fail';
  sfx('fail');
  showResult(false);
}

// ---------- update ----------
function update(dt) {
  const T = G.terrain; if (!T) return;
  G.time += dt;
  const live = G.state === 'play' || G.state === 'demo';

  if (live) {
    if (!G.dangler && G.supply > 0) { G.danglerCD -= dt; if (G.danglerCD <= 0) newDangler(); }
    const d = G.dangler;
    if (d) {
      d.phase += dt * 1.1;
      d.x = clamp(d.baseX + Math.sin(d.phase) * W() * 0.28, 20, W() - 20);
      d.bug.t += dt;
      if (aliveCount() < G.cfg.maxAlive) d.t += dt;
      if (d.t >= G.cfg.dropTime) dropBug(d.x);
    }
  }

  for (const b of G.bugs) if (!b.dead) b.update(dt, G);
  interact();

  for (const b of G.bugs) {
    if (b.ripe && !b.dead && Math.random() < dt * 6) {
      const a = Math.random() * TAU;
      G.fx.sparks(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, SPECIES[b.si].c, 1, 30);
    }
  }

  for (let i = G.pending.length - 1; i >= 0; i--) {
    const p = G.pending[i];
    p.t -= dt;
    if (p.t <= 0) {
      G.pending.splice(i, 1);
      if (p.item) podExplode(p.item, p.depth, p.originSi); else bust(p.bug, p.depth, p.originSi);
    }
  }
  // items: settle, nectar gets eaten
  for (const it of G.items) {
    if (it.dead) continue;
    it.update(dt, T);
    if (it.type !== 'nectar') continue;
    for (const b of G.bugs) {
      if (b.dead || b.primed) continue;
      if (Math.hypot(b.x - it.x, b.y - it.y) < b.r + it.r) {
        it.dead = true;
        b.mass = Math.min(b.sp.max, b.mass + 18); b.squash = 1; b.flash = 1;
        G.fx.sparks(it.x, it.y, NECTAR_COLOR, 22, 140); G.fx.ring(b.x, b.y, b.r * 2.5, NECTAR_COLOR, 0.4);
        G.fx.text(b.x, b.y - b.r - 12, 'NECTAR!', NECTAR_COLOR, 16);
        addScore(40); sfx('sip');
        break;
      }
    }
  }
  G.items = G.items.filter(it => !it.dead);
  // trails, ripe beacons, ambient motes
  for (const b of G.bugs) {
    if (b.dead) continue;
    if (b.state === 'air' && b.vx * b.vx + b.vy * b.vy > 250 * 250) { const rp = b.rearPos(); G.fx.trail(rp.x, rp.y, SPECIES[b.si].c, rp.r * 0.7); }
    if (b.ripe && !b.primed) {
      b.beaconT = (b.beaconT || 0) - dt;
      if (b.beaconT <= 0) { b.beaconT = 1.1; const rp = b.rearPos(); G.fx.ring(rp.x, rp.y, rp.r * 3, SPECIES[b.si].c, 0.7); }
    }
  }
  G.moteT -= dt;
  if (G.moteT <= 0) { G.moteT = 0.18; G.fx.mote(Math.random() * W(), T.topY + Math.random() * (H() - T.topY), T.theme.accent[(Math.random() * 3) | 0]); }
  G.comboT = Math.max(0, G.comboT - dt);
  G.bugs = G.bugs.filter(b => !b.dead);
  G.fx.update(dt);

  if (G.state === 'demo') {
    for (const b of G.bugs) if (b.ripe && b.ripeT > 1.1 && !b.primed) bust(b);
    if (T.progress() > 0.7 || (G.supply === 0 && G.bugs.length === 0)) startDemo();
  } else if (G.state === 'play') {
    const prog = T.progress();
    const mt = [0.25, 0.5, 0.75], ml = ['NICE!', 'HALFWAY!', 'ALMOST THERE!'];
    if (G.milestone < 3 && prog / G.cfg.goal >= mt[G.milestone]) {
      G.fx.text(W() / 2, H() * 0.3, ml[G.milestone], '#ffffff', 28, 1.4, 'milestone');
      G.fx.confetti(W() / 2, G.hudBottom + 10, 26, 0.6);
      sfx('milestone'); G.milestone++;
    }
    if (prog >= G.cfg.goal) levelClear();
    else if (G.supply === 0 && !G.dangler && G.bugs.length === 0 && G.pending.length === 0) {
      G.endT += dt; if (G.endT > 1.2) levelFail();
    } else G.endT = 0;
    updateHud();
  } else if (G.state === 'clear') {
    G.clearT += dt;
    T.alpha = clamp(1 - (G.clearT - 0.5) / 1.1, 0, 1);
    updateHud();
    if (G.clearT > 2.4 && !G.resultShown) showResult(true);
  }
}

// ---------- render ----------
let vignette = null;
function buildVignette() {
  const [c, x] = makeCanvas(CW, CH, 1);
  const g = x.createRadialGradient(CW / 2, CH * 0.45, Math.min(CW, CH) * 0.35, CW / 2, CH * 0.5, Math.max(CW, CH) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
  x.fillStyle = g; x.fillRect(0, 0, CW, CH);
  vignette = c;
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const T = G.terrain;
  ctx.fillStyle = T && T.alpha > 0.5 ? T.theme.soil[1] : '#07060c'; ctx.fillRect(0, 0, CW, CH);
  if (!T) return;
  const sh = G.fx.shake, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
  const k = G.punch.v, S = view.s * (1 + k);
  const ox = view.ox - view.s * G.punch.x * k + sx, oy = view.oy - view.s * G.punch.y * k + sy;
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * ox, DPR * oy);
  T.drawBg(ctx);
  T.drawFg(ctx);
  for (const it of G.items) it.draw(ctx);
  if (G.state === 'play') drawChainLinks();
  const list = G.bugs.slice().sort((a, b) => a.mass - b.mass);
  for (const b of list) b.draw(ctx, G);
  drawDangler();
  G.fx.draw(ctx);
  if (G.state === 'play') { drawBlastPreview(); drawDropAim(); }
  drawAim();
  // screen-space overlays
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!G.demo) drawQueue();
  if (vignette) ctx.drawImage(vignette, 0, 0, CW, CH);
  if (G.state === 'play' && G.supply <= 2 && !G.demo) {
    const a = 0.18 + Math.sin(G.time * 5) * 0.1;
    const g = ctx.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * 0.45, CW / 2, CH / 2, Math.max(CW, CH) * 0.75);
    g.addColorStop(0, 'rgba(255,40,70,0)'); g.addColorStop(1, `rgba(255,40,70,${a.toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  }
  if (G.flash.a > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(G.flash.c, G.flash.a * 0.6); ctx.fillRect(0, 0, CW, CH);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// faint links between glowing bugs (and pods) that would set each other off
function drawChainLinks() {
  const ripe = G.bugs.filter(b => b.ripe && !b.primed && !b.dead);
  if (!ripe.length) return;
  ctx.save();
  ctx.setLineDash([4, 6]); ctx.lineDashOffset = -G.time * 30; ctx.lineWidth = 2;
  for (const a of ripe) {
    const ra = a.rearPos(), R = blastR(a);
    for (const b of ripe) {
      if (b.id <= a.id) continue;
      const rb = b.rearPos(), d = Math.hypot(rb.x - ra.x, rb.y - ra.y);
      if (d < Math.max(R, blastR(b)) + b.r * 0.5) {
        ctx.strokeStyle = rgba(SPECIES[a.si].c, 0.35 + Math.sin(G.time * 6) * 0.15);
        ctx.beginPath(); ctx.moveTo(ra.x, ra.y); ctx.lineTo(rb.x, rb.y); ctx.stroke();
      }
    }
    for (const it of G.items) {
      if (it.type !== 'pod' || it.dead) continue;
      if (Math.hypot(it.x - ra.x, it.y - ra.y) < R + it.r) {
        ctx.strokeStyle = rgba(POD_COLOR, 0.35 + Math.sin(G.time * 6) * 0.15);
        ctx.beginPath(); ctx.moveTo(ra.x, ra.y); ctx.lineTo(it.x, it.y); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// predict everything a bust would set off
let predMark = null;
function predictChain(b) {
  const nodes = [], seenB = new Set([b]), seenI = new Set();
  const rp0 = b.rearPos();
  const q = [{ x: rp0.x, y: rp0.y, R: blastR(b), c: SPECIES[b.si].c, from: null }];
  while (q.length) {
    const n = q.shift(); nodes.push(n);
    for (const o of G.bugs) {
      if (seenB.has(o) || o.dead || !o.ripe || o.primed) continue;
      const rp = o.rearPos();
      if (Math.min(Math.hypot(o.x - n.x, o.y - n.y), Math.hypot(rp.x - n.x, rp.y - n.y)) < n.R + o.r * 0.5) {
        seenB.add(o); q.push({ x: rp.x, y: rp.y, R: blastR(o), c: SPECIES[o.si].c, from: n });
      }
    }
    for (const it of G.items) {
      if (seenI.has(it) || it.dead || it.type !== 'pod') continue;
      if (Math.hypot(it.x - n.x, it.y - n.y) < n.R + it.r) { seenI.add(it); q.push({ x: it.x, y: it.y, R: POD_BLAST, c: POD_COLOR, from: n }); }
    }
  }
  // exact share of the garden this would clear
  const T = G.terrain;
  if (!predMark || predMark.length !== T.cells.length) predMark = new Uint8Array(T.cells.length);
  const touched = []; let cells = 0;
  for (const n of nodes) {
    const x0 = Math.max(0, Math.floor((n.x - n.R) / CELL)), x1 = Math.min(T.gw - 1, Math.floor((n.x + n.R) / CELL));
    const y0 = Math.max(0, Math.floor((n.y - n.R) / CELL)), y1 = Math.min(T.gh - 1, Math.floor((n.y + n.R) / CELL));
    const r2 = n.R * n.R;
    for (let cy = y0; cy <= y1; cy++) {
      const dy = (cy + 0.5) * CELL - n.y;
      for (let cx = x0; cx <= x1; cx++) {
        const dx = (cx + 0.5) * CELL - n.x, i = cy * T.gw + cx;
        if (dx * dx + dy * dy > r2 || predMark[i] || !T.cells[i]) continue;
        predMark[i] = 1; touched.push(i); cells++;
      }
    }
  }
  for (const i of touched) predMark[i] = 0;
  return { nodes, pct: (cells / T.total) * 100 };
}

function drawBlastPreview() {
  const d = G.drag; if (!d || !d.bug || d.moved || !d.bug.ripe) return;
  const pr = predictChain(d.bug);
  ctx.save();
  for (const n of pr.nodes) {
    ctx.fillStyle = rgba(n.c, 0.1); ctx.beginPath(); ctx.arc(n.x, n.y, n.R, 0, TAU); ctx.fill();
    ctx.setLineDash([7, 6]); ctx.lineDashOffset = -G.time * 40;
    ctx.strokeStyle = rgba(n.c, 0.85); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.R, 0, TAU); ctx.stroke();
    if (n.from) {
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(n.from.x, n.from.y); ctx.lineTo(n.x, n.y); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // knock-back markers on bugs that would get blown away
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
  for (const o of G.bugs) {
    if (o === d.bug || o.dead || o.ripe) continue;
    for (const n of pr.nodes) {
      const dist = Math.hypot(o.x - n.x, o.y - n.y);
      if (dist < n.R + o.r * 0.5) {
        const a = Math.atan2(o.y - n.y, o.x - n.x), ex = o.x + Math.cos(a) * 22, ey = o.y + Math.sin(a) * 22;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ex, ey);
        ctx.lineTo(ex - Math.cos(a - 0.5) * 7, ey - Math.sin(a - 0.5) * 7); ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(a + 0.5) * 7, ey - Math.sin(a + 0.5) * 7); ctx.stroke();
        break;
      }
    }
  }
  const n0 = pr.nodes[0];
  const label = `+${pr.pct.toFixed(1)}%` + (pr.nodes.length > 1 ? `  ×${pr.nodes.length}` : '');
  ctx.font = '900 16px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ly = Math.max(G.hudBottom + 20, n0.y - n0.R - 14);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,5,20,0.8)'; ctx.strokeText(label, n0.x, ly);
  ctx.fillStyle = '#fff'; ctx.fillText(label, n0.x, ly);
  ctx.restore();
}

function landingY(x) {
  const T = G.terrain;
  for (let y = danglerY(); y < T.H; y += 4) if (T.solidAt(x, y)) return y;
  return T.H;
}
function drawDropAim() {
  const d = G.drag; if (!d || d.bug || !d.dropAim || !G.dangler) return;
  const x = clamp(d.x, 14, W() - 14), y0 = danglerY(), y1 = landingY(x);
  const col = SPECIES[G.dangler.bug.si].c;
  ctx.save();
  ctx.setLineDash([5, 7]); ctx.lineDashOffset = G.time * 40;
  ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 1 + Math.sin(G.time * 10) * 0.15;
  ctx.beginPath(); ctx.ellipse(x, y1, 16 * pulse, 6 * pulse, 0, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 22, y1); ctx.lineTo(x - 12, y1); ctx.moveTo(x + 12, y1); ctx.lineTo(x + 22, y1); ctx.stroke();
  ctx.restore();
}

// upcoming bugs, top-left under the HUD
function drawQueue() {
  const n = Math.min(G.queue.length, Math.max(0, G.supply - (G.dangler ? 1 : 0)));
  if (n <= 0 || G.state !== 'play') return;
  const x0 = 10 + view.ox, y0 = G.hudBottom - 32;
  ctx.fillStyle = 'rgba(16,12,28,0.55)';
  roundRectPath(ctx, x0, y0, 26 + n * 26, 28, 14); ctx.fill();
  ctx.font = '800 9px ui-rounded, system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('NEXT', x0 + 6, y0 + 14);
  for (let i = 0; i < n; i++) {
    const b = G.queue[i];
    b.x = x0 + 40 + i * 26; b.y = y0 + 15; b.angle = -Math.PI / 2; b.displayR = 7.5; b.displayFill = 0.5; b.t += 0.016;
    ctx.globalAlpha = 1 - i * 0.25;
    b.draw(ctx, G);
    ctx.globalAlpha = 1;
  }
}

function drawDangler() {
  const d = G.dangler; if (!d) return;
  const b = d.bug, y = danglerY();
  b.x = d.x; b.y = y + Math.sin(G.time * 3) * 2;
  b.angle = Math.PI / 2 + Math.cos(d.phase) * 0.25;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(d.x - Math.cos(d.phase) * 12, G.hudBottom - 8); ctx.lineTo(b.x, b.y - b.r * 1.1); ctx.stroke();
  b.draw(ctx, G);
  const frac = clamp(d.t / G.cfg.dropTime, 0, 1);
  const full = aliveCount() >= G.cfg.maxAlive;
  ctx.strokeStyle = full ? 'rgba(255,255,255,0.25)' : rgba(SPECIES[b.si].c, 0.9);
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 9, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
}

function flingVel(d) { return { x: (d.x - d.sx) * 4.6, y: (d.y - d.sy) * 4.6 }; }

function drawAim() {
  const d = G.drag; if (!d || !d.bug || !d.moved) return;
  const b = d.bug, T = G.terrain;
  let { x: vx, y: vy } = flingVel(d);
  const m = Math.hypot(vx, vy); if (m > 850) { vx *= 850 / m; vy *= 850 / m; }
  let x = b.x, y = b.y;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  ctx.fillStyle = rgba(SPECIES[b.si].c, 0.95);
  outer: for (let i = 0; i < 30; i++) {
    for (let s = 0; s < 3; s++) {
      const dt = 0.014;
      vy += GRAV * dt; vx *= 1 - 0.35 * dt; x += vx * dt; y += vy * dt;
      if (x < b.r) { x = b.r; vx = Math.abs(vx) * 0.5; }
      if (x > T.W - b.r) { x = T.W - b.r; vx = -Math.abs(vx) * 0.5; }
      if (i > 1 && (T.solidAt(x, y) || y > T.H - b.r)) break outer;
    }
    ctx.globalAlpha = 1 - i / 34;
    ctx.beginPath(); ctx.arc(x, y, 3.2 - i * 0.07, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- input ----------
function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left - view.ox) / view.s, y: (e.clientY - r.top - view.oy) / view.s };
}
function pickBug(x, y) {
  let best = null, bd = Infinity;
  for (const b of G.bugs) {
    if (b.dead || b.primed) continue;
    const rp = b.rearPos();
    const d = Math.min(Math.hypot(b.x - x, b.y - y), Math.hypot(rp.x - x, rp.y - y) - rp.r * 0.4);
    if (d < b.r + 18) { const s = d - (b.ripe ? 14 : 0); if (s < bd) { bd = s; best = b; } }
  }
  return best;
}
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  Sfx.unlock();
  if (G.state !== 'play' || G.drag) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
  const p = toWorld(e), b = pickBug(p.x, p.y);
  G.drag = { id: e.pointerId, bug: b, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, dropAim: !b && !!G.dangler };
  if (b) { b.held = true; if (b.ripe) sfx('arm'); }
});
canvas.addEventListener('pointermove', e => {
  const d = G.drag; if (!d || e.pointerId !== d.id) return;
  const p = toWorld(e); d.x = p.x; d.y = p.y;
  if (Math.hypot(p.x - d.sx, p.y - d.sy) > 12) d.moved = true;
});
function endDrag(e, cancel) {
  const d = G.drag; if (!d || e.pointerId !== d.id) return;
  G.drag = null;
  Sfx.unlock();
  if (G.state !== 'play') { if (d.bug) d.bug.held = false; return; }
  const b = d.bug;
  if (b) {
    b.held = false;
    if (b.dead || cancel) return;
    if (!d.moved) {
      if (b.ripe) bust(b, 0, b.si);
      else { b.launch(rand(-90, 90), -320); sfx('boop'); G.fx.sparks(b.x, b.y, '#ffffff', 5, 60); }
    } else {
      const v = flingVel(d); b.launch(v.x, v.y); sfx('fling');
    }
  } else if (!cancel) {
    if (G.dangler && d.dropAim) dropBug(d.x);
    else if (!d.moved) G.fx.sparks(d.x, d.y, '#ffffff', 4, 40);
  }
}
canvas.addEventListener('pointerup', e => endDrag(e, false));
canvas.addEventListener('pointercancel', e => endDrag(e, true));
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.target === canvas) e.preventDefault(); }, { passive: false });

// ---------- UI ----------
let hudCache = {};
function setText(el, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; el.textContent = v; } }
function updateHud() {
  if (!G.terrain || G.demo) return;
  const prog = G.terrain.progress(), goal = G.cfg.goal;
  setText(UI.lvl, 'lvl', String(G.level));
  setText(UI.score, 'score', G.score.toLocaleString());
  setText(UI.supply, 'sup', String(G.supply));
  setText(UI.ptext, 'pt', `${Math.floor(prog * 100)}% / ${Math.round(goal * 100)}%`);
  const w = Math.min(100, (prog / goal) * 100).toFixed(1) + '%';
  if (hudCache.w !== w) { hudCache.w = w; UI.fill.style.width = w; }
  const showCombo = G.combo >= 2 && G.comboT > 0 && G.state === 'play';
  if (hudCache.showCombo !== showCombo) { hudCache.showCombo = showCombo; UI.combo.classList.toggle('show', showCombo); }
  if (showCombo) {
    setText(UI.comboText, 'ct', `COMBO ×${(1 + Math.min(3, (G.combo - 1) * 0.25)).toFixed(2).replace(/0$/, '')}`);
    UI.comboBar.style.width = (G.comboT / 3.2 * 100).toFixed(1) + '%';
    if (hudCache.comboPop) { hudCache.comboPop = false; UI.combo.classList.remove('pop'); void UI.combo.offsetWidth; UI.combo.classList.add('pop'); }
  }
  if (hudCache.lastScore !== undefined && G.score - hudCache.lastScore >= 200) { UI.score.classList.remove('bump'); void UI.score.offsetWidth; UI.score.classList.add('bump'); }
  hudCache.lastScore = G.score;
  const low = G.supply <= 2 && G.state === 'play';
  if (hudCache.low !== low) { hudCache.low = low; UI.supply.parentElement.classList.toggle('low', low); }
}

let bannerTimer = 0;
function showBanner(title, sub, ms = 2200, small = false) {
  UI.bTitle.textContent = title; UI.bSub.textContent = sub || '';
  UI.banner.classList.toggle('small', small);
  UI.banner.classList.remove('show'); void UI.banner.offsetWidth; UI.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => UI.banner.classList.remove('show'), ms);
}
function hint(key, title, sub) {
  if (G.demo || save.hints[key]) return;
  save.hints[key] = 1; Store.set('gb.save', save);
  showBanner(title, sub, 2800, true);
}

function show(el) { el.classList.add('show'); }
function hide(el) { el.classList.remove('show'); }

function refreshMenu() {
  UI.btnPlay.textContent = save.level > 1 ? `Continue · Level ${save.level}` : 'Play';
  UI.btnNew.style.display = save.level > 1 ? '' : 'none';
  UI.menuBest.textContent = save.best > 0 ? `Best score ${save.best.toLocaleString()}` : '';
}

function goMenu() {
  hide(UI.pause); hide(UI.result); hide(UI.how);
  UI.hud.classList.add('hidden');
  refreshMenu(); show(UI.menu);
  startDemo();
}

function beginRun(level) {
  Sfx.unlock();
  hide(UI.menu); hide(UI.result);
  UI.hud.classList.remove('hidden');
  G.score = 0;
  requestAnimationFrame(() => startLevel(level));
}

function showResult(win) {
  G.resultShown = true;
  const goal = G.cfg.goal, prog = G.terrain.progress();
  if (win) {
    const ratio = G.leftover / G.cfg.supply;
    const stars = ratio >= 0.3 ? 3 : ratio >= 0.12 ? 2 : 1;
    UI.resTitle.textContent = 'Garden Cleared!';
    UI.resStars.innerHTML = [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('');
    UI.resStats.innerHTML =
      `<div><span>Level score</span><b>${(G.levelScore - G.bonus).toLocaleString()}</b></div>` +
      `<div><span>Unused bugs ×${G.leftover}</span><b>+${G.bonus.toLocaleString()}</b></div>` +
      `<div><span>Best chain</span><b>${G.chainBest > 1 ? '×' + G.chainBest : '—'}</b></div>` +
      `<div><span>Best combo</span><b>${G.comboBest > 1 ? G.comboBest + ' in a row' : '—'}</b></div>` +
      `<div class="total"><span>Total</span><b>${G.score.toLocaleString()}</b></div>`;
    UI.btnNext.textContent = `Next · Level ${G.level + 1}`;
    UI.btnNext.onclick = () => { hide(UI.result); startLevel(G.level + 1); };
    save.level = Math.max(save.level, G.level + 1);
  } else {
    UI.resTitle.textContent = 'Out of Bugs!';
    UI.resStars.innerHTML = '';
    UI.resStats.innerHTML =
      `<div><span>Cleared</span><b>${Math.floor(prog * 100)}%</b></div>` +
      `<div><span>Needed</span><b>${Math.round(goal * 100)}%</b></div>` +
      `<div class="tip">Tip: let bugs grow bigger and chain busts together.</div>`;
    UI.btnNext.textContent = 'Retry';
    UI.btnNext.onclick = () => { hide(UI.result); G.score = G.runStart; startLevel(G.level); };
  }
  save.best = Math.max(save.best, G.score);
  Store.set('gb.save', save);
  show(UI.result);
}

function pauseGame() {
  if (G.state !== 'play') return;
  G.state = 'paused';
  if (G.drag && G.drag.bug) G.drag.bug.held = false;
  G.drag = null;
  UI.btnSound.textContent = Sfx.muted ? 'Sound: Off' : 'Sound: On';
  show(UI.pause);
}

UI.btnPlay.onclick = () => beginRun(save.level);
UI.btnNew.onclick = () => { save.level = 1; Store.set('gb.save', save); beginRun(1); };
UI.btnHow.onclick = () => { hide(UI.menu); show(UI.how); };
UI.btnHowBack.onclick = () => { hide(UI.how); show(UI.menu); };
UI.btnPause.onclick = pauseGame;
UI.btnResume.onclick = () => { hide(UI.pause); G.state = 'play'; };
UI.btnRestart.onclick = () => { hide(UI.pause); G.score = G.runStart; startLevel(G.level); };
UI.btnSound.onclick = () => { Sfx.unlock(); const m = Sfx.toggle(); UI.btnSound.textContent = m ? 'Sound: Off' : 'Sound: On'; };
UI.btnQuit.onclick = goMenu;
UI.btnResMenu.onclick = goMenu;
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

// ---------- boot ----------
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
buildBugSprites();
resize();
goMenu();
let last = performance.now();
function frame(now) {
  const raw = Math.min(0.033, (now - last) / 1000); last = now;
  let dt = raw;
  if (G.hitStop > 0) { G.hitStop -= raw; dt = 0; }
  if (G.slowT > 0) { G.slowT -= raw; dt *= 0.35; }
  G.punch.v *= Math.pow(0.0005, raw); G.flash.a *= Math.pow(0.002, raw);
  if (G.state !== 'paused' && G.state !== 'menu' && dt > 0) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
