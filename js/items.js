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
