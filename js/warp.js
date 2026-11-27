'use strict';
// Free-transform warp for sprite parts (shared by the game and the Rig Tool).
// A shape is { sx, sy, skew, taper, lift, corners: [[dx,dy] x4] } applied to the image's unit square.
// The tail is the left side of a rear (bugs face right).

const WARP_M = 1.8; // baked canvas is 1.8x the source so stretched art has room

function warpIsIdentity(sh) {
  if (!sh) return true;
  const c = sh.corners || [];
  return (sh.sx ?? 1) === 1 && (sh.sy ?? 1) === 1 && !sh.skew && !sh.taper && !sh.lift && !c.some(p => p && (p[0] || p[1]));
}

// warped positions of the unit square's corners: TL, TR, BR, BL (normalized, can go outside 0..1)
function warpCorners(sh) {
  sh = sh || {};
  const sx = sh.sx ?? 1, sy = sh.sy ?? 1, skew = sh.skew || 0, taper = sh.taper || 0, lift = sh.lift || 0;
  const base = [[0, 0], [1, 0], [1, 1], [0, 1]];
  return base.map(([x, y], i) => {
    let X = 0.5 + (x - 0.5) * sx, Y = 0.5 + (y - 0.5) * sy;
    X += (0.5 - y) * skew;                           // slant: top slides one way, bottom the other
    if (x === 0) { Y = 0.5 + (Y - 0.5) * (1 - taper); Y -= lift; } // tail end: narrower / raised
    const d = (sh.corners || [])[i] || [0, 0];
    return [X + d[0], Y + d[1]];
  });
}

// bilinear map of a source point (u,v in 0..1) through the warped corners
function warpPoint(C, u, v) {
  const top = [C[0][0] + (C[1][0] - C[0][0]) * u, C[0][1] + (C[1][1] - C[0][1]) * u];
  const bot = [C[3][0] + (C[2][0] - C[3][0]) * u, C[3][1] + (C[2][1] - C[3][1]) * u];
  return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
}

// draw one textured triangle (src -> dst) with a tiny overlap to hide seams
function warpTri(ctx, img, s0, s1, s2, d0, d1, d2) {
  const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  if (!den) return;
  const a = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
  const c = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
  const b = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
  const d = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
  const e = d0[0] - a * s0[0] - c * s0[1], f = d0[1] - b * s0[0] - d * s0[1];
  const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3;
  const grow = p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * 0.7, p[1] + dy / l * 0.7]; };
  const [g0, g1, g2] = [grow(d0), grow(d1), grow(d2)];
  ctx.save();
  ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.closePath(); ctx.clip();
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

// bake a warped copy. Returns { canvas, M } where the source square sits centred in an M-times-bigger canvas.
function bakeWarp(img, sh, N = 12) {
  if (warpIsIdentity(sh)) return { canvas: img, M: 1 };
  const S = img.width, M = WARP_M, size = Math.round(S * M), off = (size - S) / 2;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const C = warpCorners(sh);
  const P = (u, v) => { const p = warpPoint(C, u, v); return [p[0] * S + off, p[1] * S + off]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    const s00 = [u0 * S, v0 * S], s10 = [u1 * S, v0 * S], s11 = [u1 * S, v1 * S], s01 = [u0 * S, v1 * S];
    const d00 = P(u0, v0), d10 = P(u1, v0), d11 = P(u1, v1), d01 = P(u0, v1);
    warpTri(ctx, img, s00, s10, s11, d00, d10, d11);
    warpTri(ctx, img, s00, s11, s01, d00, d11, d01);
  }
  return { canvas: cv, M };
}

// where a source-image point (anchor) lands in the baked canvas, normalized to the baked size
function warpAnchor(sh, M, ax, ay) {
  if (M === 1) return [ax, ay];
  const p = warpPoint(warpCorners(sh), ax, ay), o = (M - 1) / 2;
  return [(p[0] + o) / M, (p[1] + o) / M];
}
