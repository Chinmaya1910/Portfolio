// The small programs that run on the graphics card. Shared words:
// cam = distance, unit, sin, cos · turn = yaw cos, yaw sin, middle x, middle y · ball = place, radius
// sun = the direction of the light · c = the colors of the rubber

const VERSION = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const SCENE = `${VERSION}
uniform vec4 cam, turn, ball;
uniform vec2 res;
uniform vec3 sun, c[5];
uniform float bias;

vec4 place(vec3 p) {
  vec2 q = vec2(p.x * turn.x + p.z * turn.y, p.z * turn.x - p.x * turn.y);
  float d = cam.x - (p.y * cam.z + q.y * cam.w);
  float y = p.y * cam.w - q.y * cam.z;
  float k = cam.x * 2. * cam.y;
  return vec4(q.x * k / res.x + turn.z * d, y * k / res.y + turn.w * d, (d - bias - 100.) / 800. * 2. * d - d, d);
}

/* how much light gets past the ball: a soft shadow, a little darker right beside it */
float under(vec3 p) {
  vec3 o = ball.xyz - p;
  float t = dot(o, sun);
  if (t < 0. || ball.w <= 0.) return 1.;
  float m = length(o - sun * t) / ball.w;
  float f = .02 + .07 * clamp(t / ball.w - .7, 0., 4.);
  return min(smoothstep(1. - f, 1. + f * .6, m), 1. - .4 * exp(-5. * max(0., length(o) / ball.w - 1.)));
}
`;

/* Letters and racket. mode: 0 walls, 1 lid, 2 shadow of the walls, 3 shadow of the lid, 4 flat print
   T = place, size · Y = bottom, top, lean · M = middle, group, bulge · R = flight: height, lean, lean, turn */
export const solid = [
  `${SCENE}
layout(location = 0) in vec4 ends;
layout(location = 1) in vec4 facing;
layout(location = 2) in vec3 fan;
uniform int mode;
uniform float ground;
uniform vec4 T[14], Y[14], M[14], R[14];
out vec3 W, N;
out vec2 P;
out float K;
flat out int G;

void main() {
  int i = int(fan.z + .5), v = gl_VertexID;
  G = int(M[i].z + .5);
  float cs = cos(R[i].w), sn = sin(R[i].w), k = 1.;
  vec2 p;
  N = vec3(0., 1., 0.);
  if (mode == 0 || mode == 2) {
    bool end = v == 1 || v == 2 || v == 4;
    k = (v == 2 || v == 4 || v == 5) ? 1. : 0.;
    p = end ? ends.zw : ends.xy;
    N = vec3(end ? facing.z : facing.x, 0., end ? facing.w : facing.y);
    N.xz = mat2(cs, sn, -sn, cs) * N.xz;
  } else {
    p = v == 0 ? fan.xy : v == 1 ? ends.xy : ends.zw;
  }
  P = p;
  vec2 q = mat2(cs, sn, -sn, cs) * ((p - M[i].xy) * T[i].zw * (1. + M[i].w * k));
  if (G == 0) q.x -= T[i].x * cam.w / cam.x * q.y;
  float y = mix(Y[i].x, Y[i].y, k) + k * (q.x * Y[i].w + q.y * Y[i].z) + R[i].x + q.x * R[i].z + q.y * R[i].y;
  W = vec3(T[i].x + q.x, y, T[i].y + q.y);
  K = k;
  if (mode == 4) W.y = .03;
  if (G == 0 && mode < 2) W.y = max(W.y, k * .12);
  if (mode == 2 || mode == 3) {
    W.xz -= sun.xz / sun.y * (W.y - ground);
    W.y = ground;
  }
  bool away = dot(vec2(ends.w - ends.y, ends.x - ends.z), vec2(-turn.y, turn.x)) < 0.;
  bool gone = G == 0 ? mode != 4 && (T[i].z == 0. || mode < 2 && Y[i].y < .08) : mode == 0 && G < 5 && away;
  gl_Position = gone ? vec4(2., 2., 2., 1.) : place(W);
}`,
  `${SCENE}
in vec3 W, N;
in vec2 P;
in float K;
flat in int G;
uniform int mode;
uniform vec3 one, inlay, lidLight[6], lidDark[6], wallDark[6], wallLight[6];
uniform vec4 roof[6];
out vec4 o;

void main() {
  vec3 col;
  if (mode > 1) {
    col = one;
  } else if (mode == 1) {
    float s = G < 2 || G == 5 ? under(W) : 1.;
    if (G > 1 && G < 5) { // the layer above throws its shadow on this one
      vec2 q = W.xz + sun.xz / sun.y * (roof[G].y - W.y) - roof[G].xz;
      s = smoothstep(-1.3, 1.3, length(q / vec2(1., 1.047)) - 14.8);
    }
    vec3 hi = lidLight[G], lo = lidDark[G];
    if (G == 3 && P.y > 17.25) {
      hi = mix(inlay, hi, smoothstep(.85, .95, abs(P.x)));
      s = 1.;
    }
    if (G == 3) { // wood
      float grain = 1. - .045 * (sin(P.x * 6.5 + sin(P.y * .31) * 1.5) * .5 + .5);
      hi *= grain;
      lo *= grain;
    }
    col = mix(lo, hi, s);
  } else {
    col = mix(wallDark[G], wallLight[G], smoothstep(-.8, .95, dot(normalize(N.xz), normalize(sun.xz))));
    if (G == 0) col *= mix(.8, 1., K);
    if (G == 3 && P.y < 17.) col *= mix(1., .72, step(.5, fract(K * 2.5 + .25))); // plies
  }
  o = vec4(col, 1.);
}`,
];

/* the rubber: one instance for every pimple, its height comes from a texture */
const CELL = `
uniform sampler2D heights;
uniform ivec2 grid;
const float TAU = 6.2831853;
const int SIDES = 20;

void cell(out vec2 q, out float h) {
  int i = gl_InstanceID % grid.x, j = gl_InstanceID / grid.x;
  h = texelFetch(heights, ivec2(i, j), 0).r;
  q = vec2(float(i) + .5 * float(j & 1) - float(grid.x) * .5, (float(j) - float(grid.y) * .5) * .866);
}

/* walks over a disc in one strip, from edge to edge */
vec2 zigzag(int v) {
  float a = TAU * float((v & 1) == 0 ? v / 2 : SIDES - 1 - v / 2) / float(SIDES);
  return vec2(cos(a), sin(a));
}
`;
export const LID = 20;
export const SIDE = 26;

export const pimpleShadow = [
  `${SCENE}${CELL}
void main() {
  vec2 q, d = zigzag(gl_VertexID), away = -sun.xz / sun.y;
  float h;
  cell(q, h);
  float r = h > .12 ? .4 : 0.;
  vec3 W = vec3(q.x + d.x * r, .012, q.y + d.y * r);
  if (r > 0. && dot(d, away) > 0.) W.xz += away * h;
  gl_Position = place(W);
}`,
  `${SCENE}
out vec4 o;
void main() { o = vec4(c[4], 1.); }`,
];

export const pimple = [
  `${SCENE}${CELL}
uniform bool side;
out vec3 W;
flat out float tone;

void main() {
  vec2 q, d = zigzag(gl_VertexID);
  float h;
  cell(q, h);
  float y = max(h, .02);
  if (side) { // only the half that faces us
    float a = mix(-.25, 3.4, float(gl_VertexID / 2) / 12.);
    d = vec2(cos(a), sin(a));
    if ((gl_VertexID & 1) == 1) y = 0.;
  }
  W = vec3(q.x + d.x * .4, y, q.y + d.y * .4);
  tone = h;
  gl_Position = place(W);
}`,
  `${SCENE}
in vec3 W;
flat in float tone;
uniform bool side;
out vec4 o;

void main() {
  float t = .4 * smoothstep(.2, .5, tone) + .6 * smoothstep(.4, 2.7, tone); // pressed ones sink into the ground color
  o = vec4(side ? c[2] : mix(mix(c[4], c[3], t), mix(c[0], c[1], t), under(W)), 1.);
}`,
];

/* Everything flat: the page with the photo, the table that rises over it, then the whole table with its net.
   k = page, table, line, shade, four print colors, shadow, lit court, net, net */
export const paper = [
  `${VERSION}
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
}`,
  `${VERSION}
uniform vec2 res;
uniform float px, time;
uniform vec4 hole, edge, photo, lens, table, tilt, size, net, lit, postA, postB;
uniform vec3 k[12];
uniform sampler2D me;
out vec4 o;

float blend(float a, float b, float s) {
  float h = clamp(.5 + .5 * (b - a) / s, 0., 1.);
  return mix(b, a, h) - s * h * (1. - h);
}
float line(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.));
}
vec3 print(float l) { // the photo in four blues
  vec3 c = mix(k[4], k[5], smoothstep(.1, .42, l));
  c = mix(c, k[6], smoothstep(.4, .76, l));
  return mix(c, k[7], smoothstep(.72, .97, l));
}

/* the portrait, with a liquid patch that shows the real colors */
vec3 portrait(vec2 p, vec3 page) {
  vec2 u = (p - photo.xy) / photo.zw;
  float d = 1e3;
  if (lens.z > 1.) {
    vec2 q = p - lens.xy;
    float w = atan(q.y, q.x);
    d = length(q) - lens.z * (1. + .07 * sin(w * 3. + time * 1.4) + .05 * sin(w * 5. - time * 1.9));
    d = blend(d, length(p - postA.xy) - postA.z, 60.);
    u += normalize(q + 1e-4) / photo.zw * exp(-d * d / 420.) * 7. * sin(d * .12 - time * 2.);
  }
  if (u.x <= 0. || u.x >= 1. || u.y <= 0. || u.y >= 1.) return page;
  vec4 m = texture(me, u);
  vec3 real = m.rgb / max(m.a, .02);
  vec3 c = mix(print(dot(real, vec3(.3, .59, .11))), real, 1. - smoothstep(-px * 1.5, px * 1.5, d));
  return mix(page, c, m.a);
}

/* the table seen from its edge */
vec3 rising(vec2 p) {
  float e = p.y - edge.x;
  vec3 b = mix(k[3], k[1], smoothstep(0., 26., e) * .5 + .5);
  b = mix(b, k[2], (1. - smoothstep(4.5 - px, 4.5 + px, e)) * step(edge.x, res.y));
  float middle = 1. - smoothstep(-px, px, abs(p.x - edge.y) - 1. - e * .018);
  return mix(b, k[2], middle * (1. - edge.z) * edge.w);
}

vec3 tableTop(vec2 p, vec3 col) {
  float P = table.w, s = table.z, cf = tilt.x, sf = tilt.y, from = tilt.z;
  float dy = p.y - table.y, sy = dy / (cf + dy * sf / P), kk = 1. / (1. - sy * sf / P);
  vec2 q = vec2((from + (p.x - table.x - from) / kk) / s, sy / s);
  float f = px / (s * kk);
  vec2 d = abs(q) - size.xy;
  float e = max(d.x, d.y);
  vec2 h = abs(q - vec2(26., 44.)) - size.xy + 30.; // its shadow on the floor
  float sd = length(max(h, 0.)) + min(max(h.x, h.y), 0.) - 30.;
  col = mix(col, k[8], (1. - smoothstep(-46., 46., sd)) * tilt.w);
  if (d.x < 0. && q.y > 0. && d.y < 16.) col = mix(k[3], col, smoothstep(16. - 2. * f, 16., d.y));
  float top = 1. - smoothstep(-f, f, e);
  bool across = size.w < 0.; // on phones the net runs across, otherwise away from us
  if (top > 0.) {
    float c = q.x < 0. ? (q.y < 0. ? lit.x : lit.z) : (q.y < 0. ? lit.y : lit.w);
    vec3 b = mix(k[1], k[9], c);
    vec2 n = across ? q.yx : q.xy;
    float shade = smoothstep(0., 2., n.x) * (1. - smoothstep(net.y - 3., net.y + 3., n.x));
    vec2 g = abs(fract(q / 9.) - .5);
    b = mix(b, k[3], shade * (.34 + .3 * smoothstep(.3, .42, max(g.x, g.y))));
    b = mix(b, k[3], exp(-abs(n.x - net.y + 4.) * .35) * .6 * net.w);
    float border = smoothstep(-size.z - f, -size.z + f, e);
    float center = 1. - smoothstep(1.3 - f, 1.3 + f, abs(n.y));
    col = mix(col, mix(b, k[2], max(border, center)), top);
  }
  if (net.w > 0.) { // mesh, a clamp at each end, and the white tape
    float z = -1., y = 0.;
    if (across) {
      z = dy / (dy * cf / P - sf) / s;
      y = ((p.x - table.x - from) * (1. - z * s * cf / P) + from) / s;
    } else if (abs(from) > 2.) {
      float kn = 1. - (p.x - table.x) / from, zz = P * (1. - 1. / kn), yy = dy / kn;
      z = (-yy * sf + zz * cf) / s;
      y = (yy * cf + zz * sf) / s;
    }
    if (z > 0. && z < net.x && abs(y) < net.z) {
      vec2 g = abs(fract(vec2(y, z) / 7.) - .5);
      col = mix(col, k[10], .42 + .4 * smoothstep(.3, .4, max(g.x, g.y)));
    }
    float clamps = min(line(p, postB.xy, postA.xy), line(p, postB.zw, postA.zw)) - 4.5 * s;
    col = mix(col, k[10], 1. - smoothstep(-px, px, clamps));
    col = mix(col, k[2], 1. - smoothstep(-px, px, line(p, postA.xy, postA.zw) - 3.2 * s));
  }
  return col;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x * px, res.y - gl_FragCoord.y * px);
  float a = 1.;
  if (hole.z >= 0.) { // the page opens as a wobbling drop
    vec2 q = p - hole.xy;
    float w = atan(q.y, q.x), R = hole.z + hole.w * (.6 * sin(w * 3. + time * 2.) + .4 * sin(w * 5. - time * 3.1));
    a = 1. - smoothstep(R - px, R + px, length(q));
    if (a <= 0.) discard;
  }
  vec3 col = k[0];
  if (table.z > 0.) {
    col = tableTop(p, col);
  } else {
    if (p.y < edge.x + 1.) col = portrait(p, col);
    col = mix(col, rising(p), smoothstep(edge.x - px, edge.x + px, p.y));
  }
  o = vec4(col * a, a);
}`,
];

/* The ball: a true sphere on a square. Matt orange, stamped, lit from the upper left */
const SQUARE = `
vec2 corner() {
  int v = gl_VertexID;
  return vec2(v == 1 || v == 2 || v == 4 ? 1. : -1., v == 2 || v == 4 || v == 5 ? 1. : -1.);
}
vec4 inWindow(vec2 p, vec2 size) {
  return vec4((disc.xy + p * size * vec2(1., -1.)) / res * 2. * vec2(1., -1.) + vec2(-1., 1.), 0., 1.);
}`;

export const ball = [
  `${VERSION}
uniform vec4 disc;
uniform vec2 res;
out vec2 p;
${SQUARE}
void main() {
  p = corner() * 1.5;
  gl_Position = inWindow(p, disc.zz);
}`,
  `${VERSION}
in vec2 p;
uniform vec4 disc, bend;
uniform mat3 spin;
uniform sampler2D ink;
uniform float thick;
out vec4 o;

void main() {
  vec2 e = vec2(dot(bend.xy, p), dot(bend.zw, p));
  float l = length(e), f = fwidth(l), a = 1. - smoothstep(1. - f, 1. + f * .5, l);
  if (a <= 0.) discard;
  vec3 s = vec3(e, sqrt(max(0., 1. - l * l))), r = spin * s;
  vec3 sun = normalize(vec3(-.66, .69, .34)), base = vec3(1., .305, .028);
  vec2 u = vec2(r.z > 0. ? r.x : -r.x, -r.y) * 1.02 + .5;
  vec4 stamp = texture(ink, u);
  if (abs(r.z) > .5) base = mix(base, vec3(.02, .07, .26), (r.z > 0. ? stamp.r : stamp.g) * .92);
  float lit = smoothstep(-.25, 1., dot(s, sun));
  float seam = smoothstep(.008, .0, abs(r.z * .3 + r.x * .95)) * .1;
  float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5) - .5;
  vec3 col = mix(base * vec3(.36, .27, .6), base * 1.22, lit) * (1. - seam);
  col += vec3(0., .06, .36) * pow(1. - (dot(s, vec3(0., .5, .866)) * .5 + .5), 3.) * .8; // blue light from below
  col += pow(max(dot(s, normalize(sun + vec3(0., 0., 1.))), 0.), 60.) * .1;
  col = pow(col, vec3(.4545 * 1.08)) + grain * .012;
  gl_FragDepth = (disc.w - s.z * thick - 100.) / 800.;
  o = vec4(col * a, a);
}`,
];

export const ballShadow = [
  `${VERSION}
uniform vec4 disc;
uniform vec2 res;
out vec2 p;
${SQUARE}
void main() {
  p = corner() * 1.9;
  gl_Position = inWindow(p, disc.zw);
}`,
  `${VERSION}
in vec2 p;
uniform vec2 soft;
out vec4 o;
void main() {
  float a = (1. - smoothstep(1. - soft.x, 1. + soft.x, length(p))) * soft.y;
  o = vec4(vec3(.03, .09, .3) * a, a);
}`,
];
