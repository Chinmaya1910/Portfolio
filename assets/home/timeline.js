// The running order. The page is one long scroll, measured in window heights,
// and this says how far each scene has come at a scroll position.
import { s, clamp, smooth, HOME, ABOUT, WORK, TABLE, RACKET, CONTACT } from './state.js';

export const LENGTH = 11.6; // plus --extra, the additional time for the table. home.css knows both

/* where the menu takes you */
export const stops = () => {
  const more = s.layout.extra;
  return [0, 1.2, 2.85, 6.4, more + 9.25, more + LENGTH];
};

/* the part of the way in which each section can be read */
export const ranges = () => {
  const more = s.layout.extra;
  return [
    [0, 0.2],
    [0.9, 2],
    [2.7, 5.15],
    [6.2, more + 7.5],
    [more + 8.7, more + 9.7],
    [more + 11.45, 99],
  ];
};

export const projectAt = (g) => clamp(Math.floor((g - 2.6) / 0.5), 0, 4);

/* every step goes over the net, phones finish one side of the table first */
export const courtAt = (g) => {
  const { extra, tall } = s.layout;
  const step = clamp(Math.floor((g - 6.2) / ((1.3 + extra) / 4)), 0, 3);
  return (tall ? [0, 2, 3, 1] : [0, 3, 2, 1])[step];
};

export function timeline(g) {
  const more = s.layout.extra;
  const part = (a, b) => clamp((g - a) / (b - a), 0, 1);
  const soft = (a, b) => smooth(part(a, b));
  const now = {
    name: part(0, 0.3), // the name shrinks into the menu
    hole: soft(0.24, 0.94), // the page about Chinmaya opens under the ball
    rise: soft(1.95, 2.6), // the edge of the table comes up
    board: soft(2.12, 2.7), // the scoreboard comes in
    lift: soft(5.2, 5.6), // and leaves
    back: soft(5.3, 6.2), // a few steps back: the whole table
    pan: soft(more + 7.5, more + 8.3), // the table leaves
    racket: soft(more + 7.55, more + 8.4), // the racket comes in
    apart: soft(more + 8.4, more + 9.05) * (1 - soft(more + 9.75, more + 10.08)), // its layers open and close
    labels: [0, 1, 2, 3].map(
      (i) => part(more + 8.8 + i * 0.05, more + 8.98 + i * 0.05) * (1 - part(more + 9.62, more + 9.8)),
    ),
    close: part(more + 10.15, more + 11.35), // the ball comes so close that it fills the window
  };
  now.scene =
    now.close >= 0.5
      ? CONTACT
      : now.racket > 0.42
        ? RACKET
        : now.back > 0
          ? TABLE
          : now.rise > 0.5
            ? WORK
            : now.hole > 0
              ? ABOUT
              : HOME;
  return now;
}
