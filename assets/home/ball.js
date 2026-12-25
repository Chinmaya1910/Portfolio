// The ball: where it wants to be, how it gets there, and the small pieces it plays.
import { s, dom, clamp, smooth, HOME, ABOUT, WORK, TABLE, RACKET, CONTACT } from './state.js';
import { aim, onTable, fromTable, inWindow } from './camera.js';
import { springLetters, springLayers, springRubber, lettersMove } from './springs.js';

/* ---------- where it wants to be ---------- */

/* resting at (px, py) in the window with a radius in pixels */
const rest = (px, py, radius, more) => {
  const r = radius / s.camera.unit;
  const [x, z] = aim(px, py, r);
  return { x, z, r, ...more };
};

const homeRadius = () => (s.layout.tall ? 3.3 : 4.2);

function onRubber() {
  const { w, h, unit, tall, top, line, size, intro } = s.layout;
  const r = homeRadius() * unit;
  const under = line + 0.24 * size;
  const room = intro.y - under > 2.3 * r;
  if (!s.pointer && !room) return rest(w * 0.56, h - r * 1.35, r);
  const [px, py] = s.pointer || [w * (tall ? 0.78 : 0.86), (under + intro.y) / 2];
  return rest(clamp(px, r * 0.6, w - r * 0.6), Math.min(clamp(py, top + r * 0.8, h - r), intro.y - r - 8), r);
}

/* beside the line that is being read, otherwise under the pointer */
function onPage() {
  const { w, h, tall, m, edge, photo, text } = s.layout;
  const r = tall ? 16 : Math.min(26, w * 0.018);
  const p = s.pointer;
  if (!p) return tall ? rest(w - r - 10, edge - r * 0.75, r) : rest(photo.x - r * 0.2, edge + (h - edge) * 0.4 - r, r);
  const reads = p[0] < text.x + text.w + 24 && p[1] > text.y - 20 && p[1] < text.y + text.h + 20;
  if (!reads) return rest(...inWindow(...p, r), r);
  const small = tall ? 8 : Math.min(13, m * 0.27);
  const y = clamp(p[1], text.y + small, text.y + text.h - small);
  return rest(tall ? w - m * 0.46 : m * 0.5, y, small, { pull: 150, drag: 22 });
}

/* on the name of the project, or inside its picture */
function onScoreboard() {
  const { h, tall, names, r } = s.layout;
  const free = s.pointer && s.chosenBy === 'pointer' && (s.over === 'picture' || !s.over);
  if (free) {
    const size = tall ? 20 : Math.min(30, h * 0.036);
    return rest(...inWindow(...s.pointer, size), size);
  }
  const name = names[s.project];
  return rest(name.x + name.w / 2, name.y + name.h * 0.1 - r + s.names[s.project].y, r, {
    dock: `name${s.project}`,
    arc: Math.min(13, h * 0.011),
    pull: 330,
    drag: 33,
  });
}

/* beside the net, in the court that is open */
const tableRadius = () => (s.layout.tall ? 17 : Math.min(25, s.layout.table.lane * 0.3));
function onCourt() {
  const { w, h, tall, top, table } = s.layout;
  const r = tableRadius();
  if (s.now.back < 0.7) return rest(w / 2, h * 0.5, r * 1.2);
  const { court, pointer: p } = s;
  const right = court % 2;
  const low = court > 1;
  if (tall) {
    const [x, y] = onTable(right ? table.length / 2 : 0, low ? table.width / 2 : 0);
    const [px, py] = p ? [clamp(p[0], r + 8, w - r - 8), clamp(p[1], top, h - r - 10)] : [x - r - 10, y - r - 12];
    return rest(px, py, r, { dock: `court${court}`, arc: 12, pull: 60, drag: 13 });
  }
  const side = right ? 1 : -1;
  const [X, Y] = p ? fromTable(...p) : [table.lane * 0.5, ((low ? 1 : -1) * table.width) / 4];
  const middle = side * clamp(Math.abs(X), table.lane * 0.36, table.lane * 0.66);
  const half = table.width / 2;
  const level = low ? clamp(Y, r * 1.4, half - r * 0.8) : clamp(Y, r * 1.4 - half, -r * 0.8);
  const [x, y] = onTable(middle, level);
  const overNet = !s.dock?.startsWith('court') || +s.dock[5] % 2 !== right;
  return rest(x, y - r * 0.5, r, { dock: `court${court}`, arc: overNet ? 14 : 5, pull: 34, drag: 9.5 });
}

function onRacket() {
  const r = 4;
  let [x, z] = [0, -1];
  if (s.pointer && s.now.apart > 0.9) {
    [x, z] = aim(...s.pointer, r + s.sink);
    const k = Math.min(1, 9.5 / (Math.hypot(x, z) || 1));
    [x, z] = [x * k, z * k];
  }
  return { x, z, r, dock: 'racket', arc: 15 };
}

const places = [onRubber, onPage, onScoreboard, onCourt, onRacket, () => ({ x: 0, z: 0, r: 5 })];
export const target = () => places[s.now.scene]();

/* ---------- pieces: hops with a time, a height, a place to land, and something that happens there ---------- */

const spot = (px, py, radius) => () => rest(px, py, radius);

/* the ball hits the rubber hard enough to be felt around it */
function ring(power) {
  s.kick = power;
  s.kickAt = [s.ball.x, s.ball.z];
}

/* the name is typed: the ball falls in from the back, then one hop for each letter */
export function playName() {
  const [first] = s.letters;
  Object.assign(s.ball, { x: first.X - 14, y: 26, z: first.Z - 16, r: homeRadius() });
  s.dock = 'job';
  s.queue = s.letters.map((k, i) => ({
    time: i ? Math.max(0.17, 0.3 - i * 0.024) : 0.4,
    high: i ? Math.max(5, 11 - i) : 9,
    at: () => ({ x: k.X, z: k.Z, r: homeRadius() }),
    hit() {
      k.on = true;
      k.v = 74;
      ring(0.75);
    },
  }));
}

/* a click on the rubber: a long wind-up, and the letters near the ball fly */
export function smash() {
  const { unit } = s.layout;
  for (const k of s.letters) k.on = true;
  s.queue = [
    {
      time: 0.42,
      high: 20,
      wind: 0.1,
      power: 1.7,
      at: spot(...s.pointer, homeRadius() * unit),
      hit() {
        ring(1.8);
        for (const k of s.letters) {
          const [dx, dz] = [k.X - s.ball.x, k.Z - s.ball.z];
          const far = Math.hypot(dx, dz) || 1;
          const near = Math.exp((-far * far) / 900);
          if (near < 0.05) continue;
          k.flySpeed = 105 * near;
          k.flipZSpeed = (-dx / far) * 3.4 * near;
          k.flipXSpeed = (-dz / far) * 3.4 * near;
          k.turnSpeed = (dx > 0 ? 3 : -3) * near * Math.min(1, far / 10);
        }
      },
    },
  ];
}

/* the words on the page about Chinmaya that can be played: "answer faster", "wrong", "table" and "tennis" */
export function playWord(i) {
  const { words, tiles, tall } = s.layout;
  const nodes = dom.words;
  const r = tall ? 8 : 11;
  const above = (box, along) => spot(box.x + box.w * along, box.y + box.h * 0.14 - r * 0.7, r);
  if (i === 0) {
    const dash = [
      { transform: 'none' },
      { transform: 'translateX(.14em) skewX(-14deg)', offset: 0.25 },
      { transform: 'translateX(-.03em) skewX(3deg)', offset: 0.6 },
      { transform: 'none' },
    ];
    return [
      { time: 0.3, high: 7, at: above(words[0], 0.02) },
      {
        time: 0.17,
        high: 0.8,
        at: above(words[0], 1),
        hit: () => nodes[0].animate(dash, { duration: 420, easing: 'ease-out' }),
      },
    ];
  }
  if (i === 1) {
    const [a, b] = [tiles[1], tiles[2]]; // two letters have changed places, or are about to
    const at = spot((a.x + b.x + b.w) / 2, a.y - r, r);
    const swap = (mess, time, high) => ({ time, high, at, hit: () => (nodes[1].dataset.mess = mess) });
    return nodes[1].dataset.mess === '1' ? [swap('0', 0.3, 7)] : [swap('1', 0.3, 7), swap('0', 0.42, 9)];
  }
  const dip = [
    { transform: 'none' },
    { transform: 'translateY(.2em) scaleY(.86)' },
    { transform: 'translateY(-.07em)' },
    { transform: 'none' },
  ];
  return [2, 3, 2].map((n, k) => ({
    time: k ? 0.24 : 0.3,
    high: k ? 5 : 7,
    at: above(words[n], 0.5),
    hit: () => nodes[n].animate(dip, { duration: 340, easing: 'ease-out' }),
  }));
}

/* ---------- on the table ---------- */

const seen = (c) => (dom.courts[c].dataset.seen = '1');
const intoCourt = (X, Y, time, high, hit) => ({
  time,
  high,
  at: () => {
    const [x, y] = onTable(X, Y);
    return rest(x, y - tableRadius() * 0.5, tableRadius());
  },
  hit,
});

/* the first ball lands once in every court, always over the net, and each landing shows what is there */
export function playRally() {
  s.rallied = true;
  const { tall, table } = s.layout;
  if (tall) {
    dom.courts.forEach((_, c) => seen(c));
    return;
  }
  s.queue = [3, 2, 1, 0].map((c, i) =>
    intoCourt(
      (c % 2 ? 0.25 : -0.25) * table.length,
      (c > 1 ? 0.25 : -0.25) * table.width,
      i ? 0.4 : 0.3,
      i ? 13 : 8,
      () => {
        seen(c);
        s.lit[c] = 1;
      },
    ),
  );
}

export function endRally() {
  s.rallied = true;
  dom.courts.forEach((_, c) => seen(c));
  if (s.scene === TABLE) s.queue = [];
}

/* a click plays the ball over the net and back */
export function playVolley(px, py) {
  const { table } = s.layout;
  const [X, Y] = fromTable(px, py);
  const side = X < 0 ? -1 : 1;
  const light = (x, y) => () => (s.lit[(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0)] = 1);
  s.queue = [
    intoCourt(-side * table.length * 0.3, -Y * 0.5, 0.36, 13, light(-side, -Y)),
    intoCourt(side * table.lane * 0.5, Y, 0.4, 13),
  ];
}

/* details may open as soon as the ball is halfway there, so that a choice never feels slow */
export const nearlyThere = () => !s.leap || s.leap.t > s.leap.wind + s.leap.time * 0.45;

/* ---------- how it gets there ---------- */

/* turns the ball by this angle, seen from the camera */
function turn(ax, ay, az) {
  const angle = Math.hypot(ax, ay, az);
  if (angle < 1e-6) return;
  const [x, y, z] = [ax / angle, ay / angle, az / angle];
  const [c, k] = [Math.cos(angle), Math.sin(angle)];
  const t = 1 - c;
  const by = [
    t * x * x + c,
    t * x * y - k * z,
    t * x * z + k * y,
    t * x * y + k * z,
    t * y * y + c,
    t * y * z - k * x,
    t * x * z - k * y,
    t * y * z + k * x,
    t * z * z + c,
  ];
  const m = s.spin;
  s.spin = m.map((_, i) => {
    const [row, col] = [Math.floor(i / 3) * 3, i % 3];
    return by[row] * m[col] + by[row + 1] * m[3 + col] + by[row + 2] * m[6 + col];
  });
}

function land(power) {
  const { scene } = s.now;
  s.squashSpeed += 10 * power;
  if (scene === HOME || scene === CONTACT) ring(Math.min(1.8, power));
  if (scene === RACKET) s.layers[0].v -= 30 * power;
  if (scene === WORK && s.dock && !s.queue.length) s.names[s.project].v += 210 * power;
}

function startLeap(to, job) {
  const { ball: b } = s;
  const wasDocked = s.dock;
  s.dock = to.dock;
  if (!to.dock) {
    if (s.leap) Object.assign(b, { vx: b.vx * 0.35, vz: b.vz * 0.35, vy: Math.min(b.vy, 24) });
    s.leap = null;
    return;
  }
  const [dx, dz] = [to.x - b.x, to.z - b.z];
  const far = Math.hypot(dx, dz) || 1;
  s.leap = {
    job,
    t: 0,
    time: job ? job.time : clamp(0.2 + far * 0.003, 0.24, 0.42),
    high: job ? job.high : to.arc || 6,
    wind: job ? job.wind || 0.02 : wasDocked ? 0.045 : 0.02,
    power: job?.power || 0.7,
    from: { x: b.x, y: b.y, z: b.z },
    back: [(dx / far) * b.r * 4, (dz / far) * b.r * 4],
  };
}

/* a small pull back, a flight on an arc, a landing */
function leapOn(to, floor, dt) {
  const { ball: b, leap } = s;
  const { from } = leap;
  leap.t += dt;
  const u = (leap.t - leap.wind) / leap.time;
  if (u <= 0) {
    s.squash += (0.26 - s.squash) * Math.min(1, dt * 45);
    s.squashSpeed = 0;
    from.x = b.x -= leap.back[0] * dt;
    from.z = b.z -= leap.back[1] * dt;
  } else if (u < 1) {
    const e = leap.high > 2 ? u : smooth(u);
    const [x, z] = [from.x + (to.x - from.x) * e, from.z + (to.z - from.z) * e];
    const y = floor + (from.y - floor) * (1 - u) + 4 * leap.high * u * (1 - u);
    Object.assign(b, { vx: (x - b.x) / dt, vy: (y - b.y) / dt, vz: (z - b.z) / dt, x, y, z });
  } else {
    const { job, power } = leap;
    Object.assign(b, { x: to.x, y: floor, z: to.z, vx: 0, vz: 0, vy: job ? 4 : 10 + 8 * (power - 0.7) });
    s.leap = null;
    land(power);
    if (!job) return;
    job.hit?.();
    s.queue.shift();
    if (!s.queue.length) s.dock = null;
  }
}

function rollOn(to, floor, dt) {
  const { ball: b } = s;
  const { pull = 11, drag = 5.6 } = to;
  b.vx += ((to.x - b.x) * pull - b.vx * drag) * dt;
  b.vz += ((to.z - b.z) * pull - b.vz * drag) * dt;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.vy -= 98 * dt;
  b.y += b.vy * dt;
  if (b.y >= floor) return;
  const hit = -b.vy;
  b.y = floor;
  b.vy = hit > 5 ? hit * (to.dock ? 0.4 : 0.62) : 0;
  if (hit > 5) land(Math.min(1, hit / 34));
}

/* it rolls without slipping, keeps turning in the air, and can be spun by hand at the end */
function spinOn(before, floor, huge, dt) {
  const { ball: b, camera: c, leap, roll } = s;
  if (huge) {
    // left alone, it slowly turns its stamp to the front
    const m = s.spin;
    const contact = s.now.scene === CONTACT;
    const pull = !contact ? 30 : s.idle > 1.6 ? 5 : 0;
    const side = contact && m[8] < 0 ? -1 : 1;
    const slower = Math.exp(-dt * (pull ? 3.4 : 1.1));
    roll[0] = (roll[0] - pull * side * (m[7] - m[5]) * 0.5 * dt) * slower;
    roll[1] = (roll[1] - pull * side * (m[2] - m[6]) * 0.5 * dt) * slower;
    roll[2] = (roll[2] - pull * (m[3] - m[1]) * 0.5 * dt) * slower;
    s.idle += dt;
  } else if (leap ? leap.t > leap.wind : b.y < floor + 1) {
    const ax = (b.z - before.z) / b.r / dt;
    const az = -(b.x - before.x) / b.r / dt;
    const deep = az * c.turnCos - ax * c.turnSin;
    s.roll = [ax * c.turnCos + az * c.turnSin, -deep * c.sin, deep * c.cos];
  }
  turn(...s.roll.map((v) => v * dt));
}

export function moveBall(dt) {
  const { now, ball: b, camera: c } = s;
  const { scene } = now;
  const huge = scene === CONTACT || now.close > 0;
  const job = s.queue[0];
  const to = job ? { ...job.at(), dock: 'job' } : target();
  b.r += (to.r - b.r) * Math.min(1, dt * 12);
  const floor = b.r + 0.02 + s.support + s.sink;
  const before = { x: b.x, z: b.z };

  if (job ? s.leap?.job !== job : to.dock !== s.dock) startLeap(to, job);
  if (s.leap) leapOn(to, floor, dt);
  else rollOn(to, floor, dt);
  spinOn(before, floor, huge, dt);

  s.squashSpeed += (-720 * s.squash - 20 * s.squashSpeed) * dt;
  s.squash = clamp(s.squash + s.squashSpeed * dt, -0.3, 0.5);
  const vx = b.vx * c.turnCos + b.vz * c.turnSin;
  const vy = b.vy * c.cos - (b.vz * c.turnCos - b.vx * c.turnSin) * c.sin;
  const v = Math.hypot(vx, vy);
  s.stretch = v > 1 && !huge ? [vx / v, vy / v, clamp((v - 24) * 0.0026, 0, 0.26)] : [1, 0, 0];

  const { kick } = s;
  s.kick = 0;
  const stands = scene === HOME ? springLetters(dt, kick) : 0;
  s.support += (stands - s.support) * Math.min(1, dt * 16);
  const layers = springLayers(dt);
  s.sink = scene === RACKET ? s.layers[0].y : 0;
  const rubber = scene === HOME || scene === CONTACT ? springRubber(dt, kick, huge) : 0;

  const still = huge ? Math.hypot(...s.roll) < 0.02 && s.idle > 1.8 : Math.hypot(to.x - b.x, to.z - b.z) < 0.05;
  s.calm =
    still &&
    !s.leap &&
    !s.queue.length &&
    rubber < 0.2 &&
    layers < 0.06 &&
    (scene !== HOME || lettersMove() < 0.06) &&
    Math.abs(b.vx) + Math.abs(b.vz) < 0.05 &&
    b.y < floor + 0.02 &&
    Math.abs(to.r - b.r) < 0.02 &&
    Math.abs(s.squashSpeed) + Math.abs(s.squash) < 0.01;
}
