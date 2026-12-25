// The live picture at the top of a case study. It moves only while it can be seen.
import { livePicture, pictureTheme } from './pictures.js';

const picture = livePicture(document.querySelector('.art'));
pictureTheme(document.querySelector('.theme').getAttribute('aria-pressed') === 'true');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let pointer = null;
let visible = true;
let last = 0;
let running = 0;

const frame = (now) => {
  picture.frame(Math.min(0.1, (now - last) / 1000), pointer);
  last = now;
  running = visible && !document.hidden && !calm.matches ? requestAnimationFrame(frame) : 0;
};
const run = () => {
  if (calm.matches) picture.still();
  else if (!running) {
    last = performance.now();
    running = requestAnimationFrame(frame);
  }
};
const place = (event) => {
  const box = picture.canvas.getBoundingClientRect();
  pointer = [event.clientX - box.left, event.clientY - box.top];
};

picture.canvas.addEventListener('pointermove', place);
picture.canvas.addEventListener('pointerdown', place);
picture.canvas.addEventListener('pointerleave', () => (pointer = null));
picture.canvas.addEventListener('pointercancel', () => (pointer = null));
document.addEventListener('themechange', (event) => {
  pictureTheme(event.detail);
  run();
});
document.addEventListener('visibilitychange', run);
calm.addEventListener('change', run);
new ResizeObserver(() => {
  picture.resize();
  run();
}).observe(picture.canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) run();
}).observe(picture.canvas);
