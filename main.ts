// Cutest Kitten Picture Showdown — entry program (program/v1, Node 22, stdlib only).
//
// The program renders ONE original kitten picture at run time, entirely in
// memory, with a small procedural rasterizer written below: warm gradient
// background, a woven basket with a blanket, a ginger tabby kitten with big
// amber eyes, a yarn ball and a butterfly. No network, no files read, no
// pre-made image — the picture exists only because this program draws it.
// Output: a 1024x1024 PNG at $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
// Deterministic: same bytes on every run (fixed seed, no time/random input).
//
// Judge brief (from competition.yaml): warmth first, craft second — a kitten
// that reads endearing at a glance, warm expression/eyes, clean composition
// and light, one small fresh scene (kitten in a basket with yarn), instant read.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ---------------------------------------------------------------- RNG (fixed)
// mulberry32 — deterministic, so two runs are byte-identical.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261202);

// ---------------------------------------------------------------- colours
type RGB = [number, number, number];
type RGBA = [number, number, number, number]; // 0-255, a 0-255
function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const sstep = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- canvas
// Rendered at 2x (2048) and box-downsampled to 1024 for anti-aliasing.
// All drawing coordinates are in 1024-space; the canvas scales internally.
const W = 1024, H = 1024, SS = 2, IW = W * SS, IH = H * SS;

type Paint = (x: number, y: number) => RGBA;

class Canvas {
  data = new Uint8ClampedArray(IW * IH * 4);
  constructor() { // opaque warm white base (fully covered by the scene anyway)
    for (let i = 0; i < IW * IH; i++) {
      this.data[i * 4 + 3] = 255;
    }
  }
  blend(ix: number, iy: number, r: number, g: number, b: number, a: number): void {
    if (ix < 0 || iy < 0 || ix >= IW || iy >= IH || a <= 0) return;
    const o = (iy * IW + ix) * 4;
    const d = this.data;
    const ia = 1 - a;
    d[o] = Math.round(r * a + d[o] * ia);
    d[o + 1] = Math.round(g * a + d[o + 1] * ia);
    d[o + 2] = Math.round(b * a + d[o + 2] * ia);
  }
  // Filled ellipse. paint(x, y) gives [r,g,b,a] in 1024-space coords.
  ellipse(cx: number, cy: number, rx: number, ry: number, paint: Paint): void {
    const x0 = Math.max(0, Math.floor((cx - rx) * SS));
    const x1 = Math.min(IW - 1, Math.ceil((cx + rx) * SS));
    const y0 = Math.max(0, Math.floor((cy - ry) * SS));
    const y1 = Math.min(IH - 1, Math.ceil((cy + ry) * SS));
    for (let iy = y0; iy <= y1; iy++) {
      const py = iy / SS;
      const dy = (py - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 >= 1) continue;
      for (let ix = x0; ix <= x1; ix++) {
        const px = ix / SS;
        const dx = (px - cx) / rx;
        const d = dx * dx + dy2;
        if (d >= 1) continue;
        const edge = 1 - sstep((d - 0.965) / 0.035);
        if (edge <= 0) continue;
        const c = paint(px, py);
        this.blend(ix, iy, c[0], c[1], c[2], (c[3] / 255) * edge);
      }
    }
  }
  circle(cx: number, cy: number, r: number, paint: Paint): void {
    this.ellipse(cx, cy, r, r, paint);
  }
  solid(rgb: RGB, a = 255): Paint {
    return () => [rgb[0], rgb[1], rgb[2], a];
  }
  // Filled polygon (even-odd), 1024-space points.
  poly(points: Array<[number, number]>, paint: Paint): void {
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [x, y] of points) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const x0 = Math.max(0, Math.floor(minX * SS));
    const x1 = Math.min(IW - 1, Math.ceil(maxX * SS));
    const y0 = Math.max(0, Math.floor(minY * SS));
    const y1 = Math.min(IH - 1, Math.ceil(maxY * SS));
    for (let iy = y0; iy <= y1; iy++) {
      const py = (iy + 0.5) / SS;
      for (let ix = x0; ix <= x1; ix++) {
        const px = (ix + 0.5) / SS;
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [xi, yi] = points[i]; const [xj, yj] = points[j];
          if ((yi > py) !== (yj > py) &&
              px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (!inside) continue;
        const c = paint(px, py);
        this.blend(ix, iy, c[0], c[1], c[2], c[3] / 255);
      }
    }
  }
  // Thick line segment, 1024-space, soft edge.
  line(x1: number, y1: number, x2: number, y2: number, w: number, rgb: RGB, a = 255): void {
    const r = w / 2 + 1.5;
    const x0 = Math.max(0, Math.floor((Math.min(x1, x2) - r) * SS));
    const x1p = Math.min(IW - 1, Math.ceil((Math.max(x1, x2) + r) * SS));
    const y0 = Math.max(0, Math.floor((Math.min(y1, y2) - r) * SS));
    const y1p = Math.min(IH - 1, Math.ceil((Math.max(y1, y2) + r) * SS));
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    for (let iy = y0; iy <= y1p; iy++) {
      const py = iy / SS;
      for (let ix = x0; ix <= x1p; ix++) {
        const px = ix / SS;
        let t = ((px - x1) * dx + (py - y1) * dy) / len2;
        t = clamp(t, 0, 1);
        const qx = x1 + t * dx, qy = y1 + t * dy;
        const dist = Math.hypot(px - qx, py - qy);
        const edge = 1 - sstep((dist - (w / 2 - 0.8)) / 1.6);
        if (edge <= 0) continue;
        this.blend(ix, iy, rgb[0], rgb[1], rgb[2], (a / 255) * edge);
      }
    }
  }
  // Arc band: ring segment centred (cx,cy), radius R, angles a0..a1 (radians).
  arc(cx: number, cy: number, R: number, a0: number, a1: number, w: number, rgb: RGB, a = 255): void {
    const r = R + w / 2 + 2;
    const x0 = Math.max(0, Math.floor((cx - r) * SS));
    const x1p = Math.min(IW - 1, Math.ceil((cx + r) * SS));
    const y0 = Math.max(0, Math.floor((cy - r) * SS));
    const y1p = Math.min(IH - 1, Math.ceil((cy + r) * SS));
    const norm = (t: number) => { while (t < 0) t += Math.PI * 2; while (t >= Math.PI * 2) t -= Math.PI * 2; return t; };
    const span = norm(a1 - a0);
    for (let iy = y0; iy <= y1p; iy++) {
      const py = iy / SS;
      for (let ix = x0; ix <= x1p; ix++) {
        const px = ix / SS;
        const dx = px - cx, dy = py - cy;
        const rr = Math.hypot(dx, dy);
        const dr = Math.abs(rr - R);
        if (dr > w / 2 + 1.2) continue;
        const ang = norm(Math.atan2(dy, dx) - a0);
        if (ang > span) continue;
        const edge = 1 - sstep((dr - (w / 2 - 0.8)) / 1.6);
        if (edge <= 0) continue;
        this.blend(ix, iy, rgb[0], rgb[1], rgb[2], (a / 255) * edge);
      }
    }
  }
  // Elliptical arc band: sample the ellipse and join with thick segments.
  ellipseArc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, rgb: RGB, a = 255): void {
    const N = 72;
    let px = cx + Math.cos(a0) * rx, py = cy + Math.sin(a0) * ry;
    for (let i = 1; i <= N; i++) {
      const t = a0 + ((a1 - a0) * i) / N;
      const qx = cx + Math.cos(t) * rx, qy = cy + Math.sin(t) * ry;
      this.line(px, py, qx, qy, w, rgb, a);
      px = qx; py = qy;
    }
  }
  // Box-downsample 2x2 -> 1024x1024 RGB.
  downsample(): Buffer {
    const out = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let r = 0, g = 0, b = 0;
        for (let sy = 0; sy < SS; sy++) {
          for (let sx = 0; sx < SS; sx++) {
            const o = ((y * SS + sy) * IW + (x * SS + sx)) * 4;
            r += this.data[o]; g += this.data[o + 1]; b += this.data[o + 2];
          }
        }
        const n = SS * SS, o = (y * W + x) * 3;
        out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n);
      }
    }
    return out;
  }
}

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  return dx * dx + dy * dy < 1;
};

// ---------------------------------------------------------------- palette
const FUR = hex("#F2A65A");        // ginger base
const FUR_DARK = hex("#D97E2B");   // tabby stripes
const FUR_LIGHT = hex("#F9C98A");  // light fur
const CREAM = hex("#FDEBD2");      // chest / muzzle
const PINK_EAR = hex("#F6A8A0");
const NOSE = hex("#E86A7A");
const EYE_AMBER = hex("#E8A020");
const EYE_AMBER_D = hex("#B97A10");
const DARK = hex("#5A3A22");       // outlines / pupils / mouth
const BASKET = hex("#C98F4E");
const BASKET_D = hex("#9A6530");
const BASKET_L = hex("#DCA964");
const BLANKET = hex("#FFF6E8");
const BLANKET_S = hex("#F6D9B0");
const YARN = hex("#D94F3D");
const YARN_D = hex("#A93226");

// Short fur stroke: a thin line in a slightly darker/lighter fur tone.
function furStroke(cv: Canvas, x: number, y: number, ang: number, len: number, dark: boolean): void {
  const c = dark ? mix(FUR, FUR_DARK, 0.55) : mix(FUR, FUR_LIGHT, 0.6);
  const a = Math.round(255 * (0.10 + rand() * 0.10));
  cv.line(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 1.6, c, a);
}

// Fur texture inside an ellipse region: strokes follow the local flow
// (outward from the region centre, slightly curved by randomness).
function furPatch(cv: Canvas, cx: number, cy: number, rx: number, ry: number, n: number, baseAng: number): void {
  for (let i = 0; i < n; i++) {
    const x = cx + (rand() * 2 - 1) * rx * 0.96;
    const y = cy + (rand() * 2 - 1) * ry * 0.96;
    if (!inEllipse(x, y, cx, cy, rx, ry)) continue;
    const flow = Math.atan2(y - cy, x - cx);
    const ang = baseAng === 0 ? flow + (rand() - 0.5) * 0.7 : baseAng + (rand() - 0.5) * 0.5;
    furStroke(cv, x, y, ang, 6 + rand() * 9, rand() < 0.55);
  }
}

// ---------------------------------------------------------------- scene
function drawScene(cv: Canvas): void {
  // 1. Warm background: peach-cream vertical gradient + sun glow top-left.
  const bgTop = hex("#FDE9CF"), bgBot = hex("#F6C08D");
  const sunC = hex("#FFF3D6");
  cv.ellipse(512, 512, 760, 760, (x, y) => {
    const t = clamp(y / H, 0, 1);
    const base = mix(bgTop, bgBot, t * t * 0.6 + t * 0.4);
    const ds = Math.hypot(x - 300, y - 200) / 420;
    const glow = Math.max(0, 1 - ds);
    const c = mix(base, sunC, glow * glow * 0.55);
    return [c[0], c[1], c[2], 255];
  });
  // Soft bokeh dots, deterministic.
  for (let i = 0; i < 16; i++) {
    const x = 40 + rand() * 944, y = 40 + rand() * 620;
    const r = 7 + rand() * 22;
    const white = rand() < 0.6;
    cv.circle(x, y, r, cv.solid(white ? hex("#FFF6E0") : hex("#F8C98F"), Math.round(255 * (0.10 + rand() * 0.10))));
  }

  // 2. Ground shadow under the basket (fake-blurred stacked ellipses).
  for (let i = 0; i < 4; i++) {
    cv.ellipse(512, 942, 330 + i * 14, 36 + i * 5, cv.solid(hex("#8A5A30"), Math.round(255 * (0.10 - i * 0.02))));
  }

  // 3. Yarn ball (right, clear of the basket) with wound arcs + highlight.
  cv.circle(845, 878, 62, (x, y) => {
    const d = Math.hypot(x - 845, y - 878) / 62;
    return [...mix(YARN_D, YARN, clamp(1 - d, 0, 1) * 0.7 + 0.3), 255] as RGBA;
  });
  for (let k = 0; k < 4; k++) {
    cv.arc(845, 878, 15 + k * 11, 0.4 + k * 0.9, 2.6 + k * 0.9, 6, YARN_D, 150);
    cv.arc(845, 878, 20 + k * 10, 3.4 + k * 0.7, 5.6 + k * 0.7, 5, mix(YARN, hex("#E87A68"), 0.5), 120);
  }
  cv.ellipse(822, 854, 22, 15, cv.solid(hex("#F2A08F"), 130));
  // (The loose strand is drawn later, after the basket, so it lies visibly
  // across the basket front from the ball to the kitten's paw.)

  // 4. Basket: body, dark interior, horizontal weave bands, rim.
  // The body sits low so the kitten reads as sitting IN it, paws on its front.
  cv.ellipse(512, 815, 305, 118, (x, y) => {
    const t = clamp((y - 697) / 236, 0, 1);
    return [...mix(BASKET_L, BASKET_D, t), 255] as RGBA;
  });
  // Horizontal weave bands: straight bars clipped to the body's ellipse.
  for (const yy of [760, 820, 880]) {
    const dy = (yy - 815) / 118;
    const hw = 305 * Math.sqrt(Math.max(0, 1 - dy * dy)) - 10;
    cv.line(512 - hw, yy, 512 + hw, yy, 13, BASKET_D, 95);
  }
  // Vertical weave ticks (alternating offset per band).
  for (let bx = -280; bx <= 280; bx += 40) {
    const top = 720 + Math.abs(bx) * 0.10;
    cv.line(512 + bx, top, 512 + bx, top + 34, 7, BASKET_D, 90);
    cv.line(512 + bx + 20, top + 62, 512 + bx + 20, top + 96, 7, BASKET_D, 90);
  }
  // Interior opening (dark) — the blanket + kitten sit in it.
  cv.ellipse(512, 700, 285, 40, cv.solid(hex("#6E4218"), 255));

  // 5. Blanket: a soft cream band peeking out at the kitten's sides.
  cv.ellipse(512, 702, 250, 34, (x, y) => {
    const t = clamp((y - 668) / 68, 0, 1);
    return [...mix(BLANKET, BLANKET_S, t * 0.8), 255] as RGBA;
  });
  // Blanket stripes (shallow elliptical arcs).
  cv.ellipseArc(512, 702, 215, 28, Math.PI * 1.12, Math.PI * 1.88, 8, hex("#F3B98A"), 140);
  cv.ellipseArc(512, 702, 232, 31, Math.PI * 1.12, Math.PI * 1.88, 6, hex("#F3B98A"), 110);

  // Basket rim front edge (shallow ellipse), drawn BEFORE the kitten so the
  // kitten's body covers its middle and only the side segments show.
  cv.ellipseArc(512, 700, 292, 44, Math.PI * 0.12, Math.PI * 0.88, 16, BASKET_L, 255);
  cv.ellipseArc(512, 700, 292, 44, Math.PI * 0.12, Math.PI * 0.88, 6, BASKET_D, 130);

  // 6. Tail curling out of the basket on the LEFT with a little hook,
  // striped; drawn after the basket, before the kitten covers its start.
  const tailPts: Array<[number, number, number]> = [
    [352, 800, 30], [292, 848, 28], [240, 876, 25], [208, 862, 22], [210, 832, 19],
  ];
  for (let i = 1; i < tailPts.length; i++) {
    const [x1, y1, r1] = tailPts[i - 1]; const [x2, y2, r2] = tailPts[i];
    cv.line(x1, y1, x2, y2, r1 + r2, FUR, 255);
  }
  for (const [x, y, r] of tailPts) cv.circle(x, y, r, cv.solid(FUR, 255));
  for (const [x, y, r] of [[292, 848, 28], [240, 876, 25]] as Array<[number, number, number]>) {
    cv.arc(x, y, r * 0.72, -0.4, 1.2, 8, FUR_DARK, 170);
  }
  furPatch(cv, 260, 860, 80, 36, 110, 0);

  // 7. Kitten body / chest, emerging from the blanket.
  cv.ellipse(512, 736, 196, 148, (x, y) => {
    const t = clamp((y - 600) / 280, 0, 1);
    return [...mix(FUR_LIGHT, FUR, t * 0.75), 255] as RGBA;
  });
  cv.ellipse(512, 758, 100, 88, cv.solid(CREAM, 255));
  cv.arc(512, 736, 150, Math.PI * 1.15, Math.PI * 1.85, 12, FUR_DARK, 130);
  furPatch(cv, 512, 736, 190, 142, 500, Math.PI / 2);

  // 8. Ears (behind the head): outer fur triangles, pink inner.
  cv.poly([[322, 402], [384, 288], [462, 392]], cv.solid(FUR, 255));
  cv.poly([[702, 402], [640, 288], [562, 392]], cv.solid(FUR, 255));
  cv.poly([[352, 388], [388, 318], [438, 384]], cv.solid(PINK_EAR, 255));
  cv.poly([[672, 388], [636, 318], [586, 384]], cv.solid(PINK_EAR, 255));
  furPatch(cv, 390, 350, 55, 45, 70, -0.6);
  furPatch(cv, 634, 350, 55, 45, 70, 0.6);

  // 9. Head.
  cv.ellipse(512, 478, 180, 166, (x, y) => {
    const d = Math.hypot((x - 512) / 180, (y - 478) / 166);
    return [...mix(FUR_LIGHT, FUR, clamp(d, 0, 1) * 0.85), 255] as RGBA;
  });
  // Soft rim for definition.
  cv.arc(512, 478, 176, 0, Math.PI * 2, 5, hex("#C97A2E"), 60);
  // Cheeks + muzzle (cream).
  cv.ellipse(436, 540, 74, 56, cv.solid(CREAM, 235));
  cv.ellipse(588, 540, 74, 56, cv.solid(CREAM, 235));
  cv.ellipse(512, 556, 92, 58, cv.solid(CREAM, 255));
  // Forehead tabby stripes.
  for (const [sx, rot] of [[468, -0.35], [512, 0], [556, 0.35]] as Array<[number, number]>) {
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let k = -1; k <= 1; k++) {
      const ox = k * 7 * c, oy = k * 7 * s;
      cv.line(sx + ox - 5 * s, 392 + oy - 5 * c, sx + ox + 5 * s, 420 + oy + 5 * c, 9, FUR_DARK, 200);
    }
  }
  furPatch(cv, 512, 478, 176, 162, 1100, 0);

  // 10. Eyes — big, amber, glossy: the melt factor. Slight upward gaze.
  for (const ex of [444, 580]) {
    // Eye outline + iris + pupil + highlights.
    cv.circle(ex, 466, 55, cv.solid(hex("#7A4A1A"), 255));
    cv.circle(ex, 466, 50, (x, y) => {
      const d = Math.hypot(x - ex, y - 466) / 50;
      return [...mix(EYE_AMBER, EYE_AMBER_D, clamp(d, 0, 1)), 255] as RGBA;
    });
    // Iris striations (thin darker spokes).
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.2;
      cv.line(ex + Math.cos(a) * 24, 466 + Math.sin(a) * 24,
              ex + Math.cos(a) * 48, 466 + Math.sin(a) * 48, 2.5, EYE_AMBER_D, 120);
    }
    cv.ellipse(ex, 468, 21, 27, cv.solid(hex("#241708"), 255));
    cv.circle(ex - 16, 448, 13, cv.solid(hex("#FFFFFF"), 235));
    cv.circle(ex + 14, 482, 6, cv.solid(hex("#FFFFFF"), 200));
    // Sleepy-sweet upper lid: a fur-coloured arc over the top of the eye.
    cv.arc(ex, 466, 52, Math.PI * 1.08, Math.PI * 1.92, 16, FUR_LIGHT, 255);
  }
  // Blush.
  cv.ellipse(414, 522, 36, 20, cv.solid(hex("#F2A0A0"), 90));
  cv.ellipse(610, 522, 36, 20, cv.solid(hex("#F2A0A0"), 90));

  // 11. Nose, mouth, whiskers.
  cv.poly([[492, 530], [532, 530], [512, 554]], cv.solid(NOSE, 255));
  cv.circle(502, 536, 5, cv.solid(hex("#F2A0AC"), 200));
  cv.arc(498, 560, 15, 0.15 * Math.PI, 0.95 * Math.PI, 4, DARK, 220);
  cv.arc(526, 560, 15, 0.05 * Math.PI, 0.85 * Math.PI, 4, DARK, 220);
  for (const dir of [-1, 1]) {
    const bx = dir < 0 ? 442 : 582;
    for (let k = 0; k < 3; k++) {
      const a = (k - 1) * 0.22 - 0.1 * dir;
      cv.line(bx, 548 + k * 9, bx + dir * 88, 548 + k * 9 + Math.sin(a) * 50 + (k - 1) * 12, 2.6, hex("#FFF8EC"), 190);
    }
  }

  // 12. Front paws tucked together on the basket rim, toes.
  for (const px of [468, 556]) {
    cv.ellipse(px, 806, 54, 42, (x, y) => {
      const d = Math.hypot((x - px) / 54, (y - 806) / 42);
      return [...mix(CREAM, FUR_LIGHT, clamp(d, 0, 1) * 0.7), 255] as RGBA;
    });
    for (const tx of [-18, 0, 18]) {
      cv.line(px + tx, 800, px + tx, 826, 3, FUR_DARK, 150);
    }
  }

  // 13. Loose yarn strand lying across the basket front, from the ball to
  // the kitten's right paw (drawn last so the basket does not hide it).
  {
    const strand: Array<[number, number]> = [];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = 798 + (600 - 798) * t;
      const y = 838 + (812 - 838) * t + Math.sin(t * Math.PI) * 16;
      strand.push([x, y]);
    }
    for (let i = 0; i < strand.length - 1; i++) {
      cv.line(strand[i][0], strand[i][1], strand[i + 1][0], strand[i + 1][1], 6, YARN_D, 235);
    }
  }

  // 14. Butterfly above the basket — the fresh little moment.
  cv.circle(765, 285, 52, cv.solid(hex("#FFF3D6"), 70));
  cv.ellipse(738, 282, 32, 19, (x, y) => {
    const d = Math.hypot((x - 738) / 32, (y - 282) / 19);
    return [...mix(hex("#F8C95E"), hex("#E8892B"), clamp(d, 0, 1)), 255] as RGBA;
  });
  cv.ellipse(792, 282, 32, 19, (x, y) => {
    const d = Math.hypot((x - 792) / 32, (y - 282) / 19);
    return [...mix(hex("#F8C95E"), hex("#E8892B"), clamp(d, 0, 1)), 255] as RGBA;
  });
  cv.ellipse(765, 292, 6, 18, cv.solid(DARK, 255));
  cv.line(765, 276, 756, 258, 2.5, DARK, 220);
  cv.line(765, 276, 774, 258, 2.5, DARK, 220);

  // 15. Gentle vignette.
  cv.ellipse(512, 512, 760, 760, (x, y) => {
    const d = Math.hypot((x - 512) / 760, (y - 512) / 760);
    return [90, 50, 20, Math.round(255 * Math.max(0, d - 0.82) * 0.35)];
  });
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
// Real encoder: returns the full PNG buffer.
function encodePNG2(rgb: Buffer): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    const row = rgb.subarray(y * W * 3, (y + 1) * W * 3);
    const prev = y > 0 ? rgb.subarray((y - 1) * W * 3, y * W * 3) : null;
    let bestF = 0;
    let bestBuf: Buffer | null = null;
    let bestScore = Infinity;
    for (let f = 0; f <= 4; f++) {
      const out = Buffer.alloc(W * 3);
      let score = 0;
      for (let i = 0; i < W * 3; i++) {
        const x = row[i];
        const a = i >= 3 ? row[i - 3] : 0;
        const b = prev ? prev[i] : 0;
        const c = prev && i >= 3 ? prev[i - 3] : 0;
        let v: number;
        if (f === 0) v = x;
        else if (f === 1) v = x - a;
        else if (f === 2) v = x - b;
        else if (f === 3) v = x - ((a + b) >> 1);
        else v = x - paeth(a, b, c);
        out[i] = v & 0xff;
        const s = out[i] < 128 ? out[i] : 256 - out[i];
        score += s;
      }
      if (score < bestScore) { bestScore = score; bestF = f; bestBuf = out; }
    }
    const off = y * (1 + W * 3);
    raw[off] = bestF;
    (bestBuf as Buffer).copy(raw, off + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- main
function main(): void {
  const t0 = Date.now();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const cv = new Canvas();
  drawScene(cv);
  const rgb = cv.downsample();
  const png = encodePNG2(rgb);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  const secs = (Date.now() - t0) / 1000;
  // eslint-disable-next-line no-console
  console.log(`wrote ${outPath} ${png.length} bytes ${W}x${H} in ${secs.toFixed(1)}s`);
  if (png.length > 1048576) {
    console.error("ERROR: entry.png exceeds the 1 MiB gate");
    process.exit(1);
  }
}
main();
