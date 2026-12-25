// Draws the scenes. Two canvases: one behind the texts, and one in front of them for the ball.
import * as shaders from './shaders.js';
import { buildShapes } from './shapes.js';
import { colors } from './colors.js';
import { drawStamp } from './stamp.js';
import { DISTANCE, project, aim } from './camera.js';
import { PHOTO } from './layout.js';
import { s, dom, mix, smooth, HOME, ABOUT, WORK, TABLE, RACKET, CONTACT } from './state.js';

const SUN = [-0.606, 0.704, -0.371];
const THICK = [0.9, 1.2, 1.5, 1.5]; // the layers of the racket
const NO_BALL = [0, 0, 0, 0];

let gl; // the scenes
let top; // the ball in front of the page
let programs;
let textures;
let shapes;
let shapeBuffer;
let shapeArray;
let emptyArray;
let cast = NO_BALL; // the ball as something that throws a shadow

/* ---------- once at the start ---------- */

function program(g, [vertex, fragment]) {
  const id = g.createProgram();
  for (const [kind, source] of [
    [g.VERTEX_SHADER, vertex],
    [g.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = g.createShader(kind);
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(id, shader);
  }
  g.linkProgram(id);
  if (!g.getProgramParameter(id, g.LINK_STATUS) && !g.isContextLost()) {
    const logs = g.getAttachedShaders(id).map((shader) => g.getShaderInfoLog(shader));
    throw new Error([g.getProgramInfoLog(id), ...logs].join('\n'));
  }
  const places = {};
  return { id, at: (name) => (places[name] ??= g.getUniformLocation(id, name)) };
}

function smoothTexture(g) {
  g.generateMipmap(g.TEXTURE_2D);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
  const sharp = g.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) g.texParameterf(g.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

/* false: this browser can't draw the scenes */
export function prepare() {
  gl = dom.scene.getContext('webgl2', { antialias: true, alpha: false, stencil: true });
  top = dom.ball.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl || !top) return false;

  programs = {
    solid: program(gl, shaders.solid),
    pimple: program(gl, shaders.pimple),
    pimpleShadow: program(gl, shaders.pimpleShadow),
    paper: program(gl, shaders.paper),
    ball: program(gl, shaders.ball),
    topBall: program(top, shaders.ball),
    topShadow: program(top, shaders.ballShadow),
  };
  textures = {
    heights: gl.createTexture(),
    photo: gl.createTexture(),
    stamp: gl.createTexture(),
    topStamp: top.createTexture(),
  };

  gl.bindTexture(gl.TEXTURE_2D, textures.heights);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  // empty until printPhoto() and printBall() fill them
  for (const [g, texture] of [
    [gl, textures.photo],
    [gl, textures.stamp],
    [top, textures.topStamp],
  ]) {
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  }

  shapes ??= buildShapes();
  s.letters = shapes.letters;
  s.nameWidth = shapes.nameWidth;
  s.layerOutlines = [0, 1, 2, 4].map((i) => shapes.parts[i].outline);
  shapeBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, shapes.data, gl.STATIC_DRAW);
  shapeArray = gl.createVertexArray();
  emptyArray = gl.createVertexArray();
  top.bindVertexArray(top.createVertexArray());
  return true;
}

export function printPhoto(image) {
  gl.bindTexture(gl.TEXTURE_2D, textures.photo);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  smoothTexture(gl);
}

export function printBall() {
  const stamp = drawStamp(dom.ball.dataset.serve);
  for (const [g, texture] of [
    [gl, textures.stamp],
    [top, textures.topStamp],
  ]) {
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RG8, g.RG, g.UNSIGNED_BYTE, stamp);
    smoothTexture(g);
  }
}

/* after every change of the window or of the sharpness */
let sharpness = 2;
let px = 1;
export function fitCanvases(limit = sharpness) {
  const { w, H, cols, rows } = s.layout;
  sharpness = limit;
  px = Math.min(limit, window.devicePixelRatio || 1);
  for (const canvas of [dom.scene, dom.ball]) {
    canvas.width = Math.round(w * px);
    canvas.height = Math.round(H * px);
  }
  gl.bindTexture(gl.TEXTURE_2D, textures.heights);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, cols, rows, 0, gl.RED, gl.FLOAT, s.pimples.height);
}

/* ---------- pieces of a picture ---------- */

/* tells a program about camera, light and colors */
function begin(name, camera, shadowOf) {
  const { w, H } = s.layout;
  const { id, at } = programs[name];
  gl.useProgram(id);
  gl.uniform1f(at('bias'), 0);
  gl.uniform4f(at('cam'), DISTANCE, camera.unit, camera.sin, camera.cos);
  gl.uniform4f(at('turn'), camera.turnCos, camera.turnSin, (camera.ox / w) * 2 - 1, 1 - (camera.oy / H) * 2);
  gl.uniform2f(at('res'), w, H);
  gl.uniform4f(at('ball'), ...shadowOf);
  gl.uniform3f(at('sun'), ...SUN);
  gl.uniform3fv(at('c'), colors().rubber);
  return at;
}

/* solid things: slots 0 to 7 are the letters, 8 to 12 the racket, 13 the floor */
const slots = [0, 1, 2, 3].map(() => new Float32Array(14 * 4));
const FLOOR = 13;
const slot = (i, ...rows) => rows.forEach((row, n) => slots[n].set(row, i * 4));

function beginSolid(camera, shadowOf) {
  const at = begin('solid', camera, shadowOf);
  ['T', 'Y', 'M', 'R'].forEach((name, i) => gl.uniform4fv(at(name), slots[i]));
  for (const name of ['lidLight', 'lidDark', 'wallDark', 'wallLight']) gl.uniform3fv(at(name), colors()[name]);
  gl.uniform3fv(at('inlay'), colors().inlay);
  gl.bindVertexArray(shapeArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
  return at;
}

function startAt(piece) {
  for (const [i, size, offset] of [
    [0, 4, 0],
    [1, 4, 16],
    [2, 3, 32],
  ]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 44, piece * 44 + offset);
    gl.vertexAttribDivisor(i, 1);
  }
}

const [WALL, LID, WALL_SHADOW, LID_SHADOW, PRINT] = [0, 1, 2, 3, 4];
function pieces(at, mode, count) {
  gl.uniform1i(at('mode'), mode);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, mode === WALL || mode === WALL_SHADOW ? 6 : 3, count);
}

function drawRubber(camera, shadowOf) {
  const { cols, rows } = s.layout;
  slot(FLOOR, [0, 0, cols * 0.56, rows * 0.56], [0, 0, 0, 0], [0, 0, 5, 0], [0, 0, 0, 0]);
  s.letters.forEach((k, i) => {
    const bulge = 0.05 * Math.max(-1, 1 - k.up / k.high); // a pressed key gets a little wider
    slot(
      i,
      [k.X, k.Z, k.scale, k.scale / s.homeCamera.sin],
      [0, Math.max(0, k.up), k.tiltX, k.tiltZ],
      [...k.middle, 0, bulge],
      [k.fly, k.flipX, k.flipZ, k.turn],
    );
  });
  const floor = shapes.parts[5];
  const at = beginSolid(camera, shadowOf);
  startAt(floor.first);
  pieces(at, LID, floor.count);

  gl.bindVertexArray(emptyArray);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textures.heights);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RED, gl.FLOAT, s.pimples.height);
  const dots = (name, side, vertices) => {
    const to = begin(name, camera, shadowOf);
    gl.uniform2i(to('grid'), cols, rows);
    gl.uniform1i(to('heights'), 0);
    if (side !== null) gl.uniform1i(to('side'), side);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, cols * rows);
  };
  dots('pimpleShadow', null, shaders.LID);
  dots('pimple', 1, shaders.SIDE);
  dots('pimple', 0, shaders.LID);
}

/* The name: a flat print first, then solid letters. Every outline flips the stencil, so the holes stay open */
function drawName(camera, shadowOf) {
  const at = beginSolid(camera, shadowOf);
  const { letterPrint, letterShadow } = colors();
  const filled = (mode, letter) => {
    startAt(letter.first);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilMask(1);
    gl.colorMask(false, false, false, false);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.stencilFunc(gl.ALWAYS, 0, 1);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
    pieces(at, mode, letter.count);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.stencilFunc(gl.NOTEQUAL, 0, 1);
    gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
    pieces(at, mode, letter.count);
    gl.disable(gl.STENCIL_TEST);
  };
  gl.uniform1f(at('ground'), 0.05);
  gl.uniform3fv(at('one'), letterPrint);
  for (const k of s.letters) if (k.up < 0.5 || k.fly > 0.3) filled(PRINT, k);
  gl.uniform3fv(at('one'), letterShadow);
  startAt(0);
  pieces(at, WALL_SHADOW, shapes.letterPieces);
  for (const k of s.letters) if (k.up > 0.1) filled(LID_SHADOW, k);
  gl.uniform1f(at('bias'), 1.8); // no pimple pokes through a pressed letter
  startAt(0);
  pieces(at, WALL, shapes.letterPieces);
  for (const k of s.letters) if (k.up >= 0.08) filled(LID, k);
}

/* the page with the photo, the edge of the table, and the table */
function drawPaper() {
  const { w, H, photo, edge, table, tall } = s.layout;
  const { now, lens, table: l } = s;
  const { id, at } = programs.paper;
  const visible = now.back > 0;
  const net = table.length * (tall ? 0.05 : 0.052);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(id);
  gl.bindVertexArray(emptyArray);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textures.photo);
  gl.uniform1i(at('me'), 0);
  gl.uniform2f(at('res'), w, H);
  gl.uniform1f(at('px'), 1 / px);
  gl.uniform1f(at('time'), s.time);
  gl.uniform3fv(at('k'), colors().paper);
  const [hx, hy, hr, wobble] = s.hole;
  gl.uniform4f(at('hole'), hx, hy, now.hole < 1 ? hr : -1, wobble);
  gl.uniform4f(at('edge'), s.edge, photo.x + photo.w * 0.5, now.rise, tall ? 0 : 1);
  const down = (1 - s.photo.up) * photo.h * PHOTO.shown;
  gl.uniform4f(at('photo'), photo.x, photo.y + down, photo.w, photo.h);
  gl.uniform4f(at('lens'), lens.x, lens.y, lens.r, 0);
  gl.uniform4f(at('table'), l.x, l.y, visible ? l.scale : -1, table.perspective);
  gl.uniform4f(at('tilt'), l.cos, l.sin, l.from, Math.min(1, now.back * 1.6));
  gl.uniform4f(at('size'), table.length / 2, table.width / 2, Math.max(4, table.length * 0.0065), tall ? -1 : 1);
  gl.uniform4f(at('lit'), ...s.lit);
  const end = (tall ? table.length : table.width) / 2 + 7;
  gl.uniform4f(at('net'), net, net * 0.62, end, visible ? 1 : 0);
  if (visible) {
    const post = (side, high) => {
      const [X, Y] = tall ? [side * end, 0] : [0, side * end];
      const k = 1 / (1 - (l.scale * (Y * l.sin + high * l.cos)) / table.perspective);
      return [l.x + l.from + (l.scale * X - l.from) * k, l.y + l.scale * (Y * l.cos - high * l.sin) * k];
    };
    gl.uniform4f(at('postA'), ...post(-1, net), ...post(1, net));
    gl.uniform4f(at('postB'), ...post(-1, -6), ...post(1, -6));
  } else gl.uniform4f(at('postA'), lens.tx, lens.ty, lens.r * 0.62, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
}

/* the racket, four layers and a handle from the top down */
function drawRacket(camera, shadowOf) {
  const { layout, now, layers } = s;
  let y = s.sink;
  s.layerTops = layers.map((layer, i) => {
    const high = i ? layer.y : s.sink;
    const covered = THICK.slice(0, i).reduce((a, b) => a + b, 0);
    const [x, up, z] = [layer.out * camera.turnCos, high - covered - i * camera.gap, layer.out * camera.turnSin];
    slot(i === 3 ? 12 : 8 + i, [x, z, 1, 1], [up - THICK[i], up, 0, 0], [0, 0, i + 1, 0], NO_BALL);
    if (i === 2) slot(11, [x, z, 1, 1], [up - THICK[i] - 1.3, up + 1.3, 0, 0], [0, 0, 3, 0], NO_BALL);
    y = up - THICK[i];
    return [x, up, z];
  });
  gl.clear(gl.DEPTH_BUFFER_BIT);
  const at = beginSolid(camera, shadowOf);
  const roof = new Float32Array(24);
  for (const i of [1, 2, 3]) {
    const [x, up, z] = s.layerTops[i - 1];
    roof.set([x, up - THICK[i - 1], z, 1], (i + 1) * 4);
  }
  gl.uniform4fv(at('roof'), roof);
  gl.uniform1f(at('ground'), y - (layout.tall ? 3 + camera.gap * 0.2 : 6 + camera.gap * 0.55));
  const fade = layout.tall ? now.apart : 0; // on a phone the list stands where the shadow would be
  const { racketShadow, paper } = colors();
  gl.uniform3f(at('one'), ...[0, 1, 2].map((i) => mix(racketShadow[i], paper[i], fade)));
  const part = (mode, i) => {
    startAt(shapes.parts[i].first);
    pieces(at, mode, shapes.parts[i].count);
  };
  gl.disable(gl.DEPTH_TEST);
  part(LID_SHADOW, 2);
  part(LID_SHADOW, 3);
  part(WALL_SHADOW, 3);
  gl.enable(gl.DEPTH_TEST);
  for (let i = 0; i < 5; i++) {
    part(WALL, i);
    part(LID, i);
  }
}

function drawBall(g, name, stamp) {
  const { id, at } = programs[name];
  const { x, y, r, depth, thick } = s.disc;
  const [dx, dy, speed] = s.stretch;
  // stretched along its way, squashed on impact
  const [along, thin] = [1 / (1 + speed), Math.sqrt(1 + speed)];
  const [wide, high] = [1 + 0.5 * s.squash, 1 - 0.8 * s.squash];
  const skew = dx * dy * (along - thin);
  g.useProgram(id);
  g.uniform2f(at('res'), s.layout.w, s.layout.H);
  g.uniform4f(at('disc'), x, y, r, depth - (s.now.scene === HOME ? 1.8 : 0));
  g.uniform1f(at('thick'), thick);
  g.uniform4f(
    at('bend'),
    (dx * dx * along + dy * dy * thin) / wide,
    skew / high,
    skew / wide,
    (dy * dy * along + dx * dx * thin) / high,
  );
  g.uniformMatrix3fv(at('spin'), false, s.spin);
  g.uniform1i(at('ink'), 0);
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(g.TEXTURE_2D, stamp);
  g.enable(g.BLEND);
  g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  g.drawArrays(g.TRIANGLES, 0, 6);
}

/* ---------- one picture ---------- */

export function draw() {
  const { now, camera } = s;
  const { scene } = now;
  gl.viewport(0, 0, dom.scene.width, dom.scene.height);
  gl.colorMask(true, true, true, true);
  gl.depthMask(true);
  gl.stencilMask(255);
  gl.disable(gl.BLEND);
  gl.disable(gl.STENCIL_TEST);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(...colors().field, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

  if (scene === HOME || scene === CONTACT || now.hole < 1) {
    const seenFrom = scene === ABOUT ? s.homeCamera : camera;
    const shadowOf = scene === ABOUT ? NO_BALL : cast;
    drawRubber(seenFrom, shadowOf);
    if (scene < WORK && !s.small) drawName(seenFrom, shadowOf);
  }
  if (now.hole > 0 && scene < CONTACT) drawPaper();
  if (now.racket > 0 && (scene === TABLE || scene === RACKET)) {
    drawRacket(scene === RACKET ? camera : s.racketCamera, scene === RACKET ? cast : NO_BALL);
  }

  // on the rubber and on the racket the ball is part of the scene, everywhere else it is in front of the page
  const inside = (scene === HOME || scene === RACKET) && !now.close && !s.trip;
  if (inside) {
    gl.bindVertexArray(emptyArray);
    drawBall(gl, 'ball', textures.stamp);
  }
  // hidden and not just emptied: without graphics acceleration WebKit keeps showing the last ball
  const seen = inside ? 'hidden' : 'visible';
  if (dom.ball.style.visibility !== seen) dom.ball.style.visibility = seen;
  if (inside) return;
  top.viewport(0, 0, dom.ball.width, dom.ball.height);
  top.clearColor(0, 0, 0, 0);
  top.clear(top.COLOR_BUFFER_BIT);
  if (s.shadow) {
    const { id, at } = programs.topShadow;
    const [x, y, rx, ry, soft, dark] = s.shadow;
    top.useProgram(id);
    top.uniform2f(at('res'), s.layout.w, s.layout.H);
    top.uniform4f(at('disc'), x, y, rx, ry);
    top.uniform2f(at('soft'), soft, dark);
    top.enable(top.BLEND);
    top.blendFunc(top.ONE, top.ONE_MINUS_SRC_ALPHA);
    top.drawArrays(top.TRIANGLES, 0, 6);
  }
  drawBall(top, 'topBall', textures.topStamp);
}

/* where the ball is seen: in its scene, or rushing past the camera between two scenes */
export function placeBall() {
  const { w, h, H, globe, unit } = s.layout;
  const { ball: b, now, lean, trip } = s;
  const { scene, close } = now;
  const cover = Math.hypot(w, H) * 0.62; // so big that it fills the window
  const swell = (from, t) => from * Math.pow(cover / from, t);
  const share = (r, from) => (r - from) / (cover - from || 1);

  let [x, y, k, depth] = project(b.x, b.y, b.z);
  let r = b.r * k * (1 + Math.max(0, b.y - b.r - s.sink - s.support) * 0.02); // a little bigger while it flies
  let thick = b.r;
  s.shadow = null;
  cast = [b.x, b.y, b.z, b.r];

  if (scene === CONTACT) {
    r = swell(globe.r, 1 - smooth((close - 0.5) / 0.5));
    const t = share(r, globe.r);
    x = mix(globe.x, w / 2, t) + lean[0] * globe.r * 0.05 * (1 - t);
    y = mix(globe.y, h / 2, t) + lean[1] * globe.r * 0.05 * (1 - t);
  } else if (close > 0) {
    const small = r;
    r = swell(small, smooth(close / 0.5));
    const t = share(r, small);
    x = mix(x, w / 2, t);
    y = mix(y, h / 2, t);
    cast[1] += close * 120;
  } else if (scene === TABLE) {
    const up = Math.max(0, b.y - b.r) / b.r;
    const [sx, sy] = project(b.x + 0.861 * b.y, 0, b.z + 0.527 * b.y);
    s.shadow = [sx, sy, r * 1.02, r * 0.86, 0.16 + up * 0.06, 0.34 / (1 + up * 0.3)];
  } else if (scene === ABOUT || scene === WORK) {
    const up = Math.max(0, b.y - b.r) / b.r;
    const standing = scene === WORK && s.dock && !s.queue.length;
    s.shadow = [x + r * (0.5 + up * 0.3), y + r * (0.62 + up * 0.4), r, r, 0.5, standing ? 0 : 0.2 / (1 + up)];
  }
  if (trip) {
    const small = r;
    r = swell(small, trip.t < 0.5 ? smooth(trip.t / 0.5) : 1 - smooth((trip.t - 0.5) / 0.5));
    const t = share(r, small);
    x = mix(x, w / 2, t);
    y = mix(y, h / 2, t);
    s.shadow = null;
  }
  if (scene === CONTACT || close > 0 || trip) [depth, thick] = [500, 0];
  if (scene === CONTACT) {
    // the size and place in the scene that make this disc, for its shadow on the rubber
    let [R, X, Z] = [r / unit, 0, 0];
    for (let i = 0; i < 4; i++) {
      [X, Z] = aim(x, y, R);
      R = r / project(X, R, Z)[2];
    }
    cast = [X, R, Z, R];
  }
  s.disc = { x, y, r, depth, thick };
}
