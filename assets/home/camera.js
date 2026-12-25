// Cameras. Scenes have x to the right, y up and z toward the viewer. The table is flat HTML that CSS tips back.
import { s, mix, clamp, HOME, ABOUT, WORK, RACKET } from './state.js';

const DEG = Math.PI / 180;
export const DISTANCE = 420;
export const HOME_ANGLE = 62 * DEG;

/* unit is pixels per scene unit, angle how far we look down, yaw how far around, (ox, oy) the middle in the window */
const camera = (unit, angle, yaw, ox, oy, gap = 0) => ({
  unit,
  sin: Math.sin(angle),
  cos: Math.cos(angle),
  turnCos: Math.cos(yaw),
  turnSin: Math.sin(yaw),
  ox,
  oy,
  gap,
});

/* above the rubber, in front of a page, above the table, or around the racket */
export function view(now, [px, py] = s.lean) {
  const { w, h, unit, racket, tall } = s.layout;
  if (now.scene === RACKET) {
    const { apart, racket: t } = now;
    const angle = mix(80 * DEG, 26 * DEG, apart) + py * 0.07 * apart;
    const yaw = mix(-2.5, -0.6, t) + px * 0.16 * apart;
    const near = tall ? mix(Math.min(racket.unit * 1.75, w * 0.0235), racket.unit, apart) : racket.unit;
    const ox = mix(tall ? w * 0.5 + 3.5 * near : racket.x + 5 * near, racket.x, apart) + (1 - t) * w * 0.16;
    const oy =
      mix(tall ? h * 0.5 - 7 * near : racket.y - 8 * near, racket.y - racket.step * 1.5, apart) + (1 - t) * h * 1.15;
    return camera(near, angle, yaw, ox, oy, (apart * racket.step) / racket.unit / Math.cos(26 * DEG));
  }
  const page = now.scene === ABOUT || now.scene === WORK;
  const home = now.scene === HOME ? 1 : 0;
  return camera(unit, page ? 34 * DEG : HOME_ANGLE + py * 0.035 * home, px * 0.05 * home, w / 2, h / 2);
}

/* a point in the scene to [x, y, pixels per unit, distance] in the window */
export function project(x, y, z, c = s.camera) {
  const across = x * c.turnCos + z * c.turnSin;
  const deep = z * c.turnCos - x * c.turnSin;
  const d = DISTANCE - (y * c.sin + deep * c.cos);
  const k = (DISTANCE * c.unit) / d;
  return [c.ox + across * k, c.oy - (y * c.cos - deep * c.sin) * k, k, d];
}

/* and back: the point at height y that is seen at (px, py) */
export function aim(px, py, y, c = s.camera) {
  const X = (px - c.ox) / c.unit;
  const Y = (c.oy - py) / c.unit;
  const deep = (DISTANCE * y * c.cos - Y * (DISTANCE - y * c.sin)) / (DISTANCE * c.sin - Y * c.cos);
  const across = (X * (DISTANCE - (y * c.sin + deep * c.cos))) / DISTANCE;
  return [across * c.turnCos - deep * c.turnSin, across * c.turnSin + deep * c.turnCos];
}

/* where the table is: from very close, when only its corner fills the window, back to all of it */
export function lookAtTable(now) {
  const { w, h, H, tall, table: t } = s.layout;
  const { back } = now;
  const [cx, cy] = [s.court % 2 ? 1 : -1, s.court > 1 ? 1 : -1];
  const home = tall ? [(cx * t.length) / 4, cy * t.slack] : [0, 0];
  const start = tall ? home : [-t.length / 4, -t.width / 4];
  const full = Math.max(w / (t.length / 2), H / ((t.width / 2) * t.cos)) * 1.25;
  const scale = Math.pow(tall ? 1.5 : full, 1 - back);
  s.eyeTo = [mix(start[0], home[0], back), mix(start[1], home[1], back)];
  if (!tall || !s.eye) s.eye = [...s.eyeTo];

  const cos = Math.cos(t.tilt * back);
  const from = (tall ? 0 : 260 + s.lean[0] * 520) * back; // we look at it a little from the right
  const lean = tall ? 0 : ((from * 0.5 * t.width * t.sin) / t.perspective) * 0.5;
  const away = Math.max(H * 1.25, t.cy + (t.width / 2 + t.slack) * cos + 90);
  return {
    scale,
    x: t.cx + lean - s.eye[0] * scale,
    y: (tall ? t.cy : mix(h / 2, t.cy, back)) - s.eye[1] * scale * cos - now.pan * away,
    from,
    cos,
    sin: Math.sin(t.tilt * back),
  };
}

/* a place on the table, measured from its middle, to [x, y, scale] in the window */
export function onTable(X, Y) {
  const l = s.table;
  const k = 1 / (1 - (l.scale * Y * l.sin) / s.layout.table.perspective);
  return [l.x + l.from + (l.scale * X - l.from) * k, l.y + l.scale * Y * l.cos * k, k * l.scale];
}

export function fromTable(px, py) {
  const l = s.table;
  const { perspective } = s.layout.table;
  const dy = py - l.y;
  const Y = dy / (l.cos + (dy * l.sin) / perspective);
  const k = 1 / (1 - (Y * l.sin) / perspective);
  return [(l.from + (px - l.x - l.from) / k) / l.scale, Y / l.scale];
}

/* the court at a place in the window, or -1 */
export function courtUnder(px, py) {
  const { length, width } = s.layout.table;
  const [X, Y] = fromTable(px, py);
  if (Math.abs(X) > length / 2 || Math.abs(Y) > width / 2) return -1;
  return (X > 0 ? 1 : 0) + (Y > 0 ? 2 : 0);
}

export const inWindow = (x, y, r) => [clamp(x, r, s.layout.w - r), clamp(y, s.layout.top + r * 0.4, s.layout.h - r)];
