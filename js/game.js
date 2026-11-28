'use strict';
// BugBust — main game: levels, loop, input, UI.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const UI = {
  hud: $('hud'), lvl: $('lvl'), score: $('score'), fill: $('progFill'), ptext: $('progText'), supply: $('supply'),
  banner: $('banner'), bTitle: $('bannerTitle'), bSub: $('bannerSub'),
  menu: $('menu'), how: $('how'), pause: $('pause'), result: $('result'), levels: $('levels'),
  btnPlay: $('btnPlay'), btnLevels: $('btnLevels'), btnHow: $('btnHow'), btnHowBack: $('btnHowBack'),
  btnPause: $('btnPause'), btnResume: $('btnResume'), btnRestart: $('btnRestart'), btnQuit: $('btnQuit'),
  resTitle: $('resTitle'), resStars: $('resStars'), resStats: $('resStats'), resUnlocks: $('resUnlocks'), btnNext: $('btnNext'), btnResMenu: $('btnResMenu'),
  menuBest: $('menuBest'), combo: $('combo'), comboText: $('comboText'), comboBar: $('comboBar'),
  obj: $('obj'), objText: $('objText'), power: $('btnPower'), powerIcon: $('powerIcon'), pauseObj: $('pauseObj')
};

const DPR = Math.min(2, window.devicePixelRatio || 1);
let CW = 0, CH = 0;
const view = { s: 1, ox: 0, oy: 0 };

const G = {
  state: 'menu', demo: false, level: 1, score: 0, runStart: 0, levelScore: 0,
  terrain: null, cfg: null, bugs: [], fx: new FX(), pending: [],
  supply: 0, dangler: null, danglerCD: 0, hudBottom: 60,
  endT: 0, clearT: 0, resultShown: false, chainBest: 0, drag: null, time: 0,
  items: [], queue: [], combo: 0, comboT: 0, comboBest: 0, hitStop: 0, slowT: 0,
  punch: { v: 0, x: 0, y: 0 }, flash: { a: 0, c: '#fff' }, milestone: 0, moteT: 0,
  stats: {}, objective: null, hive: null, power: null, bombs: [], shownScore: 0, introT: 0, daily: false,
  ripeMass() {
    if (this.terrain && this.terrain.softCount < 40) return 0; // nothing left to eat: everyone is ready
    return this.supply > 0 ? 45 : 26;                          // last bugs ripen sooner
  },
  onRipe(b) {
    sfx('ripe');
    b.emote('excited', 1.5);
    this.fx.sparks(b.x, b.y, b.col, 14, 90);
    if (this.fx.texts.length < 6) this.fx.text(b.x, b.y - b.r - 12, 'RIPE!', b.col, 15, 0.9);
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
    if (b.sp.morph) {
      const mi = SPECIES.findIndex(s => s.id === 'moth'), m = new Bug(b.x, b.y, mi, Math.max(10, b.mass * 0.6));
      m.state = 'fly'; m.flash = 1; this.bugs.push(m);
      this.fx.sparks(b.x, b.y, SPECIES[mi].c, 24, 120); this.fx.ring(b.x, b.y, b.r * 2.5, SPECIES[mi].c, 0.5);
      this.fx.text(b.x, b.y - 18, 'Became a moth!', SPECIES[mi].c, 15);
      sfx('molt');
      if (this.drag && this.drag.bug === b) this.drag = null;
      return;
    }
    this.stats.molts++;
    const col = SPECIES[b.si].c;
    this.fx.moth(b.x, b.y, col);
    this.fx.sparks(b.x, b.y, col, 10, 80);
    this.fx.text(b.x, b.y - 18, 'Flew away!', '#ffc2d4', 15);
    sfx('molt');
    if (this.drag && this.drag.bug === b) this.drag = null;
  }
};

const sfx = (name, ...a) => { if (!G.demo) Sfx[name](...a); };
const fxScale = () => save.settings.fx === 'lite' ? 0.35 : 1;
const W = () => G.terrain.W, H = () => G.terrain.H;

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
function startLevel(n, demo = false, daily = false) {
  G.level = n; G.demo = demo; G.daily = daily;
  if (demo && G.vs) vsLeave();
  UI.obj.style.display = G.vs ? 'none' : '';
  const hb = UI.hud.getBoundingClientRect().bottom;
  G.hudBottom = hb > 0 ? hb : 60;
  resize();
  const top = Math.max(PH * 0.22, G.hudBottom + 84);
  G.cfg = G.vs ? vsConfig(CW * (PH - top)) : levelConfig(n, CW * (PH - top), daily);
  // Puyo-style pieces: 2 (sometimes 3) bugs that drop together
  if (G.cfg.pairs === undefined) {
    G.cfg.pairs = demo ? 0.3 : daily ? 0.3 : n >= 4 ? Math.min(0.38, 0.14 + n * 0.007) : 0;
    G.cfg.triples = !demo && n >= 11 ? Math.min(0.12, 0.04 + n * 0.002) : 0;
  }
  const seed = G.vs ? G.vs.seed : demo ? (Math.random() * 1e9) | 0 : daily ? +todayKey() : n * 7919 + 13;
  G.terrain = new Terrain(CW, PH, DPR, top, G.cfg, mulberry32(seed));
  G.items = spawnItems(G.terrain, G.cfg, mulberry32(seed + 77));
  G.hive = null;
  if (G.cfg.hive) {
    const T = G.terrain, hx = T.W * (0.3 + mulberry32(seed + 5)() * 0.4), hy = T.topY + (T.H - T.topY) * 0.62;
    G.hive = new Hive(hx, hy, G.cfg.hiveHp);
    T.stampHive(hx, hy, G.hive.r);
    G.items = G.items.filter(it => Math.hypot(it.x - hx, it.y - hy) > G.hive.r + 30);
  }
  fitView();
  G.bugs = []; G.fx = new FX(); G.pending = []; G.bombs = [];
  G.supply = G.cfg.supply; G.dangler = null; G.danglerCD = 0.9;
  G.levelScore = 0; G.endT = 0; G.clearT = 0; G.resultShown = false; G.chainBest = 0; G.drag = null; G.time = 0;
  G.combo = 0; G.comboT = 0; G.comboBest = 0; G.hitStop = 0; G.slowT = 0; G.punch.v = 0; G.flash.a = 0; G.milestone = 0;
  G.stats = { molts: 0, merges: 0, devour: 0, pods: 0, nectarFed: 0, giant: 0,
    podsTotal: G.items.filter(i => i.type === 'pod').length, nectarTotal: G.items.filter(i => i.type === 'nectar').length };
  G.objective = G.vs ? null : chooseObjective(n, G.cfg, mulberry32(seed + 3));
  G.power = G.vs ? { id: 'ab_' + G.vs.char.id, charge: 0, armed: false, rate: G.vs.char.rate }
    : !demo && save.power && isUnlocked(save.power) ? { id: save.power, charge: 0.35, armed: false } : null;
  G.queue = []; fillQueue();
  G.runStart = G.score;
  G.introT = demo ? 1 : 0; G.terrain.alpha = demo ? 1 : 0;
  G.state = demo ? 'demo' : 'play';
  if (!demo && !G.vs) {
    Music.setWorld(G.cfg.w - 1);
    const title = daily ? 'Daily Garden' : G.cfg.hive ? `Level ${n} · Hive!` : `Level ${n}`;
    const sub = G.cfg.hive ? `Break the hive · clear ${Math.round(G.cfg.goal * 100)}%` : `${G.cfg.theme.name} · clear ${Math.round(G.cfg.goal * 100)}%`;
    showBanner(title, sub);
    setTimeout(() => { if (G.state === 'play' && G.level === n) showBanner('★ Goal', objText(G.objective), 2200, true); }, 2300);
    if (n === 1) setTimeout(() => hint('drop', 'Tap anywhere to drop a bug', 'Watch its rear glow as it eats'), 4600);
    if (n === 2) setTimeout(() => hint('pebble', 'Rocks need a huge bug or a BUST', 'Wood needs a big bug'), 5200);
    if (G.cfg.hive) setTimeout(() => hint('hive', 'Blast the hive to crack it', 'Every hit shakes loose a bonus bug'), 4600);
  }
  hudCache = {};
  G.shownScore = G.score;
  updateHud();
}
function startDemo() { startLevel(1 + ((Math.random() * 30) | 0), true); }

function aliveCount() { let n = 0; for (const b of G.bugs) if (!b.dead) n++; return n; }

function pickSpecies() {
  const list = G.cfg.species, alive = G.bugs.filter(b => !b.dead && list.includes(b.si));
  return alive.length && Math.random() < 0.35 ? alive[(Math.random() * alive.length) | 0].si : list[(Math.random() * list.length) | 0];
}
function makePiece() {
  const lead = new Bug(0, 0, pickSpecies()), r = Math.random();
  const size = r < G.cfg.triples ? 3 : r < G.cfg.triples + G.cfg.pairs ? 2 : 1;
  if (size > 1) {
    lead.link = [];
    for (let i = 1; i < size; i++) lead.link.push(new Bug(0, 0, Math.random() < 0.45 ? lead.si : pickSpecies()));
  }
  return lead;
}
function fillQueue() { while (G.queue.length < 3) G.queue.push(makePiece()); }
function pieceSize(b) { return 1 + (b.link ? b.link.length : 0); }
function newDangler() {
  fillQueue();
  const bug = G.queue.shift(); fillQueue();
  bug.angle = Math.PI / 2;
  const extras = (bug.link || []).slice(0, Math.max(0, G.supply - 1)); bug.link = null;
  for (const e of extras) e.angle = Math.PI / 2;
  if (extras.length && !G.demo) hint('pair', extras.length > 1 ? 'Triple drop!' : 'Double drop!', 'Matching colors fuse into one big bug');
  G.dangler = { bug, extras, t: 0, baseX: W() * (0.25 + Math.random() * 0.5), x: W() / 2, phase: Math.random() * TAU };
  const sp = SPECIES[bug.si];
  if (!G.demo && !G.vs && !save.hints['sp_' + sp.id]) {
    save.hints['sp_' + sp.id] = 1; persist();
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
  G.supply--;
  (d.extras || []).forEach((e, i) => {
    const side = i % 2 ? -1 : 1, off = (b.r + e.r) * 1.08 * (1 + (i >> 1));
    e.x = clamp(b.x + side * off, e.r + 2, W() - e.r - 2); e.y = danglerY() - 4;
    e.vx = side * 40; e.vy = 80; e.state = 'air'; e.airT = 0; e.angle = Math.PI / 2;
    G.bugs.push(e); G.supply--;
  });
  if (d.extras && d.extras.length && d.extras.every(e => e.si === b.si)) G.fx.text(b.x, danglerY() + 26, d.extras.length > 1 ? 'TRIPLE!' : 'DOUBLE!', b.col, 15, 0.8);
  G.dangler = null; G.danglerCD = G.cfg.dropCD || 0.45;
  sfx('drop');
}

function addScore(p) { G.score += p; G.levelScore += p; }

function hybridK(b) { const n = b.mix ? b.mix.length : 0; return n >= 2 ? 1.3 : n ? 1.15 : 1; }
function blastR(b) { return (b.r * 3.6 + 18) * b.sp.blast * (G.cfg.blastMul || 1) * hybridK(b); }
// circles a bust covers; the bombardier sprays a long line out of its rear
function blastShape(b) {
  const R = blastR(b), rp = b.rearPos();
  if (b.sp.id === 'bombard') {
    const dx = -Math.cos(b.angle), dy = -Math.sin(b.angle), out = [];
    for (let i = 0; i < 4; i++) out.push({ x: rp.x + dx * i * R * 0.72, y: rp.y + dy * i * R * 0.72, R: R * (0.62 - i * 0.05) });
    return out;
  }
  return [{ x: rp.x, y: rp.y, R }];
}

// screen juice for any explosion
function juice(x, y, R, color, depth, big = 1) {
  const k = fxScale();
  G.hitStop = Math.max(G.hitStop, Math.min(0.13, (0.035 + depth * 0.025 + R / 3500) * big) * (k < 1 ? 0.5 : 1));
  G.punch.v = Math.max(G.punch.v, Math.min(0.07, 0.018 + depth * 0.012 + R / 6000) * k); G.punch.x = x; G.punch.y = y;
  G.flash.a = Math.max(G.flash.a, Math.min(0.4, 0.08 + depth * 0.06 + R / 1200) * k); G.flash.c = color;
  G.fx.shake = Math.min(18, 5 + R * 0.05 + depth * 2.5) * k;
}

function bumpCombo() {
  G.combo = G.comboT > 0 ? G.combo + 1 : 1;
  G.comboT = 3.2;
  G.comboBest = Math.max(G.comboBest, G.combo);
  if (G.combo >= 2) { sfx('combo', G.combo); hudCache.comboPop = true; }
  Music.setIntensity(G.combo >= 2 ? 1 + (G.combo >= 5 ? 1 : 0) : 0);
  return 1 + Math.min(3, (G.combo - 1) * 0.25);
}
function chargePower(v) {
  if (!G.power || G.demo) return;
  const was = G.power.charge;
  G.power.charge = Math.min(1, G.power.charge + v * (G.power.rate || 1));
  if (was < 1 && G.power.charge >= 1) { sfx('whistle'); hudCache.powerPop = true; }
}

// blast at (x,y): terrain, bugs, items, hive. Returns cleared cells.
function explode(x, y, R, depth, originSi, hit = {}) {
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
      } else if (!o.sp.shell) {
        const a = Math.atan2(o.y - y, o.x - x), f = (1 - d / (R + o.r)) * 550 + 220;
        if (o.held && G.drag) { G.drag = null; o.held = false; }
        o.launch(Math.cos(a) * f, Math.sin(a) * f - 160); o.emote('dizzy', 1.3);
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
  const hv = G.hive;
  if (hv && !hv.dead && !hit.hive && Math.hypot(hv.x - x, hv.y - y) < R + hv.r) { hit.hive = true; hiveHit(depth, originSi); }
  return cleared;
}

function hiveHit(depth, originSi) {
  const hv = G.hive;
  hv.hp--; hv.hit = 1;
  G.fx.sparks(hv.x, hv.y, '#ffb52e', 24, 220); G.fx.clods(hv.x, hv.y, ['#7a6248', '#5a4632', '#b59a7a'], 12, 300);
  sfx('hiveHit');
  if (!G.demo) { G.supply++; G.fx.text(hv.x, hv.y - hv.r - 30, '+1 BUG', '#ffe066', 16); addScore(500); }
  if (hv.hp <= 0) {
    hv.dead = true;
    G.terrain.unstampHive(hv.x, hv.y, hv.r);
    const cleared = explode(hv.x, hv.y, hv.r * 3.2, depth + 1, originSi, { hive: true });
    addScore(5000 + cleared * 2);
    G.fx.burst(hv.x, hv.y, hv.r * 4, '#ffb52e'); G.fx.confetti(hv.x, hv.y, 70, 1.4);
    G.fx.sparks(hv.x, hv.y, '#ffe066', 60, 500); G.fx.ring(hv.x, hv.y, hv.r * 3.2, '#ffb52e', 0.7);
    G.fx.text(W() / 2, H() * 0.36, 'HIVE BROKEN!', '#ffd23f', 34, 1.6, 'milestone');
    if (!G.demo) { juice(hv.x, hv.y, hv.r * 4, '#ffb52e', 3, 1.4); G.slowT = 0.6; }
    sfx('hiveBreak');
  }
}

function bust(b, depth = 0, originSi = b.si) {
  if (b.dead) return;
  b.dead = true; b.primed = false;
  if (G.drag && G.drag.bug === b) G.drag = null;
  const T = G.terrain, shape = blastShape(b), R = blastR(b);
  const hit = {};
  let cleared = 0;
  for (const c of shape) cleared += explode(c.x, c.y, c.R, depth, originSi, hit);
  const bx = shape[0].x, by = shape[0].y;
  const col = b.col;
  const cm = G.demo ? 1 : bumpCombo();
  if (b.mix && b.mix.length) for (const si of b.mix) { G.fx.sparks(bx, by, SPECIES[si].c, 22, R * 2.6); G.fx.ring(bx, by, R * 0.8, SPECIES[si].c, 0.5); }
  const mult = (1 + depth * 0.5) * (depth > 0 && b.si === originSi ? 2 : 1) * cm;
  const pts = Math.round((50 + b.mass * 4 + cleared * 2) * mult * (b.mix && b.mix.length ? (b.mix.length > 1 ? 2 : 1.5) : 1));
  addScore(pts);
  if (b.mass >= 75) G.stats.giant++;
  chargePower(0.1 + depth * 0.05);
  if (G.vs) vsOnBust(b, depth, cm);
  const fx = G.fx;
  for (const c of shape) fx.burst(c.x, c.y, c.R * 1.1, col);
  const cuB = CUSTOM[b.si];
  if (cuB && cuB.bust) fx.sprite(cuB.bust, bx, by, R * 1.5);
  fx.shards(bx, by, col, 26 + ((b.mass / 3) | 0), 240 + R * 2);
  fx.shards(bx, by, '#ffffff', 8, 200 + R * 2);
  if (isUnlocked('gold') && !G.demo) fx.shards(bx, by, '#ffd23f', 18, 260 + R * 2);
  fx.leaves(bx, by, [...T.theme.leaves, ...T.theme.accent], Math.min(70, 12 + ((cleared / 12) | 0)), 180 + R * 2.2);
  fx.clods(bx, by, [T.theme.soil[0], shade(T.theme.soil[0], 0.15), T.theme.pebble], Math.min(30, 6 + ((cleared / 30) | 0)), 200 + R * 2);
  fx.sparks(bx, by, col, 26, R * 3);
  for (const c of shape) fx.ring(c.x, c.y, c.R, col, 0.5);
  fx.ring(bx, by, R * 0.7, '#ffffff', 0.3);
  fx.text(bx, by - 10, '+' + pts, depth || cm > 1 ? '#ffe066' : '#ffffff', 16 + Math.min(18, depth * 3 + b.mass / 10 + (cm - 1) * 4));
  if (!G.demo) juice(bx, by, R, col, depth);
  sfx('pop', depth, b.mass / 45);
  if (depth > 0) {
    G.chainBest = Math.max(G.chainBest, depth + 1);
    fx.text(W() / 2, H() * 0.42, `CHAIN ×${depth + 1}!`, col, 30 + depth * 3, 1.2, 'chain');
    sfx('chain', depth);
  }
  // species specials
  if (b.sp.id === 'queen') {
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i - 1) * 0.7, ant = new Bug(bx, by, 1, 9);
      ant.launch(Math.cos(a) * 320, Math.sin(a) * 320);
      G.bugs.push(ant);
    }
    fx.text(bx, by - 34, '+3 ANTS', SPECIES[1].c, 15);
  } else if (b.sp.id === 'moth') {
    const DR = R * 1.4;
    let n = 0;
    for (const o of G.bugs) {
      if (o.dead || o.ripe || o.primed || o === b) continue;
      if (Math.hypot(o.x - bx, o.y - by) < DR) { o.mass = Math.min(o.sp.max, Math.max(o.mass, o.ripeAt(G))); o.flash = 1; n++; }
    }
    for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, rr = Math.random() * DR; fx.mote(bx + Math.cos(a) * rr, by + Math.sin(a) * rr, '#c8d4ff'); }
    fx.ring(bx, by, DR, '#c8d4ff', 0.9);
    if (n) fx.text(bx, by - 34, `${n} GLOWING!`, '#c8d4ff', 15);
  }
}

function podExplode(it, depth, originSi) {
  if (it.dead) return;
  it.dead = true;
  G.stats.pods++;
  const T = G.terrain, R = POD_BLAST * (G.cfg.blastMul || 1);
  const cleared = explode(it.x, it.y, R, depth, originSi);
  const cm = G.demo ? 1 : bumpCombo();
  const pts = Math.round((150 + cleared * 2) * cm);
  addScore(pts);
  chargePower(0.06);
  if (G.vs) vsAddAtk(0.3);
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
  if (small.mix && small.mix.length) big.addMix(small.mix);
  big.emote('happy', 1.1);
  small.dead = true;
  if (G.drag && G.drag.bug === small) G.drag = null;
  big.squash = 1; big.flash = 1;
  if (big.ripe) big.ripeT = Math.max(0, big.ripeT - 2.5);
  const col = SPECIES[big.si].c;
  G.fx.ring(big.x, big.y, big.r * 2.2, col, 0.35);
  G.fx.sparks(big.x, big.y, col, 12, 100);
  G.fx.text(big.x, big.y - big.r - 10, 'GULP!', col, 14, 0.8);
  addScore(25); G.stats.merges++;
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
  if (pred.addMix([prey.si, ...(prey.mix || [])])) {
    const sup = pred.mix.length > 1;
    G.fx.text(pred.x, pred.y - pred.r - 26, sup ? 'SUPER HYBRID!' : 'HYBRID!', pred.mixCol, sup ? 17 : 15, 1.1);
    G.fx.sparks(pred.x, pred.y, SPECIES[prey.si].c, 14, 140); G.fx.ring(pred.x, pred.y, pred.r * 2.6, pred.mixCol, 0.45);
    if (!G.demo) hint('hybrid', 'Hybrid bug!', 'Bugs that eat other colors blend them, and bust bigger');
  } else G.fx.text(pred.x, pred.y - pred.r - 10, 'CHOMP!', '#ffffff', 15, 0.8);
  pred.emote('happy', 1.2);
  addScore(15); G.stats.devour++;
  sfx('chomp');
  hint('eat', 'Big bugs eat smaller ones!', 'Spiders hunt anything their size');
}

// faces react: prey near a hunter gets scared, the hunter gets that look, starving bugs sweat
let moodClock = 0;
function moodScan(dt) {
  if ((moodClock -= dt) > 0) return;
  moodClock = 0.25;
  const B = G.bugs;
  for (const b of B) {
    if (b.dead || b.primed || b.state === 'air') continue;
    if (b.webT > 0) { b.emote('angry', 0.4); continue; }
    for (const o of B) {
      if (o === b || o.dead || o.primed || o.si === b.si || !canEat(o, b)) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < (o.r + b.r) * 2.4) { b.emote('scared', 0.6); o.emote('angry', 0.6); break; }
    }
    if (!b.ripe && (b.starve || 0) > 4) b.emote('hungry', 0.6);
  }
}

// can a eat b (different species)?
function canEat(a, b) {
  if (b.sp.shell) return false;
  if (a.sp.sting) return a.mass >= b.mass * 0.87;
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
  if (G.power) G.power.armed = false;
  G.leftover = G.supply;
  G.bonus = G.supply * 300;
  addScore(G.bonus);
  G.objMet = objDone(G, G.objective);
  G.saveMet = G.leftover >= saveNeed(G.cfg);
  G.starsWon = 1 + (G.saveMet ? 1 : 0) + (G.objMet ? 1 : 0);
  G.bugs.filter(b => !b.dead).forEach((b, i) => {
    b.primed = true; b.held = false;
    G.pending.push({ bug: b, t: 0.35 + i * 0.16, depth: 0, originSi: b.si });
  });
  // leftover pods go off as fireworks, leftover nectar sparkles away
  let k = G.bugs.length;
  for (const it of G.items) {
    if (it.dead || it.armed) continue;
    if (it.type === 'pod') { it.armed = true; G.pending.push({ item: it, t: 0.45 + (k++) * 0.16, depth: 0, originSi: -1 }); }
    else { it.dead = true; G.fx.sparks(it.x, it.y, NECTAR_COLOR, 18, 120); }
  }
  sfx('clear');
  G.slowT = 0.9; G.flash.a = 0.55 * fxScale(); G.flash.c = '#ffffff';
  G.fx.confetti(W() * 0.2, H() * 0.55, 50); G.fx.confetti(W() * 0.8, H() * 0.55, 50);
  showBanner('Cleared!', `${G.cfg.theme.name} is sparkling`);
  Music.setIntensity(0);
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

  if (G.introT < 1) { G.introT = Math.min(1, G.introT + dt * 1.6); T.alpha = G.introT; }
  if (G.hive) G.hive.update(dt);
  for (const bm of G.bombs) {
    bm.vy += GRAV * 1.4 * dt; bm.y += bm.vy * dt;
    if (bm.y >= bm.ty) {
      bm.dead = true;
      const cleared = explode(bm.x, bm.ty, 86, 0, -1);
      const cm = bumpCombo(), pts = Math.round((100 + cleared * 2) * cm);
      addScore(pts);
      G.fx.burst(bm.x, bm.ty, 100, '#ff7a3d'); G.fx.sparks(bm.x, bm.ty, '#ffb03a', 40, 300);
      G.fx.clods(bm.x, bm.ty, [T.theme.soil[0], T.theme.pebble], 20, 360); G.fx.ring(bm.x, bm.ty, 86, '#ff7a3d', 0.5);
      G.fx.text(bm.x, bm.ty - 12, '+' + pts, '#ffb03a', 18);
      juice(bm.x, bm.ty, 86, '#ff7a3d', 1); sfx('boom');
    } else G.fx.trail(bm.x, bm.y, '#ff7a3d', 6);
  }
  G.bombs = G.bombs.filter(b => !b.dead);

  if (live && G.introT >= 1 && !(G.vs && (G.vs.cd > 0 || G.vs.over))) {
    if (!G.dangler && G.supply > 0) { G.danglerCD -= dt; if (G.danglerCD <= 0) newDangler(); }
    const d = G.dangler;
    if (d) {
      d.phase += dt * 1.1;
      d.x = clamp(d.baseX + Math.sin(d.phase) * W() * 0.28, 20, W() - 20);
      d.bug.t += dt; for (const e of d.extras || []) e.t += dt;
      if (aliveCount() < G.cfg.maxAlive) d.t += dt;
      if (d.t >= G.cfg.dropTime) dropBug(d.x);
    }
  }

  for (const b of G.bugs) if (!b.dead) b.update(dt, G);
  interact();
  moodScan(dt);

  for (const b of G.bugs) {
    if (b.ripe && !b.dead && Math.random() < dt * 6) {
      const a = Math.random() * TAU;
      G.fx.sparks(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, b.col, 1, 30);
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
        addScore(40); sfx('sip'); G.stats.nectarFed++; b.emote('happy', 1.2);
        break;
      }
    }
  }
  G.items = G.items.filter(it => !it.dead);
  // trails, ripe beacons, ambient motes
  for (const b of G.bugs) {
    if (b.dead) continue;
    if (b.state === 'air' && b.vx * b.vx + b.vy * b.vy > 250 * 250) {
      const rp = b.rearPos(), rb = isUnlocked('rainbow') && !G.demo;
      G.fx.trail(rp.x, rp.y, rb ? `hsl(${(G.time * 600) % 360},100%,60%)` : SPECIES[b.si].c, rp.r * 0.7);
    }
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
    if (T.progress() > 0.7 || (G.supply === 0 && G.bugs.length === 0) || G.time > 90) startDemo();
  } else if (G.state === 'play' && G.vs) {
    vsUpdate(dt);
    updateHud();
  } else if (G.state === 'vsover') {
    if (G.vs) updateRocks(dt);
  } else if (G.state === 'play') {
    const prog = T.progress();
    const mt = [0.25, 0.5, 0.75], ml = ['NICE!', 'HALFWAY!', 'ALMOST THERE!'];
    if (G.milestone < 3 && prog / G.cfg.goal >= mt[G.milestone]) {
      G.fx.text(W() / 2, H() * 0.3, ml[G.milestone], '#ffffff', 28, 1.4, 'milestone');
      G.fx.confetti(W() / 2, G.hudBottom + 10, 26, 0.6);
      sfx('milestone'); G.milestone++;
    }
    if (prog >= G.cfg.goal && (!G.hive || G.hive.dead)) levelClear();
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
  ctx.globalAlpha = T.alpha;
  for (const it of G.items) it.draw(ctx);
  if (G.hive && !G.hive.dead) G.hive.draw(ctx);
  ctx.globalAlpha = 1;
  if (G.state === 'play') drawChainLinks();
  const list = G.bugs.slice().sort((a, b) => a.mass - b.mass);
  for (const b of list) b.draw(ctx, G);
  if (G.vs) vsDrawWorld(ctx);
  drawDangler();
  for (const bm of G.bombs) {
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(bm.x, bm.y, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.arc(bm.x + 3, bm.y - 7, 3 + Math.random() * 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,61,0.5)'; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.arc(bm.x, bm.ty, 86, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  G.fx.draw(ctx);
  if (G.state === 'play') { drawBlastPreview(); drawDropAim(); drawPowerAim(); }
  drawAim();
  // screen-space overlays
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!G.demo) drawQueue();
  if (G.vs) vsDrawScreen(ctx);
  if (vignette) ctx.drawImage(vignette, 0, 0, CW, CH);
  if (G.state === 'play' && G.supply <= 2 && !G.demo && !G.vs) {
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
  const a1 = 0.35 + Math.sin(G.time * 6) * 0.15;
  const reaches = (shape, x, y, r) => shape.some(c => Math.hypot(x - c.x, y - c.y) < c.R + r);
  for (const a of ripe) {
    const sa = blastShape(a), ra = sa[0];
    for (const b of ripe) {
      if (b === a) continue;
      const rb = b.rearPos();
      if (!reaches(sa, rb.x, rb.y, b.r * 0.5) && !reaches(sa, b.x, b.y, b.r * 0.5)) continue;
      ctx.strokeStyle = rgba(SPECIES[a.si].c, a1);
      ctx.beginPath(); ctx.moveTo(ra.x, ra.y); ctx.lineTo(rb.x, rb.y); ctx.stroke();
    }
    for (const it of G.items) {
      if (it.type !== 'pod' || it.dead || !reaches(sa, it.x, it.y, it.r)) continue;
      ctx.strokeStyle = rgba(POD_COLOR, a1);
      ctx.beginPath(); ctx.moveTo(ra.x, ra.y); ctx.lineTo(it.x, it.y); ctx.stroke();
    }
    if (G.hive && !G.hive.dead && reaches(sa, G.hive.x, G.hive.y, G.hive.r)) {
      ctx.strokeStyle = `rgba(255,181,46,${a1})`;
      ctx.beginPath(); ctx.moveTo(ra.x, ra.y); ctx.lineTo(G.hive.x, G.hive.y); ctx.stroke();
    }
  }
  ctx.restore();
}

// predict everything a bust would set off
let predMark = null;
function predictChain(b) {
  const nodes = [], seenB = new Set([b]), seenI = new Set();
  const q = [{ shape: blastShape(b), c: SPECIES[b.si].c, from: null, bug: b }];
  let hiveHits = 0, ripens = [];
  const hitBy = (shape, x, y, r) => shape.some(c => Math.hypot(x - c.x, y - c.y) < c.R + r);
  while (q.length) {
    const n = q.shift(); nodes.push(n);
    if (G.hive && !G.hive.dead && hitBy(n.shape, G.hive.x, G.hive.y, G.hive.r)) hiveHits++;
    for (const o of G.bugs) {
      if (seenB.has(o) || o.dead || !o.ripe || o.primed) continue;
      const rp = o.rearPos();
      if (n.shape.some(c => Math.min(Math.hypot(o.x - c.x, o.y - c.y), Math.hypot(rp.x - c.x, rp.y - c.y)) < c.R + o.r * 0.5)) {
        seenB.add(o); q.push({ shape: blastShape(o), c: SPECIES[o.si].c, from: n, bug: o });
      }
    }
    for (const it of G.items) {
      if (seenI.has(it) || it.dead || it.type !== 'pod') continue;
      if (hitBy(n.shape, it.x, it.y, it.r)) { seenI.add(it); q.push({ shape: [{ x: it.x, y: it.y, R: POD_BLAST * (G.cfg.blastMul || 1) }], c: POD_COLOR, from: n }); }
    }
    if (n.bug && n.bug.sp.id === 'moth') {
      const c0 = n.shape[0], DR = c0.R * 1.4 / 1;
      for (const o of G.bugs) if (!o.ripe && !o.dead && o !== n.bug && Math.hypot(o.x - c0.x, o.y - c0.y) < blastR(n.bug) * 1.4) ripens.push(o);
    }
  }
  const T = G.terrain;
  if (!predMark || predMark.length !== T.cells.length) predMark = new Uint8Array(T.cells.length);
  const touched = []; let cells = 0;
  for (const n of nodes) for (const c of n.shape) {
    const x0 = Math.max(0, Math.floor((c.x - c.R) / CELL)), x1 = Math.min(T.gw - 1, Math.floor((c.x + c.R) / CELL));
    const y0 = Math.max(0, Math.floor((c.y - c.R) / CELL)), y1 = Math.min(T.gh - 1, Math.floor((c.y + c.R) / CELL));
    const r2 = c.R * c.R;
    for (let cy = y0; cy <= y1; cy++) {
      const dy = (cy + 0.5) * CELL - c.y;
      for (let cx = x0; cx <= x1; cx++) {
        const dx = (cx + 0.5) * CELL - c.x, i = cy * T.gw + cx, t = T.cells[i];
        if (dx * dx + dy * dy > r2 || predMark[i] || !t || t > 3) continue;
        predMark[i] = 1; touched.push(i); cells++;
      }
    }
  }
  for (const i of touched) predMark[i] = 0;
  return { nodes, pct: (cells / T.total) * 100, hiveHits: Math.min(hiveHits, 99), ripens };
}

function drawBlastPreview() {
  const d = G.drag; if (!d || !d.bug || d.moved || !d.bug.ripe) return;
  const pr = predictChain(d.bug);
  ctx.save();
  for (const n of pr.nodes) {
    for (const c of n.shape) {
      ctx.fillStyle = rgba(n.c, 0.1); ctx.beginPath(); ctx.arc(c.x, c.y, c.R, 0, TAU); ctx.fill();
      ctx.setLineDash([7, 6]); ctx.lineDashOffset = -G.time * 40;
      ctx.strokeStyle = rgba(n.c, 0.85); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.R, 0, TAU); ctx.stroke();
    }
    if (n.from) {
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(n.from.shape[0].x, n.from.shape[0].y); ctx.lineTo(n.shape[0].x, n.shape[0].y); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
  for (const o of G.bugs) {
    if (o === d.bug || o.dead || o.ripe) continue;
    outer: for (const n of pr.nodes) for (const c of n.shape) {
      const dist = Math.hypot(o.x - c.x, o.y - c.y);
      if (dist < c.R + o.r * 0.5) {
        const a = Math.atan2(o.y - c.y, o.x - c.x), ex = o.x + Math.cos(a) * 22, ey = o.y + Math.sin(a) * 22;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ex, ey);
        ctx.lineTo(ex - Math.cos(a - 0.5) * 7, ey - Math.sin(a - 0.5) * 7); ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(a + 0.5) * 7, ey - Math.sin(a + 0.5) * 7); ctx.stroke();
        break outer;
      }
    }
  }
  for (const o of pr.ripens) {
    ctx.strokeStyle = 'rgba(200,212,255,0.9)'; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  const n0 = pr.nodes[0].shape[0];
  let label = `+${pr.pct.toFixed(1)}%` + (pr.nodes.length > 1 ? `  ×${pr.nodes.length}` : '');
  if (pr.hiveHits) label += '  ⬢';
  ctx.font = '900 16px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ly = Math.max(G.hudBottom + 20, n0.y - n0.R - 14);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,5,20,0.8)'; ctx.strokeText(label, n0.x, ly);
  ctx.fillStyle = '#fff'; ctx.fillText(label, n0.x, ly);
  ctx.restore();
}

function drawPowerAim() {
  const pw = G.power; if (!pw || !pw.armed) return;
  const P = POWERS[pw.id];
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W(), H());
  if (P.target === 'bug') {
    for (const b of G.bugs) {
      if (b.dead || b.ripe) continue;
      ctx.strokeStyle = rgba(P.color, 0.6 + Math.sin(G.time * 8) * 0.3); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 10, 0, TAU); ctx.stroke();
    }
  }
  const d = G.drag;
  if (d && !d.bug && P.target === 'any') {
    ctx.strokeStyle = P.color; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -G.time * 40;
    ctx.beginPath(); ctx.arc(d.x, d.y, pw.id === 'bomb' ? 86 : 14, 0, TAU); ctx.stroke();
  }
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
    const b = G.queue[i], link = b.link || [];
    ctx.globalAlpha = 1 - i * 0.25;
    link.forEach((e, k) => {
      e.x = x0 + 40 + i * 26 + 4 + k * 3; e.y = y0 + 9 - k * 4; e.angle = -Math.PI / 2; e.displayR = 5.5; e.displayFill = 0.5; e.t += 0.016;
      e.draw(ctx, G);
    });
    b.x = x0 + 40 + i * 26 - (link.length ? 3 : 0); b.y = y0 + 15 + (link.length ? 2 : 0); b.angle = -Math.PI / 2; b.displayR = link.length ? 6.5 : 7.5; b.displayFill = 0.5; b.t += 0.016;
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
  (d.extras || []).forEach((e, i) => {
    const side = i % 2 ? -1 : 1, off = (b.r + e.r) * 1.08 * (1 + (i >> 1));
    e.x = b.x + side * off; e.y = b.y + 3 + Math.sin(G.time * 3 + i) * 2; e.angle = b.angle;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - b.r * 1.1); ctx.lineTo(e.x, e.y - e.r * 0.9); ctx.stroke();
  });
  for (const e of d.extras || []) e.draw(ctx, G);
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
  if (G.vs && G.vs.cam && G.vs.cam.t > 0.25) endCutIn(); // tap skips the cut-in
  if (G.state !== 'play' || G.drag) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
  const p = toWorld(e);
  if (G.power && G.power.armed) { G.drag = { id: e.pointerId, power: true, bug: null, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false }; return; }
  const b = pickBug(p.x, p.y);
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
  if (d.power) { if (!cancel) usePower(d.x, d.y); return; }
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
function usePower(x, y) {
  const pw = G.power; if (!pw || !pw.armed) return;
  const T = G.terrain;
  if (pw.id === 'spark') {
    let best = null, bd = 60;
    for (const b of G.bugs) { if (b.dead || b.ripe) continue; const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } }
    if (!best) { G.fx.text(x, y - 10, 'Tap a bug', '#fff27a', 14, 0.8); return; }
    best.mass = Math.min(best.sp.max, Math.max(best.mass, best.ripeAt(G) + 2)); best.flash = 1;
    G.fx.lightning = { x: best.x, y: best.y, t: 0.25 };
    G.fx.burst(best.x, best.y, 60, '#fff27a'); G.fx.sparks(best.x, best.y, '#fff27a', 30, 220);
    juice(best.x, best.y, 50, '#fff27a', 0); sfx('zap');
  } else if (pw.id === 'bomb') {
    G.bombs.push({ x, y: danglerY() - 20, vy: 200, ty: y });
    sfx('whistle');
  } else if (pw.id === 'lure') {
    const it = new Item('nectar', x, y); G.items.push(it); G.stats.nectarTotal++;
    G.fx.sparks(x, y, NECTAR_COLOR, 20, 120); G.fx.ring(x, y, 40, NECTAR_COLOR, 0.4); sfx('sip');
  }
  pw.charge = 0; pw.armed = false;
}
function togglePower() {
  const pw = G.power; if (!pw || G.state !== 'play') return;
  if (G.vs) { vsAbility(); return; }
  if (pw.charge < 1) { UI.power.classList.remove('nope'); void UI.power.offsetWidth; UI.power.classList.add('nope'); return; }
  pw.armed = !pw.armed;
  if (pw.armed) showBanner(POWERS[pw.id].name, POWERS[pw.id].tip, 1600, true);
  sfx('arm');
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
  if (G.vs) vsHud(); else setText(UI.lvl, 'lvl', G.daily ? '★' : String(G.level));
  // rolling score
  G.shownScore += Math.ceil((G.score - G.shownScore) * 0.18);
  if (G.score - G.shownScore < 3) G.shownScore = G.score;
  setText(UI.score, 'score', G.shownScore.toLocaleString());
  if (!G.vs) {
  setText(UI.supply, 'sup', String(G.supply));
  setText(UI.ptext, 'pt', `${Math.floor(prog * 100)}% / ${Math.round(goal * 100)}%` + (G.hive && !G.hive.dead ? ' ⬢' : ''));
  const w = Math.min(100, (prog / goal) * 100).toFixed(1) + '%';
  if (hudCache.w !== w) { hudCache.w = w; UI.fill.style.width = w; }
  }
  const showCombo = G.combo >= 2 && G.comboT > 0 && G.state === 'play';
  if (hudCache.showCombo !== showCombo) { hudCache.showCombo = showCombo; UI.combo.classList.toggle('show', showCombo); }
  if (showCombo) {
    setText(UI.comboText, 'ct', `COMBO ×${(1 + Math.min(3, (G.combo - 1) * 0.25)).toFixed(2).replace(/0$/, '')}`);
    UI.comboBar.style.width = (G.comboT / 3.2 * 100).toFixed(1) + '%';
    if (hudCache.comboPop) { hudCache.comboPop = false; UI.combo.classList.remove('pop'); void UI.combo.offsetWidth; UI.combo.classList.add('pop'); }
  }
  if (hudCache.lastScore !== undefined && G.score - hudCache.lastScore >= 200) { UI.score.classList.remove('bump'); void UI.score.offsetWidth; UI.score.classList.add('bump'); }
  hudCache.lastScore = G.score;
  const low = G.supply <= 2 && G.state === 'play' && !G.vs;
  if (hudCache.low !== low) { hudCache.low = low; UI.supply.parentElement.classList.toggle('low', low); }
  // star goal chip
  if (G.objective) {
    const o = G.objective, done = objDone(G, o), failed = OBJECTIVES[o.id].failable && !done;
    setText(UI.objText, 'obj', objText(o));
    const st = failed ? 'fail' : (OBJECTIVES[o.id].failable ? '' : done ? 'done' : '');
    if (hudCache.objSt !== st) { hudCache.objSt = st; UI.obj.className = 'obj ' + st; }
  }
  // power button
  const pw = G.power;
  const showP = !!pw && (G.state === 'play' || G.state === 'paused');
  if (hudCache.showP !== showP) { hudCache.showP = showP; UI.power.style.display = showP ? '' : 'none'; }
  if (showP) {
    const PD = POWERS[pw.id] || VS_ABIL[pw.id];
    setText(UI.powerIcon, 'picon', PD.icon);
    UI.power.style.setProperty('--p', (pw.charge * 100).toFixed(1) + '%');
    UI.power.style.setProperty('--pc', PD.color);
    UI.power.classList.toggle('ready', pw.charge >= 1);
    UI.power.classList.toggle('armed', pw.armed);
  }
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
  if (G.demo || G.vs || save.hints[key]) return;
  save.hints[key] = 1; persist();
  showBanner(title, sub, 2800, true);
}

function show(el) { el.classList.add('show'); }
function hide(el) { el.classList.remove('show'); }
function hideAll() { for (const el of [UI.menu, UI.how, UI.pause, UI.result, UI.levels, $('skins'), $('vs'), $('vsResult')]) hide(el); }

function refreshMenu() {
  UI.btnPlay.textContent = save.level > 1 ? `Continue · Level ${save.level}` : 'Play';
  const ts = totalStars();
  UI.menuBest.textContent = (save.best > 0 ? `Best ${save.best.toLocaleString()}` : '') + (ts ? `  ·  ★ ${ts}` : '');
  refreshSettings();
}
function refreshSettings() {
  for (const el of document.querySelectorAll('.setSound')) el.textContent = Sfx.muted ? 'Sound: Off' : 'Sound: On';
  for (const el of document.querySelectorAll('.setMusic')) el.textContent = Music.on ? 'Music: On' : 'Music: Off';
  for (const el of document.querySelectorAll('.setFx')) el.textContent = save.settings.fx === 'lite' ? 'Effects: Lite' : 'Effects: Full';
}

function goMenu() {
  if (G.vs) vsLeave();
  hideAll();
  UI.hud.classList.add('hidden');
  refreshMenu(); show(UI.menu);
  startDemo();
}
function openLevels() {
  hideAll(); selWorld = worldOf(save.level); renderLevelSelect(); show(UI.levels);
}

function beginRun(level, daily = false) {
  Sfx.unlock(); Music.start();
  hideAll();
  UI.hud.classList.remove('hidden');
  G.score = 0;
  requestAnimationFrame(() => startLevel(level, false, daily));
}

function showResult(win) {
  G.resultShown = true;
  const goal = G.cfg.goal, prog = G.terrain.progress();
  UI.resUnlocks.innerHTML = '';
  const row = (ok, label) => `<div class="crit ${ok ? 'ok' : ''}"><span>${ok ? '★' : '☆'}</span>${label}</div>`;
  if (win) {
    const stars = G.starsWon;
    UI.resTitle.textContent = G.daily ? 'Daily Garden Cleared!' : G.cfg.hive ? 'Hive Destroyed!' : 'Garden Cleared!';
    UI.resStars.innerHTML = [1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('');
    UI.resStats.innerHTML =
      row(true, 'Cleared the garden') +
      row(G.saveMet, `Saved ${saveNeed(G.cfg)}+ bugs <em>(${G.leftover})</em>`) +
      row(G.objMet, objText(G.objective)) +
      `<div><span>Level score</span><b>${(G.levelScore - G.bonus).toLocaleString()}</b></div>` +
      `<div><span>Unused bugs ×${G.leftover}</span><b>+${G.bonus.toLocaleString()}</b></div>` +
      `<div><span>Best chain · combo</span><b>${G.chainBest > 1 ? '×' + G.chainBest : '—'} · ${G.comboBest > 1 ? G.comboBest : '—'}</b></div>` +
      `<div class="total"><span>Total</span><b>${G.score.toLocaleString()}</b></div>`;
    if (G.daily) {
      const today = todayKey();
      if (save.daily.date !== today) save.daily = { date: today, best: 0 };
      const isBest = G.score > save.daily.best;
      save.daily.best = Math.max(save.daily.best, G.score);
      UI.resStats.innerHTML += `<div><span>Daily best</span><b>${save.daily.best.toLocaleString()}${isBest ? ' NEW!' : ''}</b></div>`;
      UI.btnNext.textContent = 'Play Again';
      UI.btnNext.onclick = () => beginRun(dailyLevelNumber(), true);
    } else {
      const before = totalStars();
      save.stars[G.level] = Math.max(save.stars[G.level] || 0, stars);
      save.level = Math.max(save.level, G.level + 1);
      const after = totalStars();
      const fresh = UNLOCKS.filter(u => before < u.stars && after >= u.stars && !save.seen[u.id]);
      const newSp = SPECIES_FROM.map((f, i) => i).filter(i => SPECIES_FROM[i] === G.level + 1);
      const items = fresh.map(u => { save.seen[u.id] = 1; return `<div class="unlock"><b>${u.kind} unlocked: ${u.name}</b><span>${u.desc}</span></div>`; });
      for (const i of newSp) items.push(`<div class="unlock bug" style="--c:${SPECIES[i].c}"><b>New bug ahead: ${SPECIES[i].name}</b><span>${SPECIES[i].blurb}</span></div>`);
      if (isHive(G.level) && G.level / WORLD_SIZE < WORLD_COUNT) items.push(`<div class="unlock"><b>World ${worldOf(G.level) + 1} opened: ${themeFor(G.level + 1).name}</b><span>A new biome to clear.</span></div>`);
      if (items.length) { UI.resUnlocks.innerHTML = items.join(''); setTimeout(() => sfx('unlockJingle'), 700); }
      if (fresh.some(u => u.kind === 'Power') && !save.power) save.power = fresh.find(u => u.kind === 'Power').id;
      UI.btnNext.textContent = `Next · Level ${G.level + 1}`;
      UI.btnNext.onclick = () => { hide(UI.result); startLevel(G.level + 1); };
    }
  } else {
    UI.resTitle.textContent = 'Out of Bugs!';
    UI.resStars.innerHTML = '';
    UI.resStats.innerHTML =
      `<div><span>Cleared</span><b>${Math.floor(prog * 100)}%</b></div>` +
      `<div><span>Needed</span><b>${Math.round(goal * 100)}%${G.hive && !G.hive.dead ? ' + hive' : ''}</b></div>` +
      `<div class="tip">Tip: hold a glowing bug to preview its blast, and line up chains before you bust.</div>`;
    UI.btnNext.textContent = 'Retry';
    UI.btnNext.onclick = () => { hide(UI.result); G.score = G.runStart; startLevel(G.level, false, G.daily); };
  }
  save.best = Math.max(save.best, G.score);
  persist();
  show(UI.result);
}

function pauseGame() {
  if (G.state !== 'play') return;
  UI.btnRestart.style.display = G.vs && G.vs.link ? 'none' : '';
  UI.btnQuit.textContent = G.vs ? (G.vs.link ? 'Forfeit & Leave' : 'Quit Match') : 'Main Menu';
  if (G.vs && G.vs.link) { // the other player is still playing
    refreshSettings();
    UI.pauseObj.innerHTML = '<div class="crit">Online match: the game keeps running.</div>';
    show(UI.pause); return;
  }
  G.state = 'paused';
  if (G.drag && G.drag.bug) G.drag.bug.held = false;
  G.drag = null;
  if (G.power) G.power.armed = false;
  refreshSettings();
  const o = G.objective;
  if (G.vs) { UI.pauseObj.innerHTML = ''; show(UI.pause); return; }
  UI.pauseObj.innerHTML = o ? `<div class="crit">☆ Clear ${Math.round(G.cfg.goal * 100)}%${G.cfg.hive ? ' and break the hive' : ''}</div>` +
    `<div class="crit">☆ Finish with ${saveNeed(G.cfg)}+ bugs left</div>` +
    `<div class="crit ${objDone(G, o) && !OBJECTIVES[o.id].failable ? 'ok' : ''}">${objDone(G, o) && !OBJECTIVES[o.id].failable ? '★' : '☆'} ${objText(o)}</div>` : '';
  show(UI.pause);
}

UI.btnPlay.onclick = () => beginRun(save.level);
UI.btnLevels.onclick = () => { Sfx.unlock(); Music.start(); openLevels(); };
$('lsBack').onclick = () => { hideAll(); show(UI.menu); };
$('btnSkins').onclick = () => { renderSkins(); hideAll(); show($('skins')); };
$('skinsBack').onclick = () => { hideAll(); renderLevelSelect(); show(UI.levels); };
$('lsPrev').onclick = () => { selWorld--; renderLevelSelect(); };
$('lsNext').onclick = () => { selWorld++; renderLevelSelect(); };
$('btnDaily').onclick = () => { if (isUnlocked('daily')) beginRun(dailyLevelNumber(), true); };
UI.btnHow.onclick = () => { renderDex(); hideAll(); show(UI.how); };
UI.btnHowBack.onclick = () => { hideAll(); show(UI.menu); };
UI.btnPause.onclick = pauseGame;
UI.power.onclick = togglePower;
UI.btnResume.onclick = () => { hide(UI.pause); if (G.state === 'paused') G.state = 'play'; };
UI.btnRestart.onclick = () => { hide(UI.pause); if (G.vs) { const v = G.vs; startMatch({ mode: v.mode, seed: (Math.random() * 1e9) | 0, role: 'solo', cpu: !!v.cpuOpts, diff: v.diff }); return; } G.score = G.runStart; startLevel(G.level, false, G.daily); };
UI.btnQuit.onclick = goMenu;
UI.btnResMenu.onclick = () => { if (G.daily) goMenu(); else { goMenu(); openLevels(); } };
for (const el of document.querySelectorAll('.setSound')) el.onclick = () => { Sfx.unlock(); Sfx.toggle(); refreshSettings(); };
for (const el of document.querySelectorAll('.setMusic')) el.onclick = () => { Sfx.unlock(); Music.start(); Music.toggle(); refreshSettings(); };
for (const el of document.querySelectorAll('.setFx')) el.onclick = () => { save.settings.fx = save.settings.fx === 'lite' ? 'full' : 'lite'; persist(); refreshSettings(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

// ---------- boot ----------
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
buildBugSprites();
loadCustomSprites();
resize();
goMenu();
let last = performance.now();
function frame(now) {
  const raw = Math.min(0.033, (now - last) / 1000); last = now;
  let dt = raw;
  if (G.hitStop > 0) { G.hitStop -= raw; dt = 0; }
  if (G.slowT > 0) { G.slowT -= raw; dt *= 0.35; }
  if (G.vs && G.vs.cam) dt *= G.vs.cam.slow; // quick pause while your rocks land on the rival
  G.punch.v *= Math.pow(0.0005, raw); G.flash.a *= Math.pow(0.002, raw);
  if (G.state !== 'paused' && G.state !== 'menu' && dt > 0) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
