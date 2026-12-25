// Everything the scenes share: one object that the modules read and the frame loop changes.

export const [HOME, ABOUT, WORK, TABLE, RACKET, CONTACT] = [0, 1, 2, 3, 4, 5];

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => (t = clamp(t, 0, 1)) * t * (3 - 2 * t);
/* the share of the remaining way to go in this step, the same at every frame rate */
export const toward = (rate, dt) => 1 - Math.exp(-rate * dt);

/* the elements the scenes move, filled in by main.js */
export const dom = {};

export const s = {
  // the visitor
  pointer: null, // [x, y] in the window
  lean: [0, 0], // the same from -1 to 1, following softly
  over: '', // what the pointer is on: 'picture', 'card' or 'names'
  layer: -1, // the layer of the racket under the pointer
  chosenBy: 'scroll', // or 'pointer' or 'key'
  project: 0,
  court: 0, // the court that was chosen ...
  openCourt: -1, // ... and the one that shows its details once the ball gets there
  night: false,

  // scrolling, in window heights
  scroll: 0,
  eased: 0,
  now: null, // how far each scene has come, see timeline.js
  scene: null, // the scene the ball is in
  trip: null, // the ball covers the window while the page changes behind it

  // measurements and cameras
  layout: null,
  camera: null,
  homeCamera: null,
  racketCamera: null,
  table: null, // where the table is right now
  eye: null, // the spot on the table in the middle of the view
  eyeTo: null,
  hole: [0, 0, 0, 0], // the opening in the rubber: place, radius, wobble
  edge: 0, // where the far edge of the table is while it comes up
  layerTops: null, // where the racket has its layers, for the lines to their names
  layerOutlines: [],

  // the ball: its place in the scene, and the disc it makes in the window
  ball: { x: 0, y: 40, z: 0, vx: 0, vy: 0, vz: 0, r: 4.2 },
  disc: null,
  shadow: null,
  spin: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  roll: [0, 0, 0],
  squash: 0,
  squashSpeed: 0,
  stretch: [1, 0, 0],
  leap: null, // the hop it is in
  queue: [], // the hops that follow
  dock: null, // where it rests
  support: 0, // the height of what is under it
  kick: 0, // how hard it just hit the rubber
  kickAt: [0, 0],

  // things that move by themselves
  letters: [],
  small: false, // the name has become the menu label
  pimples: null,
  layers: [0, 1, 2, 3].map(() => ({ y: 0, v: 0, out: 0 })),
  sink: 0, // the top of the racket under the ball
  cards: [0, 1, 2, 3, 4].map(() => [0, 1].map(() => ({ angle: 270, speed: 0, eased: 270, goal: 270, wait: 0 }))),
  dealt: false,
  shownProject: 0,
  names: [0, 1, 2, 3, 4].map(() => ({ y: 0, v: 0 })),
  photo: { up: 0, v: 0 },
  lens: { x: 0, y: 0, r: 0, tx: 0, ty: 0 },
  lit: [0, 0, 0, 0],
  dark: 0,
  toured: false, // the ball has played the words on the page about Chinmaya
  rallied: false, // and the first rally on the table

  time: 0,
  idle: 0,
  calm: false,
};
