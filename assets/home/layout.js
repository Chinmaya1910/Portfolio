// Measures the texts and decides where every scene stands, so that nothing covers anything else.
import { s, dom } from './state.js';
import { view, aim, HOME_ANGLE } from './camera.js';

const box = (node) => {
  let [x, y] = [0, 0];
  for (let n = node; n && n.nodeName !== 'SECTION'; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
};

const put = (name, value) => dom.stage.style.setProperty(name, `${value.toFixed(1)}px`);

/* the name is as wide as the window, or as high as the text under it allows */
function nameplate({ w, h, m, tall }, intro) {
  const size = Math.min((w - 2 * m) / s.nameWidth, h * 0.5);
  const base = Math.min(h * (tall ? 0.4 : 0.42), intro.y - 0.7 * size - 30) + 0.36 * size;
  return { size, base };
}

/* The photo: width by height, the empty part above the hair, the part above the table (its far edge hides
   the end of the jacket), and the circle around the face where the real colors show. */
export const PHOTO = { shape: 1200 / 1075, air: 0.035, shown: 0.885, face: { x: 0.51, y: 0.42, r: 0.465 } };

function portrait({ w, h, top, tall }) {
  const text = dom.text.offsetHeight;
  const edge = tall ? Math.max(h * 0.25, Math.min(h * 0.4, 460, h - text - 44)) : h - Math.max(58, h * 0.155);
  const room = (edge - top + (tall ? 4 : -6)) / (PHOTO.shown - PHOTO.air);
  const high = tall ? room : Math.min(room, h * 0.82, (w * 0.54) / PHOTO.shape);
  const wide = high * PHOTO.shape;
  const x = tall ? (w - wide) / 2 : Math.min(w - wide * 0.95, w * 0.735 - wide * 0.5);
  put('--edge', edge);
  return { edge, photo: { x, y: edge - PHOTO.shown * high, w: wide, h: high } };
}

function scoreboard({ w, h, top, m, tall }) {
  const names = dom.names.offsetHeight;
  const room = h - top - names;
  const r = tall ? Math.min(16, w * 0.04) : Math.min(23, h * 0.027); // the ball that stands on the names
  const high = tall ? Math.min(room - 34 - r * 2 - 24, 820) : Math.min(room - 30 - r * 2 - h * 0.055, h * 0.6, 720);
  const wide = tall ? Math.min(w - 2 * m, 700) : Math.min(w - 2 * m, high * 2.18, 1500);
  const free = room - 26 - high - r * 2 - 8;
  const y = top + 26 + free * (tall ? 0.3 : 0.42);
  put('--gap', tall ? 0 : Math.max(10, w * 0.009));
  put('--board-w', wide);
  put('--board-h', high);
  put('--board-y', y);
  put('--picture-h', high * (w / h > 0.62 ? 0.42 : 0.44));
  put('--names-y', y + high + r * 2 + 8 + free * (tall ? 0.4 : 0.22));
  return { board: { x: (w - wide) / 2, y, w: wide, h: high }, r };
}

/* real proportions, tipped back a little. Phones see one side of the table at a time */
function table({ w, h, top, m, tall }) {
  const tilt = ((tall ? 12 : 21) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const perspective = tall ? 1700 : 4000;
  const { courts, stage } = dom;
  const tallest = () =>
    Math.max(
      ...courts.map((court) => {
        const last = court.querySelector('li:last-child');
        return last.offsetTop + last.offsetHeight;
      }),
    );
  /* sets the type as large as the fullest court allows */
  const fit = (room, smallest) => {
    stage.style.removeProperty('--read');
    let size = parseFloat(getComputedStyle(courts[0]).fontSize);
    while (size > smallest && tallest() > room) put('--read', (size -= 0.5));
  };

  if (tall) {
    const head = dom.column.offsetTop + dom.column.offsetHeight + 10;
    const seen = (h - head - 24) / cos;
    const length = (w - 26) * 2;
    const lane = Math.min(20, w * 0.05);
    put('--table-l', length);
    put('--lane', lane);
    fit(seen / 2 - 14, 14.5);
    const width = Math.max(seen, (tallest() + 14) * 2); // too much text: the view follows the open court
    put('--table-w', width);
    return {
      length,
      width,
      cx: w / 2,
      cy: head + (h - head - 24) / 2,
      cos,
      sin,
      tilt,
      perspective,
      lane,
      slack: (width - seen) / 2,
    };
  }
  const head = top + dom.sides[0].offsetHeight + 12;
  const foot = Math.max(16, h * 0.03);
  const widest = Math.min((w - 1.6 * m) / 1.035, 1900);
  const width = Math.min((h - head - foot) / (cos * 1.006), widest / 1.8);
  const length = Math.min(widest, width * 2.5);
  const lane = Math.min(88, length * 0.076);
  put('--table-l', length);
  put('--table-w', width);
  put('--lane', lane);
  fit(width / 2 - 10, 13);
  const cy = head + (h - head - foot) / 2 - ((width * width * sin * cos) / perspective) * 0.125;
  return { length, width, cx: w / 2, cy, cos, sin, tilt, perspective, lane, slack: 0 };
}

/* the racket stands beside or above the list. One unit of it is half a centimeter */
function racket({ w, h, top, tall }) {
  const list = tall ? box(dom.layers).y : h;
  const step = tall ? Math.min(h * 0.072, (list - top - 60) * 0.2) : Math.min(h * 0.152, 200);
  const unit = tall
    ? Math.min(w * 0.0145, (list - top - 40 - 3 * step) / 26)
    : Math.min(w * 0.0106, (h * 0.84 - 3 * step) / 24);
  return tall
    ? { x: w * 0.47, y: top + 26 + (list - top - 40) / 2, unit, step }
    : { x: w * 0.275, y: h * 0.535, unit, step };
}

export function measure() {
  const { stage, header } = dom;
  const w = stage.clientWidth;
  const h = dom.home.offsetHeight; // the window with the browser's bars, where the texts live
  const H = stage.offsetHeight; // and without them, which the scenes have to fill
  const css = getComputedStyle(stage);
  const tall = css.getPropertyValue('--tall').trim() === '1';
  const extra = parseFloat(css.getPropertyValue('--extra'));
  const base = { w, h, H, tall, extra, top: header.offsetHeight, m: dom.intro.offsetLeft };

  const intro = box(dom.intro);
  const { size, base: line } = nameplate(base, intro);
  const { edge, photo } = portrait(base);
  const { board, r } = scoreboard(base);
  const text = box(dom.text);
  const lifted = tall ? 0 : text.h / 2; // CSS centers the text on its place
  const inText = (node) => {
    const b = box(node);
    return { ...b, y: b.y - lifted };
  };

  const unit = tall ? w / 46 : Math.max(11, w / 96);
  s.layout = {
    ...base,
    unit,
    // the grid of pimples covers what the camera sees, and a margin
    cols: Math.ceil((w / unit) * 1.16),
    rows: Math.ceil(((2 * H - h) / unit / Math.sin(HOME_ANGLE) / 0.866) * 1.2),
    intro,
    size,
    line,
    edge,
    photo,
    board,
    pictures: dom.pictures.map((p) => box(p.canvas)),
    names: dom.nameTexts.map(box),
    r,
    text: inText(dom.text),
    words: dom.words.map(inText),
    tiles: dom.tiles.map(inText),
    table: table(base),
    racket: racket(base),
    globe: tall
      ? { x: w * 0.62, y: h * 0.32, r: Math.min(w * 0.46, h * 0.24) }
      : { x: w * 0.76, y: h * 0.73, r: Math.min(h * 0.56, w * 0.36) },
    menu: dom.menu.map((node) => {
      const b = node.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    }),
  };

  const n = s.layout.cols * s.layout.rows;
  s.pimples = { height: new Float32Array(n), speed: new Float32Array(n), before: new Float32Array(n) };
  s.homeCamera = view({ scene: 0 }, [0, 0]);
  placeName(s.eased);
}

/* where each letter stands: while the page scrolls, the name shrinks into the menu label */
const HIGH = 2.5;
export function placeName(g) {
  const { m, unit, size, line, menu } = s.layout;
  const c = s.homeCamera;
  const t = Math.min(1, g / 0.3);
  const e = 1 - (1 - t) * (1 - t);
  const now = size * Math.pow(19 / size, e);
  const base = line + (menu[0][1] + 6.5 - line) * e;
  const high = HIGH * (1 - 0.92 * e);
  s.small = t >= 1;
  for (const k of s.letters) {
    const [X, Z] = aim(m + k.x * now, base + k.y * now, high, c);
    const d = 420 - (high * c.sin + Z * c.cos);
    Object.assign(k, { X, Z, scale: ((now / unit) * d) / 420, high });
    if (s.small || g > 0.24) Object.assign(k, { up: high, v: 0, fly: 0, flySpeed: 0 });
    else if (t > 0.1) k.up = Math.max(k.up, high * t);
  }
}
