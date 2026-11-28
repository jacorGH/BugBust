'use strict';
// Bugs: tunnel through the garden, their glowing rear swells as they eat,
// same species merge, bigger bugs (and spiders) eat other species.

const SPECIES = [
  { id: 'grub', name: 'Glowgrub', c: '#ffb43a', skin: '#ff8a2a', head: '#ff6a24', ripe: 1.0, max: 90, speed: 1.0, bite: 0.95, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.5,
    blurb: 'Steady digger. Chews wood once it gets big.' },
  { id: 'ant', name: 'Ember Ant', c: '#ff4a3d', skin: '#d8382a', head: '#c42a20', ripe: 0.65, max: 45, speed: 1.45, bite: 0.8, gain: 1.0, blast: 1.0, legs: 3, legLen: 1.0,
    blurb: 'Fast and tiny. Glows quickly, small pop.' },
  { id: 'beetle', name: 'Rhino Beetle', c: '#2fd3ff', skin: '#3a6cf0', head: '#2c55d8', ripe: 1.3, max: 100, speed: 0.7, bite: 1.0, gain: 1.0, blast: 1.15, legs: 3, legLen: 0.75, chewer: true,
    blurb: 'Slow tank. Chews wood, and rock when big.' },
  { id: 'firefly', name: 'Firefly', c: '#c6ff3a', skin: '#3fae3a', head: '#ff8a3a', ripe: 0.8, max: 65, speed: 1.15, bite: 0.85, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.6, flies: true,
    blurb: 'Flies over gaps. Never falls.' },
  { id: 'spider', name: 'Glow Spider', c: '#d05cff', skin: '#7a3ad8', head: '#6a2cc8', ripe: 1.0, max: 95, speed: 1.15, bite: 0.6, gain: 0.6, blast: 1.05, legs: 4, legLen: 1.5, hunter: true,
    blurb: 'Hunter! Pounces on other bugs its size.' },
  { id: 'bombard', name: 'Bombardier', c: '#ff7a1a', skin: '#2f9a52', head: '#ff6a1a', ripe: 1.1, max: 95, speed: 0.85, bite: 0.95, gain: 1.0, blast: 1.0, legs: 3, legLen: 0.8, chewer: true,
    blurb: 'Sprays a long blast out of its rear. Aim it!' },
  { id: 'queen', name: 'Queen Ant', c: '#ffc94a', skin: '#ff5fa8', head: '#f24896', ripe: 1.4, max: 115, speed: 0.6, bite: 1.0, gain: 1.0, blast: 1.05, legs: 3, legLen: 1.0,
    blurb: 'Slow and huge. Bursts into three new ants.' },
  { id: 'moth', name: 'Dust Moth', c: '#9fb4ff', skin: '#a9a2ee', head: '#958ce6', ripe: 0.9, max: 70, speed: 1.05, bite: 0.85, gain: 1.0, blast: 0.85, legs: 3, legLen: 0.55, flies: true, bigWings: true,
    blurb: 'Its dust makes nearby bugs glow instantly.' },
  { id: 'cater', name: 'Caterpillar', c: '#9dff3a', skin: '#5fc22a', head: '#6fd23a', ripe: 1.0, max: 85, speed: 1.15, bite: 1.15, gain: 0.85, blast: 1.0, legs: 3, legLen: 0.4, morph: true,
    blurb: 'Super hungry. If it waits too long it becomes a moth instead of flying away.' },
  { id: 'snail', name: 'Rock Snail', c: '#ffb84a', skin: '#c89a5a', head: '#d8b07a', ripe: 1.25, max: 110, speed: 0.45, bite: 1.0, gain: 1.0, blast: 1.35, legs: 0, legLen: 0, shell: true,
    blurb: 'Slow, but nothing can eat or knock it around. Huge blast.' },
  { id: 'scorpion', name: 'Scorpion', c: '#e05cff', skin: '#4a2a7a', head: '#3e2270', ripe: 1.1, max: 100, speed: 1.0, bite: 0.7, gain: 0.7, blast: 1.2, legs: 4, legLen: 1.1, hunter: true, sting: true,
    blurb: 'Apex hunter. Its sting takes down bugs bigger than itself.' }
];
// where each species' face sits on its head (in units of u, side view facing +x)
const FACE = {
  grub: { hx: 0.78, hy: -0.06, hr: 0.58 }, ant: { hx: 0.82, hy: -0.12, hr: 0.5 }, beetle: { hx: 0.74, hy: 0.02, hr: 0.46 },
  firefly: { hx: 0.66, hy: 0.02, hr: 0.44 }, spider: { hx: 0.42, hy: -0.04, hr: 0.5, spider: true }, bombard: { hx: 0.74, hy: 0.0, hr: 0.46 },
  queen: { hx: 0.9, hy: -0.14, hr: 0.56 }, moth: { hx: 0.66, hy: 0.0, hr: 0.44 },
  cater: { hx: 0.72, hy: -0.04, hr: 0.52 }, snail: { hx: 0.8, hy: -0.1, hr: 0.42 }, scorpion: { hx: 0.5, hy: -0.02, hr: 0.46, spider: true }
};

const GRAV = 900;
const EAT_GAIN = 0.12;   // mass gained per soft cell eaten
const START_MASS = 5;
const ABD_LEVELS = 6;    // pre-rendered rear brightness steps

// ---------- sprites (cartoon side view, facing +x) ----------
const SPR_U = 48, SPR_W = 156, SPR_H = 132, SPR_OX = 52, SPR_OY = 78; // front (head+thorax), origin = thorax
const ABD_A = 56, ABD_S = 150;                                        // rear bulb sprite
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

// ---------- color mixing: glows and tinted rears for hybrid bugs ----------
const GLOW_MIX = new Map();
function glowFor(col) {
  let gv = GLOW_MIX.get(col);
  if (gv) return gv;
  gv = document.createElement('canvas'); gv.width = gv.height = 128;
  const gc = gv.getContext('2d'), gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  gg.addColorStop(0, rgba(col, 0.9)); gg.addColorStop(0.3, rgba(col, 0.42)); gg.addColorStop(1, rgba(col, 0));
  gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
  GLOW_MIX.set(col, gv); return gv;
}
const TINT = new WeakMap();
// recolor an image toward col (keeps its shading), cached per image + color
function tinted(img, col, amt = 0.72) {
  let m = TINT.get(img); if (!m) { m = new Map(); TINT.set(img, m); }
  let cv = m.get(col);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const x = cv.getContext('2d');
  x.drawImage(img, 0, 0);
  const hue = document.createElement('canvas'); hue.width = img.width; hue.height = img.height;
  const h = hue.getContext('2d');
  h.drawImage(img, 0, 0);
  h.globalCompositeOperation = 'color'; h.fillStyle = col; h.fillRect(0, 0, hue.width, hue.height);
  h.globalCompositeOperation = 'destination-in'; h.drawImage(img, 0, 0);
  x.globalAlpha = amt; x.drawImage(hue, 0, 0);
  m.set(col, cv); return cv;
}
function mixColors(list) {
  // blend by hue (like paint: red + blue = purple, yellow + blue = green), keep it vivid
  let hx = 0, hy = 0, L = 0, S = 0;
  for (const c of list) {
    const n = parseInt(c.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= Math.PI / 3;
    hx += Math.cos(h); hy += Math.sin(h); L += l; S = Math.max(S, d ? d / (1 - Math.abs(2 * l - 1)) : 0);
  }
  const H = (Math.atan2(hy, hx) * 180 / Math.PI + 360) % 360, l = clamp(L / list.length, 0.52, 0.64), s = clamp(S, 0.75, 1);
  const k = n => (n + H / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round((l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))) * 255).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}

// ---------- expressions ----------
const MOOD_RANK = { dizzy: 6, scared: 5, excited: 4, angry: 3, happy: 2, hungry: 1 };
function drawEmote(c, b) {
  const m = b.mood, age = b.moodAge, life = b.moodT;
  if (!m || life <= 0) return;
  const R = b.displayR, x = b.x + Math.cos(b.angle) * R * 0.45, y = b.y - R * 1.45 - 6;
  const pop = age < 0.18 ? 0.4 + age / 0.18 * 0.8 : age < 0.3 ? 1.2 - (age - 0.18) / 0.12 * 0.2 : 1;
  const fade = Math.min(1, life * 4), s = Math.max(9, R * 0.55) * pop;
  c.save(); c.globalAlpha = fade; c.translate(x, y);
  const bubble = () => {
    c.fillStyle = 'rgba(255,255,255,0.95)'; c.strokeStyle = 'rgba(30,16,40,0.85)'; c.lineWidth = 1.6;
    c.beginPath(); c.ellipse(0, 0, s * 1.05, s * 0.9, 0, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-s * 0.25, s * 0.78); c.lineTo(-s * 0.55, s * 1.35); c.lineTo(s * 0.05, s * 0.84); c.fill();
  };
  if (m === 'happy') {
    bubble();
    const k = s * 0.5 * (1 + Math.sin(age * 12) * 0.08);
    c.fillStyle = '#ff4a7a'; c.beginPath(); c.moveTo(0, k * 0.85);
    c.bezierCurveTo(-k * 1.4, -k * 0.1, -k * 0.65, -k * 1.15, 0, -k * 0.35);
    c.bezierCurveTo(k * 0.65, -k * 1.15, k * 1.4, -k * 0.1, 0, k * 0.85); c.fill();
  } else if (m === 'scared') {
    c.translate(Math.sin(age * 60) * 1.2, 0); bubble();
    c.fillStyle = '#ff3b3b';
    for (const dx of [-0.28, 0.28]) { roundRectPath(c, dx * s - s * 0.11, -s * 0.6, s * 0.22, s * 0.72, s * 0.1); c.fill(); c.beginPath(); c.arc(dx * s, s * 0.38, s * 0.13, 0, TAU); c.fill(); }
  } else if (m === 'excited') {
    const star = (sx, sy, r, rot) => { c.save(); c.translate(sx, sy); c.rotate(rot); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr = i % 2 ? r * 0.32 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.restore(); };
    c.fillStyle = '#fff3a0'; c.shadowColor = b.col; c.shadowBlur = 10;
    star(0, 0, s * 0.95, age * 2); star(-s * 1.1, s * 0.55, s * 0.5, -age * 3); star(s * 1.05, s * 0.4, s * 0.42, age * 4);
  } else if (m === 'dizzy') {
    c.translate(0, s * 0.5);
    for (let i = 0; i < 3; i++) {
      const a = age * 7 + i * TAU / 3, px = Math.cos(a) * R * 0.75, py = Math.sin(a) * R * 0.22;
      c.fillStyle = Math.sin(a) > 0 ? '#ffe066' : 'rgba(255,224,102,0.55)';
      c.save(); c.translate(px, py); c.rotate(a);
      c.beginPath(); for (let k = 0; k < 10; k++) { const aa = k / 10 * TAU, rr = k % 2 ? s * 0.16 : s * 0.38; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } c.closePath(); c.fill(); c.restore();
    }
  } else if (m === 'hungry') {
    // a sweat drop beside the head
    c.translate(s * 0.9, s * 0.4 + Math.sin(age * 4) * 2);
    c.fillStyle = '#7ad0ff'; c.strokeStyle = 'rgba(20,40,70,0.8)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(0, -s * 0.7); c.bezierCurveTo(s * 0.55, 0, s * 0.45, s * 0.5, 0, s * 0.5); c.bezierCurveTo(-s * 0.45, s * 0.5, -s * 0.55, 0, 0, -s * 0.7); c.fill(); c.stroke();
  } else if (m === 'angry') {
    c.strokeStyle = '#ff2d3d'; c.lineWidth = Math.max(2, s * 0.22); c.lineCap = 'round';
    const p = 1 + Math.sin(age * 10) * 0.12;
    for (let i = 0; i < 4; i++) {
      c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.translate(s * 0.45 * p, 0);
      c.beginPath(); c.arc(s * 0.35, 0, s * 0.35, Math.PI * 0.6, Math.PI * 1.4); c.stroke(); c.restore();
    }
  }
  c.restore();
}

// Optional painted sprites: list files in sprites/sprites.json, e.g. ["grub-front.png","grub-rear.png"].
// Any part listed there replaces the drawn version for that bug (see README for the format).
const CUSTOM = {};
let SKIN_DB = null, RIG = {};
function skinOptions(si) {
  const id = SPECIES[si].id, list = (SKIN_DB && SKIN_DB.skins[id]) || [];
  return list.concat(['toon']);
}
function currentSkin(si) {
  const opts = skinOptions(si), want = save.skins && save.skins[SPECIES[si].id];
  if (want && opts.includes(want) && (want === opts[0] || want === 'toon' || isUnlocked('skins'))) return want;
  return opts[0];
}
// attach rig for a skin: sprites/rig.json, plus any tweaks saved from the Rig Tool on this device
function rigFor(set, id) {
  let ov = null;
  try { ov = JSON.parse(localStorage.getItem('gb.rig2') || 'null'); } catch (e) { /* ignore */ }
  const base = (RIG[set] || {})[id], o = ov && ov[set] && ov[set][id];
  return base || o ? Object.assign({}, base || {}, o || {}) : null;
}
// remove the front's own back half inside the body band, so the glowing rear replaces it
function cutFrame(img, rig) {
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
  if (rig && rig.cut) {
    const w = img.width, jx = rig.joint[0] * w, jy = (rig.cutY !== undefined ? rig.cutY : rig.joint[1]) * w, t = rig.thick * w;
    x.globalCompositeOperation = 'destination-out';
    const L = rig.cutLen || 0.6;
    x.beginPath(); x.ellipse(jx - w * L, jy, w * L, t * 0.52, 0, 0, TAU); x.fill();
  }
  return cv;
}
function makeRearLevels(img) {
  const out = [];
  for (let l = 0; l < ABD_LEVELS; l++) {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
    const dim = (1 - l / (ABD_LEVELS - 1)) * 0.55;
    if (dim > 0) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(12,6,20,${dim.toFixed(2)})`; x.fillRect(0, 0, cv.width, cv.height); }
    out.push(cv);
  }
  return out;
}
function applySkin(si) {
  const sp = SPECIES[si], set = currentSkin(si);
  if (set === 'toon' || !SKIN_DB) { delete CUSTOM[si]; return; }
  const whole = (SKIN_DB.whole || []).includes(sp.id), anims = (SKIN_DB.anims || {})[set] || null;
  const slot = { set, frames: {}, rig: whole ? null : rigFor(set, sp.id) };
  CUSTOM[si] = slot;
  const load = (file, fn) => { const img = new Image(); img.onload = () => { if (CUSTOM[si] === slot) fn(img); }; img.src = `sprites/${set}/${file}`; };
  const keys = anims || ['idle'];
  if (whole) {
    slot.tip = (((SKIN_DB.meta || {})[set] || {})[sp.id] || {}).tip || [0.2, 0.5];
    for (const k of keys) load(`${sp.id}-${anims ? k : 'whole'}.png`, img => { slot.frames[k] = img; if (k === 'idle') slot.whole = img; });
  } else {
    for (const k of keys) load(`${sp.id}-${anims ? k : 'front'}.png`, img => { slot.frames[k] = cutFrame(img, slot.rig); if (k === 'idle') slot.front = slot.frames[k]; });
    load(`${sp.id}-rear.png`, img => {
      const sh = slot.rig && slot.rig.shape, baked = bakeWarp(img, sh);
      slot.rear = makeRearLevels(baked.canvas); slot.rearM = baked.M;
      if (slot.rig) slot.rearA = warpAnchor(sh, baked.M, slot.rig.anchor[0], slot.rig.anchor[1]);
    });
  }
  if ((SKIN_DB.bust || {})[set]) load(`${sp.id}-bust.png`, img => { slot.bust = img; });
}
function loadCustomSprites() {
  Promise.all([
    fetch('sprites/sprites.json').then(r => r.ok ? r.json() : null),
    fetch('sprites/rig.json').then(r => r.ok ? r.json() : {}).catch(() => ({}))
  ]).then(([db, rig]) => {
    if (!db || !db.skins) return;
    SKIN_DB = db; RIG = rig || {};
    SPECIES.forEach((sp, si) => applySkin(si));
  }).catch(() => { /* opened from a file: use the drawn bugs */ });
}
// geometry of a rigged rear for a given size/fill, in the bug's local (unflipped) space
// M / A: size factor and anchor of the baked (warped) rear image
function rigRear(rg, uf, f, M = 1, A = rg.anchor) {
  const w = uf * 3.5, fx0 = -w * 0.35, fy0 = -w * 0.6;
  const g = rg.grow[0] + (rg.grow[1] - rg.grow[0]) * Math.min(1.25, f);
  const rw = w * rg.scale * g, dw = rw * M, jx = fx0 + rg.joint[0] * w, jy = fy0 + rg.joint[1] * w;
  const a = (rg.rot || 0) * Math.PI / 180, dx = (0.5 - A[0]) * dw, dy = (0.5 - A[1]) * dw;
  return { w, fx0, fy0, rw, dw, A, jx, jy, a, cx: jx + dx * Math.cos(a) - dy * Math.sin(a), cy: jy + dx * Math.sin(a) + dy * Math.cos(a) };
}

// glossy cartoon blob: gradient fill, rim light from the glowing rear, thick outline, specular
function toon(c, x, y, rx, ry, col, glow, rot = 0, opts = {}) {
  const u = SPR_U, ow = opts.ow || u * 0.085;
  c.save(); c.translate(x, y); c.rotate(rot);
  const path = () => { c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); };
  // outline first (fat), then fill: gives a clean ink line
  path(); c.lineWidth = ow * 2; c.strokeStyle = shade(col, -0.72); c.stroke();
  const g = c.createRadialGradient(-rx * 0.35, -ry * 0.45, Math.min(rx, ry) * 0.1, 0, 0, Math.max(rx, ry) * 1.05);
  g.addColorStop(0, shade(col, 0.42)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.42));
  path(); c.fillStyle = g; c.fill();
  // warm rim light on the lower back side (lit by the rear)
  if (glow) {
    c.save(); path(); c.clip();
    c.strokeStyle = rgba(glow, 0.75); c.lineWidth = Math.min(rx, ry) * 0.32;
    c.beginPath(); c.ellipse(rx * 0.12, ry * 0.12, rx, ry, 0, Math.PI * 0.55, Math.PI * 1.05); c.stroke();
    c.restore();
  }
  // specular: soft band + sharp glint
  c.fillStyle = 'rgba(255,255,255,0.38)';
  c.beginPath(); c.ellipse(-rx * 0.15, -ry * 0.52, rx * 0.55, ry * 0.2, -0.15, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath(); c.ellipse(-rx * 0.42, -ry * 0.5, rx * 0.12, ry * 0.08, -0.5, 0, TAU); c.fill();
  c.restore();
}
function inkStroke(c, w, col, draw) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = shade(col, -0.72); c.lineWidth = w + SPR_U * 0.12; c.beginPath(); draw(); c.stroke();
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); draw(); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(1, w * 0.3); c.save(); c.translate(-w * 0.15, -w * 0.2); c.beginPath(); draw(); c.stroke(); c.restore();
}
function antennae(c, sp, x, y, len, curl, col) {
  const u = SPR_U;
  for (const off of [-0.12, 0.12]) {
    const bx = x + off * u, by = y;
    const tx = bx - len * 0.25 + off * u * 1.2, ty = by - len;
    inkStroke(c, u * 0.08, col, () => { c.moveTo(bx, by); c.quadraticCurveTo(bx + len * curl, by - len * 0.75, tx, ty); });
    c.fillStyle = shade(col, -0.72); c.beginPath(); c.arc(tx, ty, u * 0.12, 0, TAU); c.fill();
    const g = c.createRadialGradient(tx - 2, ty - 2, 1, tx, ty, u * 0.1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, sp.c); g.addColorStop(1, shade(sp.c, -0.3));
    c.fillStyle = g; c.beginPath(); c.arc(tx, ty, u * 0.09, 0, TAU); c.fill();
  }
}

function drawFront(sp) {
  const cv = document.createElement('canvas'); cv.width = SPR_W; cv.height = SPR_H;
  const c = cv.getContext('2d'); c.translate(SPR_OX, SPR_OY);
  const u = SPR_U, F = FACE[sp.id], hx = F.hx * u, hy = F.hy * u, hr = F.hr * u;
  const dark = shade(sp.skin, -0.55);
  if (sp.id === 'grub') {
    toon(c, 0, 0.02 * u, 0.52 * u, 0.48 * u, sp.skin, sp.c);
    toon(c, 0.36 * u, -0.02 * u, 0.42 * u, 0.44 * u, sp.skin, sp.c);
    antennae(c, sp, hx - 0.05 * u, hy - hr * 0.8, 0.75 * u, -0.25, '#a8281a');
    toon(c, hx, hy, hr, hr * 0.95, sp.head, sp.c);
  } else if (sp.id === 'ant' || sp.id === 'queen') {
    if (sp.id === 'queen') {
      c.fillStyle = 'rgba(235,225,255,0.55)'; c.strokeStyle = 'rgba(80,40,80,0.6)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(-0.35 * u, -0.5 * u, 0.6 * u, 0.2 * u, -0.35, 0, TAU); c.fill(); c.stroke();
    }
    toon(c, -0.05 * u, 0.02 * u, 0.44 * u, 0.3 * u, sp.skin, sp.c);
    toon(c, -0.5 * u, 0.06 * u, 0.15 * u, 0.15 * u, sp.skin, sp.c);
    antennae(c, sp, hx, hy - hr * 0.75, 0.8 * u, 0.5, shade(sp.head, -0.3));
    toon(c, hx, hy, hr, hr * 0.9, sp.head, sp.c);
    // mandibles
    c.fillStyle = shade(sp.head, -0.6);
    c.beginPath(); c.moveTo(hx + hr * 0.6, hy + hr * 0.55); c.quadraticCurveTo(hx + hr * 1.35, hy + hr * 0.5, hx + hr * 1.25, hy + hr * 0.95); c.quadraticCurveTo(hx + hr * 1.0, hy + hr * 0.75, hx + hr * 0.7, hy + hr * 0.85); c.fill();
    if (sp.id === 'queen') {
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#8a5a00'; c.lineWidth = 2.5; c.lineJoin = 'round';
      const cx = hx - hr * 0.05, cy = hy - hr * 0.85;
      c.beginPath(); c.moveTo(cx - hr * 0.45, cy + hr * 0.15); c.lineTo(cx - hr * 0.5, cy - hr * 0.35); c.lineTo(cx - hr * 0.2, cy - hr * 0.1);
      c.lineTo(cx, cy - hr * 0.5); c.lineTo(cx + hr * 0.2, cy - hr * 0.1); c.lineTo(cx + hr * 0.5, cy - hr * 0.35); c.lineTo(cx + hr * 0.45, cy + hr * 0.15); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ff4a8a'; c.beginPath(); c.arc(cx, cy - hr * 0.02, hr * 0.09, 0, TAU); c.fill();
    }
  } else if (sp.id === 'beetle') {
    toon(c, 0, -0.04 * u, 0.6 * u, 0.55 * u, sp.skin, sp.c);
    c.strokeStyle = 'rgba(200,235,255,0.5)'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, -0.04 * u, 0.42 * u, 0.38 * u, 0, -2.4, -0.6); c.stroke();
    toon(c, hx, hy, hr, hr * 0.92, sp.head, sp.c);
    // big horn
    c.fillStyle = shade(sp.head, -0.6);
    c.beginPath(); c.moveTo(hx + hr * 0.2, hy - hr * 0.7); c.quadraticCurveTo(hx + hr * 1.2, hy - hr * 1.0, hx + hr * 1.35, hy - hr * 2.0);
    c.quadraticCurveTo(hx + hr * 1.55, hy - hr * 0.6, hx + hr * 0.85, hy - hr * 0.15); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(160,210,255,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx + hr * 0.5, hy - hr * 0.75); c.quadraticCurveTo(hx + hr * 1.15, hy - hr * 1.0, hx + hr * 1.28, hy - hr * 1.7); c.stroke();
  } else if (sp.id === 'firefly' || sp.id === 'bombard') {
    toon(c, 0, 0, 0.5 * u, 0.46 * u, sp.skin, sp.c);
    if (sp.id === 'firefly') { c.fillStyle = '#c42a2a'; c.beginPath(); c.arc(0.05 * u, -0.2 * u, 0.09 * u, 0, TAU); c.fill(); }
    antennae(c, sp, hx - 0.05 * u, hy - hr * 0.75, (sp.id === 'firefly' ? 0.95 : 0.65) * u, 0.4, shade(sp.skin, -0.3));
    toon(c, hx, hy, hr, hr * 0.95, sp.head, sp.c);
  } else if (sp.id === 'spider') {
    toon(c, 0.05 * u, 0, 0.66 * u, 0.52 * u, sp.skin, sp.c);
    c.fillStyle = rgba(sp.c, 0.5); c.beginPath(); c.ellipse(-0.1 * u, -0.25 * u, 0.25 * u, 0.1 * u, 0, 0, TAU); c.fill();
    // fangs
    c.fillStyle = '#f4f0ff'; c.strokeStyle = shade(sp.skin, -0.7); c.lineWidth = 2.5;
    for (const dx of [0, 0.14]) {
      c.beginPath(); c.moveTo(hx + hr * (0.45 + dx), hy + hr * 0.55); c.lineTo(hx + hr * (0.62 + dx), hy + hr * 1.05); c.lineTo(hx + hr * (0.75 + dx), hy + hr * 0.55); c.closePath(); c.fill(); c.stroke();
    }
  } else if (!['moth'].includes(sp.id)) {
    toon(c, 0, 0, 0.52 * u, 0.46 * u, sp.skin, sp.c);
    if (sp.id !== 'snail') antennae(c, sp, hx - 0.05 * u, hy - hr * 0.8, 0.6 * u, 0.3, shade(sp.skin, -0.3));
    else { inkStroke(c, u * 0.07, sp.head, () => { c.moveTo(hx + hr * 0.2, hy - hr * 0.7); c.lineTo(hx + hr * 0.5, hy - hr * 1.6); }); }
    toon(c, hx, hy, hr, hr * 0.95, sp.head, sp.c);
  }
  if (sp.id === 'moth') {
    c.fillStyle = shade(sp.skin, 0.35);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; c.beginPath(); c.arc(Math.cos(a) * 0.44 * u, Math.sin(a) * 0.4 * u, 0.15 * u, 0, TAU); c.fill(); }
    toon(c, 0, 0, 0.46 * u, 0.42 * u, sp.skin, sp.c);
    // feathery antennae
    c.strokeStyle = shade(sp.skin, -0.5); c.lineWidth = 3; c.lineCap = 'round';
    for (const off of [-0.1, 0.12]) {
      const bx = hx + off * u, by = hy - hr * 0.8;
      c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 0.3 * u, by - 0.5 * u, bx + 0.1 * u, by - 0.85 * u); c.stroke();
      for (let k = 0.2; k < 1; k += 0.16) {
        const x = bx + 0.3 * u * 2 * k * (1 - k) + 0.1 * u * k * k, y = by - 0.85 * u * k;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - 0.14 * u, y - 0.05 * u); c.moveTo(x, y); c.lineTo(x + 0.14 * u, y - 0.05 * u); c.stroke();
      }
    }
    toon(c, hx, hy, hr, hr * 0.95, sp.head, sp.c);
  }
  return cv;
}

// glowing, segmented rear: the star of the show; bright = 0..1
function drawAbdomen(sp, bright) {
  const cv = document.createElement('canvas'); cv.width = cv.height = ABD_S;
  const c = cv.getContext('2d'); c.translate(ABD_S / 2, ABD_S / 2);
  const A = ABD_A, ry = A * 0.8, col = sp.c, ink = shade(sp.skin, -0.75);
  const path = () => { c.beginPath(); c.ellipse(0, 0, A, ry, 0, 0, TAU); };
  path(); c.lineWidth = SPR_U * 0.17; c.strokeStyle = ink; c.stroke();
  // skin tint fades into glow as it charges
  const base = bright > 0.5 ? col : sp.skin;
  let g = c.createRadialGradient(-A * 0.2, -ry * 0.25, A * 0.05, 0, 0, A * 1.05);
  g.addColorStop(0, shade(base, clamp(-0.2 + bright * 0.95, -0.2, 0.8)));
  g.addColorStop(0.5, shade(base, -0.3 + bright * 0.5));
  g.addColorStop(1, shade(base, -0.62 + bright * 0.25));
  path(); c.fillStyle = g; c.fill();
  // inner lantern glow
  if (bright > 0) {
    c.save(); path(); c.clip();
    g = c.createRadialGradient(-A * 0.05, ry * 0.05, 0, 0, 0, A * (0.4 + bright * 0.6));
    g.addColorStop(0, `rgba(255,255,240,${(bright * 0.95).toFixed(2)})`); g.addColorStop(0.45, rgba(col, bright * 0.8)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(-A, -ry, A * 2, ry * 2);
    c.restore();
  }
  // segment ridges: dark groove + lit edge for a chunky 3D look
  c.save(); path(); c.clip();
  const bands = sp.id === 'grub' || sp.id === 'queen' ? [-0.62, -0.3, 0.02, 0.34, 0.64] : [-0.5, -0.12, 0.26, 0.6];
  for (const k of bands) {
    const x = k * A, hh = ry * Math.sqrt(Math.max(0, 1 - k * k)) + 2;
    c.strokeStyle = `rgba(0,0,0,${(0.42 - bright * 0.22).toFixed(2)})`; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, -hh); c.quadraticCurveTo(x - A * 0.2, 0, x, hh); c.stroke();
    c.strokeStyle = `rgba(255,255,255,${(0.18 + bright * 0.3).toFixed(2)})`; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 5, -hh); c.quadraticCurveTo(x - A * 0.2 + 5, 0, x + 5, hh); c.stroke();
  }
  if (sp.id === 'spider') {
    c.fillStyle = `rgba(255,255,255,${(0.2 + bright * 0.3).toFixed(2)})`;
    c.beginPath(); c.moveTo(A * 0.5, -ry * 0.1); c.lineTo(A * 0.1, -ry * 0.4); c.lineTo(-A * 0.35, -ry * 0.1); c.lineTo(A * 0.1, ry * 0.15); c.fill();
  }
  c.restore();
  // glass highlights
  c.fillStyle = 'rgba(255,255,255,0.42)';
  c.beginPath(); c.ellipse(A * 0.02, -ry * 0.58, A * 0.58, ry * 0.15, -0.06, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.95)';
  c.beginPath(); c.ellipse(-A * 0.45, -ry * 0.48, A * 0.12, ry * 0.07, -0.5, 0, TAU); c.fill();
  c.beginPath(); c.arc(-A * 0.25, -ry * 0.58, A * 0.04, 0, TAU); c.fill();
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
    const cu = CUSTOM[this.si];
    if (cu && cu.whole) {
      const w = this.displayR * 0.78 * 1.32 * 4.4, lx = (cu.tip[0] - 0.5) * w, ly = (cu.tip[1] - 0.68) * w * (this.flip ? -1 : 1);
      const cs = Math.cos(this.angle), sn = Math.sin(this.angle);
      return { x: this.x + cs * lx - sn * ly, y: this.y + sn * lx + cs * ly, r: this.displayR * 0.5 };
    }
    if (cu && cu.rig && cu.rear) {
      const q = rigRear(cu.rig, this.displayR * 0.78 * 1.32, this.displayFill, cu.rearM, cu.rearA), ly = q.cy * (this.flip ? -1 : 1);
      const cs = Math.cos(this.angle), sn = Math.sin(this.angle);
      return { x: this.x + cs * q.cx - sn * ly, y: this.y + sn * q.cx + cs * ly, r: q.rw * 0.4 };
    }
    const R = this.displayR, ar = R * 0.6 * (0.8 + 0.95 * this.displayFill);
    const d = R * 0.78 * 0.45 + ar * 0.82;
    return { x: this.x - Math.cos(this.angle) * d, y: this.y - Math.sin(this.angle) * d, r: ar };
  }

  get col() { return this.mixCol || this.sp.c; }
  glow() { return this.mixCol ? glowFor(this.mixCol) : GLOW[this.si]; }
  // eating a different-colored bug blends its colors in
  addMix(list) {
    const before = (this.mix || []).length;
    this.mix = this.mix || [];
    for (const si of list) if (si !== this.si && !this.mix.includes(si) && this.mix.length < 3) this.mix.push(si);
    if (this.mix.length === before) return false;
    this.mixCol = mixColors([this.sp.c, ...this.mix.map(i => SPECIES[i].c)]);
    return true;
  }
  emote(m, dur = 1.3) {
    if (this.dead) return;
    if (this.mood && this.moodT > 0.15 && this.mood !== m && MOOD_RANK[this.mood] > MOOD_RANK[m]) return;
    if (this.mood !== m || this.moodT <= 0) this.moodAge = 0;
    this.mood = m; this.moodT = Math.max(this.mood === m ? this.moodT : 0, dur);
    if (m === 'happy' || m === 'excited') this.squash = Math.max(this.squash || 0, 0.7);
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
    this.chompT = Math.max(0, (this.chompT || 0) - dt);
    this.blinkT = (this.blinkT === undefined ? 3 + Math.random() * 9 : this.blinkT) - dt;
    if (this.blinkT < -0.13) this.blinkT = 6 + Math.random() * 8; // a slow, occasional blink
    if (this.webT > 0) this.webT -= dt;
    if (this.moodT > 0) { this.moodT -= dt; this.moodAge += dt; }
    this.flash = Math.max(0, this.flash - dt * 3);
    this.pounceCD -= dt;
    if (this.held || this.primed) return;
    if (this.webT > 0 && this.state !== 'air') return; // stuck in a rival's web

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
      const res = T.eat(this.x + cos * r * 0.35, this.y + sin * r * 0.35, r * 0.9 * sp.bite * (G.cfg.biteMul || 1), lvl);
      if (res.n > 0) {
        const mul = this.ripe ? 0.5 : 1;
        this.mass = Math.min(sp.max, this.mass + res.food * EAT_GAIN * sp.gain * mul);
        this.idle = 0; this.starve = 0; this.chompT = 0.3;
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
      if (o.mass > this.mass * (this.sp.sting ? 1.15 : 1) || o.sp.shell) continue;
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
    const ar = R * 0.6 * (0.8 + 0.95 * f), arY = ar * 0.8;
    const rearX = -(u * 0.45 + ar * 0.82);
    const rear = this.rearPos();
    // soft contact shadow
    if (this.state === 'crawl') {
      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.beginPath(); c.ellipse((this.x + rear.x) / 2, this.y + R * 0.75, R * 1.5, R * 0.32, 0, 0, TAU); c.fill();
    }
    // halo: faint while charging, strong + pulsing when ripe
    if (f > 0.45 || this.ripe) {
      let a, size;
      if (this.ripe) {
        const late = this.ripeT > G.cfg.ripeTime * 0.65;
        const pulse = 1 + Math.sin(this.t * (late ? 15 : 6)) * 0.14;
        a = 0.9; size = ar * 5.2 * pulse;
      } else { a = (f - 0.45) * 0.9; size = ar * 3.4; }
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
      c.drawImage(this.glow(), rear.x - size / 2, rear.y - size / 2, size, size);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // side view: mirror vertically when heading left so the bug is never upside down
    const cs = Math.cos(this.angle);
    if (this.flip ? cs > 0.25 : cs < -0.25) this.flip = !this.flip;
    c.save();
    const mood = this.moodT > 0 ? this.mood : null;
    c.translate(this.x + (mood === 'scared' ? Math.sin(this.t * 70) * 1.3 : 0), this.y);
    c.rotate(this.angle + (mood === 'dizzy' ? Math.sin(this.t * 11) * 0.22 * Math.min(1, this.moodT) : 0));
    if (this.flip) c.scale(1, -1);
    const sq = this.squash;
    if (sq > 0) c.scale(1 + sq * 0.2, 1 - sq * 0.2);
    const moving = (this.state === 'crawl' || this.state === 'fly') && !this.held;
    const ph = this.t * (moving ? 15 * sp.speed : 4);
    const legCol = shade(sp.skin, -0.25), ink = shade(sp.skin, -0.75);
    const tuck = this.state === 'fly' ? 0.45 : this.state === 'air' ? 0.7 : 1;
    const n = sp.legs, L = sp.legLen * u;
    const legs = (far) => {
      const lw = u * (sp.id === 'spider' ? 0.13 : 0.17);
      for (let k = 0; k < n; k++) {
        const sw = Math.sin(ph + k * 2.1 + (far ? Math.PI : 0)) * (moving ? 1 : 0.25);
        const spread = n > 1 ? k / (n - 1) - 0.5 : 0;
        const bx = u * (0.18 - spread * (sp.id === 'spider' ? 0.9 : 0.75)) + (far ? u * 0.12 : 0), by = u * 0.28;
        const kx = bx + (sw * 0.22 - spread * 0.35) * u * tuck, ky = by + (u * 0.18 + L * 0.45) * tuck - Math.max(0, sw) * u * 0.12;
        const fx = kx + (sw * 0.25 - spread * 0.2) * u * tuck + u * 0.08, fy = ky + L * 0.4 * tuck;
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = ink; c.lineWidth = lw + u * 0.09;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
        c.strokeStyle = far ? shade(legCol, -0.35) : legCol; c.lineWidth = lw;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
        if (!far) { c.fillStyle = shade(legCol, -0.2); c.beginPath(); c.ellipse(fx + u * 0.04, fy, lw * 0.75, lw * 0.5, 0, 0, TAU); c.fill(); }
      }
    };
    const cu = CUSTOM[this.si], whole = !!(cu && cu.whole), painted = !!(cu && (cu.front || cu.whole));
    if (!painted) legs(true);
    // glowing rear
    const uf0 = u * 1.32;
    const lvl = this.ripe ? ABD_LEVELS - 1 : Math.min(ABD_LEVELS - 2, Math.floor(f * (ABD_LEVELS - 1)));
    const sx = ar / ABD_A;
    if (whole) {
      // one-piece sprite: the tail tip carries the glow
      const w = uf0 * 4.4, tx = (cu.tip[0] - 0.5) * w, ty = (cu.tip[1] - 0.68) * w;
      const bob = moving ? Math.abs(Math.sin(ph)) * uf0 * 0.05 : 0;
      c.drawImage(this.frame(cu), -w * 0.5, -w * 0.68 - bob, w, w);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.25 + f * 0.6 + (this.ripe ? Math.sin(this.t * 8) * 0.2 : 0);
      const gs = uf0 * (0.8 + f * 1.4); c.drawImage(this.glow(), tx - gs / 2, ty - gs / 2 - bob, gs, gs);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    } else if (cu && cu.rear && cu.rig) { /* rigged rear is drawn over the front below */
    } else if (cu && cu.rear) {
      const w = ar * 2.35;
      c.drawImage(this.mixCol ? tinted(cu.rear[lvl], this.mixCol) : cu.rear[lvl], rearX - w / 2, -w / 2, w, w);
      if (f > 0.5) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (f - 0.5) * 0.5; c.drawImage(this.glow(), rearX - ar, -ar, ar * 2, ar * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    } else c.drawImage(this.mixCol ? tinted(ABD[this.si][lvl], this.mixCol) : ABD[this.si][lvl], rearX - (ABD_S / 2) * sx, -(ABD_S / 2) * sx, ABD_S * sx, ABD_S * sx);
    if (this.ripe && !whole && !(cu && cu.rig)) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.35 + Math.sin(this.t * 8) * 0.15;
      c.fillStyle = this.col; c.beginPath(); c.ellipse(rearX, 0, ar * 0.7, arY * 0.65, 0, 0, TAU); c.fill();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // wings over the rear (moth, firefly)
    if (!painted && (sp.bigWings || sp.flies)) {
      const flap = this.state === 'fly' || this.state === 'air' ? Math.sin(this.t * (sp.bigWings ? 14 : 30)) : -0.6;
      const wl = sp.bigWings ? 1.25 : 0.95;
      c.fillStyle = sp.bigWings ? 'rgba(205,210,250,0.82)' : 'rgba(220,240,255,0.42)';
      c.strokeStyle = sp.bigWings ? 'rgba(70,60,120,0.7)' : 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5;
      c.save(); c.translate(-u * 0.1, -u * 0.35); c.rotate(-0.5 - flap * 0.55);
      c.beginPath(); c.ellipse(-u * wl * 0.55, 0, u * wl * 0.6, u * wl * 0.3, 0.1, 0, TAU); c.fill(); c.stroke();
      if (sp.bigWings) { c.fillStyle = rgba(sp.c, 0.85); c.beginPath(); c.arc(-u * 0.6, 0, u * 0.13, 0, TAU); c.fill(); }
      c.restore();
    }
    // head + thorax, drawn big: these are characters, the face sells it
    const uf = u * 1.32, fs = uf / SPR_U;
    if (whole) { /* already drawn */ } else if (painted) {
      // painted art: a little walk bob and lean instead of animated legs
      const w = uf * 3.5, bob = moving ? Math.abs(Math.sin(ph)) * uf * 0.06 : 0, lean = moving ? Math.sin(ph) * 0.04 : 0;
      c.save(); c.translate(0, -bob); c.rotate(lean);
      const rigged = cu.rig && cu.rear, q = rigged ? rigRear(cu.rig, uf, f, cu.rearM, cu.rearA) : null;
      const rimg = this.mixCol ? tinted(cu.rear[lvl], this.mixCol) : cu.rear[lvl];
      const drawRear = () => { c.save(); c.translate(q.jx, q.jy); c.rotate(q.a); c.drawImage(rimg, -q.A[0] * q.dw, -q.A[1] * q.dw, q.dw, q.dw); c.restore(); };
      if (rigged && cu.rig.behind) drawRear();
      c.drawImage(this.frame(cu), -w * 0.35, -w * 0.6, w, w);
      if (rigged) {
        if (!cu.rig.behind) drawRear();
        if (f > 0.5 || this.ripe) {
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = this.ripe ? 0.45 + Math.sin(this.t * 8) * 0.2 : (f - 0.5) * 0.5;
          const gs = q.rw * 0.95; c.drawImage(this.glow(), q.cx - gs / 2, q.cy - gs / 2, gs, gs);
          c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        }
      }
      c.restore();
    }
    else { c.drawImage(FRONT[this.si], -SPR_OX * fs, -SPR_OY * fs, SPR_W * fs, SPR_H * fs); this.drawFace(c, uf); }
    if (!painted) legs(false);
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
    // hybrids wear a two-tone ring so they read at a glance
    if (this.mix && this.mix.length && !this.dead) {
      const rr = ar * 1.25 + 9, cols = [sp.c, ...this.mix.map(i => SPECIES[i].c)], seg = TAU / cols.length, rot = this.t * 1.5;
      c.lineWidth = 2; c.globalAlpha = 0.85;
      cols.forEach((cc, i) => { c.strokeStyle = cc; c.beginPath(); c.arc(rear.x, rear.y, rr, rot + i * seg, rot + (i + 1) * seg - 0.25); c.stroke(); });
      c.globalAlpha = 1;
    }
    if (this.moodT > 0 && G.state !== 'menu') drawEmote(c, this);
  }

  // which painted animation frame to show
  frame(cu) {
    const F = cu.frames || {};
    let k = 'idle';
    if (this.state === 'air' && !this.sp.flies) k = this.vy < 0 ? 'jump1' : 'jump2';
    else if ((this.chompT || 0) > 0) k = Math.floor(this.t * 9) % 2 ? 'eat' : 'idle';
    else if (this.blinkT !== undefined && this.blinkT < 0) k = 'blink';
    return F[k] || F.idle || cu.front || cu.whole;
  }

  // expressive cartoon face, drawn live so it can blink, chomp and react
  drawFace(c, u) {
    const F = FACE[this.sp.id], hx = F.hx * u, hy = F.hy * u, hr = F.hr * u;
    const ink = '#1a0c14';
    const blink = this.blinkT !== undefined && this.blinkT < 0 ? 0.12 : 1;
    const air = this.state === 'air' && !this.sp.flies, worried = this.held && !this.ripe;
    const chomp = (this.chompT || 0) > 0 ? Math.abs(Math.sin(this.t * 22)) : 0;
    const eyes = F.spider
      ? [[hx + hr * 0.35, hy - hr * 0.25, hr * 0.36], [hx + hr * 0.78, hy - hr * 0.32, hr * 0.28]]
      : [[hx + hr * 0.12, hy - hr * 0.16, hr * 0.5], [hx + hr * 0.7, hy - hr * 0.3, hr * 0.37]];
    // far eye first, then near eye on top
    for (let i = eyes.length - 1; i >= 0; i--) {
      const [ex, ey, er] = eyes[i], ery = er * 1.08 * blink * (air ? 1.15 : 1);
      c.fillStyle = ink; c.beginPath(); c.ellipse(ex, ey, er + u * 0.045, ery + u * 0.045, 0, 0, TAU); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ex, ey, er, ery, 0, 0, TAU); c.fill();
      if (blink === 1) {
        const pr = er * (air ? 0.38 : this.ripe ? 0.6 : 0.56), px = ex + er * 0.28, py = ey + er * (worried ? 0.15 : 0.05);
        const g = c.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 1, px, py, pr);
        g.addColorStop(0, '#5a3a1a'); g.addColorStop(0.55, '#24120a'); g.addColorStop(1, '#0a0406');
        c.fillStyle = g; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
        c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px - pr * 0.3, py - pr * 0.4, pr * 0.34, 0, TAU); c.fill();
        c.beginPath(); c.arc(px + pr * 0.35, py + pr * 0.3, pr * 0.13, 0, TAU); c.fill();
      }
      if (F.spider) {
        c.fillStyle = ink;
        for (const [dx, dy] of [[0.1, -0.75], [0.45, -0.85]]) { c.beginPath(); c.arc(hx + hr * dx, hy + hr * dy, hr * 0.1, 0, TAU); c.fill(); }
      }
    }
    // brows: determined by default, raised when flung, extra fierce when glowing
    c.strokeStyle = ink; c.lineCap = 'round'; c.lineWidth = u * 0.13;
    for (let i = 0; i < 2; i++) {
      const [ex, ey, er] = eyes[i], lift = air || worried ? -er * 0.55 : 0, tilt = air || worried ? -0.25 : this.ripe ? 0.55 : 0.38;
      const by = ey - er * 1.05 + lift;
      c.beginPath(); c.moveTo(ex - er * 0.85, by - er * tilt * 0.6); c.quadraticCurveTo(ex, by - er * 0.25, ex + er * 0.8, by + er * tilt * 0.6); c.stroke();
    }
    // mouth: grin, chomp while eating, wide when glowing, "O" when flung
    const mx = hx + hr * 0.62, my = hy + hr * 0.5;
    const open = air ? 0.5 : this.ripe ? 0.55 + chomp * 0.2 : 0.18 + chomp * 0.45;
    const mw = hr * (air ? 0.28 : 0.42), mh = hr * open;
    c.fillStyle = '#3a0a10';
    c.beginPath();
    if (air) c.ellipse(mx, my, mw * 0.7, mh * 0.7, 0, 0, TAU);
    else { c.moveTo(mx - mw, my - mh * 0.1); c.quadraticCurveTo(mx, my + mh * 1.4, mx + mw * 0.9, my - mh * 0.35); c.quadraticCurveTo(mx, my + mh * 0.2, mx - mw, my - mh * 0.1); }
    c.fill();
    c.lineWidth = u * 0.05; c.strokeStyle = ink; c.stroke();
    if (open > 0.3 && !air) { c.fillStyle = '#ff5a6e'; c.beginPath(); c.ellipse(mx - mw * 0.05, my + mh * 0.45, mw * 0.45, mh * 0.28, 0, 0, TAU); c.fill(); }
  }
}
