// Solid shapes: the letters of the name and the parts of the racket. Each one is an outline with walls,
// the drawing code raises it between two heights. Eleven numbers describe one piece of wall:
// where it starts and ends, which way it faces at both ends, a point to fan the lid from, and its number.
import { glyphs } from './glyphs.js';

const PIECE = 11;
const HIGH = 2.5; // how far the letters stand out of the rubber

function wall(out, outline, middle, id) {
  const n = outline.length;
  const facing = outline.map((a, i) => {
    const b = outline[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
  });
  /* two pieces that meet at a flat angle share one direction, corners stay sharp */
  const soft = (u, v) => {
    if (u[0] * v[0] + u[1] * v[1] < 0.78) return null;
    const l = Math.hypot(u[0] + v[0], u[1] + v[1]);
    return [(u[0] + v[0]) / l, (u[1] + v[1]) / l];
  };
  outline.forEach((a, i) => {
    const own = facing[i];
    const from = soft(facing[(i + n - 1) % n], own) || own;
    const to = soft(own, facing[(i + 1) % n]) || own;
    out.push(...a, ...outline[(i + 1) % n], ...from, ...to, ...middle, id);
  });
}

const curve = (p, q, r) =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
    const t = i / 8;
    const u = 1 - t;
    return [0, 1].map((k) => u * u * p[k] + 2 * u * t * q[k] + t * t * r[k]);
  });

function outlines(path) {
  const all = [];
  for (const [, kind, list] of path.matchAll(/([MLQ])([^MLQ]*)/g)) {
    const n = list
      .trim()
      .split(' ')
      .map((v) => v / 1000);
    const now = all[all.length - 1];
    if (kind === 'M') all.push([[n[0], n[1]]]);
    else if (kind === 'L') now.push([n[0], n[1]]);
    else now.push(...curve(now[now.length - 1], [n[0], n[1]], [n[2], n[3]]));
  }
  for (const c of all) {
    const [a, z] = [c[0], c[c.length - 1]];
    if (Math.hypot(a[0] - z[0], a[1] - z[1]) < 1e-3) c.pop();
  }
  return all;
}

/* the racket from above: rubber, sponge, blade, handle, rubber, and a floor */
function racketParts() {
  const round = (a, b, open) =>
    Array.from({ length: 65 }, (_, i) => {
      const t = open + ((Math.PI * 2 - 2 * open) * i) / 64;
      return [a * Math.sin(t), b * Math.cos(t)];
    });
  const rubber = round(14.7, 15.4, 0.5);
  const head = round(15, 15.7, 0.42);
  const [x, y] = head[0];
  const blade = [
    ...head,
    ...curve([-x, y], [-3.3, 17.4], [-2.7, 20]),
    [-2.7, 24],
    [2.7, 24],
    ...curve([2.7, 20], [3.3, 17.4], [x, y]).slice(0, -1),
  ];
  const handle = [
    [-2.6, 17.2],
    ...curve([-2.6, 17.2], [0, 15.6], [2.6, 17.2]),
    [3, 26],
    [3.5, 34],
    ...curve([3.5, 34], [3.6, 35.6], [2.4, 35.8]),
    [-2.4, 35.8],
    ...curve([-2.4, 35.8], [-3.6, 35.6], [-3.5, 34]),
    [-3, 26],
  ];
  const floor = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ];
  return [rubber, rubber, blade, handle, rubber, floor];
}

export function buildShapes() {
  const out = [];
  const count = () => out.length / PIECE;

  const letters = [];
  let pen = 0;
  [...'Chinmaya'].forEach((name, i) => {
    const [advance, path] = glyphs[name];
    const shape = outlines(path);
    const xs = shape.flat().map((p) => p[0]);
    const ys = shape.flat().map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const first = count();
    if (!i) pen = -x0;
    for (const outline of shape) wall(out, outline, shape[0][0], i);
    letters.push({
      first,
      count: count() - first,
      middle: [(x0 + x1) / 2, (y0 + y1) / 2],
      x: pen + (x0 + x1) / 2,
      y: (y0 + y1) / 2,
      w: (x1 - x0) / 2,
      h: (y1 - y0) / 2,
      // a key that can be pressed: its height, and how far it leans
      on: false,
      up: 0,
      v: 0,
      tiltX: 0,
      tiltXSpeed: 0,
      tiltZ: 0,
      tiltZSpeed: 0,
      // and that can fly after a smash
      fly: 0,
      flySpeed: 0,
      flipX: 0,
      flipXSpeed: 0,
      flipZ: 0,
      flipZSpeed: 0,
      turn: 0,
      turnSpeed: 0,
      // its place, see placeName()
      X: 0,
      Z: 0,
      scale: 1,
      high: HIGH,
    });
    pen += advance / 1000 - 0.022;
  });
  const letterPieces = count();
  const last = letters[7];

  const parts = racketParts().map((shape, i) => {
    let area = 0;
    shape.forEach((p, j) => {
      const q = shape[(j + 1) % shape.length];
      area += p[0] * q[1] - q[0] * p[1];
    });
    const outline = area < 0 ? [...shape].reverse() : shape;
    const first = count();
    wall(out, outline, i === 3 ? [0, 27] : [0, 0], 8 + i);
    return { first, count: count() - first, outline };
  });

  return { data: new Float32Array(out), letters, letterPieces, parts, nameWidth: last.x + last.w };
}
