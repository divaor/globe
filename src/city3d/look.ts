// The photoreal look's light and colour (Look 1), for three's new renderer: the Sun's strength and colour, the sky's
// light on everything (its colours, as the dome shows them, made into a light that also gives reflections), an
// exposure for each hour, and Blender's AgX with its "Medium High Contrast" look. The numbers are the look target's
// (scripts/data/city3d/lookdev/scene.py), so that the app and its renders can be put side by side.
import * as THREE from 'three';
import { Fn, cameraPosition, clamp, dot, exp, float, fog, length, log2, mat3, max, min, mix, positionWorld, pow, renderGroup, screenUV, smoothstep, sqrt, uniform, vec3 } from 'three/tsl';
import type { Node, WebGPURenderer } from 'three/webgpu';

const rad = THREE.MathUtils.degToRad;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const S35 = Math.sin(rad(35));

/** The Sun's strength (irradiance on a surface facing it) at a height: less through more air when it is low. */
export function sunStrength(alt: number) {
  return 6 * Math.min(1, 0.3 + 0.7 * Math.sin(rad(Math.max(alt, 1))) / S35);
}

/** How many times more the Sun gives level ground than the sky does: about 3.5 when it is high, under 2 when low. */
function sunOverSky(alt: number) {
  return 1.2 + 2.3 * Math.min(1, Math.sin(rad(Math.max(alt, 1))) / S35);
}

// ---- Blender's AgX, "Medium High Contrast"
// Blender draws AgX with a 3D table; this is three's own AgX (the same inset and outset of the colours, in Rec.2020,
// over the same 16.5 stops) with its curve fitted to Blender's for greys, the look's extra contrast around middle grey
// included. Greys come out within 2% of Blender's; colours mostly within 2 to 5%, strong reds a little less vivid.
const SRGB_TO_2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.088), vec3(0.0433, 0.0113, 0.8956));
const R2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const INSET = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const OUTSET = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
const MIN_EV = -12.47393, MAX_EV = 4.026069;
// The curve, highest power first (a least-squares fit to 400 points of Blender 5.2's AgX with the look).
const CURVE = [50.15140973988951, -145.83396813638902, 151.0389450588378, -67.13304848984538, 13.815588563979489, -1.03510939081219, 0.01674713727631456];

// A matrix times a colour (three's types take a matrix's product for a matrix).
const mv = (m: Node<'mat3'>, v: Node<'vec3'>) => m.mul(v) as unknown as Node<'vec3'>;

// ---- The camera's finish, as the look target's compositor has it (scene.py, post), on both tiers: a gentle warm grade
// (ASC CDL: warmer highlights, the shadows lifted a little) and the corners a little darker (to 78%, in an ellipse
// 95% of the frame across, blurred: fitted within 0.03 of Blender's). Both in the light before the exposure, where
// Blender's compositor works. The glow and the lens's colour fringe need the whole picture: shade.ts, full tier.
const SLOPE = vec3(1.03, 1.0, 0.95), OFFSET = vec3(0.004, 0.003, 0.002), POWER = vec3(1, 1, 1.02);
export const FINISH = { grade: uniform(1), vignette: uniform(0.78), night: uniform(0) };
// (The lift is a fixed amount of light: at night, opened up two hundredfold, it would veil the whole picture, so it goes as the
// eye opens further than for the darkest room by day.)
const finish = (colour: Node<'vec3'>, exposure: Node<'float'>) => {
  const graded = mix(colour, pow(max(colour.mul(SLOPE).add(OFFSET.div(pow(max(exposure.div(12), 1), 2))), 0), POWER), FINISH.grade);
  const r = length(screenUV.sub(0.5).div(0.475));
  // In the dark the eye sees little colour, and what there is bluer; by a lamp's light it sees it all again.
  const l = dot(graded, vec3(0.2126, 0.7152, 0.0722)), rods = float(1).sub(smoothstep(0.012, 0.11, l.mul(exposure))).mul(FINISH.night).mul(0.78);
  return mix(graded, vec3(0.78, 0.97, 1.36).mul(l), rods).mul(mix(float(1), FINISH.vignette, smoothstep(0.45, 1.45, r)));
};

export const agxBlender = Fn(([colour, exposure]: [Node<'vec3'>, Node<'float'>]) => {
  const c = mv(INSET, mv(SRGB_TO_2020, finish(colour, exposure).mul(exposure)));
  const t = clamp(log2(max(c, 1e-10)).sub(MIN_EV).div(MAX_EV - MIN_EV), 0, 1).toVar();
  let y: Node<'vec3'> = vec3(CURVE[0]);
  for (let i = 1; i < CURVE.length; i++) y = y.mul(t).add(CURVE[i]);
  const o = pow(max(mv(OUTSET, y), 0), vec3(2.2));
  return clamp(mv(R2020_TO_SRGB, o), 0, 1);
});

/** Draws with Blender's AgX from now on (three's custom tone mapping slot). */
export function useAgX(renderer: WebGPURenderer) {
  renderer.library.addToneMapping(agxBlender as never, THREE.CustomToneMapping);
  renderer.toneMapping = THREE.CustomToneMapping;
}

// ---- the sky's light
// The sky is three's SkyMesh (Preetham's daylight model, with its drifting clouds) for the dome; its formula is
// worked here too, without the clouds and the Sun's disc, for the light the sky gives everything, so that what is
// seen and what lights agree.
const W = 64, H = 32;
const LUM = [0.2126, 0.7152, 0.0722];
const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];

/** The sky's haze and colour, for the dome and the light alike: a clear day with some haze over the Bay. */
export const SKY = { turbidity: 4, rayleigh: 1.2, mieCoefficient: 0.006, mieDirectionalG: 0.8 };
/** The dome's own haze round the Sun, less and wider than the light's: on the dome, the glow round the Sun comes from
 * the haze in front of it (hazeNode), as in the look target; the sky's model alone made it a white flood. */
export const DOME = { mieCoefficient: 0.0015, mieDirectionalG: 0.55 };

/** How much of the sky's own colour its light keeps, the warmth added to it and how much stronger it is than the clear
 * sky's (the clouds' white, and what comes off warm walls and paving first: fitted to the look target's streets in
 * shade); and how bright the haze is against the light all round it. */
export const LIGHT_TUNE = { saturation: 0.25, warm: 0.5, sky: 1.1, haze: 1 };
/** The streets' air (as the look target's box): how far it reaches round the eye, and how high; dustier near the
 * ground (1.6 times as thick there, 0.6 from 12 m up, over its own drifts, which average 0.92). */
export const AIR_HALF = 210, AIR_TOP = 16;
export const dusty = (y: Node<'float'>) => clamp(float(1.6).sub(y.div(12)), 0.6, 1.6).mul(0.92);
/** The haze over the plain, as the look target's box (36 km across, west and south of the town, 2.2 km high): where
 * it is matters only for the light it scatters from the Sun (hazeNode). */
const HAZE_LO = [-20000, 0, -21000], HAZE_HI = [16000, 2200, 15000];
/** How strongly the two volumes scatter forwards (Henyey–Greenstein), as the look target's; and the colour of the
 * Sun's light they scatter, fitted to the renders (warmer than the volumes' own colours: the target's sky near the Sun
 * is warm, and its morning light comes through more of the haze). */
export const AIR_G = 0.75, SCATTER_TINT = [1, 0.86, 0.7];
const HAZE_G = 0.6;
/** The light tier's share of the Sun's light in the streets' air (airGlow below). */
export const AIR_GLOW = 0.3;
/** The night: its light on open ground, in the Sun's units; its colours low down and overhead; and how much of the way the
 * eye goes in getting used to it. */
const NIGHT = 0.001, NIGHT_LOW = [0.62, 0.78, 1.12], NIGHT_HIGH = [0.2, 0.31, 0.62], NIGHT_EYE = 0.72, NIGHT_DOME = 0.4;
/** What a sky of those colours gives level ground: its brightness over the half sphere, by the cosine. */
const NIGHT_SUM = (() => { const l = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; let s = 0; for (let i = 0; i < 64; i++) { const y = (i + 0.5) / 64, f = Math.sqrt(y); s += ((l(NIGHT_LOW) * (1 - f) + l(NIGHT_HIGH) * f) * y * 2 * Math.PI) / 64; } return s; })();
/** Light thrown forwards by fine dust, for the cosine of its turn from the Sun's way (Henyey–Greenstein). */
export const phase = (g: number, cos: Node<'float'>) => float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(cos.mul(2 * g)), 1.5));
/** How much of the sky's blue the haze keeps. */
const HAZE_SATURATION = 0.35;

/** Preetham's sky (as three's SkyMesh draws it, at its own scale) in direction (x, y, z), the Sun towards s. */
function preetham(x: number, y: number, z: number, s: THREE.Vector3, out: number[]) {
  const sunE = 1000 * Math.max(0, 1 - Math.exp(-(1.6110731556870734 - Math.acos(Math.max(-1, Math.min(1, s.y)))) / 1.5));
  const fade = 1 - clamp01(1 - Math.exp(s.y / 450000));
  const rc = SKY.rayleigh - (1 - fade);
  const c = 0.2 * SKY.turbidity * 10e-18;
  const za = Math.acos(Math.max(0, y));
  const inv = 1 / (Math.cos(za) + 0.15 * Math.pow(93.885 - (za * 180) / Math.PI, -1.253));
  const sR = 8.4e3 * inv, sM = 1.25e3 * inv;
  const cosT = x * s.x + y * s.y + z * s.z;
  const cc = cosT * 0.5 + 0.5;
  const rPhase = 0.05968310365946075 * (1 + cc * cc);
  const g = SKY.mieDirectionalG, g2 = g * g;
  const mPhase = 0.07957747154594767 * (1 - g2) / Math.pow(1 - 2 * g * cosT + g2, 1.5);
  const k = clamp01(Math.pow(1 - s.y, 5));
  for (let i = 0; i < 3; i++) {
    const bR = TOTAL_RAYLEIGH[i] * rc, bM = 0.434 * c * MIE_CONST[i] * SKY.mieCoefficient;
    const fex = Math.exp(-(bR * sR + bM * sM));
    const X = sunE * (bR * rPhase + bM * mPhase) / (bR + bM);
    let lin = Math.pow(X * (1 - fex), 1.5);
    lin *= 1 + (Math.sqrt(X * fex) - 1) * k;
    out[i] = (lin + 0.1 * fex) * 0.04 + [0, 0.0003, 0.00075][i];
  }
  return out;
}

/**
 * The light of an hour: the Sun's strength, the sky's (the dome's model, scaled so that level ground gets 1/3.5 to
 * 1/1.2 of what the Sun gives it, as in the look target), the ground's light thrown back up, the exposure. `env` is
 * the sky and the ground as a small picture all round, which three turns into light and reflections.
 */
export class PhotoLight {
  /** The dome's scale: three's SkyMesh's colours times this, in this light's units. */
  readonly skyScale = uniform(1);
  /** The dome as seen through the haze: how much of its colour it keeps, how bright. */
  readonly domeSaturation = uniform(0.4);
  readonly domeGain = uniform(1.5);
  /** The sky's settings, shared with the dome (scenery.ts sets its uniforms from them at each hour). */
  readonly sky = SKY;
  readonly tune = LIGHT_TUNE;
  readonly env: THREE.DataTexture;
  /** The haze (as the look target's two volumes): thin over the whole plain, thicker in the streets' air, close to the
   * ground and within 210 m; its colour, the light's all round; brighter towards the Sun. */
  // In the render's group, sent once a frame for everything drawn: three refreshes a material's own uniforms only
  // when the material changes, so a plain one (the land, the sea) would keep the haze of the first frame.
  readonly haze = uniform(4e-5).setGroup(renderGroup);
  readonly air = uniform(0.0012).setGroup(renderGroup);
  readonly hazeColour = uniform(new THREE.Vector3()).setGroup(renderGroup);
  readonly sunHaze = uniform(new THREE.Vector3()).setGroup(renderGroup);
  readonly sunDir = uniform(new THREE.Vector3(0, 1, 0)).setGroup(renderGroup);
  /** The night's own sky, from dusk to dark (0 to 1): a deep blue, paler low down, with next to no light of its own. */
  readonly night = uniform(0).setGroup(renderGroup);
  readonly nightScale = uniform(0).setGroup(renderGroup);
  /** How much of the Sun's light the streets' air and the haze scatter towards the eye, against the look target's (1).
   * On the full tier the air's is worked out with the shadows in it (beams.ts: the sunbeams), and this is 0; on the
   * light tier it takes no account of them, and is held low so that the near walls of a street in shade don't wash
   * out. The haze's is held a little low too: much of the target's glow round the Sun comes from its compositor (the
   * halo in shade.ts), and more haze would grey the sky away from the Sun. */
  readonly airGlow = uniform(AIR_GLOW).setGroup(renderGroup);
  readonly hazeGlow = uniform(0.8).setGroup(renderGroup);
  /** The soft light round the Sun's disc, painted on the dome where there is no halo from the finish (shade.ts): on
   * the light tier and in Compare. */
  readonly aureole = uniform(0).setGroup(renderGroup);
  /** Under a roof the air near the eye is in the dark too: how much of the light all round it gets there. */
  readonly nearAir = uniform(1).setGroup(renderGroup);
  sun = 6;
  /** Light on level ground, the Sun's and the sky's together. */
  level = 1;
  exposure = 1;
  private data = new Uint16Array(W * H * 4);
  private hor = [0, 0, 0];

  constructor() {
    this.env = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    this.env.mapping = THREE.EquirectangularReflectionMapping;
    this.env.magFilter = this.env.minFilter = THREE.LinearFilter;
    this.env.colorSpace = THREE.LinearSRGBColorSpace;
  }

  /** The night sky's colour at a height (the sine of it), for the dome: darker than its light would have it, or a street
   * dark enough for night would lie under a sky as pale as dusk. */
  nightAt(y: Node<'float'>) { return mix(vec3(...NIGHT_LOW), vec3(...NIGHT_HIGH), pow(clamp(y, 0, 1), 0.5)).mul(this.nightScale).mul(NIGHT_DOME) as unknown as Node<'vec3'>; }

  /** The hour's light from the Sun's direction and height. Twilight fades the sky towards night after sunset. */
  update(dir: THREE.Vector3, alt: number) {
    const fade = clamp01((alt + 2) / 3);
    this.sun = sunStrength(alt) * fade;
    let skyLevel = (sunStrength(alt) * Math.sin(rad(Math.max(alt, 1)))) / sunOverSky(alt) * (0.04 + 0.96 * clamp01((alt + 6) / 7));
    const n = clamp01((-alt - 4) / 8), dark = n * n * (3 - 2 * n);
    this.night.value = FINISH.night.value = dark;
    const px = new Float32Array(W * H * 3), c = [0, 0, 0], hor = [0, 0, 0];
    let unit = 0, nh = 0;
    for (let j = H / 2; j < H; j++) {
      const el = ((j + 0.5) / H - 0.5) * Math.PI, y = Math.sin(el), ce = Math.cos(el);
      for (let i = 0; i < W; i++) {
        const ph = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
        preetham(Math.cos(ph) * ce, y, Math.sin(ph) * ce, dir, c);
        const o = (j * W + i) * 3;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
        unit += (c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2]) * y * ce * (2 * Math.PI / W) * (Math.PI / H);
        if (j === H / 2) { hor[0] += c[0]; hor[1] += c[1]; hor[2] += c[2]; nh++; }
      }
    }
    const scale = skyLevel / Math.max(unit, 1e-9);
    this.skyScale.value = scale;
    this.hor = hor.map((v) => (v / nh) * scale);
    if (dark > 0) {
      // Night comes in as the day goes: the picture all round, and the horizon's colour for the haze.
      const s = NIGHT / NIGHT_SUM;
      this.nightScale.value = s;
      for (let j = H / 2; j < H; j++) {
        const f = Math.sqrt(Math.sin(((j + 0.5) / H - 0.5) * Math.PI)), c = NIGHT_LOW.map((v, k) => (v + (NIGHT_HIGH[k] - v) * f) * s);
        for (let i = 0; i < W; i++) for (let k = 0; k < 3; k++) { const o = (j * W + i) * 3 + k; px[o] = px[o] * (1 - dark) + (c[k] / scale) * dark; }
      }
      this.hor = this.hor.map((v, k) => v * (1 - dark) + NIGHT_LOW[k] * s * dark);
      skyLevel = skyLevel * (1 - dark) + NIGHT * dark;
    }
    this.level = this.sun * Math.max(0, Math.sin(rad(alt))) + skyLevel;
    // What the air and the haze throw towards the eye of the light all round them, but for the Sun's own: the mean of
    // the sky's above and the ground's below. The haze is dust as much as air, so greyer than the sky.
    const hl = 0.2126 * this.hor[0] + 0.7152 * this.hor[1] + 0.0722 * this.hor[2], hs = HAZE_SATURATION, amb = (skyLevel / Math.PI + (0.2 * this.level) / Math.PI) / 2 / Math.max(hl, 1e-6);
    this.hazeColour.value.set(hl + (this.hor[0] - hl) * hs, hl + (this.hor[1] - hl) * hs, hl + (this.hor[2] - hl) * hs).multiplyScalar(amb * LIGHT_TUNE.haze);
    const f = clamp01((alt - 2) / 30);
    this.sunHaze.value.set(1, 0.62 + 0.36 * f, 0.35 + 0.58 * f).multiplyScalar(this.sun);
    this.sunDir.value.copy(dir);
    // The ground below the horizon: a fifth of the sky's light on it thrown back, a little warm. (The Sun's light that
    // the ground throws back is the town's own, townlight.ts.)
    const back = (0.2 * skyLevel) / Math.PI;
    const tint = [1.05, 0.97, 0.85], keeps = LIGHT_TUNE.saturation + (0.6 - LIGHT_TUNE.saturation) * dark, warm = LIGHT_TUNE.warm * (1 - dark);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 3, q = (j * W + i) * 4, below = j < H / 2;
      const l = px[o] * LUM[0] + px[o + 1] * LUM[1] + px[o + 2] * LUM[2];
      for (let k = 0; k < 3; k++) this.data[q + k] = THREE.DataUtils.toHalfFloat(below ? back * tint[k] : (l + (px[o + k] - l) * keeps) * scale * LIGHT_TUNE.sky * (1 + warm * [0.25, 0.05, -0.2][k]));
      this.data[q + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    this.env.needsUpdate = true;
    this.env.needsPMREMUpdate = true;
    // As in the look target: three quarters of the way to a fixed brightness, as an eye adapts.
    // At night it gives up part of the way: a dark street should look dark.
    this.exposure = Math.pow(4 / Math.max(this.level, 1e-4), 0.75) * (1 - (1 - NIGHT_EYE) * dark);
  }

  /** The haze, for the scene's fogNode: what of the light from a point is lost on its way to the eye, and what the
   * air there adds, lit by the sky and the Sun (most towards it, as fine dust scatters forward). */
  hazeNode() {
    const { amount, glow } = this.air_(), d = positionWorld.sub(cameraPosition).length();
    return fog(this.hazeColour.mul(mix(this.nearAir, float(1), smoothstep(8, 60, d))).add(glow.div(max(amount, 1e-4))), amount);
  }

  /** The Sun's light the air and the haze scatter towards the eye on the way to the sky's dome (which the haze's fade
   * doesn't cover: the dome's own colour stands in for it). */
  skyGlow() {
    const off = sqrt(max(float(1).sub(dot(positionWorld.sub(cameraPosition).normalize(), this.sunDir)).mul(2), 0));
    return this.air_().glow.add(this.sunHaze.mul(exp(off.div(-0.035)).mul(0.5).add(exp(off.div(-0.12)).mul(0.08))).mul(this.aureole));
  }

  /** Along the way from the eye to the point drawn: how much the haze fades it, and the Sun's light scattered in. */
  private air_() {
    // From the world's positions, not the view's: the sky's dome draws itself at the far plane.
    const d = positionWorld.sub(cameraPosition).length();
    // The streets' air, as the look target's box (420 m across) but kept round the camera: how much of the
    // way from the eye to the point lies in it, as a share of the way (where the ray enters and leaves the box).
    const ray = positionWorld.sub(cameraPosition);
    const inv = vec3(1).div(ray.add(vec3(1e-4)));
    const cross = (lo: Node<'vec3'>, hi: Node<'vec3'>) => {
      const t0 = lo.sub(cameraPosition).mul(inv), t1 = hi.sub(cameraPosition).mul(inv);
      const tn = min(t0, t1), tf = max(t0, t1);
      return [clamp(max(max(tn.x, tn.y), tn.z), 0, 1), clamp(min(min(tf.x, tf.y), tf.z), 0, 1)] as const;
    };
    const share = (lo: Node<'vec3'>, hi: Node<'vec3'>) => { const [enter, leave] = cross(lo, hi); return max(leave.sub(enter), 0); };
    const [in0, in1] = cross(
      vec3(cameraPosition.x.sub(AIR_HALF), -4, cameraPosition.z.sub(AIR_HALF)),
      vec3(cameraPosition.x.add(AIR_HALF), AIR_TOP, cameraPosition.z.add(AIR_HALF)),
    );
    // (As thick as halfway between where the way enters it and where it leaves it.)
    const inAir = max(in1.sub(in0), 0).mul(d).mul(dusty(cameraPosition.y.add(ray.y.mul(in0.add(in1).mul(0.5)))));
    const depth = d.mul(this.haze).add(inAir.mul(this.air));
    const amount = float(1).sub(exp(depth.negate()));
    // The Sun's light the air and the haze scatter towards the eye, once, as the look target's volumes do: so much of
    // it as they are thick along the way, by how strongly each throws light forwards (Henyey–Greenstein). The haze's
    // box is the target's, so towards the sky it is thin; the fade above stays as it was tuned against the renders.
    const inHaze = share(vec3(...HAZE_LO), vec3(...HAZE_HI)).mul(d);
    const cos = dot(ray.normalize(), this.sunDir);
    const scattered = phase(AIR_G, cos).mul(float(1).sub(exp(inAir.mul(this.air).negate()))).mul(this.airGlow)
      .add(phase(HAZE_G, cos).mul(float(1).sub(exp(inHaze.mul(this.haze).negate()))).mul(this.hazeGlow));
    const glow = this.sunHaze.mul(vec3(...SCATTER_TINT)).mul(scattered);
    return { amount, glow };
  }

  dispose() { this.env.dispose(); }
}
