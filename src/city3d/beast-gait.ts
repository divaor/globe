// How the animals of the 3D cities move (Phase 3, step 3, docs/pompeii-3d-plan.md): a walk, a trot, the turn round a mill,
// standing, eating, sniffing, sitting, lying. As with the people (gait.ts) there is nothing to download: every movement is
// worked out here from where each foot is at each moment, and kept in one picture for the graphics card.
//
// A foot on the ground stays where it is while the body goes over it; in the air it swings ahead. The leg above it is then
// found from its bones' own lengths: a horse's stifle and hock can only bend together, and so do a foreleg's shoulder and
// elbow, so one number bends each leg till it reaches. A walk has four beats, hind foot, fore foot of the same side, then
// the other two, two or three always on the ground; a trot has two, opposite feet together.
//
// A beast faces +z, y is up and +x is its left; a turn is from how it stands in the file (scripts/data/city3d/beasts.py).
import * as THREE from 'three';

export const BONES = ['hips', 'loin', 'chest', 'neck1', 'neck2', 'head', 'jaw', 'ear_l', 'ear_r', 'tail1', 'tail2', 'tail3',
  'blade_l', 'arm_l', 'fore_l', 'shin_l', 'hoof_l', 'blade_r', 'arm_r', 'fore_r', 'shin_r', 'hoof_r',
  'thigh_l', 'calf_l', 'hock_l', 'foot_l', 'thigh_r', 'calf_r', 'hock_r', 'foot_r'] as const;
type Bone = (typeof BONES)[number];
const UP: Partial<Record<Bone, Bone>> = { loin: 'hips', chest: 'loin', neck1: 'chest', neck2: 'neck1', head: 'neck2', jaw: 'head', ear_l: 'head', ear_r: 'head', tail1: 'hips', tail2: 'tail1', tail3: 'tail2',
  blade_l: 'chest', arm_l: 'blade_l', fore_l: 'arm_l', shin_l: 'fore_l', hoof_l: 'shin_l', blade_r: 'chest', arm_r: 'blade_r', fore_r: 'arm_r', shin_r: 'fore_r', hoof_r: 'shin_r',
  thigh_l: 'hips', calf_l: 'thigh_l', hock_l: 'calf_l', foot_l: 'hock_l', thigh_r: 'hips', calf_r: 'thigh_r', hock_r: 'calf_r', foot_r: 'hock_r' };
const IDX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;

export const CLIPS = {
  walk: { rows: 32, seconds: 1 }, mill: { rows: 32, seconds: 1 }, trot: { rows: 24, seconds: 1 }, roll: { rows: 12, seconds: 1 },
  stand: { rows: 32, seconds: 8 }, eat: { rows: 32, seconds: 7 }, sniff: { rows: 24, seconds: 4 }, sit: { rows: 16, seconds: 4 }, lie: { rows: 16, seconds: 5 }, sleep: { rows: 12, seconds: 4.5 },
} as const;
export type Clip = keyof typeof CLIPS;
const NAMES = Object.keys(CLIPS) as Clip[];
/** Each loop's first row; every loop has its first moment once more at its end, to blend into. */
export const START = Object.fromEntries(NAMES.map((c, i) => [c, NAMES.slice(0, i).reduce((a, n) => a + CLIPS[n].rows + 1, 0)])) as Record<Clip, number>;
export const ROWS = NAMES.reduce((a, n) => a + CLIPS[n].rows + 1, 0);
/** How far from the middle of its mill a beast walks (m), and a wheel's radius and spokes (scripts/data/city3d/beasts.py). */
export const ROUND = 1.05, WHEEL = 0.58, SPOKES = 10;

const RAD = Math.PI / 180, TAU = Math.PI * 2;
type Turn = [number, number, number];
/** A turn in degrees: `p` nose down (a tail, behind, goes up with it), `y` to its left, `r` its left side up. */
const q = ([p, y, r]: Turn) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p * RAD, y * RAD, r * RAD, 'YXZ'));
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (p: number, at: number, wide: number) => { const d = Math.abs(((p - at + 1.5) % 1) - 0.5) / wide; return d < 1 ? (1 + Math.cos(d * Math.PI)) / 2 : 0; };

/** Where a foot is: its toe on (or over) the ground, how far it is tipped forward over it, which way it points, how bent
 * the knee is (degrees). */
interface Foot { x: number; y: number; z: number; tip: number; yaw: number; knee: number }
interface Pose {
  /** How far the hips are from where they stand (shares of the height at the withers). */
  hips: [number, number, number];
  turn: Partial<Record<Bone, Turn>>;
  feet: [Foot, Foot, Foot, Foot]; // fore left and right, hind left and right
  /** Knees and elbows out to the side (degrees), for one that lies down. */ out?: [number, number];
}
const FEET: [Bone, Bone, Bone, Bone, Bone | null][] = [['arm_l', 'fore_l', 'shin_l', 'hoof_l', 'blade_l'], ['arm_r', 'fore_r', 'shin_r', 'hoof_r', 'blade_r'], ['thigh_l', 'calf_l', 'hock_l', 'foot_l', null], ['thigh_r', 'calf_r', 'hock_r', 'foot_r', null]];

/** One kind's own measures. */
class Frame {
  readonly at: THREE.Vector3[];
  /** Withers' height, near enough. */ readonly H: number;
  readonly dog: boolean;
  /** Each foot's toe where it stands. */ readonly toe: THREE.Vector3[];
  constructor(readonly name: string, joints: number[][]) {
    this.at = joints.map((j) => new THREE.Vector3(j[0], j[1], j[2]));
    this.dog = name === 'hound' || name === 'mastiff';
    this.H = this.at[IDX.chest].y * (this.dog ? 1.13 : 1.19);
    this.toe = FEET.map((f) => { const j = this.at[IDX[f[3]]]; return new THREE.Vector3(j.x, 0, j.z + this.H * (this.dog ? 0.075 : 0.075)); });
  }
  /** Four feet standing as they are in the file, each changed a little. */
  feet(change: Partial<Foot>[] = []): Pose['feet'] {
    return this.toe.map((t, i) => ({ x: t.x, y: 0, z: t.z, tip: 0, yaw: 0, knee: 0, ...change[i] })) as Pose['feet'];
  }
}

/** Feet through a stride (m) at a moment: `on`: how much of the time each is on the ground; `when`: what part of the way
 * through each one's own step begins; `lift`: how high (m); `round`: 1 / the radius of the circle to the left it goes on. */
function stepping(f: Frame, p: number, stride: number, on: number, when: number[], lift: [number, number], round = 0, narrow = 1): Pose['feet'] {
  return f.toe.map((t, i) => {
    const u = (((p - when[i]) % 1) + 1) % 1, fore = i < 2;
    let go: number, y = 0, tip = 0, knee = 0;
    if (u < on) {
      go = stride * (on / 2 - u);
      tip = 34 * smooth(on * 0.80, on, u) ** 1.4;
    } else {
      // In the air: ahead of the body, leaving and meeting the ground at the ground's own speed.
      const s = (u - on) / (1 - on), a = (-stride * on) / 2, b = (stride * on) / 2, m = -stride * (1 - on), s2 = s * s, s3 = s2 * s;
      go = a * (2 * s3 - 3 * s2 + 1) + m * (s3 - 2 * s2 + s) + b * (3 * s2 - 2 * s3) + m * (s3 - s2);
      y = lift[fore ? 0 : 1] * Math.sin(Math.PI * Math.pow(s, 0.8)) ** 1.2;
      tip = 34 * (1 - smooth(0, 0.35, s)) + (fore ? 62 : 48) * bump(s, 0.34, 0.42) - 7 * bump(s, 0.86, 0.14);
      knee = fore ? (f.dog ? 58 : 62) * bump(s, 0.42, 0.46) : 0;
    }
    const x = t.x * narrow, along = t.z + go;
    if (!round) return { x, y, z: along, tip, yaw: 0, knee };
    // On a circle round a point `1 / round` to its left.
    const R = 1 / round, a = along * round;
    return { x: R - (R - x) * Math.cos(a), y, z: (R - x) * Math.sin(a), tip, yaw: a / RAD, knee };
  }) as Pose['feet'];
}

const WALK = [0.25, 0.75, 0, 0.5], TROT = [0, 0.5, 0.5, 0];
/** How far each kind goes in one whole stride, as a share of its height. */
const STRIDE: Partial<Record<Clip, number>> = { walk: 0.92, mill: 0.74, trot: 1.55 };

function equid(f: Frame, clip: Clip, p: number): Pose {
  const w = p * TAU, H = f.H, turn: Pose['turn'] = {}, long = f.name === 'ass' ? 1.12 : 1;
  const tail = (s: number, a = 0) => { turn.tail1 = [a, 5 * s, 0]; turn.tail2 = [-a * 0.4, 9 * s, 5 * s]; turn.tail3 = [-a * 0.3, 9 * s, 7 * s]; };
  if (clip === 'walk' || clip === 'mill') {
    const mill = clip === 'mill', k = mill ? 0.8 : 1, bend = mill ? 1 / ROUND : 0;
    // The head goes down as each forefoot takes the weight; the hips tip to the side whose leg swings.
    const nod = Math.cos(w * 2 - 1.1), side = Math.sin(w - 0.6), l = f.at[IDX.chest].z - f.at[IDX.hips].z;
    const yaw = (bend * l) / RAD;
    turn.hips = [0.5 + 0.5 * Math.sin(w * 2), -yaw * 0.62 - 2.2 * Math.cos(w) * k, 2.4 * side * k];
    turn.loin = [-0.3, yaw * 0.55 + 1.6 * Math.cos(w) * k, -1.4 * side * k];
    turn.chest = [0.2 - 0.6 * Math.sin(w * 2 + 0.6), yaw * 0.6 + 1.2 * Math.cos(w) * k, -1.4 * side * k];
    turn.neck1 = [(mill ? 12 : 3) + 2.4 * nod * k, (mill ? 9 : 0) - 1.2 * Math.cos(w), 0.6 * side];
    turn.neck2 = [(mill ? 7 : 1) + 1.8 * nod * k, mill ? 6 : 0, 0];
    turn.head = [(mill ? -5 : -1) - 2.6 * nod * k, 0, 0];
    turn.ear_l = [mill ? -24 : -5 + 5 * nod, 0, mill ? 10 : 2 * side]; turn.ear_r = [mill ? -24 : -5 + 5 * nod, 0, mill ? -10 : 2 * side];
    tail(0.8 * Math.sin(w), 2);
    return { hips: [0, -0.012 + 0.0055 * Math.cos(w * 2 + 0.5), 0], turn, feet: stepping(f, p, STRIDE[clip]! * H * long, 0.63, WALK, [0.075 * H * k, 0.058 * H * k], bend, 0.86) };
  }
  // Standing: a hind leg at rest, an ear to a sound, the tail at the flies.
  const breath = Math.sin(w * 3), swish = bump(p, 0.22, 0.05) - bump(p, 0.27, 0.05) + bump(p, 0.70, 0.05) - bump(p, 0.75, 0.05), flick = bump(p, 0.41, 0.025) + bump(p, 0.46, 0.025), hear = bump(p, 0.62, 0.12);
  turn.hips = [0.4, 0, -2.6]; turn.loin = [0, 0, 1.4]; turn.chest = [0.25 * breath, 0, 1.2];
  turn.ear_l = [-10 + 8 * hear, 26 * hear + 14 * flick, 4 * flick]; turn.ear_r = [-14 - 26 * flick, -8 * flick, 0];
  tail(3.4 * swish + 0.15 * Math.sin(w), 0);
  const feet = f.feet([{ z: f.toe[0].z + 0.03 * H }, { z: f.toe[1].z - 0.02 * H }, { z: f.toe[2].z + 0.10 * H, tip: 27 }, { z: f.toe[3].z - 0.02 * H }]);
  if (clip === 'eat') {
    const chew = Math.sin(w * 9), pull = bump(p, 0.5, 0.08);
    turn.neck1 = [47 - 3 * pull, 4 * Math.sin(w), 0]; turn.neck2 = [32 - 6 * pull, 4 * Math.sin(w), 0]; turn.head = [-22 - 7 * pull, 3 * Math.sin(w * 2), 0]; turn.jaw = [2.5 + 2.5 * chew, 1.5 * chew, 0];
    return { hips: [0, -0.012, 0], turn, feet };
  }
  turn.neck1 = [7 + 1.2 * Math.sin(w), 5 * Math.sin(w + 1), 0]; turn.neck2 = [5 + 1.4 * Math.sin(w + 0.5), 7 * Math.sin(w + 1), 0]; turn.head = [-3 + 1.5 * Math.sin(w * 2), 5 * Math.sin(w + 1), 1.5 * Math.sin(w)]; turn.jaw = [0.6 * Math.max(0, Math.sin(w * 7)) * bump(p, 0.85, 0.12) * 4, 0, 0];
  return { hips: [0.008, -0.012, 0], turn, feet };
}

function dog(f: Frame, clip: Clip, p: number): Pose {
  const w = p * TAU, H = f.H, turn: Pose['turn'] = {}, big = f.name === 'mastiff';
  const wag = (much: number, times: number, up = 0) => { const s = Math.sin(w * times); turn.tail1 = [up, much * s, 0]; turn.tail2 = [up * 0.4, much * 0.9 * Math.sin(w * times - 0.6), 0]; turn.tail3 = [up * 0.3, much * 0.8 * Math.sin(w * times - 1.2), 0]; };
  if (clip === 'walk' || clip === 'mill' || clip === 'trot') {
    const trot = clip === 'trot', nod = Math.cos(w * 2 - 1), side = Math.sin(w - 0.6);
    turn.hips = [1, -3.5 * Math.cos(w), 2.5 * side]; turn.loin = [0.8 * Math.sin(w * 2), 2.5 * Math.cos(w), -1.5 * side]; turn.chest = [-0.8 * Math.sin(w * 2), 2.5 * Math.cos(w), -1.2 * side];
    turn.neck1 = [(trot ? 6 : 11) + 1.6 * nod, 0, 0]; turn.neck2 = [6 + nod, 0, 0]; turn.head = [(trot ? -6 : -8) - 1.5 * nod, 0, 0]; turn.jaw = [trot ? 9 : 3, 0, 0];
    turn.ear_l = [-6 + 6 * nod, 0, 0]; turn.ear_r = [-6 + 6 * nod, 0, 0];
    wag(trot ? 7 : 10, trot ? 1 : 2);
    return { hips: [0, trot ? -0.02 + 0.014 * Math.cos(w * 2 + 0.4) : -0.02 + 0.005 * Math.cos(w * 2 + 0.5), 0], turn, feet: stepping(f, p, STRIDE[trot ? 'trot' : 'walk']! * H, trot ? 0.46 : 0.64, trot ? TROT : WALK, trot ? [0.12 * H, 0.09 * H] : [0.085 * H, 0.07 * H], 0, 0.72) };
  }
  const pant = Math.sin(w * 8), slow = Math.sin(w), look = bump(p, 0.3, 0.2) - bump(p, 0.75, 0.2);
  if (clip === 'sniff') {
    turn.hips = [6, 0, 0]; turn.loin = [4, 0, 0]; turn.chest = [4, 3 * slow, 0];
    turn.neck1 = [46, 8 * slow, 0]; turn.neck2 = [30, 10 * slow, 0]; turn.head = [-20 + 4 * Math.sin(w * 3), 10 * Math.sin(w + 0.8), 4 * slow];
    wag(12, 3, 4);
    return { hips: [0, -0.02, 0], turn, feet: f.feet([{ z: f.toe[0].z + 0.06 * H }, { z: f.toe[1].z - 0.05 * H }, {}, { z: f.toe[3].z + 0.05 * H }]) };
  }
  if (clip === 'sit') {
    turn.hips = [-44, 0, 0]; turn.loin = [-9, 0, 0]; turn.chest = [5 + 0.6 * pant, 0, 0];
    turn.neck1 = [15, 14 * look, 0]; turn.neck2 = [16, 14 * look, 0]; turn.head = [13, 14 * look, 5 * look]; turn.jaw = [8 + 2 * pant, 0, 0];
    turn.tail1 = [-4 + 48, 10 * slow, 0]; turn.tail2 = [big ? -48 : -10, 12 * slow, 0]; turn.tail3 = [big ? -20 : 0, 8 * slow, 0];
    const hz = f.at[IDX.hips].z;
    return { hips: [0, -0.605, 0.07], turn, out: [0, 16], feet: f.feet([{ z: hz + 0.60 * H }, { z: hz + 0.58 * H }, { z: hz + 0.40 * H, x: f.toe[2].x * 1.7, yaw: 14 }, { z: hz + 0.40 * H, x: f.toe[3].x * 1.7, yaw: -14 }]) };
  }
  if (clip === 'lie' || clip === 'sleep') {
    const asleep = clip === 'sleep', b = Math.sin(w) * 0.8;
    turn.hips = [1, 6, asleep ? 7 : 4]; turn.loin = [-2, -4, -2]; turn.chest = [2 + b * 0.6, -4, -2];
    if (asleep) { turn.neck1 = [30, 12, 0]; turn.neck2 = [24, 12, 0]; turn.head = [-46, 6, 5]; } else { turn.neck1 = [-3, 12 * look, 0]; turn.neck2 = [2, 14 * look, 0]; turn.head = [3, 12 * look, 3 * look]; turn.jaw = [9 + 2.5 * pant, 0, 0]; }
    turn.tail1 = [big ? 30 : -42, 16, 0]; turn.tail2 = [big ? 26 : -24, 20, 0]; turn.tail3 = [big ? 14 : -30, 14, 0];
    const cz = f.at[IDX.arm_l].z, hz = f.at[IDX.hips].z;
    return { hips: [0, -0.560 + 0.002 * b, -0.02], turn, out: [5, 30], feet: f.feet([{ z: cz + 0.47 * H, x: f.toe[0].x * 1.1 }, { z: cz + 0.42 * H, x: f.toe[1].x * 1.1 }, { z: hz + 0.24 * H, x: f.toe[2].x * 2.4, yaw: 16 }, { z: hz + 0.24 * H, x: f.toe[3].x * 2.2, yaw: -14 }]) };
  }
  turn.hips = [0.5, 0, 1]; turn.chest = [0.7 * pant * 0.4, 0, -0.6];
  turn.neck1 = [4, 12 * look, 0]; turn.neck2 = [4, 12 * look, 0]; turn.head = [-2 + 2 * slow, 13 * look, 3 * look]; turn.jaw = [5 + 2 * pant, 0, 0];
  turn.ear_l = [8 * bump(p, 0.3, 0.1), 0, 0]; turn.ear_r = [8 * bump(p, 0.75, 0.1), 0, 0];
  wag(16, 5, big ? 14 : 4);
  return { hips: [0, -0.02, 0], turn, feet: f.feet([{ z: f.toe[0].z + 0.02 * H }, { z: f.toe[1].z - 0.02 * H }, { z: f.toe[2].z - 0.03 * H }, { z: f.toe[3].z + 0.03 * H }]) };
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const spin = (v: THREE.Vector3, a: number, out: THREE.Vector3) => { const c = Math.cos(a), s = Math.sin(a); return out.set(v.x, v.y * c - v.z * s, v.y * s + v.z * c); };

/** A pose's bones: each one's turn and where its joint is. */
function bones(f: Frame, o: Pose, R: THREE.Quaternion[], at: THREE.Vector3[]) {
  const v = new THREE.Vector3(), t = new THREE.Vector3(), e = new THREE.Vector3(), a = new THREE.Vector3(), aim = new THREE.Quaternion(), turn = new THREE.Quaternion(), plane = new THREE.Quaternion(), back = new THREE.Quaternion();
  const hang = (i: number, b: Bone) => {
    const up = UP[b];
    if (!up) at[i].set(f.at[i].x + o.hips[0] * f.H, f.at[i].y + o.hips[1] * f.H, f.at[i].z + o.hips[2] * f.H);
    else { const u = IDX[up]; at[i].copy(v.copy(f.at[i]).sub(f.at[u]).applyQuaternion(R[u])).add(at[u]); }
  };
  BONES.forEach((b, i) => {
    if (i >= IDX.blade_l) return;
    hang(i, b);
    if (UP[b]) R[i].copy(R[IDX[UP[b]!]]); else R[i].identity();
    const w = o.turn[b];
    if (w) R[i].multiply(q(w));
  });
  FEET.forEach(([top, mid, low, end, blade], n) => {
    const foot = o.feet[n], fore = n < 2, side = n % 2 ? -1 : 1, T = f.toe[n];
    // The foot itself, turned about its toe.
    const E = IDX[end], yaw = foot.yaw * RAD;
    R[E].setFromAxisAngle(Y, yaw).multiply(turn.setFromAxisAngle(X, foot.tip * RAD));
    at[E].copy(f.at[E]).sub(T).applyQuaternion(R[E]);
    at[E].x += foot.x; at[E].y += foot.y; at[E].z += foot.z;
    if (blade) {
      // The shoulder blade slides on the ribs with the leg.
      const B = IDX[blade];
      hang(B, blade);
      const reach = Math.max(-1, Math.min(1, (foot.z - T.z) / (0.32 * f.H)));
      R[B].copy(R[IDX.chest]).multiply(turn.setFromAxisAngle(X, -8 * RAD * reach));
    }
    const A = IDX[top], M = IDX[mid], L = IDX[low], base = fore ? IDX.chest : IDX.hips;
    hang(A, top);
    // From here on in the body's own heading: how far the foot is, and how bent the leg must be to reach just so far.
    a.copy(Z).applyQuaternion(R[base]);
    const head = Math.atan2(a.x, a.z), out = (o.out?.[fore ? 0 : 1] ?? 0) * RAD * side;
    plane.setFromAxisAngle(Y, head + out);
    t.copy(at[E]).sub(at[A]).applyQuaternion(back.copy(plane).invert());
    const far = t.length(), u1 = v.copy(f.at[M]).sub(f.at[A]).clone(), u2 = v.copy(f.at[L]).sub(f.at[M]).clone(), u3 = v.copy(f.at[E]).sub(f.at[L]).clone(), knee = foot.knee * RAD;
    const angles = (k: number): [number, number, number] => fore ? [0.55 * k, -0.75 * k, -0.75 * k + knee] : [-0.55 * k, 0.55 * k, -0.50 * k];
    const reach = (k: number) => { const [x, y, z] = angles(k); e.copy(spin(u1, x, a)); e.add(spin(u2, y, a)); e.add(spin(u3, z, a)); return e.length(); };
    let lo = -0.9, hi = 2.3;
    for (let i = 0; i < 26; i++) { const k = (lo + hi) / 2; if (reach(k) > far) lo = k; else hi = k; }
    const k = (lo + hi) / 2, [x, y, z] = angles(k);
    reach(k);
    // Turned as a whole towards the foot: in its own plane first, then sideways.
    const phi = Math.atan2(t.z, -t.y) - Math.atan2(e.z, -e.y);
    spin(v.copy(e), -phi, e);
    aim.setFromUnitVectors(e.normalize(), t.normalize());
    aim.premultiply(plane);
    const set = (i: number, g: number) => R[i].copy(aim).multiply(turn.setFromAxisAngle(X, g - phi));
    set(A, x); set(M, y); set(L, z);
    hang(M, mid); hang(L, low); // (And the foot is where it was meant to be, but for a hair.)
  });
}

/** The place everyone's bones are measured from, in the picture: nearer than the ground, so that half precision holds. */
export const MIDDLE = 0.6;

/** Every kind's movements, as a picture of half-precision numbers; and how far each goes in one whole stride of each. */
export function bake(kinds: { name: string; joints: number[][] }[]): { map: THREE.DataTexture; stride: Record<Clip, number>[] } {
  const N = BONES.length, wide = N * 3 * kinds.length, data = new Uint16Array(wide * ROWS * 4), half = THREE.DataUtils.toHalfFloat;
  const R = BONES.map(() => new THREE.Quaternion()), at = BONES.map(() => new THREE.Vector3()), M = new THREE.Matrix4();
  const stride: Record<Clip, number>[] = [];
  kinds.forEach(({ name, joints }, kind) => {
    const f = new Frame(name, joints), thing = name === 'cart' || name === 'mill', long = name === 'ass' ? 1.12 : 1;
    stride.push(Object.fromEntries(NAMES.map((c) => [c, c === 'roll' ? (TAU * WHEEL) / SPOKES : (STRIDE[c === 'mill' && f.dog ? 'walk' : c] ?? 0) * f.H * (c === 'trot' ? 1 : long)])) as Record<Clip, number>);
    for (const clip of NAMES) {
      const { rows } = CLIPS[clip];
      for (let r = 0; r <= rows; r++) {
        const p = (r % rows) / rows;
        if (thing) {
          // A wheel turns by one spoke in a loop: after that it looks as it did. The box rocks a little.
          BONES.forEach((_, i) => { R[i].identity(); at[i].copy(f.at[i]); });
          if (name === 'cart' && clip === 'roll') {
            const rock = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.0022 * Math.sin(p * TAU), 0, 0.003 * Math.sin(p * TAU + 1)));
            for (const [i, b] of BONES.entries()) if (b !== 'arm_l' && b !== 'arm_r') R[i].copy(rock);
            const a = ((r / rows) * TAU) / SPOKES;
            for (const b of ['arm_l', 'arm_r'] as const) R[IDX[b]].setFromAxisAngle(X, a);
          }
        } else bones(f, (f.dog ? dog : equid)(f, clip, p), R, at);
        const row = (START[clip] + r) * wide * 4 + kind * N * 3 * 4;
        for (let i = 0; i < N; i++) {
          M.makeRotationFromQuaternion(R[i]);
          const e = M.elements, j = f.at[i], x = j.x, y = j.y - MIDDLE, z = j.z;
          for (let c = 0; c < 3; c++) {
            const a = e[c], b = e[4 + c], d = e[8 + c], w = (c === 0 ? at[i].x : c === 1 ? at[i].y - MIDDLE : at[i].z) - (a * x + b * y + d * z), o = row + (i * 3 + c) * 4;
            data[o] = half(a); data[o + 1] = half(b); data[o + 2] = half(d); data[o + 3] = half(w);
          }
        }
      }
    }
  });
  const map = new THREE.DataTexture(data, wide, ROWS, THREE.RGBAFormat, THREE.HalfFloatType);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.colorSpace = THREE.NoColorSpace;
  map.needsUpdate = true;
  return { map, stride };
}

/** One kind at one moment, for tests: where each of its joints is, and its feet's toes. */
export function posed(name: string, joints: number[][], clip: Clip, p: number): { at: Record<string, number[]>; toes: number[][]; stride: number } {
  const f = new Frame(name, joints), R = BONES.map(() => new THREE.Quaternion()), at = BONES.map(() => new THREE.Vector3());
  bones(f, (f.dog ? dog : equid)(f, clip, p), R, at);
  const v = new THREE.Vector3();
  return {
    at: Object.fromEntries(BONES.map((b, i) => [b, at[i].toArray()])), stride: (STRIDE[clip] ?? 0) * f.H * (name === 'ass' ? 1.12 : 1),
    // (Each toe as the leg's own bones bring it there, not as it was asked for.)
    toes: FEET.map(([, , low, end], n) => { const L = IDX[low], E = IDX[end]; return v.copy(f.at[E]).sub(f.at[L]).applyQuaternion(R[L]).add(at[L]).add(new THREE.Vector3().copy(f.toe[n]).sub(f.at[E]).applyQuaternion(R[E])).toArray(); }),
  };
}
