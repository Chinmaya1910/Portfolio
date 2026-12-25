// Every color of the scenes in its light and its dark version, blended while the theme changes.
import { s } from './state.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const list = (text) =>
  text.split(', ').map((pair) => {
    const [day, night = day] = pair.split(' ').map(rgb);
    return { day, night };
  });

const palette = {
  // pimple lit, pressed pimple lit, its side, in the shade, pressed in the shade
  rubber: list('#1853e8 #101d4a, #7aa6ff #3a5fc4, #0f3fc2 #0a1333, #5e90ff #24408f, #0d39b4 #080f29'),
  // letter, rubber, sponge, wood, lower rubber, floor
  lidLight: list('#ffffff, #1450e6, #9dbdff #7ea4f5, #efc995 #dfb57e, #12307f #2c4690, #1450e6 #0c1533'),
  lidDark: list('#a9c1f8 #93aeea, #0d39b4, #7ba3f8 #5c84da, #cfa266 #b48a55, #0a1c52 #1c3070, #0d39b4 #060b1c'),
  wallDark: list('#0a2c96 #142a78, #0c36ac, #6f98f2 #557fd8, #c08e50 #a77a42, #071440 #162860, #0d39b4'),
  wallLight: list('#4a7cf2 #4a78ee, #2a63f0, #8fb4ff #769ef0, #e8bd86 #d3a76e, #12307f #2c4690, #1450e6'),
  // page, table, line, shade, four print colors, shadow, open court, net, net
  paper: list(
    '#edf2fc #070d20, #1450e6, #ffffff, #0d39b4, #0a1c52 #0a1a4a, #1450e6, #9dbdff #8fb4ff, #ffffff #eaf1ff, ' +
      '#b4c7f0 #02040c, #2a62ee, #0a1c52, #0a1c52',
  ),
  field: list('#1450e6 #0c1533'),
  letterShadow: list('#0d39b4 #060b1c'),
  letterPrint: list('#4377f4 #1f3780'),
  racketShadow: list('#cbd8f4 #03060f'),
  inlay: list('#1450e6'),
};

let blended = null;
let at = -1;
export function colors() {
  if (at === s.dark) return blended;
  at = s.dark;
  blended = {};
  for (const [name, pairs] of Object.entries(palette)) {
    blended[name] = new Float32Array(pairs.flatMap(({ day, night }) => day.map((v, i) => v + (night[i] - v) * at)));
  }
  return blended;
}
