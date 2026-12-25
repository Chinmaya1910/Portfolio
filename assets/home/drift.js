// Everything that moves by itself: flipping cards, pressed names, the portrait, the open court, the theme.
// Each function returns whether there is more to come.
import { s, dom, toward, ABOUT, WORK, TABLE } from './state.js';
import { fromTable } from './camera.js';
import { PHOTO } from './layout.js';
import { nearlyThere } from './ball.js';

/* cards of the scoreboard flip over the top and fall a little heavily onto the stack */
const AWAY = 270;
function flipCards(dt) {
  const { project, layout } = s;
  if (s.now.board > 0.3 && !s.dealt) {
    s.dealt = true;
    s.shownProject = 5; // the first time, all five come down one after another
  }
  const before = s.shownProject;
  let busy = false;
  s.cards.forEach((halves, i) =>
    halves.forEach((card, right) => {
      const goal = s.dealt && i >= project ? 0 : AWAY;
      if (goal !== card.goal) {
        card.goal = goal;
        const turn = goal ? i - before : before - 1 - i;
        card.wait = Math.max(0, turn) * 0.05 + (right && !layout.tall ? 0.05 : 0);
      }
      for (let n = 0; n < 2; n++) {
        card.wait -= dt / 2;
        if (card.wait > 0) continue;
        card.eased += (goal - card.eased) * toward(17, dt / 2);
        card.speed += ((card.eased - card.angle) * 230 - card.speed * 23) * (dt / 2);
        card.angle += (card.speed * dt) / 2;
        if (card.angle < 0) {
          card.angle = 0;
          card.speed *= -0.34;
          if (card.speed < 9) card.speed = 0;
        }
        const close = Math.abs(card.angle - goal) < 0.03 && Math.abs(card.eased - goal) < 0.03;
        if (card.angle > AWAY - 0.4) Object.assign(card, { angle: AWAY, speed: 0 });
        else if (close && Math.abs(card.speed) < 1) Object.assign(card, { angle: goal, eased: goal, speed: 0 });
      }
      busy ||= card.wait > 0 || card.speed !== 0 || card.angle !== goal;
    }),
  );
  s.shownProject = project;
  return busy;
}

/* the names of the projects give way under the ball */
function pressNames(dt) {
  let busy = false;
  for (const name of s.names) {
    for (let n = 0; n < 2; n++) {
      name.v += ((-640 * name.y - 17 * name.v) * dt) / 2;
      name.y += (name.v * dt) / 2;
    }
    if (Math.abs(name.v) + Math.abs(name.y) > 0.05) busy = true;
    else name.v = name.y = 0;
  }
  return busy;
}

/* the portrait stands up behind the table, the liquid patch follows the pointer over it */
function standUp(dt) {
  const { now, photo, lens, pointer: p } = s;
  const { photo: box, edge } = s.layout;
  const goal = now.hole > 0.42 || now.scene > ABOUT ? 1 : 0;
  for (let n = 0; n < 2; n++) {
    photo.v += (((goal - photo.up) * 130 - photo.v * 17) * dt) / 2;
    photo.up += (photo.v * dt) / 2;
  }
  const over =
    p &&
    now.scene === ABOUT &&
    p[1] < edge &&
    p[1] > box.y &&
    p[0] > box.x + box.w * 0.04 &&
    p[0] < box.x + box.w * 0.96;
  const x = over ? p[0] : box.x + box.w * PHOTO.face.x;
  const y = over ? p[1] : box.y + box.h * (PHOTO.face.y + (1 - photo.up) * PHOTO.shown);
  lens.x += (x - lens.x) * toward(9, dt);
  lens.y += (y - lens.y) * toward(9, dt);
  lens.tx += (x - lens.tx) * toward(3.6, dt);
  lens.ty += (y - lens.ty) * toward(3.6, dt);
  lens.r += (box.h * (over ? 0.2 : PHOTO.face.r) - lens.r) * toward(6, dt);
  return Math.abs(goal - photo.up) + Math.abs(photo.v) > 0.002;
}

/* one court at a time shows its details, beginning at the ball */
function openCourt(dt) {
  if (s.now.scene === TABLE && s.rallied && !s.queue.length && s.openCourt !== s.court && nearlyThere()) {
    s.openCourt = s.court;
    const list = dom.details[s.court];
    const { width, tall } = s.layout.table;
    const top = (s.court > 1 ? width / 2 : 0) + list.offsetTop;
    const y = tall ? list.offsetHeight : fromTable(s.disc.x, s.disc.y)[1] + width / 2 - top;
    list.style.setProperty('--from-y', `${y.toFixed(0)}px`);
  }
  let busy = false;
  s.lit.forEach((lit, c) => {
    const goal = c === s.openCourt ? 1 : 0;
    s.lit[c] += (goal - lit) * toward(8, dt);
    if (Math.abs(goal - lit) > 0.004) busy = true;
  });
  return busy;
}

function changeTheme(dt) {
  const goal = s.night ? 1 : 0;
  if (s.dark === goal) return false;
  s.dark = goal > s.dark ? Math.min(1, s.dark + dt / 0.35) : Math.max(0, s.dark - dt / 0.35);
  return true;
}

export function drift(dt) {
  return [flipCards, pressNames, standUp, openCourt, changeTheme].map((move) => move(dt)).includes(true);
}

/* the picture on the card in front is alive, and the ball is what stirs it */
export function playPicture(dt) {
  const box = s.layout.pictures[s.project];
  const [x, y] = [s.disc.x - box.x, s.disc.y - box.y];
  const stirs = s.over === 'picture' && s.now.scene === WORK && x > 0 && y > 0 && x < box.w && y < box.h;
  dom.pictures[s.project].frame(dt, stirs ? [x, y] : null);
}
