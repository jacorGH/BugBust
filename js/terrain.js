'use strict';
// Destructible background: a "soft" layer bugs can eat (leaves, soil, objects)
// and a "hard" layer (pebbles) that only blasts can clear.
// Pixels live on canvases; a coarse cell grid mirrors them for fast game logic.

const CELL = 4;   // logical px per grid cell
const BLOCK = 8;  // cells per coarse block (for "where is food?" searches)

const THEMES = [
  { name: 'Spring Meadow', soil: ['#3d2b1a', '#24170d'], leaves: ['#5fae3e', '#79c447', '#4a8f2f', '#9bd35a', '#3f7d2a'], accent: ['#ff4f6d', '#ffd84a', '#ff9ec4'], sky: ['#0a1a35', '#2b5d8a', '#9fdcff'], pebble: '#8d939c' },
  { name: 'Autumn Floor', soil: ['#3a2414', '#21130a'], leaves: ['#d9822b', '#c4501f', '#e8b23a', '#a8361c', '#8a5a2b'], accent: ['#e8322f', '#ffdd66', '#f2e1c2'], sky: ['#160c28', '#5a2b5e', '#f29e6d'], pebble: '#9c9088' },
  { name: 'Mossy Swamp', soil: ['#1f2a1c', '#10180e'], leaves: ['#3f6b3a', '#6a8f3a', '#2f5c4a', '#8aa84a', '#4d7d5e'], accent: ['#c8ff6a', '#ff7a5c', '#e6d39a'], sky: ['#031417', '#0e3b3f', '#3fd0b0'], pebble: '#717f7a' },
  { name: 'Twilight Garden', soil: ['#261b36', '#140e1f'], leaves: ['#6b4fa8', '#8a5fc4', '#4a6fb0', '#b07ad8', '#3f4f8a'], accent: ['#ff6fd8', '#9ff0ff', '#fff1a6'], sky: ['#05030f', '#21124a', '#8a5fe0'], pebble: '#7d7894' },
  { name: 'Frost Hollow', soil: ['#2b3542', '#19212b'], leaves: ['#b8d8e8', '#8fb8d0', '#d8eef5', '#6f9fbf', '#a0c8c0'], accent: ['#ff5f8f', '#bfe8ff', '#ffffff'], sky: ['#020814', '#0f2a4a', '#7fc4ff'], pebble: '#9ba5b2' },
  { name: 'Desert Bloom', soil: ['#5a3a22', '#382313'], leaves: ['#c9a24a', '#8fae4a', '#d8c27a', '#6f9a3a', '#e0b060'], accent: ['#ff4a6e', '#ffb03a', '#fff0c0'], sky: ['#1a0a0a', '#6a2a1a', '#ffb060'], pebble: '#a38c79' }
];

class Terrain {
  constructor(W, H, dpr, topY, cfg, rng) {
    this.W = W; this.H = H; this.dpr = dpr; this.topY = topY;
    this.theme = cfg.theme;
    this.gw = Math.ceil(W / CELL); this.gh = Math.ceil(H / CELL);
    this.soft = new Uint8Array(this.gw * this.gh);
    this.hard = new Uint8Array(this.gw * this.gh);
    this.bw = Math.ceil(this.gw / BLOCK); this.bh = Math.ceil(this.gh / BLOCK);
    this.blockSoft = new Uint16Array(this.bw * this.bh);
    [this.bgC, this.bgX] = makeCanvas(W, H, dpr);
    [this.softC, this.softX] = makeCanvas(W, H, dpr);
    [this.hardC, this.hardX] = makeCanvas(W, H, dpr);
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

    // --- revealed background (what you uncover) ---
    let c = this.bgX;
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.3, th.sky[1]); g.addColorStop(1, shade(th.sky[1], -0.55));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.9).toFixed(2)})`;
      const s = rnd(0.6, 1.9);
      c.fillRect(rnd(0, W), rnd(0, H * 0.85), s, s);
    }
    const ox = rnd(W * 0.2, W * 0.8), oy = H * rnd(0.35, 0.6);
    g = c.createRadialGradient(ox, oy, 0, ox, oy, W * 0.55);
    g.addColorStop(0, rgba(th.sky[2], 0.28)); g.addColorStop(1, rgba(th.sky[2], 0));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 55; i++) {
      const x = rnd(0, W), y = rnd(0, H), r = rnd(5, 38), col = pick(th.accent);
      g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(col, rnd(0.08, 0.26))); g.addColorStop(0.7, rgba(col, 0.05)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    // glowing crystal cavern hidden under the garden
    const gems = ['#ff2f5b', '#2f7bff', '#1fd17a', '#ffbf1f', '#b35cff', '#22e3e0'];
    const nClusters = Math.round(W / 70) + 3;
    for (let i = 0; i < nClusters; i++) {
      const bottom = i < Math.round(W / 70);
      const cx = bottom ? (i + R()) * (W / Math.round(W / 70)) : rnd(20, W - 20);
      const cy = bottom ? H + 4 : rnd(top + 60, H - 60);
      drawCrystals(c, cx, cy, rnd(14, 30) * (bottom ? 1.3 : 0.8), pick(gems), R, !bottom);
    }
    // distant silhouette grass at bottom of the reveal
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < W; x += rnd(3, 7)) {
      const h = rnd(20, 70);
      c.beginPath(); c.moveTo(x - 2, H); c.quadraticCurveTo(x + rnd(-4, 4), H - h * 0.6, x + rnd(-10, 10), H - h); c.lineTo(x + 2, H); c.fill();
    }

    // --- soft layer: soil ---
    c = this.softX;
    c.beginPath(); c.moveTo(-5, H + 5);
    for (let x = -5; x <= W + 6; x += 6) c.lineTo(x, edge(x));
    c.lineTo(W + 6, H + 5); c.closePath();
    g = c.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, th.soil[0]); g.addColorStop(1, th.soil[1]);
    c.fillStyle = g; c.fill();
    const specks = (W * H) / 160;
    for (let i = 0; i < specks; i++) {
      const x = rnd(0, W), y = rnd(top - 20, H);
      if (y < edge(x) + 3) continue;
      c.fillStyle = R() < 0.55 ? 'rgba(0,0,0,0.25)' : 'rgba(255,235,210,0.07)';
      c.fillRect(x, y, rnd(1, 3), rnd(1, 3));
    }
    // roots
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let x = rnd(0, W), y = rnd(top + 20, H);
      c.strokeStyle = rgba('#e8d2b0', rnd(0.06, 0.14)); c.lineWidth = rnd(1, 2.6);
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { const nx = x + rnd(-40, 40), ny = y + rnd(-10, 40); c.quadraticCurveTo((x + nx) / 2 + rnd(-15, 15), (y + ny) / 2, nx, ny); x = nx; y = ny; }
      c.stroke();
    }
    // leaf litter
    const nLeaves = Math.floor((W * (H - top)) / 520);
    for (let i = 0; i < nLeaves; i++) {
      const x = rnd(-10, W + 10), e = edge(x);
      const y = e - 3 + Math.pow(R(), 0.85) * (H - e + 14);
      drawLeaf(c, x, y, rnd(7, 17), R() * TAU, pick(th.leaves), R);
    }
    // grass along the top edge
    for (let x = 0; x < W; x += rnd(2, 5)) {
      const e = edge(x) + 4, h = rnd(5, 17);
      c.strokeStyle = shade(pick(th.leaves), rnd(-0.25, 0.1)); c.lineWidth = rnd(1.3, 2.6);
      c.beginPath(); c.moveTo(x, e); c.quadraticCurveTo(x + rnd(-3, 3), e - h * 0.6, x + rnd(-6, 6), e - h); c.stroke();
    }
    // objects
    const kinds = ['mushroom', 'acorn', 'berries', 'flower', 'twig', 'mushroom', 'pinecone', 'apple', 'flower', 'acorn'];
    for (let i = 0; i < cfg.objects; i++) {
      const k = pick(kinds), x = rnd(28, W - 28), e = edge(x);
      const onTop = (k === 'mushroom' || k === 'flower') && R() < 0.55;
      const y = onTop ? e + 3 : rnd(e + 34, H - 26);
      drawObject(c, k, x, y, R, th);
    }

    // --- hard layer: pebbles ---
    c = this.hardX;
    for (let i = 0; i < cfg.pebbles; i++) {
      const x = rnd(24, W - 24), e = edge(x);
      const s = rnd(11, 22) * (i % 4 === 0 ? 1.45 : 1);
      drawPebble(c, x, rnd(e + 40, H - 22), s, R, th.pebble);
    }
    // carve soft underneath hard so the two layers never overlap
    const sx = this.softX;
    sx.globalCompositeOperation = 'destination-out';
    sx.drawImage(this.hardC, 0, 0, W, H);
    sx.globalCompositeOperation = 'source-over';
  }

  _sample() {
    const { gw, gh, dpr } = this;
    const sw = this.softC.width, sh = this.softC.height;
    const sd = this.softX.getImageData(0, 0, sw, sh).data;
    const hd = this.hardX.getImageData(0, 0, sw, sh).data;
    let sc = 0, hc = 0;
    for (let cy = 0; cy < gh; cy++) {
      const py = Math.min(sh - 1, ((cy * CELL + CELL * 0.5) * dpr) | 0);
      for (let cx = 0; cx < gw; cx++) {
        const px = Math.min(sw - 1, ((cx * CELL + CELL * 0.5) * dpr) | 0);
        const a = (py * sw + px) * 4 + 3, i = cy * gw + cx;
        if (hd[a] > 110) { this.hard[i] = 1; hc++; }
        else if (sd[a] > 110) {
          this.soft[i] = 1; sc++;
          this.blockSoft[((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0)]++;
        }
      }
    }
    this.softCount = sc; this.hardCount = hc; this.total = Math.max(1, sc + hc);
  }

  // ---------- queries ----------
  _idx(x, y) {
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0;
    if (x < 0 || y < 0 || cx >= this.gw || cy >= this.gh) return -1;
    return cy * this.gw + cx;
  }
  softAt(x, y) { const i = this._idx(x, y); return i >= 0 && this.soft[i] === 1; }
  hardAt(x, y) { const i = this._idx(x, y); return i >= 0 && this.hard[i] === 1; }
  solidAt(x, y) { const i = this._idx(x, y); return i >= 0 && (this.soft[i] === 1 || this.hard[i] === 1); }

  // fraction of soft cells in a square around (x,y)
  foodAround(x, y, rad) {
    const x0 = Math.max(0, ((x - rad) / CELL) | 0), x1 = Math.min(this.gw - 1, ((x + rad) / CELL) | 0);
    const y0 = Math.max(0, ((y - rad) / CELL) | 0), y1 = Math.min(this.gh - 1, ((y + rad) / CELL) | 0);
    let n = 0, t = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { t++; n += this.soft[cy * this.gw + cx]; }
    return t ? n / t : 0;
  }

  nearestFood(x, y) {
    let best = -1, bd = Infinity;
    const bs = BLOCK * CELL;
    for (let b = 0; b < this.blockSoft.length; b++) {
      const n = this.blockSoft[b];
      if (n < 3) continue;
      const bx = ((b % this.bw) + 0.5) * bs, by = (((b / this.bw) | 0) + 0.5) * bs;
      const d = (bx - x) ** 2 + (by - y) ** 2 - n * 6;
      if (d < bd) { bd = d; best = b; }
    }
    if (best < 0) return null;
    // aim at an actual soft cell inside that block
    const bx0 = (best % this.bw) * BLOCK, by0 = ((best / this.bw) | 0) * BLOCK;
    let tx = (bx0 + BLOCK / 2) * CELL, ty = (by0 + BLOCK / 2) * CELL, td = Infinity;
    for (let cy = by0; cy < Math.min(this.gh, by0 + BLOCK); cy++)
      for (let cx = bx0; cx < Math.min(this.gw, bx0 + BLOCK); cx++)
        if (this.soft[cy * this.gw + cx]) {
          const px = (cx + 0.5) * CELL, py = (cy + 0.5) * CELL, d = (px - x) ** 2 + (py - y) ** 2;
          if (d < td) { td = d; tx = px; ty = py; }
        }
    return { x: tx, y: ty };
  }

  progress() { return 1 - (this.softCount + this.hardCount) / this.total; }

  // ---------- destruction ----------
  _clear(x, y, r, layer, counterKey) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(this.gw - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(this.gh - 1, Math.floor((y + r) / CELL));
    const r2 = r * r; let n = 0;
    for (let cy = y0; cy <= y1; cy++) {
      const dy = (cy + 0.5) * CELL - y;
      for (let cx = x0; cx <= x1; cx++) {
        const dx = (cx + 0.5) * CELL - x;
        if (dx * dx + dy * dy > r2) continue;
        const i = cy * this.gw + cx;
        if (layer[i]) {
          layer[i] = 0; n++;
          if (layer === this.soft) this.blockSoft[((cy / BLOCK) | 0) * this.bw + ((cx / BLOCK) | 0)]--;
        }
      }
    }
    this[counterKey] -= n;
    return n;
  }

  // a bug bite: soft only, chewed dark rim
  eat(x, y, r) {
    const n = this._clear(x, y, r, this.soft, 'softCount');
    const c = this.softX;
    if (n > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(18,9,3,0.3)';
      c.beginPath(); c.arc(x, y, r + 3, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    return n;
  }

  // a bust: clears both layers, scorched rim
  blast(x, y, r) {
    const n = this._clear(x, y, r, this.soft, 'softCount') + this._clear(x, y, r, this.hard, 'hardCount');
    for (const c of [this.softX, this.hardX]) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(10,4,0,0.32)';
      c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    return n;
  }

  drawBg(ctx) { ctx.drawImage(this.bgC, 0, 0, this.W, this.H); }
  drawFg(ctx) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    ctx.drawImage(this.softC, 0, 0, this.W, this.H);
    ctx.drawImage(this.hardC, 0, 0, this.W, this.H);
    ctx.globalAlpha = 1;
  }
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

function drawCrystals(c, x, y, s, col, R, floating) {
  const rnd = (a, b) => a + (b - a) * R();
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y - s, 0, x, y - s, s * 3);
  g.addColorStop(0, rgba(col, 0.38)); g.addColorStop(1, rgba(col, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y - s, s * 3, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over';
  const n = floating ? 3 + ((R() * 2) | 0) : 4 + ((R() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + rnd(-0.75, 0.75), len = s * rnd(1.1, 2.6), w = s * rnd(0.25, 0.42);
    c.save(); c.translate(x + rnd(-s * 0.5, s * 0.5), y); c.rotate(a + Math.PI / 2);
    const tip = -len, sh = len * 0.22;
    // left face / right face for a faceted prism look
    c.fillStyle = shade(col, 0.15);
    c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, tip + sh); c.lineTo(0, tip); c.lineTo(0, 0); c.closePath(); c.fill();
    c.fillStyle = shade(col, -0.35);
    c.beginPath(); c.moveTo(w, 0); c.lineTo(w, tip + sh); c.lineTo(0, tip); c.lineTo(0, 0); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(-w * 0.55, -len * 0.1); c.lineTo(-w * 0.55, tip + sh * 1.3); c.lineTo(-w * 0.3, tip + sh * 1.1); c.lineTo(-w * 0.3, -len * 0.1); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, tip + sh); c.lineTo(0, tip); c.lineTo(w, tip + sh); c.lineTo(w, 0); c.stroke();
    c.restore();
  }
  c.restore();
}
