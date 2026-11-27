'use strict';
// Things buried in the garden:
//   Spore pod  - explodes when a blast reaches it (chains through the dirt)
//   Nectar     - a bug that reaches it swells up instantly; a blast wastes it

const POD_R = 13, NECTAR_R = 10, POD_BLAST = 74, POD_COLOR = '#9dff4a', NECTAR_COLOR = '#ffb52e';

class Item {
  constructor(type, x, y) {
    this.type = type; this.x = x; this.y = y;
    this.r = type === 'pod' ? POD_R : NECTAR_R;
    this.t = Math.random() * 10; this.vy = 0; this.dead = false; this.armed = false;
  }
  update(dt, T) {
    this.t += dt;
    // settle if the dirt under it is gone
    const below = T.solidAt(this.x, this.y + this.r + 2) || T.solidAt(this.x - this.r * 0.6, this.y + this.r) || T.solidAt(this.x + this.r * 0.6, this.y + this.r);
    if (!below && this.y < T.H - this.r) {
      this.vy = Math.min(this.vy + GRAV * dt, 600);
      this.y = Math.min(T.H - this.r, this.y + this.vy * dt);
    } else this.vy = 0;
  }
  draw(c) {
    const x = this.x, y = this.y, r = this.r;
    if (this.type === 'pod') {
      const p = 0.5 + 0.5 * Math.sin(this.t * (this.armed ? 30 : 3));
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, rgba(POD_COLOR, 0.35 + p * 0.25)); g.addColorStop(1, rgba(POD_COLOR, 0));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
      // spikes
      c.fillStyle = '#2f5a14';
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + this.t * 0.3;
        c.moveTo(x + Math.cos(a - 0.22) * r * 0.85, y + Math.sin(a - 0.22) * r * 0.85);
        c.lineTo(x + Math.cos(a) * r * 1.45, y + Math.sin(a) * r * 1.45);
        c.lineTo(x + Math.cos(a + 0.22) * r * 0.85, y + Math.sin(a + 0.22) * r * 0.85);
      }
      c.fill();
      const b = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r);
      b.addColorStop(0, '#d8ff9a'); b.addColorStop(0.5, '#5fae22'); b.addColorStop(1, '#1f4a0c');
      c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = rgba('#f4ffd0', 0.5 + p * 0.5);
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.16, 0, TAU); c.fill(); }
    } else {
      const bob = Math.sin(this.t * 2.5) * 1.5;
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x, y + bob, 0, x, y + bob, r * 2.6);
      g.addColorStop(0, rgba(NECTAR_COLOR, 0.45)); g.addColorStop(1, rgba(NECTAR_COLOR, 0));
      c.fillStyle = g; c.beginPath(); c.arc(x, y + bob, r * 2.6, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
      const yy = y + bob;
      const b = c.createRadialGradient(x - r * 0.3, yy, 1, x, yy + r * 0.2, r * 1.1);
      b.addColorStop(0, '#fff2b0'); b.addColorStop(0.5, '#ffb52e'); b.addColorStop(1, '#a85a00');
      c.fillStyle = b;
      c.beginPath(); c.moveTo(x, yy - r * 1.35);
      c.bezierCurveTo(x + r * 0.5, yy - r * 0.6, x + r, yy - r * 0.1, x + r, yy + r * 0.35);
      c.arc(x, yy + r * 0.35, r, 0, Math.PI);
      c.bezierCurveTo(x - r, yy - r * 0.1, x - r * 0.5, yy - r * 0.6, x, yy - r * 1.35);
      c.fill();
      c.strokeStyle = 'rgba(80,30,0,0.6)'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.beginPath(); c.ellipse(x - r * 0.35, yy + r * 0.1, r * 0.16, r * 0.32, 0.3, 0, TAU); c.fill();
      if (Math.sin(this.t * 4) > 0.8) { c.fillStyle = '#fff'; c.fillRect(x + r * 0.3 - 1, yy - r * 0.6 - 4, 2, 8); c.fillRect(x + r * 0.3 - 4, yy - r * 0.6 - 1, 8, 2); }
    }
  }
}

function spawnItems(T, cfg, R) {
  const items = [];
  const place = (type, n) => {
    for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
      const x = 30 + R() * (T.W - 60), y = T.topY + 60 + R() * (T.H - T.topY - 90);
      if (T.tierAt(x, y) !== SOFT) continue;
      if (items.some(o => (o.x - x) ** 2 + (o.y - y) ** 2 < 70 * 70)) continue;
      items.push(new Item(type, x, y)); i++;
    }
  };
  place('pod', cfg.pods);
  place('nectar', cfg.nectar);
  return items;
}

// Hive boss: a solid honeycomb rock that only blasts can crack
class Hive {
  constructor(x, y, hp) { this.x = x; this.y = y; this.r = 38; this.hp = hp; this.maxHp = hp; this.t = 0; this.hit = 0; this.dead = false; }
  update(dt) { this.t += dt; this.hit = Math.max(0, this.hit - dt * 3); }
  draw(c) {
    const { x, y, r } = this, dmg = 1 - this.hp / this.maxHp;
    const shake = this.hit * 4;
    const ox = x + (Math.random() - 0.5) * shake, oy = y + (Math.random() - 0.5) * shake;
    c.globalCompositeOperation = 'lighter';
    const p = 0.5 + 0.5 * Math.sin(this.t * (2 + dmg * 6));
    let g = c.createRadialGradient(ox, oy, 0, ox, oy, r * 2.4);
    g.addColorStop(0, `rgba(255,170,40,${(0.25 + dmg * 0.35 + p * 0.15).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(ox, oy, r * 2.4, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    // honeycomb cells
    const cell = r * 0.36;
    for (let q = -2; q <= 2; q++) for (let rr = -2; rr <= 2; rr++) {
      const hx = ox + cell * 1.5 * q, hy = oy + cell * Math.sqrt(3) * (rr + q / 2);
      if ((hx - ox) ** 2 + (hy - oy) ** 2 > r * r) continue;
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const px = hx + Math.cos(a) * cell, py = hy + Math.sin(a) * cell; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.closePath();
      g = c.createRadialGradient(hx - cell * 0.3, hy - cell * 0.3, 1, hx, hy, cell);
      g.addColorStop(0, '#b59a7a'); g.addColorStop(1, '#5a4632');
      c.fillStyle = g; c.fill();
      c.strokeStyle = '#2a1e12'; c.lineWidth = 2; c.stroke();
      c.fillStyle = `rgba(255,${(150 + p * 60) | 0},40,${(0.35 + dmg * 0.5).toFixed(3)})`;
      c.beginPath(); c.arc(hx, hy, cell * 0.42, 0, TAU); c.fill();
    }
    // cracks
    c.strokeStyle = `rgba(255,200,90,${(0.5 + p * 0.4).toFixed(2)})`; c.lineWidth = 2.2; c.lineCap = 'round';
    const cracks = Math.round(dmg * 6);
    for (let i = 0; i < cracks; i++) {
      const a = i * 2.4 + 0.5;
      c.beginPath(); c.moveTo(ox, oy);
      c.lineTo(ox + Math.cos(a) * r * 0.45, oy + Math.sin(a) * r * 0.45 + 4);
      c.lineTo(ox + Math.cos(a + 0.3) * r * 0.95, oy + Math.sin(a + 0.3) * r * 0.95);
      c.stroke();
    }
    if (this.hit > 0) { c.fillStyle = `rgba(255,255,255,${(this.hit * 0.5).toFixed(2)})`; c.beginPath(); c.arc(ox, oy, r, 0, TAU); c.fill(); }
    // hp pips
    const pw = 10, gap = 4, tw = this.maxHp * (pw + gap) - gap;
    for (let i = 0; i < this.maxHp; i++) {
      const px = x - tw / 2 + i * (pw + gap), py = y - r - 16;
      c.fillStyle = i < this.hp ? '#ffb52e' : 'rgba(255,255,255,0.2)';
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 1.5;
      roundRectPath(c, px, py, pw, 7, 3); c.fill(); c.stroke();
    }
  }
}
