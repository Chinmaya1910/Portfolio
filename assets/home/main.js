// The homepage. Alive, it is one long scroll through six scenes with a ball running through them.
// Without 3D, with reduced motion or in a very low window it stays an ordinary page with still pictures.
import { livePicture, pictureTheme } from '../pictures.js';
import { s, dom, toward, HOME, ABOUT, WORK, TABLE, RACKET, CONTACT } from './state.js';
import { timeline, stops, ranges, projectAt, courtAt } from './timeline.js';
import { view, aim, lookAtTable, courtUnder } from './camera.js';
import { measure, placeName, PHOTO } from './layout.js';
import { prepare, printPhoto, printBall, fitCanvases, draw, placeBall } from './draw.js';
import { target, moveBall, playName, smash, playWord, playRally, endRally, playVolley } from './ball.js';
import { drift, playPicture } from './drift.js';
import { paint, unpaint } from './paint.js';

const root = document.documentElement;
const one = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];

const sheets = all('.sheet');
const courts = all('.court').sort((a, b) => a.dataset.court - b.dataset.court);
Object.assign(dom, {
  stage: one('.stage'),
  scene: one('.scene'),
  ball: one('.ball'),
  header: one('.top'),
  menu: all('.top :is(a, button)'),
  nav: all('.top nav a'),
  sections: all('.stage > section'),
  home: one('.hero'),
  intro: one('.intro'),
  about: one('.about'),
  portrait: one('.me'),
  text: one('.text'),
  words: all('[data-word]'),
  tiles: all('.tiles i'),
  work: one('.work'),
  sheets,
  halves: sheets.map((sheet) => [...sheet.querySelectorAll('.half')]),
  pictures: sheets.map((sheet) => livePicture(sheet.querySelector('canvas'))),
  names: one('.names'),
  tabs: all('.names button'),
  nameTexts: all('.names span'),
  path: one('.path'),
  column: one('.column'),
  table: one('.table'),
  sides: all('.side'),
  courts,
  details: courts.map((court) => court.querySelector('ul')),
  skills: one('.skills'),
  skillsTitle: one('.skills h2'),
  layers: one('.layers'),
  layerTexts: all('.layer'),
  contact: one('.contact'),
});

let alive = false;

const font = document.fonts.load('600 20px "Schibsted Grotesk"');
const afterFont = (go) => font.then(go, go);

/* ---------- where we are ---------- */

/* sets the stage for the scroll position */
function arrange() {
  const now = (s.now = timeline(s.eased));
  const { w, h, H, edge } = s.layout;
  s.table = lookAtTable(now);
  s.camera = view(now);
  if (now.racket > 0) s.racketCamera = now.scene === RACKET ? s.camera : view({ ...now, scene: RACKET });
  if (now.hole < 1) placeName(s.eased);
  if (now.scene !== s.scene) changeScene(now.scene);

  // the next page opens where the ball is
  const { x, y } = s.disc || { x: w / 2, y: h / 2 };
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, H - y));
  s.hole = [x, y, now.hole ** 1.3 * (far + 30), 4 + 24 * Math.sin(Math.PI * now.hole)];
  s.edge = edge - (edge + 14) * now.rise;
}

/* the ball keeps its place in the window while the camera changes */
function changeScene(scene) {
  const { ball: b, disc, scene: before } = s;
  if (before === HOME) for (const k of s.letters) k.on = true;
  if (before === TABLE && s.rallied) endRally();
  if (before !== null) remember(scene);
  dom.words[1].dataset.mess = s.toured ? '0' : '1';
  Object.assign(s, { scene, leap: null, queue: [], dock: null, support: 0, sink: 0 });
  Object.assign(b, { vx: 0, vy: 0, vz: 0 });
  if (before === null || s.trip || !disc || before === CONTACT || scene === CONTACT) restBall();
  else {
    b.y = b.r = disc.r / s.camera.unit;
    [b.x, b.z] = aim(disc.x, disc.y, b.r);
  }
}

function restBall() {
  const { x, z, r, dock } = target();
  Object.assign(s.ball, { x, z, r, y: r + 0.02 });
  s.dock = dock;
}

/* the address follows the reader, so a reload, a link or the other language opens at the same place */
function remember(scene) {
  const address = scene ? `#${dom.sections[scene].id}` : location.pathname + location.search;
  try {
    history.replaceState({}, '', address);
  } catch {
    // Safari allows only so many changes in a short time.
  }
}

const byScroll = { project: 0, court: 0 };
function readScroll() {
  const g = (s.scroll = Math.max(0, scrollY / s.layout.h));
  if (Math.abs(g - s.eased) > 2) s.eased = g; // a long way at once is a cut, not a rush through everything
  const [project, court] = [projectAt(g), courtAt(g)];
  if (project !== byScroll.project) chooseProject((byScroll.project = project), 'scroll');
  if (court !== byScroll.court) {
    if (s.queue.length && s.scene === TABLE) endRally();
    chooseCourt((byScroll.court = court));
  }
  wake();
}

function cutTo(g) {
  scrollTo({ top: g * s.layout.h, behavior: 'instant' });
  readScroll();
  s.eased = s.scroll;
}

/* everything is in its place at once, so that the keyboard finds what it has to focus */
function showSection(i) {
  cutTo(stops()[i]);
  settle();
  remember(i);
}

/* the ball covers the window, and the page changes behind it */
function travel(i) {
  if (Math.abs(stops()[i] - s.scroll) < 0.05) arrive(i);
  else s.trip = { t: 0, section: i };
  wake();
}
function arrive(i) {
  const section = dom.sections[i];
  cutTo(stops()[i]);
  section.tabIndex = -1;
  section.focus({ preventScroll: true });
}
function onTheWay(dt) {
  const { trip } = s;
  const before = trip.t;
  trip.t += dt / 0.66;
  if (before < 0.5 && trip.t >= 0.5) arrive(trip.section);
  if (trip.t >= 1) s.trip = null;
}

const sectionOf = (hash) => dom.sections.indexOf(document.getElementById(hash.slice(1))?.closest('section'));

/* ---------- choices ---------- */

function chooseProject(i, by) {
  s.project = i;
  s.chosenBy = by;
  wake();
}

function chooseCourt(c) {
  if (c === s.court) return;
  if (s.scene === TABLE && s.openCourt >= 0) s.queue = []; // no need to finish a volley first
  s.court = c;
  wake();
}

/* ---------- one step ---------- */

let lull = 0;
function playAlong(dt) {
  const { now } = s;
  if (now.scene === ABOUT && now.hole === 1 && !now.rise && !s.toured && (lull += dt) > 0.55) {
    s.toured = true;
    s.queue = [0, 1, 2].flatMap((i) => playWord(i));
  }
  if (now.scene === TABLE && now.back > 0.985 && !s.rallied) playRally();
}

/* returns whether anything still moves */
function advance(dt) {
  const { w, h } = s.layout;
  const { pointer: p, lean } = s;
  const goal = p ? [(p[0] / w) * 2 - 1, (p[1] / h) * 2 - 1] : [0, 0];
  let far = 0;
  for (const i of [0, 1]) {
    const d = goal[i] - lean[i];
    lean[i] += d * Math.min(1, dt * 7);
    far += Math.abs(d);
  }
  s.time += dt;
  if (s.trip) onTheWay(dt);
  s.eased += (s.scroll - s.eased) * toward(12, dt);
  if (Math.abs(s.scroll - s.eased) < 4e-4) s.eased = s.scroll;
  arrange();
  for (const i of [0, 1]) {
    const d = s.eyeTo[i] - s.eye[i];
    s.eye[i] += d * toward(7, dt);
    far += Math.abs(d) * 0.001;
  }
  if (!s.trip) playAlong(dt);
  const steps = Math.max(1, Math.ceil(dt / 0.01));
  for (let i = 0; i < steps; i++) moveBall(dt / steps);
  const busy = drift(dt);
  placeBall();
  draw();
  const { scene, board, lift } = s.now;
  if (board > 0 && lift < 1) playPicture(dt);
  paint();
  return busy || !s.calm || !!s.trip || s.eased !== s.scroll || far > 0.004 || scene === ABOUT || scene === WORK;
}

let running = 0;
let last = 0;
function wake() {
  if (!alive || running) return;
  last = 0;
  running = requestAnimationFrame(frame);
}
function frame(time) {
  const dt = last ? Math.min(0.1, (time - last) / 1000) : 0.016;
  try {
    if (last) watchPace(time - last);
    last = time;
    running = advance(dt) && alive ? requestAnimationFrame(frame) : 0;
  } catch (error) {
    console.error(error);
    leave();
  }
}

/* A device that can't keep up gets fewer pixels, unless that changes nothing:
   phones that save power show every second frame, however little there is to draw */
const SHARP = [2, 1.5, 1.25, 1];
const pace = { level: 0, frames: 0, time: 0, before: 0, settled: false };
function watchPace(ms) {
  if (pace.settled) return;
  pace.time += ms;
  if (++pace.frames < 60) return;
  const average = pace.time / pace.frames;
  const helped = !pace.before || average < pace.before * 0.88;
  pace.frames = pace.time = 0;
  if (helped && average < 24) return;
  pace.level += helped ? 1 : -1;
  pace.before = average;
  pace.settled = !helped || pace.level === SHARP.length - 1;
  fitCanvases(SHARP[pace.level]);
}

/* ---------- start and stop ---------- */

function fit() {
  measure();
  fitCanvases();
  redraw();
}
function redraw() {
  for (const picture of dom.pictures) {
    picture.resize();
    picture.frame(0);
  }
}

/* the finished picture for this scroll position, with nothing in motion */
function settle() {
  const { layers, letters, pimples, photo, lens } = s;
  Object.assign(s, { trip: null, eased: s.scroll, scene: null, eye: null, dark: s.night ? 1 : 0 });
  Object.assign(s, {
    squash: 0,
    squashSpeed: 0,
    stretch: [1, 0, 0],
    roll: [0, 0, 0],
    spin: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  });
  for (const layer of layers) Object.assign(layer, { y: 0, v: 0, out: 0 });
  pimples.height.fill(0);
  pimples.speed.fill(0);
  Object.assign(photo, { up: 1, v: 0 });
  const { scene } = timeline(s.eased);
  s.toured ||= scene > ABOUT;
  s.dealt ||= scene > ABOUT;
  if (s.rallied || scene > WORK) endRally();
  arrange();
  s.eye = [...s.eyeTo];
  s.table = lookAtTable(s.now);
  const box = s.layout.photo;
  lens.x = lens.tx = box.x + box.w * PHOTO.face.x;
  lens.y = lens.ty = box.y + box.h * PHOTO.face.y;
  lens.r = box.h * PHOTO.face.r;
  for (const k of letters) {
    Object.assign(k, { on: true, up: k.high, v: 0, tiltX: 0, tiltXSpeed: 0, tiltZ: 0, tiltZSpeed: 0 });
    Object.assign(k, { fly: 0, flySpeed: 0, flipX: 0, flipXSpeed: 0, flipZ: 0, flipZSpeed: 0, turn: 0, turnSpeed: 0 });
  }
  s.cards.forEach((halves, i) => {
    const angle = s.dealt && i >= s.project ? 0 : 270;
    for (const card of halves) Object.assign(card, { angle, eased: angle, goal: angle, speed: 0, wait: 0 });
  });
  s.shownProject = s.project;
  restBall();
  placeBall();
  draw();
  paint();
}

/* in the living page the names of the projects are tabs, and the headings on the table are buttons */
function dress() {
  dom.names.setAttribute('role', 'tablist');
  dom.tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', sheets[i].id);
    sheets[i].setAttribute('role', 'tabpanel');
    sheets[i].setAttribute('aria-labelledby', tab.id);
  });
  dom.courtButtons = courts.map((court, i) => {
    const title = court.querySelector('h4');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-controls', dom.details[i].id);
    button.append(...title.childNodes);
    title.append(button);
    return button;
  });
}
function undress() {
  for (const sheet of sheets) {
    sheet.removeAttribute('role');
    sheet.removeAttribute('aria-labelledby');
  }
  for (const button of dom.courtButtons) button.replaceWith(...button.childNodes);
  for (const court of courts) delete court.dataset.seen;
  delete dom.words[1].dataset.mess;
  dom.stage.removeAttribute('style');
  unpaint();
}

let entered = false;
function enter() {
  root.classList.add('live');
  alive = prepare();
  if (!alive) {
    leave();
    return;
  }
  dress();
  fit();
  const asked = sectionOf(location.hash);
  const fresh = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  if (asked > 0 && (fresh || entered)) cutTo(stops()[asked]);
  else readScroll();
  const { project } = history.state || {};
  if (project >= 0) chooseProject(project, 'scroll');
  const known = entered || document.referrer.startsWith(location.origin);
  const opens = s.scroll < 0.3 && !known;
  entered = true;
  begin(opens);
  root.classList.remove('deep');

  dom.portrait.decode().then(
    () => alive && (printPhoto(dom.portrait), wake()),
    () => {},
  );
  afterFont(() => {
    if (!alive) return;
    const still = !opens || s.scroll > 0.2; // or they were faster than the font
    printBall();
    fit();
    begin(!still);
    if (!still) playName();
    wake();
  });
}

/* the first picture: finished, or an empty stage for the ball to come on */
function begin(opens) {
  settle();
  if (!opens) return;
  for (const k of s.letters) Object.assign(k, { on: false, up: 0 });
  s.ball.y = 60;
  placeBall();
  draw();
}

function leave() {
  const scene = (alive && s.now?.scene) || 0;
  root.classList.remove('live', 'deep');
  if (alive) {
    alive = false;
    cancelAnimationFrame(running);
    running = 0;
    undress();
  }
  afterFont(() => {
    if (!alive) for (const picture of dom.pictures) picture.still();
  });
  if (scene) dom.sections[scene].scrollIntoView();
}

/* ---------- the visitor ---------- */

let word = null;
function move(p, node, byTouch) {
  const { pointer: before, now, disc, roll } = s;
  s.pointer = p;
  if (now.scene === CONTACT && before) {
    const inside = Math.hypot(p[0] - disc.x, p[1] - disc.y) < disc.r;
    roll[1] += ((p[0] - before[0]) * (inside ? 9 : 3)) / disc.r;
    roll[0] += ((p[1] - before[1]) * (inside ? 9 : 3)) / disc.r;
    s.idle = 0;
  }
  const on = (selector) => node?.closest?.(selector);
  s.chosenBy = 'pointer';
  s.layer = +(on('.layer')?.dataset.layer ?? -1);
  s.over = on('.picture') ? 'picture' : on('.card') ? 'card' : on('.names, .top') ? 'names' : '';

  const under = on('.word, .tiles');
  if (under && under !== word && now.hole === 1 && !s.queue.length) {
    const i = Math.min(2, +under.dataset.word);
    s.queue = (s.toured ? [i] : [i, ...[0, 1, 2].filter((n) => n !== i)]).flatMap((n) => playWord(n));
    s.toured = true;
  }
  word = under;

  const name = on('[data-project]');
  if (name) chooseProject(+name.dataset.project, 'pointer');
  if (!byTouch && now.scene === TABLE && now.back > 0.9 && now.pan < 0.1) {
    const court = courtUnder(...p);
    if (court >= 0) chooseCourt(court);
  }
  wake();
}
function away() {
  Object.assign(s, { pointer: null, layer: -1, over: '' });
  wake();
}

function click(event) {
  const p = [event.clientX, event.clientY];
  const byKey = !event.detail; // Enter on a button is a click without a place
  const { scene } = s.now;
  const { disc, ball, roll, layout } = s;
  const court = event.target.closest('.court');
  if (!byKey) s.pointer = p;
  if (scene === TABLE) {
    const c = court && byKey ? +court.dataset.court : courtUnder(...p);
    if (c < 0) return;
    if (s.queue.length) endRally();
    if (c === s.openCourt && !byKey && !layout.tall) playVolley(...p);
    else chooseCourt(c);
  } else if (scene === HOME) smash();
  else if (scene === CONTACT) {
    roll[1] += ((p[0] - disc.x) / disc.r) * 9 || 6;
    roll[0] += ((p[1] - disc.y) / disc.r) * 9;
    s.squashSpeed += 7;
    s.idle = 0;
  } else if (!s.queue.length) {
    ball.vy = scene === RACKET ? 46 : 34; // a hop on the spot
    ball.y += 0.1;
  }
  wake();
}

document.addEventListener('pointermove', (event) => {
  if (!alive || event.pointerType === 'touch') return;
  const p = [event.clientX, event.clientY];
  const { pointer: before } = s;
  // browsers also report a pointer that rests while the page moves under it
  if (before ? Math.hypot(p[0] - before[0], p[1] - before[1]) < 0.5 : !event.movementX && !event.movementY) return;
  move(p, event.target);
});
root.addEventListener('pointerleave', (event) => {
  if (event.pointerType !== 'touch') away();
});

let lifted = 0;
const finger = (event) => {
  if (!alive) return;
  clearTimeout(lifted);
  const { clientX, clientY } = event.touches[0];
  if (event.type === 'touchstart') s.pointer = null;
  move([clientX, clientY], document.elementFromPoint(clientX, clientY), true);
};
const liftFinger = () => {
  clearTimeout(lifted);
  lifted = setTimeout(away, 900);
};
document.addEventListener('touchstart', finger, { passive: true });
document.addEventListener('touchmove', finger, { passive: true });
document.addEventListener('touchend', liftFinger);
document.addEventListener('touchcancel', liftFinger);

document.addEventListener('click', (event) => {
  const { target: node } = event;
  // a case study opens with the picture that was on its card
  const study = node.closest('.card a:not([target])');
  if (study) {
    dom.pictures.forEach(
      ({ canvas }) => (canvas.style.viewTransitionName = canvas.closest('.sheet').contains(study) ? 'picture' : ''),
    );
    history.replaceState({ project: s.project }, ''); // for the way back
  }
  if (!alive) return;
  const link = node.closest('a[href^="#"]');
  const section = link ? sectionOf(link.hash) : -1;
  if (section >= 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
    event.preventDefault();
    history.pushState({}, '', link.hash);
    travel(section);
    return;
  }
  const tab = node.closest('[data-project]');
  if (tab) chooseProject(+tab.dataset.project, event.detail ? 'pointer' : 'key');
  else if (!s.trip && node.closest('main') && !node.closest('a, button:not(.court button)')) click(event);
});

dom.names.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  const last = dom.tabs.length - 1;
  const i = step ? (s.project + step + last + 1) % (last + 1) : { Home: 0, End: last }[event.key];
  if (i === undefined) return;
  event.preventDefault();
  chooseProject(i, 'key');
  dom.tabs[i].tabIndex = 0;
  dom.tabs[i].focus({ preventScroll: true });
});

/* whoever tabs through the page sees where they are */
document.addEventListener('focusin', ({ target: node }) => {
  const i = alive && node.matches(':focus-visible') ? dom.sections.indexOf(node.closest('section')) : -1;
  if (i < 0) return;
  const [from, to] = ranges()[i];
  if (!s.trip && (s.scroll < from || s.scroll > to)) showSection(i);
  const court = node.closest('.court');
  if (!court) return;
  if (s.queue.length) endRally();
  chooseCourt(+court.dataset.court);
});

addEventListener('scroll', () => alive && readScroll(), { passive: true });
// the time in the background is not a slow frame
document.addEventListener('visibilitychange', () => (last = 0));
addEventListener('hashchange', () => {
  // going back returns to the exact place by itself, only a typed address needs help
  const i = alive && history.state === null ? sectionOf(location.hash) : -1;
  if (i >= 0) showSection(i);
});

s.night = one('.theme').getAttribute('aria-pressed') === 'true';
pictureTheme(s.night);
document.addEventListener('themechange', ({ detail }) => {
  s.night = detail;
  pictureTheme(detail);
  redraw();
  wake();
});
document.addEventListener('copied', () => {
  s.roll[1] += 9;
  s.idle = 0;
  wake();
});

new ResizeObserver(() => {
  if (!alive) {
    redraw();
    return;
  }
  const { w, h, H } = s.layout;
  if (w === dom.stage.clientWidth && h === dom.home.offsetHeight && H === dom.stage.offsetHeight) return;
  const { scene } = s.now;
  const past = s.scroll - stops()[scene];
  fit();
  cutTo(stops()[scene] + past);
  settle();
  wake();
}).observe(dom.stage);

/* the same question as in start.js */
const moves = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 480px)');
function choose() {
  try {
    if (moves.matches) enter();
    else leave();
  } catch (error) {
    console.error(error);
    leave();
  }
}
moves.addEventListener('change', choose);
for (const canvas of [dom.scene, dom.ball]) canvas.addEventListener('webglcontextlost', leave);
addEventListener('beforeprint', leave);
addEventListener('afterprint', choose);
choose();
