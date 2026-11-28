'use strict';
// Destructible garden in three toughness tiers, mirrored by a cell grid for fast logic:
//   1 = SOFT  leaves, soil, berries, flowers, mushrooms  (any bug)
//   2 = WOOD  twigs, acorns, pinecones, bark, roots        (big bugs, beetles)
//   3 = ROCK  pebbles and boulders                         (huge bugs, big beetles, blasts)

const CELL = 4;   // logical px per grid cell
const BLOCK = 8;  // cells per coarse block (for "where is food?" searches)
const SOFT = 1, WOOD = 2, ROCK = 3;
const TIER_GAIN = [0, 1, 1.6, 2.2]; // how filling each tier is

const THEMES = [
  { name: 'Spring Meadow', reveal: 'meadow', soil: ['#3d2b1a', '#24170d'], leaves: ['#5fae3e', '#79c447', '#4a8f2f', '#9bd35a', '#3f7d2a'], accent: ['#ff4f6d', '#ffd84a', '#ff9ec4'], sky: ['#081530', '#1d4a7a', '#9fdcff'], pebble: '#8d939c' },
  { name: 'Autumn Floor', reveal: 'sunset', soil: ['#3a2414', '#21130a'], leaves: ['#d9822b', '#c4501f', '#e8b23a', '#a8361c', '#8a5a2b'], accent: ['#e8322f', '#ffdd66', '#f2e1c2'], sky: ['#1a0c2c', '#7a2f4e', '#ff9e5a'], pebble: '#9c9088' },
  { name: 'Mossy Swamp', reveal: 'swamp', soil: ['#1f2a1c', '#10180e'], leaves: ['#3f6b3a', '#6a8f3a', '#2f5c4a', '#8aa84a', '#4d7d5e'], accent: ['#c8ff6a', '#ff7a5c', '#e6d39a'], sky: ['#020f12', '#0b3236', '#3fd0b0'], pebble: '#717f7a' },
  { name: 'Twilight Garden', reveal: 'aurora', soil: ['#261b36', '#140e1f'], leaves: ['#6b4fa8', '#8a5fc4', '#4a6fb0', '#b07ad8', '#3f4f8a'], accent: ['#ff6fd8', '#9ff0ff', '#fff1a6'], sky: ['#05030f', '#1b0f3e', '#8a5fe0'], pebble: '#7d7894' },
  { name: 'Frost Hollow', reveal: 'frost', soil: ['#2b3542', '#19212b'], leaves: ['#b8d8e8', '#8fb8d0', '#d8eef5', '#6f9fbf', '#a0c8c0'], accent: ['#ff5f8f', '#bfe8ff', '#ffffff'], sky: ['#020814', '#0c2442', '#7fc4ff'], pebble: '#9ba5b2' },
  { name: 'Desert Bloom', reveal: 'desert', soil: ['#5a3a22', '#382313'], leaves: ['#c9a24a', '#8fae4a', '#d8c27a', '#6f9a3a', '#e0b060'], accent: ['#ff4a6e', '#ffb03a', '#fff0c0'], sky: ['#140716', '#4a1f3a', '#ffb060'], pebble: '#a38c79' }
];

class Terrain {
  constructor(W, H, dpr, topY, cfg, rng) {
    this.W = W; this.H = H; this.dpr = dpr; this.topY = topY;
    this.theme = cfg.theme;
    this.gw = Math.ceil(W / CELL); this.gh = Math.ceil(H / CELL);
    this.cells = new Uint8Array(this.gw * this.gh);
    this.bw = Math.ceil(this.gw / BLOCK); this.bh = Math.ceil(this.gh / BLOCK);
    this.blocks = [null, new Uint16Array(this.bw * this.bh), new Uint16Array(this.bw * this.bh), new Uint16Array(this.bw * this.bh)];
    this.count = [0, 0, 0, 0];
    [this.bgC, this.bgX] = makeCanvas(W, H, dpr);
    this.L = [null];
    for (let t = 1; t <= 3; t++) { const [c, x] = makeCanvas(W, H, dpr); this.L.push({ c, x }); }
    this.alpha = 1;
    this._gen(cfg, rng);
    this._sample();
  }

  // ---------- generation ----------
  _gen(cfg, R) {
    const { W, H } = this, th = this.theme;
    const rnd = (a, b) => a + (b - a) * R();
    const pick = a => a[(R() * a.length) | 0];
    const top = this.topY;
    const p1 = R() * TAU, p2 = R() * TAU, p3 = R() * TAU;
    const a1 = rnd(10, 22), a2 = rnd(4, 10), f1 = rnd(0.008, 0.016), f2 = rnd(0.03, 0.05);
    const edge = x => top + Math.sin(x * f1 + p1) * a1 + Math.sin(x * f2 + p2) * a2 + Math.sin(x * 0.11 + p3) * 1.5;
    this.edge = edge;

    drawReveal(this.bgX, th, W, H, top, R);

    // --- SOFT: soil, leaf litter, grass, soft objects ---
    let c = this.L[SOFT].x;
    c.beginPath(); c.moveTo(-5, H + 5);
    for (let x = -5; x <= W + 6; x += 6) c.lineTo(x, edge(x));
    c.lineTo(W + 6, H + 5); c.closePath();
    let g = c.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, th.soil[0]); g.addColorStop(1, th.soil[1]);
    c.fillStyle = g; c.fill();
    const specks = (W * H) / 160;
    for (let i = 0; i < specks; i++) {
      const x = rnd(0, W), y = rnd(top - 20, H);
      if (y < edge(x) + 3) continue;
      c.fillStyle = R() < 0.55 ? 'rgba(0,0,0,0.25)' : 'rgba(255,235,210,0.07)';
      c.fillRect(x, y, rnd(1, 3), rnd(1, 3));
    }
    const nLeaves = Math.floor((W * (H - top)) / 520);
    for (let i = 0; i < nLeaves; i++) {
      const x = rnd(-10, W + 10), e = edge(x);
      const y = e - 3 + Math.pow(R(), 0.85) * (H - e + 14);
      drawLeaf(c, x, y, rnd(7, 17), R() * TAU, pick(th.leaves), R);
    }
    c.lineCap = 'round';
    for (let x = 0; x < W; x += rnd(2, 5)) {
      const e = edge(x) + 4, h = rnd(5, 17);
      c.strokeStyle = shade(pick(th.leaves), rnd(-0.25, 0.1)); c.lineWidth = rnd(1.3, 2.6);
      c.beginPath(); c.moveTo(x, e); c.quadraticCurveTo(x + rnd(-3, 3), e - h * 0.6, x + rnd(-6, 6), e - h); c.stroke();
    }
    const softKinds = ['mushroom', 'berries', 'flower', 'apple', 'flower', 'mushroom'];
    for (let i = 0; i < cfg.objects; i++) {
      const k = pick(softKinds), x = rnd(28, W - 28), e = edge(x);
      const onTop = (k === 'mushroom' || k === 'flower') && R() < 0.55;
      drawObject(c, k, x, onTop ? e + 3 : rnd(e + 34, H - 26), R, th);
    }

    // --- WOOD: roots, bark, twigs, acorns, pinecones ---
    c = this.L[WOOD].x;
    for (let i = 0; i < cfg.roots; i++) drawRoots(c, rnd(20, W - 20), rnd(top + 30, H - 40), R, W, H);
    const woodKinds = ['twig', 'acorn', 'pinecone', 'bark', 'twig', 'acorn'];
    for (let i = 0; i < cfg.wood; i++) {
      const k = pick(woodKinds), x = rnd(28, W - 28), e = edge(x);
      const y = rnd(e + 30, H - 26);
      if (k === 'bark') drawBark(c, x, y, rnd(18, 34), R); else drawObject(c, k, x, y, R, th);
    }

    // --- ROCK: pebbles and boulders ---
    c = this.L[ROCK].x;
    for (let i = 0; i < cfg.rocks; i++) {
      const x = rnd(24, W - 24), e = edge(x);
      const s = rnd(11, 22) * (i % 3 === 0 ? 1.6 : 1);
      drawPebble(c, x, rnd(e + 40, H - 22), s, R, th.pebble);
    }

    // carve lower tiers under higher ones so layers never overlap
    const carve = (dst, src) => {
      dst.globalCompositeOperation = 'destination-out';
      dst.drawImage(src, 0, 0, W, H);
      dst.globalCompositeOperation = 'source-over';
    };
    carve(this.L[SOFT].x, this.L[WOOD].c); carve(this.L[SOFT].x, this.L[ROCK].c); carve(this.L[WOOD].x, this.L[ROCK].c);
  }

  _sample() {
    const { gw, gh, dpr } = this;
    const sw = this.L[1].c.width, sh = this.L[1].c.height;
    const data = [null, 1, 2, 3].map(t => t && this.L[t].x.getImageData(0, 0, sw, sh).data);
    for (let cy = 0; cy < gh; cy++) {
      const py = Math.min(sh - 1, ((cy * CELL + CELL * 0.5) * dpr) | 0);
      for (let cx = 0; cx < gw; cx++) {
        const px = Math.min(sw - 1, ((cx * CELL + CELL * 0.5) * dpr) | 0);
        const a = (py * sw + px) * 4 + 3;
        let t = 0;
        if (data[3][a] > 110) t = 3; else if (data[2][a] > 110) t = 2; else if (data[1][a] > 110) t = 1;
        if (!t) continue;
        this.cells[cy * gw + cx] = t; this.count[t]++;
        this.blocks[t][((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0)]++;
      }
    }
    this.total = Math.max(1, this.count[1] + this.count[2] + this.count[3]);
  }

  get softCount() { return this.count[SOFT]; }
  edibleLeft(maxT) { let n = 0; for (let t = 1; t <= maxT; t++) n += this.count[t]; return n; }

  // ---------- queries ----------
  tierAt(x, y) {
    if (x < 0 || y < 0) return 0;
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0;
    if (cx >= this.gw || cy >= this.gh) return 0;
    return this.cells[cy * this.gw + cx];
  }
  solidAt(x, y) { return this.tierAt(x, y) > 0; }
  blocked(x, y, maxT) { return this.tierAt(x, y) > maxT; }

  // fraction of cells a bug could eat in a square around (x,y)
  foodAround(x, y, rad, maxT) {
    const x0 = Math.max(0, ((x - rad) / CELL) | 0), x1 = Math.min(this.gw - 1, ((x + rad) / CELL) | 0);
    const y0 = Math.max(0, ((y - rad) / CELL) | 0), y1 = Math.min(this.gh - 1, ((y + rad) / CELL) | 0);
    let n = 0, t = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      t++; const v = this.cells[cy * this.gw + cx]; if (v && v <= maxT) n++;
    }
    return t ? n / t : 0;
  }

  nearestFood(x, y, maxT) {
    let best = -1, bd = Infinity;
    const bs = BLOCK * CELL, nb = this.bw * this.bh;
    for (let b = 0; b < nb; b++) {
      let n = 0; for (let t = 1; t <= maxT; t++) n += this.blocks[t][b];
      if (n < 3) continue;
      const bx = ((b % this.bw) + 0.5) * bs, by = (((b / this.bw) | 0) + 0.5) * bs;
      const d = (bx - x) ** 2 + (by - y) ** 2 - n * 6;
      if (d < bd) { bd = d; best = b; }
    }
    if (best < 0) return null;
    const bx0 = (best % this.bw) * BLOCK, by0 = ((best / this.bw) | 0) * BLOCK;
    let tx = (bx0 + BLOCK / 2) * CELL, ty = (by0 + BLOCK / 2) * CELL, td = Infinity;
    for (let cy = by0; cy < Math.min(this.gh, by0 + BLOCK); cy++)
      for (let cx = bx0; cx < Math.min(this.gw, bx0 + BLOCK); cx++) {
        const v = this.cells[cy * this.gw + cx];
        if (v && v <= maxT) {
          const px = (cx + 0.5) * CELL, py = (cy + 0.5) * CELL, d = (px - x) ** 2 + (py - y) ** 2;
          if (d < td) { td = d; tx = px; ty = py; }
        }
      }
    return { x: tx, y: ty };
  }

  // reserve a circle as unbreakable (tier 4) for the hive; erase the art underneath
  stampHive(x, y, r) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + 0.5) * CELL - x, dy = (cy + 0.5) * CELL - y;
      if (dx * dx + dy * dy > r * r) continue;
      const i = cy * this.gw + cx, t = this.cells[i];
      if (t >= 1 && t <= 3) { this.count[t]--; this.blocks[t][((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0)]--; }
      this.cells[i] = 4;
    }
    this._erase(x, y, r - 2, 3, 0);
    this.total = Math.max(1, this.count[1] + this.count[2] + this.count[3]);
  }
  unstampHive(x, y, r) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r) / CELL));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const i = cy * this.gw + cx; if (this.cells[i] === 4) this.cells[i] = 0; }
  }

  progress() { return clamp(1 - (this.count[1] + this.count[2] + this.count[3]) / this.total, 0, 1); }

  // a rock thrown in by a rival: paint it onto the rock layer and mark its cells as ROCK
  addRock(x, y, s, R = Math.random) {
    const { dpr } = this, pad = s * 1.4 + 4;
    drawPebble(this.L[ROCK].x, x, y, s, R, this.theme.pebble);
    for (const t of [SOFT, WOOD]) {
      const c = this.L[t].x;
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
      c.beginPath(); c.ellipse(x, y, s * 0.92, s * 0.72, 0, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    const x0 = Math.max(0, Math.floor((x - pad) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + pad) / CELL));
    const y0 = Math.max(0, Math.floor((y - pad) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + pad) / CELL));
    const sx = (x0 * CELL * dpr) | 0, sy = (y0 * CELL * dpr) | 0;
    const sw = Math.max(1, Math.min(this.L[ROCK].c.width - sx, Math.ceil((x1 - x0 + 1) * CELL * dpr)));
    const sh = Math.max(1, Math.min(this.L[ROCK].c.height - sy, Math.ceil((y1 - y0 + 1) * CELL * dpr)));
    const data = this.L[ROCK].x.getImageData(sx, sy, sw, sh).data;
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const px = Math.min(sw - 1, (((cx + 0.5) * CELL * dpr) | 0) - sx), py = Math.min(sh - 1, (((cy + 0.5) * CELL * dpr) | 0) - sy);
      if (px < 0 || py < 0 || data[(py * sw + px) * 4 + 3] <= 110) continue;
      const i = cy * this.gw + cx, t = this.cells[i];
      if (t === ROCK || t === 4) continue;
      const bi = ((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0);
      if (t) { this.count[t]--; this.blocks[t][bi]--; }
      this.cells[i] = ROCK; this.count[ROCK]++; this.blocks[ROCK][bi]++; n++;
    }
    return n;
  }
  // coarse snapshot for a rival's mini view: one digit (tier) per cell, row by row
  snapshot(cols) {
    const cw = this.W / cols, rows = Math.round(this.H / cw);
    let s = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = this.tierAt((c + 0.5) * cw, (r + 0.5) * cw); s += t > 3 ? 3 : t; }
    return { cols, rows, s };
  }

  // ---------- destruction ----------
  // clears cells of tier <= maxT in a circle; returns {n: cells, food: weighted}
  _clear(x, y, r, maxT) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r) / CELL));
    const r2 = r * r; let n = 0, food = 0;
    for (let cy = y0; cy <= y1; cy++) {
      const dy = (cy + 0.5) * CELL - y;
      for (let cx = x0; cx <= x1; cx++) {
        const dx = (cx + 0.5) * CELL - x;
        if (dx * dx + dy * dy > r2) continue;
        const i = cy * this.gw + cx, t = this.cells[i];
        if (!t || t > maxT) continue;
        this.cells[i] = 0; this.count[t]--; n++; food += TIER_GAIN[t];
        this.blocks[t][((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0)]--;
      }
    }
    return { n, food };
  }

  _erase(x, y, r, maxT, rimR, rimCol) {
    for (let t = 1; t <= maxT; t++) {
      const c = this.L[t].x;
      if (rimR) {
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = rimCol;
        c.beginPath(); c.arc(x, y, rimR, 0, TAU); c.fill();
      }
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
  }

  // a bite: only tiers the bug can handle, chewed dark rim
  eat(x, y, r, maxT) {
    const res = this._clear(x, y, r, maxT);
    this._erase(x, y, r, maxT, res.n > 0 ? r + 3 : 0, 'rgba(18,9,3,0.3)');
    return res;
  }

  // a bust: everything, scorched rim
  blast(x, y, r) {
    const res = this._clear(x, y, r, 3);
    this._erase(x, y, r, 3, r + 5, 'rgba(10,4,0,0.32)');
    return res.n;
  }

  drawBg(ctx) { ctx.drawImage(this.bgC, 0, 0, this.W, this.H); }
  drawFg(ctx) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    for (let t = 1; t <= 3; t++) ctx.drawImage(this.L[t].c, 0, 0, this.W, this.H);
    ctx.globalAlpha = 1;
  }
}

// ---------- revealed scenes (what's behind the garden) ----------
function drawReveal(c, th, W, H, top, R) {
  const rnd = (a, b) => a + (b - a) * R();
  let g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]); g.addColorStop(0.45, th.sky[1]); g.addColorStop(1, shade(th.sky[1], -0.5));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 170; i++) {
    c.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.9).toFixed(2)})`;
    const s = rnd(0.6, 1.9); c.fillRect(rnd(0, W), rnd(0, H * 0.8), s, s);
  }
  const silo = shade(th.sky[0], -0.35);
  const glowDisc = (x, y, r, col, a) => {
    const gg = c.createRadialGradient(x, y, 0, x, y, r * 4);
    gg.addColorStop(0, rgba(col, a)); gg.addColorStop(1, rgba(col, 0));
    c.fillStyle = gg; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  };
  const hills = (base, amp, col, f) => {
    const p = R() * TAU;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, base + Math.sin(x * f + p) * amp + Math.sin(x * f * 2.7 + p) * amp * 0.3);
    c.lineTo(W, H); c.closePath(); c.fill();
  };
  const kind = th.reveal;
  if (kind === 'meadow') {
    const mx = rnd(W * 0.2, W * 0.8), my = rnd(top + 60, H * 0.5);
    glowDisc(mx, my, 26, '#dff3ff', 0.35);
    c.fillStyle = '#f4f8ff'; c.beginPath(); c.arc(mx, my, 26, 0, TAU); c.fill();
    c.fillStyle = 'rgba(160,180,210,0.35)'; c.beginPath(); c.arc(mx - 8, my - 5, 6, 0, TAU); c.arc(mx + 9, my + 7, 4, 0, TAU); c.fill();
    hills(H * 0.72, 30, shade(th.sky[1], -0.45), 0.008);
    hills(H * 0.84, 22, silo, 0.012);
    c.strokeStyle = silo; c.lineWidth = 3;
    const fy = H * 0.84 - 10;
    for (let x = rnd(0, 30); x < W; x += 34) { c.beginPath(); c.moveTo(x, fy - 26); c.lineTo(x, H); c.stroke(); }
    c.beginPath(); c.moveTo(0, fy - 18); c.lineTo(W, fy - 18); c.moveTo(0, fy - 6); c.lineTo(W, fy - 6); c.stroke();
  } else if (kind === 'sunset') {
    const sx = rnd(W * 0.25, W * 0.75), sy = H * 0.7;
    glowDisc(sx, sy, 60, '#ffb347', 0.45);
    g = c.createLinearGradient(0, sy - 60, 0, sy + 60);
    g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#ff5a3a');
    c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 60, 0, TAU); c.fill();
    c.fillStyle = 'rgba(40,10,30,0.35)';
    for (let i = 0; i < 4; i++) c.fillRect(sx - 70, sy + 8 + i * 13, 140, 4);
    hills(H * 0.86, 14, silo, 0.01);
    for (let i = 0; i < Math.round(W / 70); i++) {
      const x = rnd(0, W), h = rnd(90, 180), base = H * 0.86;
      c.fillStyle = silo; c.fillRect(x - 4, base - h, 8, h);
      for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x + rnd(-28, 28), base - h + rnd(-20, 30), rnd(16, 30), 0, TAU); c.fill(); }
    }
  } else if (kind === 'swamp') {
    const wy = H * 0.8;
    g = c.createLinearGradient(0, wy, 0, H); g.addColorStop(0, rgba(th.sky[2], 0.35)); g.addColorStop(1, 'rgba(0,20,20,0.6)');
    c.fillStyle = g; c.fillRect(0, wy, W, H - wy);
    c.strokeStyle = rgba(th.sky[2], 0.35); c.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) { const y = rnd(wy + 4, H), x = rnd(0, W), w = rnd(10, 40); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); }
    c.strokeStyle = silo; c.lineCap = 'round';
    for (let x = 0; x < W; x += rnd(5, 14)) {
      const h = rnd(40, 140); c.lineWidth = rnd(2, 4);
      c.beginPath(); c.moveTo(x, wy + 6); c.quadraticCurveTo(x + rnd(-10, 10), wy - h * 0.5, x + rnd(-14, 14), wy - h); c.stroke();
      if (R() < 0.2) { c.fillStyle = silo; c.beginPath(); c.ellipse(x, wy - h * 0.9, 3.5, 11, 0, 0, TAU); c.fill(); }
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) glowDisc(rnd(0, W), rnd(top, wy), 2, pick3(th.accent, R), 0.5);
    c.globalCompositeOperation = 'source-over';
  } else if (kind === 'aurora' || kind === 'frost') {
    c.globalCompositeOperation = 'lighter';
    const cols = kind === 'aurora' ? ['#ff6fd8', '#8a5fe0', '#5fe0ff'] : ['#5fffb0', '#5fc8ff', '#9a7fff'];
    for (let band = 0; band < 3; band++) {
      const by = top + rnd(20, 160), amp = rnd(20, 50), f = rnd(0.008, 0.02), p = R() * TAU, col = cols[band];
      for (let x = 0; x < W; x += 3) {
        const y = by + Math.sin(x * f + p) * amp, h = rnd(60, 140);
        g = c.createLinearGradient(0, y - h, 0, y);
        g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.13));
        c.fillStyle = g; c.fillRect(x, y - h, 3, h);
      }
    }
    c.globalCompositeOperation = 'source-over';
    if (kind === 'frost') {
      hills(H * 0.86, 16, shade('#cfe6ff', -0.75), 0.01);
      for (let i = 0; i < Math.round(W / 40); i++) {
        const x = rnd(0, W), h = rnd(70, 170), base = H * 0.88, w = h * 0.32;
        c.fillStyle = silo;
        for (let k = 0; k < 4; k++) { const yy = base - h + k * h * 0.22; c.beginPath(); c.moveTo(x, yy); c.lineTo(x - w * (0.4 + k * 0.2), yy + h * 0.32); c.lineTo(x + w * (0.4 + k * 0.2), yy + h * 0.32); c.fill(); }
        c.fillRect(x - 3, base - 10, 6, 14);
      }
      c.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(rnd(0, W), rnd(top, H), rnd(0.8, 2.2), 0, TAU); c.fill(); }
    } else {
      hills(H * 0.8, 26, shade(th.sky[1], -0.5), 0.009);
      hills(H * 0.9, 16, silo, 0.014);
      c.fillStyle = silo;
      for (let i = 0; i < 5; i++) {
        const x = rnd(0, W), base = H * 0.9, h = rnd(40, 90);
        c.fillRect(x - 1.5, base - h, 3, h);
        for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.4; c.beginPath(); c.ellipse(x + Math.cos(a) * 10, base - h + Math.sin(a) * 10, 9, 4, a, 0, TAU); c.fill(); }
      }
    }
  } else if (kind === 'desert') {
    const mx = rnd(W * 0.3, W * 0.7), my = H * 0.55;
    glowDisc(mx, my, 46, '#ffd9a0', 0.35);
    c.fillStyle = '#ffe9c4'; c.beginPath(); c.arc(mx, my, 46, 0, TAU); c.fill();
    hills(H * 0.74, 34, shade(th.sky[1], -0.3), 0.006);
    hills(H * 0.85, 26, shade(th.sky[1], -0.55), 0.009);
    c.fillStyle = silo; c.strokeStyle = silo; c.lineCap = 'round';
    for (let i = 0; i < Math.max(2, Math.round(W / 130)); i++) {
      const x = rnd(20, W - 20), base = H * 0.9, h = rnd(60, 120), w = h * 0.16;
      c.lineWidth = w; c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - h); c.stroke();
      c.lineWidth = w * 0.75;
      c.beginPath(); c.moveTo(x, base - h * 0.45); c.lineTo(x - w * 1.8, base - h * 0.45); c.lineTo(x - w * 1.8, base - h * 0.75); c.stroke();
      c.beginPath(); c.moveTo(x, base - h * 0.6); c.lineTo(x + w * 1.6, base - h * 0.6); c.lineTo(x + w * 1.6, base - h * 0.85); c.stroke();
    }
    c.fillRect(0, H * 0.9, W, H * 0.1);
  }
  // soft drifting bokeh over everything
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) glowDisc(rnd(0, W), rnd(top, H), rnd(2, 8), pick3(th.accent, R), rnd(0.05, 0.14));
  c.globalCompositeOperation = 'source-over';
}
function pick3(a, R) { return a[(R() * a.length) | 0]; }

function drawRoots(c, x, y, R, W, H) {
  const rnd = (a, b) => a + (b - a) * R();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const branch = (x, y, a, len, w, depth) => {
    const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
    const mx = (x + nx) / 2 + rnd(-10, 10), my = (y + ny) / 2 + rnd(-10, 10);
    c.strokeStyle = '#5a3a22'; c.lineWidth = w;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, nx, ny); c.stroke();
    c.strokeStyle = 'rgba(255,220,170,0.22)'; c.lineWidth = Math.max(1, w * 0.3);
    c.beginPath(); c.moveTo(x - 1, y - 1); c.quadraticCurveTo(mx - 1, my - 1, nx - 1, ny - 1); c.stroke();
    if (depth > 0 && w > 2.5) {
      branch(nx, ny, a + rnd(-0.7, -0.2), len * 0.7, w * 0.65, depth - 1);
      branch(nx, ny, a + rnd(0.2, 0.7), len * 0.7, w * 0.65, depth - 1);
    }
  };
  branch(x, y, Math.PI / 2 + rnd(-0.8, 0.8), rnd(30, 55), rnd(6, 9), 3);
}

function drawBark(c, x, y, s, R) {
  c.save(); c.translate(x, y); c.rotate((R() - 0.5) * 1.4);
  const w = s * 1.6, h = s * 0.7;
  c.fillStyle = 'rgba(0,0,0,0.35)'; roundRectPath(c, -w / 2 + 2, -h / 2 + 3, w, h, h * 0.35); c.fill();
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#8a5d36'); g.addColorStop(1, '#4a2e17');
  c.fillStyle = g; roundRectPath(c, -w / 2, -h / 2, w, h, h * 0.35); c.fill();
  c.strokeStyle = 'rgba(30,15,5,0.6)'; c.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const yy = -h / 2 + h * (0.18 + i * 0.16);
    c.beginPath(); c.moveTo(-w / 2 + 3, yy);
    for (let xx = -w / 2 + 3; xx < w / 2 - 3; xx += 6) c.lineTo(xx, yy + (R() - 0.5) * 3);
    c.stroke();
  }
  c.strokeStyle = 'rgba(20,10,3,0.8)'; c.lineWidth = 1.6; roundRectPath(c, -w / 2, -h / 2, w, h, h * 0.35); c.stroke();
  c.restore();
}

// ---------- art helpers ----------
function drawLeaf(c, x, y, s, rot, col, R) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const w = 0.45 + R() * 0.2;
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.moveTo(-s, 2); c.quadraticCurveTo(0, -s * w + 2, s, 2); c.quadraticCurveTo(0, s * w + 2, -s, 2); c.fill();
  c.fillStyle = col;
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * w, s, 0); c.quadraticCurveTo(0, s * w, -s, 0); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.09)';
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * w, s, 0); c.closePath(); c.fill();
  c.strokeStyle = shade(col, -0.35); c.lineWidth = 1;
  c.beginPath(); c.moveTo(-s * 1.15, 0); c.lineTo(s * 0.9, 0);
  for (let k = -0.5; k <= 0.5; k += 0.33) {
    c.moveTo(s * k, 0); c.lineTo(s * (k + 0.25), -s * w * 0.55);
    c.moveTo(s * k, 0); c.lineTo(s * (k + 0.25), s * w * 0.55);
  }
  c.stroke();
  c.restore();
}

function drawPebble(c, x, y, s, R, col) {
  const k = 11, pts = [];
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU, rr = s * (0.82 + R() * 0.32);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.78]);
  }
  const path = () => {
    c.beginPath();
    const m0 = [(pts[0][0] + pts[k - 1][0]) / 2, (pts[0][1] + pts[k - 1][1]) / 2];
    c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < k; i++) {
      const p = pts[i], n = pts[(i + 1) % k];
      c.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2);
    }
    c.closePath();
  };
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.save(); c.translate(1.5, 2.5); path(); c.fill(); c.restore();
  const g = c.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.1, x, y, s * 1.1);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(1, shade(col, -0.45));
  c.fillStyle = g; path(); c.fill();
  c.save(); path(); c.clip();
  for (let i = 0; i < s * 1.5; i++) {
    c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.18)';
    c.fillRect(x + (R() - 0.5) * s * 2, y + (R() - 0.5) * s * 1.6, 1.4, 1.4);
  }
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath(); c.ellipse(x - s * 0.3, y - s * 0.38, s * 0.35, s * 0.15, -0.4, 0, TAU); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(20,24,32,0.7)'; c.lineWidth = 1.6; path(); c.stroke();
}

function drawObject(c, kind, x, y, R, th) {
  const rnd = (a, b) => a + (b - a) * R();
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (kind === 'mushroom') {
    const s = rnd(10, 19), capCol = R() < 0.6 ? th.accent[0] : '#c9884a';
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 2, y + 1, s * 0.7, s * 0.18, 0, 0, TAU); c.fill();
    let g = c.createLinearGradient(x - s * 0.3, 0, x + s * 0.3, 0);
    g.addColorStop(0, '#d8cbb0'); g.addColorStop(0.5, '#f6ecd6'); g.addColorStop(1, '#bfae8e');
    c.fillStyle = g; roundRectPath(c, x - s * 0.27, y - s * 1.15, s * 0.54, s * 1.2, s * 0.2); c.fill();
    c.fillStyle = '#e7d7b8'; c.beginPath(); c.ellipse(x, y - s * 0.95, s * 0.85, s * 0.2, 0, 0, TAU); c.fill();
    g = c.createRadialGradient(x - s * 0.3, y - s * 1.5, s * 0.1, x, y - s, s * 1.1);
    g.addColorStop(0, shade(capCol, 0.35)); g.addColorStop(1, shade(capCol, -0.35));
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y - s * 0.98, s * 0.98, s * 0.78, 0, Math.PI, 0); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + rnd(0.3, Math.PI - 0.3), rr = rnd(0.3, 0.75);
      c.beginPath(); c.arc(x + Math.cos(a) * s * rr, y - s * 0.98 + Math.sin(a) * s * 0.65 * rr, rnd(1.5, 3.2), 0, TAU); c.fill();
    }
  } else if (kind === 'acorn') {
    const s = rnd(9, 15); c.translate(x, y); c.rotate(rnd(-1, 1));
    let g = c.createRadialGradient(-s * 0.2, -s * 0.1, 1, 0, 0, s);
    g.addColorStop(0, '#e2a85c'); g.addColorStop(1, '#8a5524');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, s * 0.15, s * 0.62, s * 0.8, 0, 0, TAU); c.fill();
    c.fillStyle = '#5e3a1c'; c.beginPath(); c.ellipse(0, -s * 0.38, s * 0.74, s * 0.42, 0, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1;
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * s * 0.2, -s * 0.38); c.lineTo(i * s * 0.2 + s * 0.15, -s * 0.72); c.stroke(); }
    c.strokeStyle = '#4a2c14'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -s * 0.78); c.lineTo(s * 0.12, -s * 1.05); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(-s * 0.22, s * 0.05, s * 0.12, s * 0.3, 0, 0, TAU); c.fill();
  } else if (kind === 'berries') {
    const s = rnd(9, 14), col = R() < 0.5 ? th.accent[0] : '#6a3fd0', n = 3 + ((R() * 4) | 0);
    c.strokeStyle = '#3a5a22'; c.lineWidth = 1.4;
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([x + rnd(-s, s), y + rnd(-s * 0.7, s * 0.7)]);
    c.beginPath(); for (const p of pts) { c.moveTo(x, y - s * 1.2); c.lineTo(p[0], p[1]); } c.stroke();
    for (const p of pts) {
      const g = c.createRadialGradient(p[0] - 2, p[1] - 2, 0.5, p[0], p[1], s * 0.45);
      g.addColorStop(0, shade(col, 0.45)); g.addColorStop(1, shade(col, -0.4));
      c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], s * 0.42, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(p[0] - s * 0.13, p[1] - s * 0.15, s * 0.09, 0, TAU); c.fill();
    }
  } else if (kind === 'flower') {
    const s = rnd(8, 13), col = th.accent[(R() * th.accent.length) | 0], n = 5 + ((R() * 3) | 0);
    const hx = x + rnd(-4, 4), hy = y - s * rnd(1.4, 2.4);
    c.strokeStyle = '#3e7a2a'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(x, y + 4); c.quadraticCurveTo(x + rnd(-6, 6), (y + hy) / 2, hx, hy); c.stroke();
    c.fillStyle = '#4f9a32'; c.beginPath(); c.ellipse(x + 4, (y + hy) / 2 + 3, 5, 2.2, -0.6, 0, TAU); c.fill();
    const a0 = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      c.fillStyle = shade(col, i % 2 ? -0.08 : 0.08);
      c.beginPath(); c.ellipse(hx + Math.cos(a) * s * 0.55, hy + Math.sin(a) * s * 0.55, s * 0.55, s * 0.3, a, 0, TAU); c.fill();
    }
    c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(hx, hy, s * 0.3, 0, TAU); c.fill();
    c.fillStyle = 'rgba(120,60,0,0.5)'; c.beginPath(); c.arc(hx + 1, hy + 1, s * 0.14, 0, TAU); c.fill();
  } else if (kind === 'twig') {
    const len = rnd(28, 64), rot = rnd(-0.7, 0.7) + (R() < 0.5 ? 0 : Math.PI);
    c.translate(x, y); c.rotate(rot);
    c.strokeStyle = '#4a2f18'; c.lineWidth = rnd(4, 6.5);
    c.beginPath(); c.moveTo(-len / 2, 0); c.quadraticCurveTo(0, rnd(-6, 6), len / 2, 0);
    const bx = rnd(-len / 4, len / 4); c.moveTo(bx, 0); c.lineTo(bx + rnd(8, 16), -rnd(8, 14)); c.stroke();
    c.strokeStyle = 'rgba(255,220,170,0.25)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-len / 2 + 2, -1.5); c.quadraticCurveTo(0, -2, len / 2 - 3, -1.5); c.stroke();
  } else if (kind === 'pinecone') {
    const s = rnd(10, 15); c.translate(x, y); c.rotate(rnd(-1.2, 1.2));
    c.fillStyle = '#5a3418'; c.beginPath(); c.ellipse(0, 0, s * 0.62, s, 0, 0, TAU); c.fill();
    for (let row = -3; row <= 3; row++) {
      const yy = row * s * 0.26, w = s * 0.6 * Math.sqrt(Math.max(0.05, 1 - (yy / s) ** 2));
      for (let k = -1; k <= 1; k++) {
        c.fillStyle = (row + k) % 2 ? '#8a5a2c' : '#a06a34';
        c.beginPath(); c.ellipse(k * w * 0.6 + (row % 2) * w * 0.3, yy, w * 0.38, s * 0.16, 0, 0, Math.PI); c.fill();
      }
    }
  } else if (kind === 'apple') {
    const s = rnd(10, 14);
    const g = c.createRadialGradient(x - s * 0.35, y - s * 0.35, 1, x, y, s * 1.1);
    g.addColorStop(0, '#ff8a7a'); g.addColorStop(0.5, '#d8283a'); g.addColorStop(1, '#7a0f1c');
    c.fillStyle = g; c.beginPath(); c.arc(x - s * 0.18, y, s * 0.78, 0, TAU); c.arc(x + s * 0.18, y, s * 0.78, 0, TAU); c.fill();
    c.strokeStyle = '#4a2c14'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - s * 0.6); c.lineTo(x + 2, y - s * 1.05); c.stroke();
    c.fillStyle = '#4f9a32'; c.beginPath(); c.ellipse(x + s * 0.35, y - s * 0.95, s * 0.35, s * 0.15, -0.5, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(x - s * 0.4, y - s * 0.3, s * 0.12, s * 0.22, 0.4, 0, TAU); c.fill();
  }
  c.restore();
}

