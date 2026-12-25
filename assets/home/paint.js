// Moves the texts with the scenes. Values are written only when they change.
import { s, dom, clamp, ABOUT, RACKET, CONTACT } from './state.js';
import { project, fromTable } from './camera.js';

const painted = new Map();

function set(node, name, value) {
  let known = painted.get(node);
  if (!known) painted.set(node, (known = {}));
  if (known[name] === value) return;
  known[name] = value;
  if (name === 'inert') node.inert = value;
  else if (/^(data|aria)-|^tabindex$/.test(name)) node.setAttribute(name, value);
  else node.style.setProperty(name, value);
}

/* back to the page without motion */
export function unpaint() {
  for (const [node, known] of painted) {
    node.removeAttribute('style');
    for (const name of Object.keys(known)) node.removeAttribute(name);
  }
  painted.clear();
}

const show = (node, opacity, usable) => {
  set(node, 'opacity', opacity.toFixed(2));
  set(node, 'pointer-events', usable ? 'auto' : 'none');
};
const shift = (y) => (y ? `translateY(${y.toFixed(1)}px)` : 'none');

/* is the background light at this place? The menu changes its color with it */
function isLight([x, y]) {
  const { now, disc, table } = s;
  const { h, tall, board, table: t } = s.layout;
  const night = s.dark > 0.5;
  if (s.trip || now.close > 0) {
    const [u, v] = [(x - disc.x) / disc.r, (disc.y - y) / disc.r];
    const d = u * u + v * v;
    if (d < 1) return 0.69 * v - 0.66 * u + 0.34 * Math.sqrt(1 - d) > 0.16;
  }
  if (now.scene === CONTACT || !now.hole) return false;
  if (now.hole < 1) {
    const [hx, hy, r] = s.hole;
    return !night && Math.hypot(x - hx, y - hy) < r;
  }
  if (now.lift > 0 && now.lift < 1) {
    // the scoreboard passes behind the menu
    const u = (x - board.x) / board.w;
    const v = (y - board.y + now.lift * h * 1.12) / board.h;
    if (u > 0 && u < 1 && v > 0 && v < 1) {
      const onPicture = tall ? v < 0.44 : u < 0.5;
      return onPicture ? s.project !== 1 : !night;
    }
  }
  if (night) return false;
  if (now.back > 0) {
    const [X, Y] = fromTable(x, y);
    return Math.abs(X) > t.length / 2 || Math.abs(Y) > t.width / 2 || table.scale === 0;
  }
  return y < s.edge;
}

function paintMenu() {
  const { now } = s;
  dom.menu.forEach((node, i) => set(node, 'data-ground', isLight(s.layout.menu[i]) ? 'light' : 'dark'));
  set(dom.menu[0], 'opacity', s.small || now.scene > ABOUT || now.hole === 1 ? '1' : '0');
  const at = now.scene === RACKET && now.close > 0.45 ? CONTACT : now.scene;
  dom.nav.forEach((node, i) => set(node, 'aria-current', String(at === i + 1)));
}

function paintAbout() {
  const { now, hole, edge } = s;
  const { h, tall, edge: rest } = s.layout;
  show(dom.about, now.hole > 0 && now.rise < 1 ? 1 : 0, now.hole > 0.7 && now.rise < 0.3);
  const [x, y, r, wobble] = hole;
  const clip =
    now.hole < 1
      ? `circle(${Math.max(0, r - wobble).toFixed(0)}px at ${x.toFixed(0)}px ${y.toFixed(0)}px)`
      : now.rise > 0 && !tall
        ? `inset(0 0 ${Math.max(0, h - edge).toFixed(0)}px 0)`
        : 'none';
  set(dom.about, 'clip-path', clip);
  if (tall) {
    // on a phone the text stands on the table and rises with it
    set(dom.text, 'transform', shift(edge - rest));
    set(dom.text, 'opacity', Math.max(0, 1 - now.rise * 1.7).toFixed(2));
  }
}

function paintBoard() {
  const { now, cards, project: front } = s;
  const { H } = s.layout;
  const visible = now.board > 0 && now.lift < 1;
  const usable = now.board > 0.8 && now.lift < 0.2;
  show(dom.work, visible ? 1 : 0, usable);
  set(dom.work, 'transform', shift((1 - now.board) * H * 0.95 - now.lift * H * 1.12));
  set(dom.names, 'opacity', Math.max(0, 1 - now.lift * 1.8).toFixed(2));
  dom.sheets.forEach((node, i) => {
    set(node, 'inert', i !== front);
    set(dom.tabs[i], 'aria-selected', String(i === front));
    set(dom.tabs[i], 'tabindex', i === front ? '0' : '-1');
  });
  if (!visible) return;
  cards.forEach((halves, i) => {
    set(dom.sheets[i], 'z-index', String(Math.max(halves[0].angle, halves[1].angle) < 180 ? 20 - i : i - 20));
    halves.forEach(({ angle }, j) => {
      const node = dom.halves[i][j];
      const away = angle >= 269.5;
      const deep = clamp(i - front, 0, 3); // cards further back in the stack stand a little lower
      set(node, 'visibility', away && i !== front ? 'hidden' : 'visible');
      set(node, 'opacity', away ? '0' : '1');
      set(node, 'transform', angle < 0.05 ? shift(deep * 4) : `rotateX(${angle.toFixed(2)}deg)`);
      set(node, 'data-back', String(angle > 90));
      let shade = 0.2 * Math.sin((Math.min(180, angle) * Math.PI) / 180);
      for (let k = 0; k < i; k++) {
        const above = cards[k][j].angle; // a card in front darkens this one while it turns
        if (above >= 110) continue;
        shade = Math.max(shade, above > 0.3 ? 0.32 * (1 - above / 110) : i === k + 1 ? 0.1 : 0);
      }
      set(node, '--shade', shade.toFixed(3));
    });
  });
  s.names.forEach(({ y }, i) => set(dom.nameTexts[i], 'transform', y ? `translateY(${y.toFixed(2)}px)` : 'none'));
}

function paintTable() {
  const { now, table: l } = s;
  const { tall, m, menu, table: t } = s.layout;
  const visible = now.back > 0 && now.pan < 1;
  show(dom.path, visible ? 1 : 0, now.back > 0.9 && now.pan < 0.1);
  if (!visible) return;
  const tilt = (Math.asin(l.sin) * 180) / Math.PI;
  set(
    dom.table,
    'transform',
    `translate(${(l.x - t.length / 2).toFixed(2)}px,${(l.y - t.width / 2).toFixed(2)}px) ` +
      `translateX(${l.from.toFixed(1)}px) perspective(${t.perspective}px) translateX(${(-l.from).toFixed(1)}px) ` +
      `rotateX(${tilt.toFixed(3)}deg) scale(${l.scale.toFixed(4)})`,
  );
  set(dom.table, 'opacity', clamp(Math.min(now.back * 5 - 4, 1 - now.pan * 5.5), 0, 1).toFixed(2));
  dom.courts.forEach((court, c) => {
    const open = String(c === s.openCourt);
    set(court, 'data-open', open);
    set(dom.courtButtons[c], 'aria-expanded', open);
    if (tall && t.slack) set(court, 'opacity', c === s.court ? '1' : '0');
  });
  if (!tall) return;
  set(dom.column, 'data-side', String(s.court % 2));
  set(dom.column, 'opacity', (clamp(now.back * 5 - 4, 0, 1) * Math.max(0, 1 - now.pan * 4)).toFixed(2));
  set(dom.column, 'data-ground', isLight([m + 40, menu[0][1] + 56]) ? 'light' : 'dark');
}

/* every label stands beside the right edge of its layer, a thin line leads there */
function paintSkills() {
  const { now, layerTops } = s;
  const { labels } = now;
  const { w, tall } = s.layout;
  show(dom.skills, labels[3] > 0 || labels[0] > 0 ? 1 : 0, labels[0] > 0.6);
  set(dom.skillsTitle, 'opacity', labels[0].toFixed(2));
  if (now.scene !== RACKET || !layerTops) return;
  dom.layerTexts.forEach((node, i) => {
    set(node, 'opacity', labels[i].toFixed(2));
    if (tall) return;
    const [x, y, z] = layerTops[i];
    let [right, height] = [-1e9, 0];
    for (const [px, pz] of s.layerOutlines[i]) {
      if (pz > 16) continue; // not the handle
      const [qx, qy] = project(x + px, y, z + pz);
      if (qx > right) [right, height] = [qx, qy];
    }
    set(node, 'transform', `translateY(${(height - 18).toFixed(1)}px)`);
    set(node, '--line', `${Math.max(0, w * 0.58 - 22 - right).toFixed(1)}px`);
  });
}

export function paint() {
  const { now, eased } = s;
  paintMenu();
  show(dom.home, 1 - clamp((eased - 0.14) / 0.14, 0, 1), eased < 0.2);
  paintAbout();
  paintBoard();
  paintTable();
  paintSkills();
  const end = clamp((now.close - 0.82) / 0.12, 0, 1);
  show(dom.contact, end, end > 0.5);
}
