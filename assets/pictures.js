// Five small live pictures, one for each project.
// Each function keeps its own state and returns draw(x, w, h, t, dt, pointer):
// x is a 2D context in CSS pixels, t and dt are seconds, pointer is [x, y] inside the picture or null.

const FONT = '"Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif';
const TAU = Math.PI * 2;

const DAY = { pale: '#dbe6ff', white: '#ffffff', mist: '#e9f0ff' };
const NIGHT = { pale: '#bccff8', white: '#e6eeff', mist: '#cbdaf9' };
const C = { sky: '#8fb4ff', blue: '#1450e6', navy: '#0a1c52', ball: '#ff7a1a', dim: '#3d5590', ...DAY };
export const pictureTheme = (dark) => Object.assign(C, dark ? NIGHT : DAY);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t = clamp(t, 0, 1)) * t * (3 - 2 * t);
const overshoot = (t) => {
  t = clamp(t, 0, 1) - 1;
  return 1 + 2.6 * t * t * t + 1.6 * t * t;
};
const wide = (w, h) => w > h * 1.12;

const box = (x, a, b, w, h, r, color) => {
  x.beginPath();
  if (x.roundRect) x.roundRect(a, b, w, h, r);
  else x.rect(a, b, w, h); // Safari before 16
  if (color) {
    x.fillStyle = color;
    x.fill();
  }
};
const dot = (x, a, b, r, color) => {
  x.beginPath();
  x.arc(a, b, r, 0, TAU);
  x.fillStyle = color;
  x.fill();
};
const write = (x, text, a, b, size, color) => {
  x.font = `600 ${size}px ${FONT}`;
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  x.fillStyle = color;
  x.fillText(text, a, b);
};

/* QueryBlocks: three blocks make a question, the chart answers it */
function queryblocks(words) {
  const [show, inside, by, sales, product, ...countries] = words;
  const answers = [
    [0.92, 0.55, 0.74, 0.38, 0.6],
    [0.5, 0.86, 0.34, 0.66, 0.28],
    [0.7, 0.3, 0.52, 0.95, 0.44],
  ];
  const bars = answers[0].map((v) => ({ v: v * 0.2, speed: 0 }));
  const raised = [0, 0, 0];
  let now = 0;
  let before = 0;
  let swapped = -9;

  const block = (x, a, b, w, h, color) => {
    const r = h * 0.16;
    const notch = a + h * 0.5;
    const k = h * 0.17;
    x.beginPath();
    x.moveTo(a + r, b);
    x.lineTo(notch, b);
    x.lineTo(notch + k * 0.7, b + k);
    x.lineTo(notch + k * 2.1, b + k);
    x.lineTo(notch + k * 2.8, b);
    x.lineTo(a + w - r, b);
    x.arcTo(a + w, b, a + w, b + r, r);
    x.lineTo(a + w, b + h - r);
    x.arcTo(a + w, b + h, a + w - r, b + h, r);
    x.lineTo(notch + k * 2.8, b + h);
    x.lineTo(notch + k * 2.1, b + h + k);
    x.lineTo(notch + k * 0.7, b + h + k);
    x.lineTo(notch, b + h);
    x.lineTo(a + r, b + h);
    x.arcTo(a, b + h, a, b + h - r, r);
    x.lineTo(a, b + r);
    x.arcTo(a, b, a + r, b, r);
    x.closePath();
    x.fillStyle = color;
    x.fill();
  };

  return (x, w, h, t, dt, pointer) => {
    x.fillStyle = C.pale;
    x.fillRect(0, 0, w, h);
    const side = wide(w, h);
    const bw = side ? w * 0.55 : Math.min(w * 0.74, h * 0.74);
    const bh = side ? Math.min(h * 0.19, bw * 0.2) : bw * 0.19;
    const bx = side ? w * 0.05 : (w - bw) / 2;
    const top = side ? (h - bh * 3) / 2 : h * 0.12;

    let over = -1;
    if (pointer && pointer[0] > bx - 10 && pointer[0] < bx + bw + 10) {
      const i = Math.floor((pointer[1] - top) / bh);
      if (i >= 0 && i < 3) over = i;
    }
    if (t - swapped > (over === 1 ? 0.9 : 3.4)) {
      before = now;
      now = (now + 1) % 3;
      swapped = t;
    }
    // the middle block slides out, changes its country and snaps back in
    const u = t - swapped;
    const out = u < 0.2 ? ease(u / 0.2) : 1 - overshoot((u - 0.26) / 0.34);
    const country = countries[u < 0.22 ? before : now];
    const texts = [
      [C.navy, show, sales],
      [C.blue, inside, country],
      [C.sky, by, product],
    ];
    const px = x.getTransform().a || 1;
    for (const i of [2, 1, 0]) {
      const [color, word, value] = texts[i];
      const slide = i === 1 ? out : 0;
      raised[i] += ((over === i ? 1 : 0) - raised[i]) * Math.min(1, dt * 14);
      const y = top + i * bh;
      const size = bh * 0.34;
      x.save();
      x.translate(slide * bw * 0.2 + raised[i] * bh * 0.08, 0);
      x.shadowColor = `rgba(10,28,82,${0.1 + 0.16 * slide + 0.1 * raised[i]})`;
      x.shadowOffsetX = x.shadowOffsetY = bh * (0.05 + 0.1 * slide) * px;
      block(x, bx, y, bw, bh, color);
      x.shadowColor = 'transparent';
      write(x, word, bx + bh * 0.42, y + bh * 0.64, size, i === 2 ? C.navy : C.white);
      const vx = bx + bh * 1.72;
      const vw = bw - bh * 2.06;
      box(x, vx, y + bh * 0.24, vw, bh * 0.56, bh * 0.28, C.white);
      write(x, value, vx + bh * 0.3, y + bh * 0.64, size, C.navy);
      x.strokeStyle = C.navy;
      x.lineWidth = bh * 0.045;
      x.lineCap = x.lineJoin = 'round';
      x.beginPath();
      x.moveTo(vx + vw - bh * 0.42, y + bh * 0.48);
      x.lineTo(vx + vw - bh * 0.32, y + bh * 0.57);
      x.lineTo(vx + vw - bh * 0.22, y + bh * 0.48);
      x.stroke();
      x.restore();
    }

    const cx = side ? w * 0.665 : bx;
    const cw = side ? w * 0.275 : bw;
    const base = side ? top + bh * 3.17 : h * 0.88;
    const high = side ? bh * 3.17 : base - (top + bh * 3.17) - h * 0.09;
    const gap = cw * 0.055;
    const b = (cw - 4 * gap) / 5;
    bars.forEach((bar, i) => {
      const goal = answers[u > 0.5 ? now : before][i];
      bar.speed += ((goal - bar.v) * 190 - bar.speed * 13) * dt;
      bar.v += bar.speed * dt;
      const v = Math.max(0.04, bar.v) * high;
      box(x, cx + i * (b + gap), base - v, b, v, [b * 0.22, b * 0.22, 0, 0], i % 2 ? C.sky : C.blue);
    });
    box(x, cx - gap * 0.6, base, cw + gap * 1.2, Math.max(3, h * 0.007), 9, C.navy);
  };
}

/* ONDC: orders from many shopping apps arrive at one shop */
function ondc() {
  const phoneColors = ['sky', 'blue', 'pale', 'blue'];
  const cartColors = ['navy', 'white', 'blue', 'white'];
  const nod = [0, 0, 0, 0];
  let orders = [];
  let next = 0;
  let turn = 0;
  let last = -1;
  let hop = 0;
  let hopSpeed = 0;

  const phone = (x, i, pw, ph) => {
    const line = C[cartColors[i]];
    const m = -ph * 0.07;
    box(x, -pw / 2, -ph / 2, pw, ph, pw * 0.2, C.white);
    box(x, -pw * 0.39, -ph * 0.4, pw * 0.78, ph * 0.66, pw * 0.1, C[phoneColors[i]]);
    x.strokeStyle = line;
    x.lineWidth = pw * 0.07;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(-pw * 0.26, m - pw * 0.16);
    x.lineTo(-pw * 0.16, m - pw * 0.16);
    x.lineTo(-pw * 0.06, m + pw * 0.12);
    x.lineTo(pw * 0.2, m + pw * 0.12);
    x.lineTo(pw * 0.26, m - pw * 0.08);
    x.lineTo(-pw * 0.12, m - pw * 0.08);
    x.stroke();
    dot(x, -pw * 0.02, m + pw * 0.26, pw * 0.05, line);
    dot(x, pw * 0.16, m + pw * 0.26, pw * 0.05, line);
    box(x, -pw * 0.12, ph * 0.36, pw * 0.24, ph * 0.035, 9, C.sky);
  };

  const shop = (x, k) => {
    const width = 52 * k;
    const high = 33 * k;
    box(x, -width * 0.46, -high, width * 0.92, high, [0, 0, k * 1.6, k * 1.6], C.white);
    box(x, -5.4 * k, -19 * k, 10.8 * k, 19 * k, [k, k, 0, 0], C.blue);
    dot(x, 3 * k, -9 * k, 0.8 * k, C.white);
    for (const s of [-1, 1]) box(x, s * 14.6 * k - 6 * k, -19 * k, 12 * k, 10.5 * k, k, C.sky);
    const stripe = width / 7;
    for (let i = 0; i < 7; i++) {
      const a = -width / 2 + i * stripe;
      const swing = hop * (i - 3) * 0.12 * k;
      x.fillStyle = i % 2 ? C.white : C.blue;
      x.beginPath();
      x.moveTo(a + (i < 3.5 ? 0.8 * k : 0), -high - 9 * k);
      x.lineTo(a + stripe, -high - 9 * k);
      x.lineTo(a + stripe + swing, -high + 3.6 * k);
      x.arc(a + stripe / 2 + swing, -high + 3.6 * k, stripe / 2, 0, Math.PI);
      x.lineTo(a, -high - 9 * k);
      x.fill();
    }
    box(x, -width / 2, -high - 11 * k, width, 3.6 * k, k * 1.2, C.sky);
  };

  return (x, w, h, t, dt, pointer) => {
    x.fillStyle = C.navy;
    x.fillRect(0, 0, w, h);
    const side = wide(w, h);
    const k = side ? Math.min(h / 100, w / 135) : Math.min(w / 100, h / 108);
    const sx = side ? w * 0.72 : w / 2;
    const sy = side ? h * 0.86 : h * 0.885;
    const places = side
      ? [
          [0.13, 0.25],
          [0.36, 0.2],
          [0.13, 0.68],
          [0.36, 0.74],
        ]
      : [
          [0.15, 0.3],
          [0.385, 0.195],
          [0.615, 0.195],
          [0.85, 0.3],
        ];
    const phones = places.map(([a, b]) => [w * a, h * b]);
    const pw = 13.5 * k;
    const ph = 23 * k;
    const door = [sx, sy - 13 * k];
    const path = (i, u) => {
      const [a, b] = phones[i];
      const c = side ? [w * 0.52, Math.min(b, h * 0.3) - 6 * k] : [(a + sx) / 2 + (a - sx) * 0.28, sy - 62 * k];
      const v = 1 - u;
      return [0, 1].map((n) => v * v * phones[i][n] + 2 * u * v * c[n] + u * u * door[n]);
    };

    x.lineWidth = k * 0.8;
    x.strokeStyle = 'rgba(143,180,255,.55)';
    x.setLineDash([k * 2.2, k * 2.6]);
    x.lineCap = 'round';
    phones.forEach((_, i) => {
      x.beginPath();
      for (let u = 0; u <= 1; u += 0.04) x.lineTo(...path(i, u));
      x.stroke();
    });
    x.setLineDash([]);

    let over = -1;
    if (pointer) {
      over = phones.findIndex(([a, b]) => Math.abs(pointer[0] - a) < pw && Math.abs(pointer[1] - b) < ph * 0.8);
    }
    if (over >= 0 && over !== last) next = Math.min(next, t);
    last = over;
    if (t >= next) {
      turn = (turn + 3) % 4;
      const from = over >= 0 ? over : turn;
      orders.push({ from, t });
      nod[from] = 1;
      next = t + 1.15;
    }
    orders = orders.filter((order) => {
      const u = (t - order.t) / 1.05;
      if (u >= 1) hopSpeed += 7;
      if (u < 0 || u >= 1) return false;
      const arc = Math.sin(Math.PI * u);
      const s = (3.7 + 1.6 * arc) * k;
      x.save();
      x.translate(...path(order.from, u * u * (3 - 2 * u)));
      x.rotate((order.from - 1.5) * 0.5 * arc);
      box(x, -s, -s, 2 * s, 2 * s, s * 0.28, C.ball);
      box(x, -s * 0.24, -s, s * 0.48, 2 * s, 0, '#ffd2a8');
      x.restore();
      return true;
    });

    phones.forEach(([a, b], i) => {
      nod[i] *= Math.exp(-dt * 7);
      const s = 1 + (over === i ? 0.07 : 0) - nod[i] * 0.1;
      x.save();
      x.translate(a, b);
      x.scale(s, 2 - s);
      phone(x, i, pw, ph);
      x.restore();
    });
    hopSpeed += (-260 * hop - 13 * hopSpeed) * dt;
    hop += hopSpeed * dt;
    x.save();
    x.translate(sx, sy);
    x.scale(1 + hop * 0.05, 1 - hop * 0.06);
    shop(x, k);
    x.restore();
    box(x, sx - 36 * k, sy, 72 * k, 1.3 * k, 9, C.sky);
  };
}

/* Fluid simulation: layers that can be stirred, checked against a dashed reference line */
function fluid() {
  const N = 90;
  const base = [0.34, 0.56, 0.78];
  const height = [0.034, 0.03, 0.024];
  const layers = base.map(() => ({ y: new Float32Array(N), v: new Float32Array(N) }));
  let before = null;

  const wave = (j, u, t) =>
    Math.sin(u * 7.2 + t * (0.9 + j * 0.22) + j * 1.9) * 0.75 + Math.sin(u * 13 - t * (0.7 + j * 0.15) + j) * 0.3;

  const stir = (layer, j, d, at, vx, vy) => {
    for (let i = 0; i < N; i++) {
      const left = layer.y[Math.max(0, i - 1)];
      const right = layer.y[Math.min(N - 1, i + 1)];
      layer.v[i] += ((left + right - 2 * layer.y[i]) * 900 - 9 * layer.y[i] - 1.5 * layer.v[i]) * d;
      if (!at) continue;
      const dx = i / (N - 1) - at[0];
      const dy = at[1] - base[j] - layer.y[i];
      const near = Math.exp(-dx * dx * 130) * Math.exp(-dy * dy * 46);
      layer.v[i] += near * (vy * 260 + Math.abs(vx) * 190 * Math.sign(dx || 1) * Math.sign(vx)) * d * 6;
    }
    for (let i = 0; i < N; i++) layer.y[i] = clamp(layer.y[i] + layer.v[i] * d, -0.13, 0.13);
  };

  return (x, w, h, t, dt, pointer) => {
    x.fillStyle = C.mist;
    x.fillRect(0, 0, w, h);
    const at = pointer && [pointer[0] / w, pointer[1] / h];
    const vx = at && before ? clamp(at[0] - before[0], -0.08, 0.08) : 0;
    const vy = at && before ? clamp(at[1] - before[1], -0.08, 0.08) : 0;
    before = at;
    const steps = Math.max(1, Math.round(dt / 0.008));
    for (let n = 0; n < steps; n++) layers.forEach((layer, j) => stir(layer, j, dt / steps, at, vx, vy));

    [C.sky, C.blue, C.navy].forEach((color, j) => {
      x.beginPath();
      x.moveTo(0, h);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        x.lineTo(u * w, (base[j] + wave(j, u, t) * height[j] + layers[j].y[i]) * h);
      }
      x.lineTo(w, h);
      x.fillStyle = color;
      x.fill();
    });
    x.beginPath();
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      x.lineTo(u * w, (base[1] + wave(1, u, t) * height[1]) * h);
    }
    x.setLineDash([Math.max(5, w * 0.016), Math.max(6, w * 0.02)]);
    x.lineCap = 'round';
    x.lineWidth = Math.max(2, w * 0.0055);
    x.strokeStyle = C.white;
    x.stroke();
    x.setLineDash([]);
  };
}

/* Mariculture: a fish farm from above, with a sensor in the middle */
function mariculture() {
  const school = Array.from({ length: 17 }, (_, i) => ({
    angle: i * 2.4,
    orbit: 0.42 + ((i * 0.618) % 1) * 0.42,
    size: 0.75 + ((i * 0.37) % 1) * 0.6,
    color: i % 5 === 0 ? 'white' : i % 3 ? 'navy' : 'blue',
    dx: 0, // how far the pointer has scared it away
    dy: 0,
    at: null,
    heading: null,
  }));

  const swim = (x, m, i, R, t, dt, scare) => {
    m.angle += dt * (0.5 / m.orbit) * (1 + 0.12 * Math.sin(t + i));
    const r = R * (m.orbit + 0.03 * Math.sin(t * 1.3 + i * 2));
    if (scare && m.at) {
      const ax = m.at[0] - scare[0];
      const ay = m.at[1] - scare[1];
      const d = Math.hypot(ax, ay) || 1;
      const push = Math.max(0, 1 - d / (R * 0.42)) * R * 3.4 * dt;
      m.dx += (ax / d) * push;
      m.dy += (ay / d) * push;
    }
    m.dx *= Math.exp(-dt * 1.6);
    m.dy *= Math.exp(-dt * 1.6);
    let a = Math.cos(m.angle) * r + m.dx;
    let b = Math.sin(m.angle) * r + m.dy;
    const far = Math.hypot(a, b) / (R * 0.9);
    if (far > 1) {
      m.dx *= 0.9;
      m.dy *= 0.9;
      a /= far;
      b /= far;
    }
    const moved = m.at && Math.hypot(a - m.at[0], b - m.at[1]) > 1e-4;
    const goal = moved ? Math.atan2(b - m.at[1], a - m.at[0]) : m.angle + Math.PI / 2;
    if (m.heading === null) m.heading = goal;
    else m.heading += Math.atan2(Math.sin(goal - m.heading), Math.cos(goal - m.heading)) * Math.min(1, dt * 9);
    m.at = [a, b];

    const l = R * 0.115 * m.size;
    const wag = Math.sin(t * 9 + i * 1.7) * 0.35;
    x.save();
    x.translate(a, b);
    x.rotate(m.heading);
    x.fillStyle = C[m.color];
    x.beginPath();
    x.moveTo(l, 0);
    x.quadraticCurveTo(l * 0.35, -l * 0.52, -l * 0.62, -l * 0.1);
    x.lineTo(-l * 1.12, l * (-0.36 + wag));
    x.quadraticCurveTo(-l * 0.92, l * wag * 0.8, -l * 1.12, l * (0.36 + wag));
    x.lineTo(-l * 0.62, l * 0.1);
    x.quadraticCurveTo(l * 0.35, l * 0.52, l, 0);
    x.fill();
    x.restore();
  };

  return (x, w, h, t, dt, pointer) => {
    x.fillStyle = C.sky;
    x.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.4;
    x.save();
    x.translate(w / 2, h / 2);
    x.strokeStyle = 'rgba(255,255,255,.5)';
    x.lineWidth = R * 0.016;
    x.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = (((i * 0.37 + 0.06) % 1) - 0.5) * w;
      const b = (((i * 0.618 + 0.05) % 1) - 0.5) * h + Math.sin(t * 0.8 + i) * R * 0.03;
      const s = R * 0.2;
      if (Math.hypot(a, b) < R * 1.3) continue;
      x.beginPath();
      x.moveTo(a - s, b);
      x.quadraticCurveTo(a - s / 2, b - s * 0.3, a, b);
      x.quadraticCurveTo(a + s / 2, b + s * 0.3, a + s, b);
      x.stroke();
    }

    dot(x, 0, 0, R, '#6a9bff');
    x.save();
    x.beginPath();
    x.arc(0, 0, R, 0, TAU);
    x.clip();
    for (const shift of [0, 0.5]) {
      const u = (t / 2.6 + shift) % 1;
      x.beginPath();
      x.arc(0, 0, R * (0.12 + u * 0.95), 0, TAU);
      x.strokeStyle = `rgba(255,255,255,${(0.6 * (1 - u)).toFixed(3)})`;
      x.lineWidth = R * 0.02;
      x.stroke();
    }
    const scare = pointer && [pointer[0] - w / 2, pointer[1] - h / 2];
    school.forEach((m, i) => swim(x, m, i, R, t, dt, scare));
    x.restore();

    x.beginPath();
    x.arc(0, 0, R, 0, TAU);
    x.strokeStyle = C.white;
    x.lineWidth = R * 0.05;
    x.stroke();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU + 0.08;
      dot(x, Math.cos(a) * R, Math.sin(a) * R, R * 0.048, i % 2 ? C.white : C.blue);
    }
    const bob = 1 + Math.sin(t * 2.4) * 0.04;
    dot(x, R * 0.035, R * 0.045, R * 0.135, 'rgba(10,28,82,.28)');
    dot(x, 0, 0, R * 0.13 * bob, C.white);
    dot(x, 0, 0, R * 0.085 * bob, C.ball);
    x.restore();
  };
}

/* Color detection: a small picture, the color under the pointer, and the five colors it is made of */
function colorDetection() {
  const racket = `
................
....bbbbbb......
...bbbbbbbb.....
..bbssbbbbbb....
..bbsbbbbbbb....
..bbbbbbbbbb....
..bbbbbbbbbb....
..bbbbbbbbbb....
...bbbbbbbb.oo..
....bbbbbb.oooo.
.....wwww..oooo.
......ww....oo..
......ww........
......ww........
......ww........
................`
    .trim()
    .split('\n');
  const tone = { '.': [219, 230, 255], b: [20, 80, 230], w: [238, 196, 143], o: [255, 122, 26], s: [143, 180, 255] };
  const shares = Object.keys(tone).map((k) => [tone[k], racket.join('').split(k).length - 1]);
  shares.sort((a, b) => b[1] - a[1]);
  const noise = (i, j) => (Math.sin(i * 12.98 + j * 78.23) * 43758.5) % 1;
  const lens = [8.5, 6.5];

  return (x, w, h, t, dt, pointer) => {
    x.fillStyle = C.white;
    x.fillRect(0, 0, w, h);
    const side = wide(w, h);
    const size = side ? Math.min(h * 0.8, w * 0.54) : Math.min(w * 0.74, h * 0.7);
    const gx = side ? h * 0.1 : (w - size) / 2;
    const gy = side ? (h - size) / 2 : h * 0.075;
    const s = size / 16;
    const sorted = ease((Math.sin(t * 0.9) + 0.35) * 2.2); // 0: every pixel differs a little, 1: five clean colors
    const pixel = (i, j) =>
      tone[racket[j][i]].map((v) => Math.round(clamp(v + noise(i, j) * 20 * (1 - sorted), 0, 255)));

    x.save();
    box(x, gx, gy, size, size, s * 0.5);
    x.clip();
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 16; i++) {
        x.fillStyle = `rgb(${pixel(i, j)})`;
        x.fillRect(gx + i * s - 0.3, gy + j * s - 0.3, s + 0.6, s + 0.6);
      }
    }
    x.restore();

    const at = pointer && [(pointer[0] - gx) / s, (pointer[1] - gy) / s];
    const inside = at && at.every((v) => v > 0 && v < 16);
    const tour = [
      [13, 10],
      [8, 6],
      [7, 12.5],
      [13.5, 3],
    ][Math.floor(t / 2.2) % 4];
    const goal = inside ? at : tour;
    for (const n of [0, 1]) lens[n] += (goal[n] - lens[n]) * Math.min(1, dt * (inside ? 24 : 7));
    const color = pixel(...lens.map((v) => clamp(Math.floor(v), 0, 15)));
    const lx = gx + lens[0] * s;
    const ly = gy + lens[1] * s;
    const lr = size * 0.1;
    dot(x, lx + lr * 0.13, ly + lr * 0.16, lr, 'rgba(10,28,82,.25)');
    dot(x, lx, ly, lr, C.white);
    dot(x, lx, ly, lr * 0.8, `rgb(${color})`);

    const bx = side ? gx + size + w * 0.06 : gx;
    const by = side ? gy : gy + size + h * 0.055;
    const bw = side ? w - bx - h * 0.1 : size;
    const type = side ? Math.min(h * 0.075, bw * 0.15) : size * 0.062;
    ['R', 'G', 'B'].forEach((name, i) => {
      const a = side ? bx : bx + i * size * 0.25;
      const b = by + type * (side ? 1 + i * 1.5 : 1);
      write(x, name, a, b, type, C.dim);
      write(x, String(color[i]), a + type * (side ? 1.4 : 0.95), b, type, C.navy);
    });
    let along = side ? by + type * 5.2 : bx;
    const long = side ? gy + size - along : bw;
    const across = side ? bw : Math.max(14, Math.min(h - by - type * 1.75 - h * 0.055, size * 0.1));
    for (const [rgb, count] of shares) {
      const v = Math.max(long * 0.06, ((long * count) / 256) * 0.93);
      const r = Math.min(7, Math.min(v, across) * 0.3);
      if (side) box(x, bx, along, across, v - 3, r, `rgb(${rgb})`);
      else box(x, along, by + type * 1.75, v - 3, across, r, `rgb(${rgb})`);
      along += v;
    }
  };
}

const kinds = { queryblocks, ondc, 'fluid-simulation': fluid, mariculture, 'color-detection': colorDetection };

/* Connects one <canvas data-picture="…"> with its drawing. The canvas always fills its box. */
export function livePicture(canvas) {
  const draw = kinds[canvas.dataset.picture]((canvas.dataset.words || '').split('|'));
  const x = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let px = 1;
  let t = 0;
  return {
    canvas,
    resize() {
      px = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * px);
      canvas.height = Math.round(h * px);
    },
    frame(dt, pointer = null) {
      if (!w || !h) return;
      t += dt;
      x.setTransform(px, 0, 0, px, 0, 0);
      draw(x, w, h, t, Math.min(dt, 0.034), pointer);
    },
    /* a settled moment, for pages without motion */
    still() {
      this.resize();
      for (let i = 0; i < 70; i++) draw(x, w, h, (t += 0.03), 0.03, null);
      this.frame(0);
    },
  };
}
