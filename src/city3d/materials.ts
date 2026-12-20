// The look of the 3D city (v0.82.0): painted, not photographed. Every surface's colour is worked out in the shader
// from where it is and what it is (scripts/data/city3d/mesh.mjs gives each vertex its texture coordinates, a seed,
// which face of a wall it is, how sure we are of it and one more number), so the town needs no pictures at all:
// Pompeian red and ochre plaster, painted rooms, tiled roofs, basalt paving with the carts' ruts, the ruins' rough
// stonework. Three's Lambert material does the light, the shadows and the haze; onBeforeCompile swaps in the colour.
import * as THREE from 'three';

/** The materials of the plan's meshes, numbered for the shader. */
export const MATS = ['plaster-out', 'plaster-in', 'ruin', 'roof', 'paving', 'sidewalk', 'kerb', 'floor', 'garden', 'marble', 'ruinfloor',
  'plinth', 'stone', 'amphora', 'counter', 'oven', 'mill', 'fresco', 'jar', 'water', 'column', 'wood',
  // v0.83.0, the whole town: the fields over the buried parts, trees, the town wall's stone, the arena's sand, the forum's slabs.
  'meadow', 'tree', 'ashlar', 'sand', 'slabs',
  // v0.84.0, the street level: the notices painted on the walls.
  'notice',
  // v0.85.0, the houses to walk into: their statues' bronze.
  'bronze',
  // v0.87.0, the crossroads' paving laid stone by stone; street life: awnings and sacks, baskets, what they held.
  'basalt', 'cloth', 'basket', 'produce'] as const;

/** How sure we are, as colours for the "How sure are we?" view: survives, excavated and recorded, like other
 * buildings of the time, imagined. */
export const SURE_COLOURS = ['#5b8fd6', '#4caf7a', '#e8c547', '#e5704f'];

const LIB = /* glsl */ `
varying vec4 vExt;
varying vec2 vTuv;
varying vec3 vWPos;
varying vec3 vWNrm;
uniform float uSure;
uniform vec3 uSureC[4];
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// Stones: the distance to the nearest edge between cells, the cell's own random number.
vec2 voro(vec2 p) {
  vec2 n = floor(p), f = fract(p), mg = vec2(0), mr = vec2(0); float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j); vec2 r = g + h22(n + g) * .85 - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  float ed = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(i, j); vec2 r = g + h22(n + g) * .85 - f; vec2 d = r - mr; if (dot(d, d) > 1e-5) ed = min(ed, dot(.5 * (mr + r), normalize(d))); }
  return vec2(ed, h12(n + mg));
}
// A line of width w at 0 in x, smoothed over a pixel.
float line(float x, float w) { float f = fwidth(x) + 1e-4; return 1. - smoothstep(w - f, w + f, abs(x)); }
float lineW(float x, float w, float fw) { return 1. - smoothstep(w - fw, w + fw, abs(x)); }
float band(float x, float a, float b) { float f = fwidth(x) + 1e-4; return smoothstep(a - f, a + f, x) * (1. - smoothstep(b - f, b + f, x)); }
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
vec3 pick4(float s, vec3 a, vec3 b, vec3 c, vec3 d) { return s < .25 ? a : s < .5 ? b : s < .75 ? c : d; }

vec3 cityColor() {
  float seed = vExt.x / 255.;
  float face = vExt.y;
  vec2 uv = vTuv;
  vec2 xz = vWPos.xz;
  float y = vWPos.y;
  float far = smoothstep(25., 140., distance(cameraPosition, vWPos));
  vec3 c = vec3(.8);
#if MAT == 0
  // Outside walls: a painted dado (red, black, ochre or grey) under cream, red or white plaster; dirtier near the street.
  vec3 dado = pick4(seed, vec3(.56, .17, .12), vec3(.2, .17, .15), vec3(.77, .56, .24), vec3(.55, .52, .48));
  vec3 up = pick4(fract(seed * 7.3), vec3(.92, .86, .73), vec3(.74, .33, .22), vec3(.93, .9, .83), vec3(.86, .74, .55));
  float top = .3 + 1.05 + .1 * h12(vec2(seed * 91.));
  c = y < top ? dado : up;
  c = mix(c, vec3(.15, .1, .08), line(y - top, .025) * (1. - far));
  if (vExt.w > .5 && y > 3.6) { c *= .94; c = mix(c, vec3(.7, .68, .62), band(y, 3.55, 3.75)); }
  c *= .9 + .12 * fbm(uv * vec2(1.5, 3.));
  c *= mix(.78, 1., smoothstep(.3, 1.2, y));
  if (face > 1.5 && face < 2.5) c = vec3(.66, .34, .22) * (.85 + .2 * h12(floor(uv * 3.)));
#elif MAT == 1
  // Rooms: a dark dado, then big red, yellow or white panels between narrow bands, a white frieze above; some plain.
  float kind = seed;
  vec3 panel = kind < .3 ? vec3(.62, .14, .1) : kind < .55 ? vec3(.86, .64, .26) : kind < .75 ? vec3(.9, .87, .8) : vec3(.86, .82, .73);
  vec3 bandC = kind < .3 ? vec3(.14, .12, .11) : kind < .55 ? vec3(.62, .14, .1) : kind < .75 ? vec3(.62, .14, .1) : vec3(.8, .75, .66);
  float plain = step(.75, kind);
  float u = uv.x, pw = 2.3, k = fract(u / pw) * pw;
  c = panel;
  if (y < 1.25) c = mix(vec3(.16, .14, .13), vec3(.55, .45, .38), plain);
  else if (y < 3.1) {
    float inB = band(k, 0., .5);
    c = mix(panel, bandC, inB * (1. - plain));
    float fr = max(line(k - .62, .015), line(k - (pw - .12), .015));
    fr = max(fr, max(line(y - 1.42, .015), line(y - 2.95, .015)) * band(k, .62, pw - .12));
    c = mix(c, kind < .55 ? vec3(.95, .9, .75) : vec3(.55, .12, .08), fr * (1. - plain) * (1. - far));
  } else c = vec3(.92, .9, .84);
  c = mix(c, vec3(.15, .1, .08), line(y - 1.25, .02) * (1. - far) * (1. - plain));
  c *= .92 + .1 * fbm(uv * 2.);
  if (face > 1.5 && face < 2.5) c = vec3(.6, .56, .5) * (.85 + .2 * h12(floor(uv * 4.)));
  if (face > 2.5) c = vec3(.9, .86, .78);
#elif MAT == 2
  // The ruins: rough stonework (lava, tuff and limestone) in grey mortar, the odd patch of old plaster low down.
  vec2 p = uv * vec2(4.2, 4.8) + seed * 13.;
  vec2 v = voro(p);
  vec3 st = v.y < .35 ? vec3(.36, .34, .33) : v.y < .7 ? vec3(.7, .6, .44) : vec3(.76, .72, .62);
  st *= .85 + .3 * h12(vec2(v.y * 99.));
  float mortar = 1. - smoothstep(.04, .09 + .06 * far, v.x);
  c = mix(st, vec3(.62, .6, .56), mortar);
  float pch = step(.62, fbm(uv * 1.3 + seed * 5.)) * step(y, 1.4);
  c = mix(c, face < .5 ? vec3(.62, .25, .18) : vec3(.66, .2, .14), pch * .85);
  c *= mix(.72, 1., smoothstep(.3, 1.4, y));
  if (face > 1.5 && face < 2.5) { c = mix(vec3(.5, .47, .42), vec3(.42, .5, .3), step(.55, fbm(xz * 2.))); }
#elif MAT == 3
  // Roof tiles: flat tiles in rows down the slope, round tiles over their joints.
  vec2 n = vWNrm.xz;
  vec2 d = length(n) > .05 ? normalize(n) : vec2(1, 0);
  float across = dot(xz, vec2(-d.y, d.x)), along = dot(xz, d);
  float t = fract(across / .42) - .5;
  float row = floor(along / .62);
  float id = h12(vec2(floor(across / .42), row));
  vec3 base = mix(vec3(.7, .34, .2), vec3(.8, .47, .29), id);
  float imb = 1. - smoothstep(.1, .16, abs(t));
  c = base * (.82 + .1 * h12(vec2(row, floor(across / .42) + 3.)));
  c = mix(c, base * (1.05 + .1 * cos(t * 18.)), imb * (1. - far * .7));
  c *= 1. - .25 * line(fract(along / .62) - .02, .03) * (1. - imb) * (1. - far);
  c *= .9 + .15 * fbm(xz * .4);
#elif MAT == 4
  // Basalt paving: big polygonal blocks, worn smooth in the middle and grooved by the carts' wheels.
  vec2 v = voro(xz * 1.55);
  c = vec3(.26, .27, .29) * (.8 + .4 * v.y);
  c = mix(c, vec3(.14, .14, .15), 1. - smoothstep(.02, .06 + .06 * far, v.x));
  float a = abs(uv.x);
  float rut = line(a - .72, .07);
  c = mix(c, c * 1.18 + .02, band(a, .45, 1.) * .5);
  c = mix(c, vec3(.11, .11, .12), rut * .8 * (1. - far * .6));
#elif MAT == 5
  // Pavements: beaten earth and broken pottery, with white stones set in.
  c = mix(vec3(.6, .47, .36), vec3(.66, .55, .43), fbm(xz * .8));
  vec2 g = xz * 6.;
  float dot_ = step(.82, h12(floor(g))) * (1. - smoothstep(.15, .3, length(fract(g) - .5)));
  c = mix(c, vec3(.9, .88, .82), dot_ * (1. - far));
  c *= .9 + .15 * vnoise(xz * 3.);
#elif MAT == 6
  // Kerbs: long blocks of grey stone.
  float u = uv.x / .95, k = floor(u);
  c = vec3(.48, .46, .43) * (.85 + .25 * h12(vec2(k, 3.)));
  c *= 1. - .5 * line(fract(u) - .01, .012) * (1. - far);
  c *= .88 + .2 * fbm(uv * 4.);
#elif MAT == 7
  // Floors: pink mortar with crushed pottery (cocciopesto) and rows of white chips; some rooms black and white.
  float zone = h12(floor(xz / 7.));
  c = zone < .75 ? vec3(.63, .37, .29) : vec3(.18, .17, .17);
  c *= .9 + .15 * fbm(xz * 2.);
  vec2 g = xz / .22;
  float dot_ = 1. - smoothstep(.08, .14, length(fract(g) - .5));
  c = mix(c, vec3(.92, .9, .85), dot_ * (1. - far) * .9);
#elif MAT == 8
  // Gardens: earth, grass and shrubs.
  float f = fbm(xz * .7);
  c = mix(vec3(.47, .37, .25), vec3(.36, .47, .2), smoothstep(.35, .6, f));
  c = mix(c, vec3(.2, .33, .14), step(.68, fbm(xz * 1.6 + 4.)));
  c *= .9 + .15 * vnoise(xz * 6.);
#elif MAT == 9
  // Marble: white with grey veins.
  float v = abs(sin(xz.x * 2.1 + xz.y * 1.3 + fbm(xz * 1.5) * 7.));
  c = vec3(.91, .9, .87) - vec3(.25) * (1. - smoothstep(0., .08, v));
#ifdef NOW
  c = mix(c * vec3(.86, .84, .8), vec3(.55, .52, .47), .25 * fbm(xz * 3.));
#endif
#elif MAT == 10
  // Today's ground in the houses: dust and gravel, tufts of grass, scraps of the old floors.
  float f = fbm(xz * .6);
  c = mix(vec3(.64, .58, .5), vec3(.56, .5, .43), vnoise(xz * 4.));
  c = mix(c, vec3(.45, .52, .3), smoothstep(.58, .68, f));
  c = mix(c, vec3(.6, .38, .3), step(.66, fbm(xz * .35 + 9.)));
#elif MAT == 11
  // The model's sides: the ground below the town, in layers.
  float l = y + .25 * fbm(xz * .3);
  c = l > -.4 ? vec3(.42, .33, .25) : l > -1.4 ? vec3(.33, .3, .28) : l > -2.2 ? vec3(.47, .39, .3) : vec3(.36, .29, .23);
  c *= .9 + .12 * vnoise(vec2(xz.x + xz.y, y) * 3.);
#elif MAT == 12
  c = vec3(.4, .39, .38) * (.85 + .2 * vnoise(xz * 9.));
#elif MAT == 13
  c = mix(vec3(.74, .44, .29), vec3(.82, .58, .4), seed) * (.9 + .1 * sin(y * 40.));
#elif MAT == 14
  // Counters faced with broken marble of many colours; a white slab on top.
  if (vWNrm.y > .7) c = vec3(.88, .86, .82) * (.92 + .1 * fbm(xz * 4.));
  else {
    vec2 v = voro(vec2(dot(xz, vec2(.7, .7)), y) * 7.);
    c = pick4(v.y, vec3(.9, .88, .84), vec3(.55, .62, .55), vec3(.8, .62, .58), vec3(.86, .74, .45));
    c = mix(c, vec3(.55, .52, .48), 1. - smoothstep(.03, .07, v.x));
  }
#elif MAT == 15
  c = mix(vec3(.56, .42, .33), vec3(.25, .22, .2), smoothstep(1.6, 2.4, y)) * (.85 + .2 * fbm(xz * 5. + y));
#elif MAT == 16
  c = vec3(.34, .33, .33) * (.8 + .35 * vnoise(vec2(xz.x + xz.y, y) * 14.));
#elif MAT == 17
  // The shrine's painting: the household gods between garlands, two snakes below.
  vec2 q = uv;
  c = vec3(.93, .86, .66);
  float fr = 1. - band(q.x, .05, .95) * band(q.y, .06, .94);
  c = mix(c, vec3(.62, .14, .1), fr);
  float snake = line(q.y - .2 - .06 * sin(q.x * 18.), .018) * band(q.x, .1, .9);
  c = mix(c, vec3(.25, .45, .2), snake);
  float g = line(q.y - .82 + .1 * sin(q.x * 3.1416 * 3.) * sign(sin(q.x * 3.1416 * 3.)), .03) * band(q.x, .08, .92);
  c = mix(c, vec3(.3, .5, .25), g);
  for (int i = 0; i < 2; i++) {
    float cx = i == 0 ? .3 : .7;
    float body = 1. - smoothstep(.95, 1., length((q - vec2(cx, .48)) / vec2(.07, .2)));
    float head = 1. - smoothstep(.9, 1., length((q - vec2(cx, .72)) / vec2(.035, .05)));
    c = mix(c, vec3(.55, .2, .14), max(body, head));
  }
  c = mix(c, vec3(.75, .65, .5), (1. - smoothstep(.95, 1., length((q - vec2(.5, .34)) / vec2(.08, .1)))));
#ifdef NOW
  c = mix(c, vec3(.78, .72, .62), .45 + .4 * step(.55, fbm(q * 6.)));
#endif
#elif MAT == 18
  c = vec3(.66, .38, .25);
#elif MAT == 19
  // Rainwater in the atrium's basin, with the sky in it.
  vec3 V = normalize(cameraPosition - vWPos);
  float fres = pow(1. - max(V.y, 0.), 3.);
  c = mix(vec3(.16, .3, .32), vec3(.62, .75, .85), .35 + .55 * fres) * (.92 + .1 * vnoise(xz * 5.));
#elif MAT == 20
  // Columns: in AD 79 stuccoed, red below and fluted white above; today the bare stone.
#ifdef NOW
  c = vec3(.66, .62, .55) * (.8 + .3 * fbm(vec2(uv.x * 10., y * 3.)));
  c = mix(c, vec3(.88, .86, .8), step(.7, fbm(vec2(uv.x * 6., y * 2.))) * step(y, 2.));
#else
  float fl = .88 + .12 * cos(uv.x * 6.2832 * 18.);
  c = y < 1.6 ? vec3(.64, .16, .11) : vec3(.93, .91, .86) * mix(1., fl, 1. - far);
#endif
#elif MAT == 21
  c = vec3(.45, .3, .18) * (.8 + .25 * vnoise(vec2(uv.x * 2., uv.y * 30.)));
#elif MAT == 22
  // Over the parts still buried: grass and scrub, dry patches, the grey-brown ash and pumice showing on the banks.
  float f = fbm(xz * .25);
  c = mix(vec3(.42, .5, .26), vec3(.33, .43, .2), smoothstep(.35, .65, f));
  c = mix(c, vec3(.62, .58, .42), step(.68, fbm(xz * .5 + 3.)) * .55);
  c = mix(c, vec3(.5, .45, .4), (1. - smoothstep(.72, .93, vWNrm.y)) * .85);
  c *= .9 + .15 * vnoise(xz * 2.);
#elif MAT == 23
  // Leaves: olives, fruit trees and pines; cypresses darker.
  c = mix(vec3(.24, .34, .15), vec3(.33, .42, .2), seed);
  if (vExt.w > .5) c = vec3(.14, .25, .13);
  c *= .78 + .3 * vnoise(xz * 3. + y * 2.);
  c *= .72 + .38 * smoothstep(-.4, 1., vWNrm.y);
#elif MAT == 24
  // The town wall: courses of big squared blocks of tuff and limestone.
  float row = floor(y / .62);
  float u = uv.x + mod(row, 2.) * .6;
  vec2 id = vec2(floor(u / 1.25), row);
  c = mix(vec3(.74, .68, .55), vec3(.63, .61, .56), h12(id));
  float j = max(line(fract(y / .62) - .5, .03), line(fract(u / 1.25) - .5, .015));
  c = mix(c, vec3(.47, .44, .4), j * (1. - far));
  c *= .88 + .2 * fbm(vec2(u, y) * 2.);
  if (face > 1.5 && face < 2.5) c = vec3(.6, .57, .5) * (.85 + .2 * fbm(xz));
#ifdef NOW
  c = mix(c, c * vec3(.82, .84, .78), .6 * fbm(vec2(u, y) * .7));
#endif
#elif MAT == 25
  // The arena: sand; today trodden earth and grass.
  c = mix(vec3(.84, .74, .56), vec3(.77, .67, .5), fbm(xz * .6)) * (.92 + .1 * vnoise(xz * 8.));
#ifdef NOW
  c = mix(vec3(.55, .5, .4), vec3(.45, .52, .3), smoothstep(.4, .65, fbm(xz * .3)));
#endif
#elif MAT == 26
  // The forum's paving: slabs of travertine in rows.
  vec2 g = xz / vec2(1.6, .9);
  g.x += mod(floor(g.y), 2.) * .5;
  vec2 id = floor(g), f = fract(g);
  c = mix(vec3(.87, .84, .76), vec3(.78, .75, .68), h12(id));
  c = mix(c, vec3(.55, .52, .46), max(line(f.x, .02), line(f.y, .035)) * (1. - far));
#ifdef NOW
  c = mix(c * .92, vec3(.5, .55, .35), step(.72, fbm(xz * .4)) * .5);
#endif
#elif MAT == 27
  // Painted notices (v0.84.0): election appeals and shows announced in red and black letters on whitewash. The letters
  // are made up, strokes chosen at random in each cell, so they read as writing from the street without saying anything.
  vec2 q = uv;
  float Wn = vExt.w / 10.;
  c = vec3(.94, .92, .86) * (.93 + .08 * fbm(q * 4. + seed * 9.));
  float r0 = .1 + .06 * fract(seed * 13.);
  float ink = 0., black = 0.;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float h = i == 0 ? .24 : .14;
    float top = r0 + (i == 0 ? 0. : i == 1 ? .36 : .58);
    float yy = (q.y - top) / h;
    float cw = h * .72;
    float ind = .1 + .3 * h12(vec2(seed * 7., fi));
    float xx = (q.x - ind) / cw;
    float rowEnd = floor((Wn - .1 - ind) / cw * (i == 0 ? 1. : .7 + .3 * h12(vec2(fi, seed))));
    float inRow = step(0., yy) * step(yy, 1.) * step(0., xx) * step(xx, rowEnd);
    float id = floor(xx);
    vec2 f = vec2(fract(xx), yy);
    float fx = fwidth(xx) + 1e-4, fy = fwidth(yy) + 1e-4, sw = .075;
    float g = h12(vec2(id + seed * 31., fi * 7. + 1.));
    float b1 = h12(vec2(id, fi + 3.)), b2 = h12(vec2(id + 5., fi)), b3 = h12(vec2(id + 9., fi + 2.));
    float s = step(.25, b1) * lineW(f.x - .22, sw, fx) * band(f.y, .08, .92);
    s = max(s, step(.55, b2) * lineW(f.x - .76, sw, fx) * band(f.y, .08, .92));
    s = max(s, step(.6, b3) * lineW(f.y - .12, sw, fy) * band(f.x, .2, .8));
    s = max(s, step(.62, b1 * .6 + b2 * .5) * lineW(f.y - .5, sw, fy) * band(f.x, .2, .8));
    s = max(s, step(.55, b3 * .8 + b2 * .3) * lineW(f.y - .88, sw, fy) * band(f.x, .2, .8));
    s = max(s, step(.78, g) * lineW((f.x - .22) - (f.y - .08) * .6, sw, fx) * band(f.y, .08, .92));
    s *= inRow * step(.14, g);
    ink = max(ink, s);
    black = max(black, s * step(1.5, fi));
  }
  vec3 inkC = black > .5 ? vec3(.13, .11, .1) : vec3(.62, .12, .08);
  c = mix(c, inkC, ink * (1. - far * .55));
#elif MAT == 28
  // Bronze (v0.85.0): the statues in the houses; dark brown, brighter where it faces the sky.
  c = mix(vec3(.3, .21, .11), vec3(.52, .38, .2), fbm(uv * 6. + seed * 3.));
  c *= .85 + .35 * smoothstep(.2, 1., vWNrm.y);
#elif MAT == 29
  // Paving stones (v0.87.0, the crossroads): each block of lava its own, a tone of its own; worn smooth in the middle of
  // the street and grooved by the carts' wheels; their sides, down in the joints, dark.
  c = vec3(.26, .27, .29) * (.78 + .44 * seed);
  c *= .9 + .18 * fbm(xz * 3. + seed * 7.);
  float a = abs(uv.x);
  c = mix(c, c * 1.18 + .02, band(a, .45, 1.) * .5);
  c = mix(c, vec3(.11, .11, .12), line(a - .72, .07) * .8 * (1. - far * .6));
  c *= mix(.55, 1., smoothstep(.3, .8, vWNrm.y));
#elif MAT == 30
  // Cloth (v0.87.0): awnings of linen, plain, striped red or brown, or dyed ochre; sacks of undyed hemp.
  int k = int(vExt.w + .5);
  vec3 linen = vec3(.86, .82, .72);
  float st = band(fract(uv.x / .6), 0., .3) * (1. - far);
  c = k == 0 ? linen : k == 1 ? mix(linen, vec3(.58, .2, .13), st) : k == 2 ? vec3(.8, .6, .3) : mix(linen, vec3(.45, .32, .2), st);
  c *= .9 + .12 * fbm(uv * 3. + seed * 5.);
#elif MAT == 31
  // Baskets of willow: a weave of light and dark strands.
  float wv = step(.5, fract(uv.x * 36.)) * step(.5, fract(uv.y * 22.)) + step(fract(uv.x * 36.), .5) * step(fract(uv.y * 22.), .5);
  c = vec3(.6, .46, .28) * (.8 + .25 * mix(.5, wv, 1. - far)) * (.9 + .2 * seed);
#elif MAT == 32
  // What the baskets held, heaped: apples, pomegranates, figs, onions, olives or eggs; or a loaf (6), scored into eight.
  int k = int(vExt.w + .5);
  vec3 b = k == 0 ? vec3(.66, .18, .08) : k == 1 ? vec3(.62, .14, .1) : k == 2 ? vec3(.3, .15, .26) : k == 3 ? vec3(.74, .52, .3) : k == 4 ? vec3(.2, .22, .12) : k == 5 ? vec3(.9, .86, .76) : vec3(.72, .46, .22);
  if (k == 6) {
    c = b * (.85 + .2 * fbm(xz * 20.));
    vec2 q = uv; // around (0-1) and up (m)
    c = mix(c, b * .55, line(fract(q.x * 8.) - .5, .03) * step(.03, q.y) * (1. - far));
  } else {
    vec2 v = voro(xz * 17. + seed * 7.);
    c = b * (.75 + .45 * v.y);
    if (k == 0) c = mix(c, vec3(.75, .55, .18), step(.6, v.y) * .7);
    c = mix(c, b * .3, (1. - smoothstep(.02, .1, v.x)) * (1. - far));
  }
#endif
  if (uSure > .5) {
    int k = int(vExt.z + .5);
    vec3 s = k == 0 ? uSureC[0] : k == 1 ? uSureC[1] : k == 2 ? uSureC[2] : uSureC[3];
    float l = dot(c, vec3(.3, .55, .15));
    c = s * (.78 + .35 * l);
  }
  return srgb(clamp(c, 0., 1.));
}
`;

/** One shared set of uniforms: the "How sure are we?" switch and its colours. */
export const sureUniforms = {
  uSure: { value: 0 },
  // The colours as they are written (sRGB): the shader turns its colours to linear light at the end.
  uSureC: { value: SURE_COLOURS.map((c) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))) },
};

/** The material for one of the plan's materials in one layer ('then', 'now' or 'both'). */
export function cityMaterial(mat: string, layer: string): THREE.MeshLambertMaterial {
  const n = Math.max(0, MATS.indexOf(mat as (typeof MATS)[number]));
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: mat === 'jar' || mat === 'water' || mat === 'cloth' ? THREE.DoubleSide : THREE.FrontSide });
  m.defines = { MAT: n, ...(layer === 'now' ? { NOW: 1 } : {}) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSure = sureUniforms.uSure;
    sh.uniforms.uSureC = sureUniforms.uSureC;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 ext;\nvarying vec4 vExt;\nvarying vec2 vTuv;\nvarying vec3 vWPos;\nvarying vec3 vWNrm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvExt = ext;\nvTuv = uv / 64.0;\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * normal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${LIB}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = cityColor();`);
  };
  m.customProgramCacheKey = () => `city3d-${n}-${layer === 'now' ? 1 : 0}`;
  return m;
}
