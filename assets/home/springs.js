// What gives way under the ball: the letters, the rubber and the layers of the racket.
import { s, clamp, CONTACT } from './state.js';

const share = (v) => clamp(v, 0, 1);

/* Letters are keys: pressed by the ball, tilted by its weight, they spring back past their height.
   Returns how high the ball stands on them. */
export function springLetters(dt, kick) {
  const { ball: b, support, homeCamera } = s;
  if (s.small) return 0;
  const lift = share(1 - (b.y - b.r - support) / 3);
  let stands = 0;
  for (const k of s.letters) {
    const [wide, high] = [k.w * k.scale, (k.h * k.scale) / homeCamera.sin];
    const ux = (b.x - k.X) / wide;
    const uz = (b.z - k.Z) / high;
    const far = Math.hypot(Math.max(0, Math.abs(ux) - 1) * wide, Math.max(0, Math.abs(uz) - 1) * high);
    const on = k.fly > 0.5 ? 0 : share(1 - far / (b.r * 0.72));
    const press = on * on * (3 - 2 * on) * lift;
    if (kick && !k.flySpeed && k.on) {
      const d = Math.hypot(k.X - s.kickAt[0], k.Z - s.kickAt[1]);
      if (d > 7 && d < 34) k.v += kick * 22 * Math.exp(-((d - 13) ** 2) / 90);
    }
    const goal = k.on ? k.high * (1 - 0.84 * press) : 0;
    k.v += ((goal - k.up) * 420 - k.v * 13) * dt;
    k.up += k.v * dt;
    if (k.up < 0) {
      k.up = 0;
      k.v = Math.max(0, k.v);
    }
    const lean = press * 0.16 * Math.min(1, k.high);
    k.tiltXSpeed += ((-lean * clamp(uz, -1, 1) - k.tiltX) * 380 - k.tiltXSpeed * 11) * dt;
    k.tiltX += k.tiltXSpeed * dt;
    k.tiltZSpeed += ((-lean * clamp(ux, -1, 1) - k.tiltZ) * 380 - k.tiltZSpeed * 11) * dt;
    k.tiltZ += k.tiltZSpeed * dt;
    stands = Math.max(stands, k.up * share(1 - far / (b.r * 0.4)));
    fly(k, dt);
  }
  return stands;
}

/* a letter that a smash has thrown up turns over, falls and settles */
const TURNS = [
  ['flipX', 'flipXSpeed'],
  ['flipZ', 'flipZSpeed'],
  ['turn', 'turnSpeed'],
];
function fly(k, dt) {
  if (k.fly > 0 || k.flySpeed > 0) {
    k.flySpeed -= 210 * dt;
    k.fly += k.flySpeed * dt;
    const [pull, drag] = k.fly < 3 ? [420, 26] : [14, 0.6];
    for (const [angle, speed] of TURNS) {
      k[speed] += (-pull * k[angle] - drag * k[speed]) * dt;
      k[angle] += k[speed] * dt;
    }
    if (k.fly > 0) return;
    k.fly = 0;
    if (k.flySpeed < -24) {
      k.flySpeed *= -0.26;
      k.v -= 30;
    } else k.flySpeed = 0;
  } else if (k.turn || k.flipX || k.flipZ) {
    for (const [angle, speed] of TURNS) {
      k[angle] *= Math.exp(-dt * 26);
      if (Math.abs(k[angle]) < 1e-3) k[angle] = 0;
      k[speed] = 0;
    }
  }
}

export const lettersMove = () =>
  s.small
    ? 0
    : Math.max(
        ...s.letters.map((k) =>
          Math.max(
            Math.abs(k.v),
            Math.abs(k.tiltXSpeed) * 9,
            Math.abs(k.tiltZSpeed) * 9,
            k.fly * 9,
            Math.abs(k.flySpeed),
          ),
        ),
      );

/* the layers of the racket squash and recover one after another, the one under the pointer slides out */
export function springLayers(dt) {
  const { layers, now } = s;
  if (!now.racket || now.scene === CONTACT) {
    for (const layer of layers) layer.y = layer.v = layer.out = 0;
    return 0;
  }
  const { gap } = s.racketCamera;
  let moving = 0;
  layers.forEach((layer, i) => {
    const above = layers[Math.max(0, i - 1)].y;
    const below = layers[Math.min(3, i + 1)].y;
    layer.v += (-90 * layer.y + 260 * (above + below - 2 * layer.y) - 6 * layer.v) * dt;
    layer.y = Math.max(-gap * 0.8 - 0.2, layer.y + layer.v * dt);
    const goal = s.layer === i ? 3.2 * now.apart : 0;
    layer.out += (goal - layer.out) * Math.min(1, dt * 14);
    moving += Math.abs(layer.v) + (Math.abs(layer.y) + Math.abs(goal - layer.out)) * 4;
  });
  return moving;
}

/* every pimple of the rubber is a spring joined to its neighbors. Returns the fastest one */
export function springRubber(dt, kick, huge) {
  const { cols, rows } = s.layout;
  const { height, speed, before } = s.pimples;
  const { ball: b } = s;
  const r2 = b.r * b.r;
  const wide = r2 * 5;
  const rolls = !s.leap && !huge && b.y <= b.r + s.support + 1.5;
  const push = rolls ? Math.min(70, Math.hypot(b.vx, b.vz)) : 0;
  let peak = 0;
  before.set(height);
  for (let j = 1; j < rows - 1; j++) {
    const z = (j - rows * 0.5) * 0.866;
    const odd = j & 1; // every other row is shifted by half a pimple
    for (let i = 1; i < cols - 1; i++) {
      const n = j * cols + i;
      const x = i + 0.5 * odd - cols * 0.5;
      const h = before[n];
      const around =
        (before[n - 1] +
          before[n + 1] +
          before[n - cols + odd - 1] +
          before[n - cols + odd] +
          before[n + cols + odd - 1] +
          before[n + cols + odd]) /
        6;
      let v = speed[n] + (-230 * h + 420 * (around - h) - 10 * speed[n]) * dt;
      const d2 = (x - b.x) ** 2 + (z - b.z) ** 2;
      if (kick) {
        const q = (x - s.kickAt[0]) ** 2 + (z - s.kickAt[1]) ** 2;
        if (q < 130) v += kick * 34 * Math.exp(-((Math.sqrt(q) - b.r - 0.6) ** 2) / 5);
      }
      if (push > 4 && d2 < wide) v += push * 2.6 * (1 - d2 / wide) * dt;
      let y = h + v * dt;
      if (d2 < r2 && !huge) {
        const cap = Math.max(0, b.y - Math.sqrt(r2 - d2)); // the ball presses it down
        if (y > cap) {
          y = cap;
          v = Math.min(0, v);
        }
      }
      if (y < 0) {
        y = 0;
        v = Math.max(0, v);
      }
      height[n] = y;
      speed[n] = v;
      peak = Math.max(peak, v < 0 ? -v : v);
    }
  }
  return peak;
}
