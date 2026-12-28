// How the people of the 3D cities move (Phase 3, docs/pompeii-3d-plan.md): walking, standing, talking, working at a
// counter, taking a picture. Each movement is a loop of the turns of 22 bones, written here from how people walk (the hip,
// the knee and the ankle through a step, as gait studies chart them; the hips and shoulders turning against each other;
// the arms against the legs), so there is nothing to download, and it fits every body: only the turns are shared, the
// bones' lengths are each person's own (scripts/data/city3d/townsfolk.py). `bake` works them out for everyone into one
// picture, three texels for a bone and a row for a moment, which the graphics card reads (folk-look.ts).
//
// A person faces +z, y is up and +x is their left; a turn is from how everyone stands in the file, arms hanging.
import * as THREE from 'three';

export const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
  'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l',
  'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 0, 10, 11, 12, 3, 14, 15, 16, 0, 18, 19, 20];

/** A loop: how many moments it is kept in, and how long it lasts (a walk's length goes by the ground covered). */
export const CLIPS = {
  walk: { rows: 32, seconds: 1 },
  stand: { rows: 16, seconds: 7 },
  look: { rows: 16, seconds: 9 },
  talk: { rows: 32, seconds: 5.5 },
  listen: { rows: 16, seconds: 8 },
  counter: { rows: 24, seconds: 4 },
  photo: { rows: 16, seconds: 6 },
  run: { rows: 32, seconds: 1 },
  nuts: { rows: 32, seconds: 5 },
  ball: { rows: 48, seconds: 4.8 },
  push: { rows: 32, seconds: 1 },
  drive: { rows: 16, seconds: 6 },
  carry: { rows: 32, seconds: 1 },
  bear: { rows: 12, seconds: 7 },
  hold: { rows: 32, seconds: 1 },
  clasp: { rows: 12, seconds: 7 },
  tread: { rows: 32, seconds: 1.5 },
  sweep: { rows: 32, seconds: 1.9 },
  // Work outside the walls (Phase 4, step 4).
  hoe: { rows: 32, seconds: 2.5 }, reap: { rows: 24, seconds: 2.3 }, prune: { rows: 24, seconds: 3.4 }, pick: { rows: 32, seconds: 4.2 }, pluck: { rows: 32, seconds: 4.6 },
  plough: { rows: 32, seconds: 1 }, scull: { rows: 24, seconds: 2.7 }, sit: { rows: 12, seconds: 7 }, mend: { rows: 24, seconds: 3.1 }, lean: { rows: 12, seconds: 9 }, tally: { rows: 24, seconds: 5 },
  // Indoors (Phase 6): asleep on a bed or a mat, eating, writing with the tablet on the knee.
  lie: { rows: 12, seconds: 5.2 }, eat: { rows: 24, seconds: 6.4 }, write: { rows: 24, seconds: 6 },
} as const;
export type Clip = keyof typeof CLIPS;
const NAMES = Object.keys(CLIPS) as Clip[];
/** Each loop's first row; every loop has its first moment once more at its end, to blend into. */
export const START = Object.fromEntries(NAMES.map((c, i) => [c, NAMES.slice(0, i).reduce((a, n) => a + CLIPS[n].rows + 1, 0)])) as Record<Clip, number>;
export const ROWS = NAMES.reduce((a, n) => a + CLIPS[n].rows + 1, 0);

const RAD = Math.PI / 180, TAU = Math.PI * 2;
/** A turn, in degrees: `f` swings a leg or an arm ahead (and bends the trunk back), `y` turns to their left, `r` swings a
 * hanging limb to their left (and tips the trunk to their right). */
const q = (f: number, y = 0, r = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-f * RAD, y * RAD, r * RAD, 'YZX'));

/** A curve through a step from its marks ([share of the step, value], from 0 to 1), smooth, meeting itself. */
function curve(marks: [number, number][]) {
  const n = marks.length - 1;
  const at = (i: number): [number, number] => i < 0 ? [marks[n + i][0] - 1, marks[n + i][1]] : i > n ? [marks[i - n][0] + 1, marks[i - n][1]] : marks[i];
  return (p: number) => {
    p -= Math.floor(p);
    let i = 0;
    while (i < n - 1 && marks[i + 1][0] <= p) i++;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c[0] - b[0], t = (p - b[0]) / h;
    const m0 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t;
    return b[1] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[1] * (3 * t2 - 2 * t3) + m1 * (t3 - t2);
  };
}
// Through a step, from one touch of a heel to its next: the thigh ahead, the knee and the toes bent, the foot raised.
const HIP = curve([[0, 27], [0.1, 24], [0.3, 5], [0.5, -11], [0.6, -5], [0.72, 14], [0.86, 29], [0.95, 29], [1, 27]]);
const KNEE = curve([[0, 4], [0.14, 15], [0.38, 5], [0.5, 10], [0.62, 38], [0.73, 58], [0.86, 27], [0.96, 4], [1, 4]]);
const ANKLE = curve([[0, 1], [0.07, -5], [0.2, 3], [0.44, 9], [0.55, 2], [0.63, -16], [0.74, -4], [0.86, 2], [1, 1]]);
const TOES = curve([[0, 0], [0.36, 0], [0.5, 14], [0.6, 26], [0.7, 4], [0.85, 0], [1, 0]]);

const RUN_HIP = curve([[0, 38], [0.12, 26], [0.3, -4], [0.42, -20], [0.55, -4], [0.7, 32], [0.84, 52], [0.94, 46], [1, 38]]);
const RUN_KNEE = curve([[0, 16], [0.12, 34], [0.3, 18], [0.42, 22], [0.55, 70], [0.68, 104], [0.82, 76], [0.94, 24], [1, 16]]);

/** How someone carries themselves: how far they step and swing their arms, how bent they walk. */
export interface Manner { stride: number; arms: number; stoop: number }

type Pose = Partial<Record<string, THREE.Quaternion>>;
/** A pose at a moment (`p`, 0 to 1): turns from the bone before, but for the thighs and upper arms, whose are from
 * upright, so that the hips and the shoulders can turn without them; and how far the hips move aside. */
interface Moment { turn: Pose; free: Pose; aside: number; /** off the ground, for a moment of a run (m) */ up?: number; /** lying: how high the hips are, whatever the feet do (m, for a grown person) */ hips?: number }

function walk(p: number, m: Manner): Moment {
  const turn: Pose = {}, free: Pose = {}, w = p * TAU;
  for (const [s, o, sx] of [['l', 0, 1], ['r', 0.5, -1]] as const) {
    const k = m.stride;
    free[`thigh_${s}`] = q(HIP(p + o) * k + m.stoop * 0.3, 0, -1.1 * Math.sin(w));
    turn[`calf_${s}`] = q(-(KNEE(p + o) * (0.45 + 0.55 * k) + m.stoop * 0.5));
    turn[`foot_${s}`] = q(ANKLE(p + o) * k);
    turn[`ball_${s}`] = q(TOES(p + o) * k);
    const swing = -Math.cos((p + o) * TAU + 0.25) * m.arms;
    free[`upperarm_${s}`] = q(-1 + 17 * swing, 0, -3 * sx);
    turn[`lowerarm_${s}`] = q(2 + 11 * m.arms * (0.5 + 0.5 * swing), 0, 0);
    turn[`hand_${s}`] = q(-3 + 3 * swing);
  }
  turn.pelvis = q(-2, -5 * Math.cos(w) * m.stride, 3.2 * Math.sin(w));
  turn.spine_01 = q(-1 - m.stoop * 0.4, 2 * Math.cos(w) * m.stride, -1.5 * Math.sin(w));
  turn.spine_02 = q(-m.stoop * 0.5, 5 * Math.cos(w) * m.stride, -1.6 * Math.sin(w));
  turn.spine_03 = q(-m.stoop * 0.5, 4 * Math.cos(w) * m.stride, -0.8 * Math.sin(w));
  turn.neck_01 = q(1 + m.stoop * 0.6, -3 * Math.cos(w) * m.stride, 0);
  turn.head = q(2 + m.stoop * 0.7, -3 * Math.cos(w) * m.stride, 0.7 * Math.sin(w));
  return { turn, free, aside: 0.016 * Math.sin(w) };
}

/** A child's run: a higher knee, a longer stride, a moment in the air between two steps, arms bent and pumping. */
function run(p: number, m: Manner): Moment {
  const turn: Pose = {}, free: Pose = {}, w = p * TAU;
  for (const [s, o, sx] of [['l', 0, 1], ['r', 0.5, -1]] as const) {
    free[`thigh_${s}`] = q(RUN_HIP(p + o), 0, -1.5 * Math.sin(w));
    turn[`calf_${s}`] = q(-RUN_KNEE(p + o));
    turn[`foot_${s}`] = q(ANKLE(p + o) * 1.3 - 4);
    turn[`ball_${s}`] = q(TOES(p + o));
    const swing = -Math.cos((p + o) * TAU + 0.2) * m.arms;
    free[`upperarm_${s}`] = q(-6 + 34 * swing, 0, -7 * sx);
    turn[`lowerarm_${s}`] = q(72 + 16 * swing, -14 * sx, 0);
  }
  turn.pelvis = q(-6, -8 * Math.cos(w), 3 * Math.sin(w));
  turn.spine_01 = q(-3, 4 * Math.cos(w), -1.5 * Math.sin(w));
  turn.spine_02 = q(-3, 7 * Math.cos(w), -1.5 * Math.sin(w));
  turn.spine_03 = q(-1, 5 * Math.cos(w), 0);
  turn.neck_01 = q(4, -4 * Math.cos(w), 0);
  turn.head = q(5, -4 * Math.cos(w), 0);
  return { turn, free, aside: 0.01 * Math.sin(w), up: 0.045 * Math.max(0, Math.sin(w * 2 + 2.6)) };
}

/** Standing on one leg more than the other (`on`: +1 the left), breathing, shifting a little. */
function standing(p: number, m: Manner, on: number, sway = 1): Moment {
  const turn: Pose = {}, free: Pose = {}, w = p * TAU, s = Math.sin(w) * sway, b = Math.sin(w * 2 + 0.6);
  const lean = 2.6 + 0.7 * s;
  turn.pelvis = q(0.5, -on * 3, on * lean);
  turn.spine_01 = q(-0.5 - m.stoop * 0.5, on * 1, -on * lean * 0.7);
  turn.spine_02 = q(0.5 * b - m.stoop * 0.5, on * 1, -on * lean * 0.7);
  turn.spine_03 = q(0.6 * b - m.stoop * 0.4, on * 1, on * 0.6);
  turn.neck_01 = q(m.stoop * 0.6);
  turn.head = q(m.stoop * 0.7, 0, 0);
  for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
    const rest = sx !== on;
    free[`thigh_${a}`] = q(rest ? 9 : 0, 0, sx * (rest ? 2.5 : -1.8) - on * 0.6);
    turn[`calf_${a}`] = q(rest ? -15 : -1);
    turn[`foot_${a}`] = q(rest ? 5 : 1, rest ? sx * 14 : sx * 5);
    free[`upperarm_${a}`] = q(1 + 1.2 * s, 0, -3 * sx - on * 0.8);
    turn[`lowerarm_${a}`] = q(4 + 2 * s);
  }
  return { turn, free, aside: on * 0.026 };
}

/** Seated on something knee-high, the feet on the ground. */
function seated(p: number, m: Manner): Moment {
  const o = standing(p, m, 1, 0.4), b = Math.sin(p * TAU * 2);
  o.aside = 0;
  o.turn.pelvis = q(4); o.turn.spine_01 = q(-6 - m.stoop * 0.4); o.turn.spine_02 = q(-6 + 0.6 * b - m.stoop * 0.3); o.turn.spine_03 = q(-3);
  for (const [a, sx] of [['l', 1], ['r', -1]] as const) { o.free[`thigh_${a}`] = q(78 + 4 * sx, 0, sx * 6); o.turn[`calf_${a}`] = q(-80 - 5 * sx); o.turn[`foot_${a}`] = q(2, sx * 7); o.turn[`ball_${a}`] = q(0); }
  return o;
}
const bump = (p: number, at: number, wide: number) => { const d = Math.abs(((p - at + 1.5) % 1) - 0.5) / wide; return d < 1 ? (1 + Math.cos(d * Math.PI)) / 2 : 0; };

/** The right arm round a jug on the shoulder: the elbow ahead, the hand up on its side. crowd.ts puts the jug against that hand. */
function jugArm(o: Moment, m: Manner, s: number) {
  o.free.upperarm_r = q(88 + 1.2 * s, 13, 14); o.turn.lowerarm_r = q(122.5, -3, 0); o.turn.hand_r = q(-6.5, -18, 1);
  // (Leaning away from it a little, the head more.)
  o.turn.spine_02 = q(-m.stoop * 0.4, 0, -1.5); o.turn.spine_03 = q(-m.stoop * 0.4, 0, -1.5);
  o.turn.neck_01 = q(m.stoop * 0.6, 0, -4); o.turn.head = q(1 + m.stoop * 0.5, 4, -5);
  return o;
}
/** Both forearms out before the belt, the hands together under what lies on them. */
function armsOut(o: Moment, s: number) {
  for (const [a, sx] of [['l', 1], ['r', -1]] as const) { o.free[`upperarm_${a}`] = q(9 + s, 0, 3 * sx); o.turn[`lowerarm_${a}`] = q(80, -34 * sx, 0); o.turn[`hand_${a}`] = q(4, -12 * sx, 0); }
  return o;
}

const POSES: Record<Clip, (p: number, m: Manner) => Moment> = {
  walk,
  run,
  // Round a mill, leaning on the bar before them.
  push: (p, m) => {
    const o = walk(p, { ...m, stride: 0.72, stoop: 22 }), s = Math.sin(p * TAU);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) { o.free[`upperarm_${a}`] = q(47 + sx * 2 * s, 0, 3 * sx); o.turn[`lowerarm_${a}`] = q(34 - sx * 3 * s, -16 * sx, 0); o.turn[`hand_${a}`] = q(-28); }
    o.turn.head = q(9 + 2 * Math.sin(p * TAU * 2));
    return o;
  },
  // A jug on the right shoulder, the hand up to steady it, the other arm out a little for balance.
  carry: (p, m) => {
    const o = walk(p, { ...m, stride: m.stride * 0.95, arms: m.arms * 0.6 }), s = Math.sin(p * TAU);
    o.free.upperarm_l = q(2 + 7 * s * m.arms, 0, 8); o.turn.lowerarm_l = q(12, 0, 0);
    return jugArm(o, m, s);
  },
  // The same, standing: a cart goes by.
  bear: (p, m) => jugArm(standing(p, m, 1, 0.5), m, Math.sin(p * TAU)),
  // Something in both arms, before the belt: a loaf, folded cloth.
  hold: (p, m) => armsOut(walk(p, { ...m, stride: m.stride * 0.95, arms: 0 }), Math.sin(p * TAU)),
  clasp: (p, m) => armsOut(standing(p, m, 1, 0.5), Math.sin(p * TAU)),
  // Sweeping: both hands on the broom before them, the trunk turning with it (crowd.ts holds the broom to match).
  sweep: (p, m) => {
    const o = standing(p, m, 1, 0.6), s = Math.sin(p * TAU);
    o.turn.spine_01 = q(-9, 6 * s); o.turn.spine_02 = q(-9, 9 * s); o.turn.spine_03 = q(-6, 7 * s);
    o.turn.head = q(-6, -8 * s, 0);
    o.free.upperarm_r = q(30 + 5 * s, 0, 14); o.turn.lowerarm_r = q(66, 30, 0); o.turn.hand_r = q(8);
    o.free.upperarm_l = q(24 - 6 * s, 0, 6 - 8 * s); o.turn.lowerarm_l = q(26, -26, 0); o.turn.hand_l = q(6);
    return o;
  },
  // Treading cloth in a tub: from one foot to the other, the knees up in turn, a hand on each of the stall's low walls.
  tread: (p, m) => {
    const o = standing(p, m, 1, 0), w = p * TAU, s = Math.sin(w);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      const up = Math.max(0, sx * s) ** 0.8;
      o.free[`thigh_${a}`] = q(4 + 40 * up, 0, sx * 4); o.turn[`calf_${a}`] = q(-6 - 62 * up); o.turn[`foot_${a}`] = q(3 - 10 * up, sx * 6); o.turn[`ball_${a}`] = q(0);
      o.free[`upperarm_${a}`] = q(10 + 3 * s * sx, 0, sx * 25); o.turn[`lowerarm_${a}`] = q(22, 0, sx * 3); o.turn[`hand_${a}`] = q(-34);
    }
    o.turn.pelvis = q(1, 5 * s, -4 * s); o.turn.spine_01 = q(-7, -2 * s, 2 * s); o.turn.spine_02 = q(-6, -4 * s, 2 * s); o.turn.spine_03 = q(-4, -3 * s, 1.5 * s);
    o.turn.head = q(-7 + 3 * Math.sin(w * 2), 0, 0);
    o.aside = -0.03 * s;
    return o;
  },
  // Breaking up the ground: the hoe up over the shoulder, down before the left foot, and drawn back (country.ts holds it).
  hoe: (p, m) => {
    const o = standing(p, m, 1, 0), up = bump(p, 0.36, 0.34), hit = bump(p, 0.6, 0.14), bend = 36 - 25 * up + 9 * hit;
    o.aside = 0.01;
    o.turn.pelvis = q(-6 - 3 * hit, 8, 0); o.turn.spine_01 = q(-bend * 0.38, -3); o.turn.spine_02 = q(-bend * 0.36, -4 + 5 * up); o.turn.spine_03 = q(-bend * 0.26, 4 * up);
    o.turn.neck_01 = q(4); o.turn.head = q(-8 + 6 * up);
    o.free.thigh_l = q(27 + 3 * hit, 0, 5); o.turn.calf_l = q(-24 - 5 * hit); o.turn.foot_l = q(2, 6); o.free.thigh_r = q(-9, 0, -6); o.turn.calf_r = q(-13); o.turn.foot_r = q(16, -14); o.turn.ball_r = q(10);
    o.free.upperarm_r = q(14 + 58 * up, 0, 5); o.turn.lowerarm_r = q(84 + 12 * up, 26, 0); o.turn.hand_r = q(-10);
    o.free.upperarm_l = q(46 + 62 * up, 0, -3); o.turn.lowerarm_l = q(20 + 22 * up, -12, 0); o.turn.hand_l = q(-6);
    return o;
  },
  // Reaping: bent double, the left hand full of stalks, the sickle drawn through them with the right.
  reap: (p, m) => {
    const o = standing(p, m, 1, 0), s = Math.sin(p * TAU), cut = bump(p, 0.45, 0.22);
    o.aside = 0.015 * s;
    o.turn.pelvis = q(-22, 4 * s); o.turn.spine_01 = q(-21, 4 * s); o.turn.spine_02 = q(-19, 6 * s); o.turn.spine_03 = q(-12, 5 * s); o.turn.neck_01 = q(12); o.turn.head = q(6, -4 * s);
    o.free.thigh_l = q(34, 0, 9); o.turn.calf_l = q(-42); o.turn.foot_l = q(8, 9); o.free.thigh_r = q(10, 0, -9); o.turn.calf_r = q(-36); o.turn.foot_r = q(20, -10); o.turn.ball_r = q(6);
    o.free.upperarm_l = q(34 + 7 * s, 0, 2); o.turn.lowerarm_l = q(16 + 9 * cut, -10, 0); o.turn.hand_l = q(12);
    o.free.upperarm_r = q(24 + 14 * cut, 0, -26 + 38 * cut); o.turn.lowerarm_r = q(26 + 14 * cut, 22, 0); o.turn.hand_r = q(6, 20 * cut, 0);
    return o;
  },
  // At a vine: the left hand on a cane, the knife drawn towards one with the right, not chopped (Columella 4.25).
  prune: (p, m) => {
    const o = standing(p, m, 1, 0.5), pull = bump(p, 0.3, 0.12) + bump(p, 0.62, 0.12), s = Math.sin(p * TAU);
    o.turn.spine_01 = q(-7); o.turn.spine_02 = q(-7, 4 * s); o.turn.spine_03 = q(-6, 3 * s); o.turn.head = q(-12, 5 * s);
    o.free.upperarm_l = q(47 + 5 * s, 0, -5); o.turn.lowerarm_l = q(38 + 6 * s, -20, 0); o.turn.hand_l = q(10);
    o.free.upperarm_r = q(50 - 24 * pull, 0, 5); o.turn.lowerarm_r = q(34 + 42 * pull, 24, 0); o.turn.hand_r = q(8 - 16 * pull);
    return o;
  },
  // Grapes off a low vine, or olives and weeds off the ground: a hand among the leaves, then down to the basket.
  pick: (p, m) => {
    const o = standing(p, m, 1, 0.4), down = bump(p, 0.74, 0.24), s = Math.sin(p * TAU * 2);
    o.turn.pelvis = q(-10); o.turn.spine_01 = q(-13 - 5 * down); o.turn.spine_02 = q(-12 - 5 * down, -8 * down); o.turn.spine_03 = q(-8, -7 * down); o.turn.head = q(-4 - 9 * down, -10 * down);
    o.free.thigh_l = q(22, 0, 4); o.turn.calf_l = q(-24); o.turn.foot_l = q(2, 7); o.free.thigh_r = q(5, 0, -4); o.turn.calf_r = q(-19); o.turn.foot_r = q(14, -9);
    o.free.upperarm_l = q(52 + 3 * s, 0, -4); o.turn.lowerarm_l = q(27 + 6 * s, -16, 0);
    o.free.upperarm_r = q(56 - 44 * down + 3 * s, 0, -8 * down); o.turn.lowerarm_r = q(26 + 14 * down - 5 * s, 20, 0); o.turn.hand_r = q(10 * down);
    return o;
  },
  // Off a tree: an arm up among the branches, the fruit into the basket on the hip.
  pluck: (p, m) => {
    const o = standing(p, m, 1, 0.5), up = 1 - bump(p, 0.75, 0.27), s = Math.sin(p * TAU * 3);
    o.turn.spine_01 = q(1 + 4 * up); o.turn.spine_02 = q(1 + 5 * up, 3 * up); o.turn.spine_03 = q(4 * up, 5 * up); o.turn.neck_01 = q(7 * up); o.turn.head = q(20 * up - 14 * (1 - up), -5 + 6 * up);
    o.free.upperarm_r = q(24 + 128 * up + 3 * s, 0, 8 - 14 * up); o.turn.lowerarm_r = q(66 - 40 * up, 24 * (1 - up), 0); o.turn.hand_r = q(14 * up);
    o.free.upperarm_l = q(8, 0, 13); o.turn.lowerarm_l = q(78, -30, 0); o.turn.hand_l = q(6);
    return o;
  },
  // Behind the plough, the right hand on its handle, a rod in the left.
  plough: (p, m) => {
    const o = walk(p, { ...m, stride: 0.72, stoop: 13, arms: 0.3 }), s = Math.sin(p * TAU);
    o.free.upperarm_r = q(27 + 2 * s, 0, 3); o.turn.lowerarm_r = q(34 - 3 * s, 8, 0); o.turn.hand_r = q(-16);
    o.free.upperarm_l = q(12 + 3 * s, 0, 3); o.turn.lowerarm_l = q(72, -8, 0);
    o.turn.head = q(5, 4 * s);
    return o;
  },
  // At the oars, one's back to where the boat goes: out over the knees, then back with bent arms.
  scull: (p, m) => {
    const o = standing(p, m, 1, 0), pull = 0.5 - 0.5 * Math.cos(p * TAU), drive = Math.sin(p * TAU);
    o.aside = 0;
    o.turn.pelvis = q(-9 + 15 * pull); o.turn.spine_01 = q(-11 + 14 * pull); o.turn.spine_02 = q(-9 + 10 * pull); o.turn.spine_03 = q(-5 + 6 * pull); o.turn.head = q(9 - 10 * pull, 6 * drive);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      o.free[`thigh_${a}`] = q(76, 0, sx * 7); o.turn[`calf_${a}`] = q(-46); o.turn[`foot_${a}`] = q(-22, sx * 5); o.turn[`ball_${a}`] = q(0);
      o.free[`upperarm_${a}`] = q(66 - 58 * pull, 0, sx * (2 + 9 * pull)); o.turn[`lowerarm_${a}`] = q(12 + 76 * pull, sx * 6, 0); o.turn[`hand_${a}`] = q(-14);
    }
    return o;
  },
  // Seated, the hands in the lap.
  sit: (p, m) => {
    const o = seated(p, m), s = Math.sin(p * TAU);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) { o.free[`upperarm_${a}`] = q(17 + s, 0, -2 * sx); o.turn[`lowerarm_${a}`] = q(48, -30 * sx, 0); o.turn[`hand_${a}`] = q(8); }
    o.turn.head = q(-3, 13 * s, 0);
    return o;
  },
  // Seated at a net or some such, a needle in and out.
  mend: (p, m) => {
    const o = seated(p, m), s = Math.sin(p * TAU), c = Math.cos(p * TAU);
    o.free.upperarm_l = q(30 + 3 * c, 0, -3); o.turn.lowerarm_l = q(50 - 4 * c, -18, 0);
    o.free.upperarm_r = q(30 + 9 * s, 0, 2 - 9 * c); o.turn.lowerarm_r = q(54 + 12 * c, 20, 0); o.turn.hand_r = q(9 * s);
    o.turn.spine_02 = q(-13); o.turn.head = q(-17 + 4 * s, 3 * c, 0);
    return o;
  },
  // On the back, face up, one hand on the belly, one knee a little up; breathing. (The head is behind them, the feet ahead.)
  lie: (p) => {
    const turn: Pose = {}, free: Pose = {}, b = 0.5 - 0.5 * Math.cos(p * TAU);
    turn.pelvis = q(90); turn.spine_01 = q(-1.5); turn.spine_02 = q(-1 + 0.8 * b); turn.spine_03 = q(-2 + 0.6 * b);
    turn.neck_01 = q(-9); turn.head = q(-3, 24, 0);
    free.thigh_l = q(90, 2); free.thigh_r = q(97, -3); turn.calf_l = q(-2); turn.calf_r = q(-14);
    turn.foot_l = q(-34, 10); turn.foot_r = q(-30, -10); turn.ball_l = q(0); turn.ball_r = q(0);
    free.upperarm_l = q(84, 11); turn.lowerarm_l = q(12, 0, 0); turn.hand_l = q(4);
    free.upperarm_r = q(97 + b, -15); turn.lowerarm_r = q(52, 52, 0); turn.hand_r = q(8);
    return { turn, free, aside: 0, hips: 0.115 + 0.002 * b };
  },
  // Seated, a piece of bread in the right hand, up to the mouth and down again.
  eat: (p, m) => {
    const o = seated(p, m), up = bump(p, 0.24, 0.17) + bump(p, 0.66, 0.17), s = Math.sin(p * TAU);
    o.free.upperarm_l = q(20, 0, -2); o.turn.lowerarm_l = q(52, -30, 0); o.turn.hand_l = q(6);
    o.free.upperarm_r = q(20 + 26 * up, 0, 2 - 3 * up); o.turn.lowerarm_r = q(52 + 70 * up, 28, 0); o.turn.hand_r = q(6 + 12 * up);
    o.turn.head = q(-9 + 3 * up, 8 * s * (1 - up), 0);
    return o;
  },
  // Seated, a tablet held on the knee, the stylus going along it; now and then a look up to think.
  write: (p, m) => {
    const o = seated(p, m), up = bump(p, 0.78, 0.18), w = Math.sin(p * TAU * 5) * (1 - up);
    o.turn.spine_02 = q(-11 + 5 * up); o.turn.head = q(-20 + 20 * up, 10 * up, 0);
    o.free.upperarm_l = q(20, 0, -2); o.turn.lowerarm_l = q(66, -26, 0); o.turn.hand_l = q(4);
    o.free.upperarm_r = q(26 + w, 0, 2); o.turn.lowerarm_r = q(66 + 2 * w - 8 * up, 34 + 3 * w, 0); o.turn.hand_r = q(-8);
    return o;
  },
  // Leaning on a staff.
  lean: (p, m) => {
    const o = standing(p, m, -1, 0.7), s = Math.sin(p * TAU);
    o.turn.spine_01 = q(-4, 0, 3); o.turn.spine_02 = q(-4, 0, 3); o.turn.head = q(-2, 24 * s + 6 * Math.sin(p * TAU * 2), 0);
    o.free.upperarm_r = q(40, 0, -7); o.turn.lowerarm_r = q(46, 5, 0); o.turn.hand_r = q(-10);
    o.free.upperarm_l = q(4, 0, 6); o.turn.lowerarm_l = q(30, -26, 0);
    return o;
  },
  // Writing on a tablet held in the left hand, and looking up to count.
  tally: (p, m) => {
    const o = standing(p, m, 1, 0.5), up = bump(p, 0.72, 0.22), w = Math.sin(p * TAU * 5) * (1 - up);
    o.turn.spine_03 = q(-5 + 4 * up); o.turn.head = q(-19 + 22 * up, 9 * up, 0);
    o.free.upperarm_l = q(20, 0, -2); o.turn.lowerarm_l = q(74, -24, 0); o.turn.hand_l = q(4);
    o.free.upperarm_r = q(26 + w, 0, 2); o.turn.lowerarm_r = q(76 + 2 * w - 8 * up, 34 + 3 * w, 0); o.turn.hand_r = q(-8);
    return o;
  },
  // On the front board of a cart, the reins in both hands.
  drive: (p, m) => {
    const o = standing(p, m, 1, 0.4), s = Math.sin(p * TAU);
    o.aside = 0;
    o.turn.pelvis = q(-3); o.turn.spine_01 = q(-7 - m.stoop * 0.5); o.turn.spine_02 = q(-6 + 0.8 * s); o.turn.spine_03 = q(-3);
    o.turn.head = q(6, 9 * Math.sin(p * TAU + 1), 0);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      o.free[`thigh_${a}`] = q(80 + 3 * sx, 0, sx * 11); o.turn[`calf_${a}`] = q(-66 - 5 * sx); o.turn[`foot_${a}`] = q(-6, sx * 8);
      o.free[`upperarm_${a}`] = q(26 + 2 * s, 0, -4 * sx); o.turn[`lowerarm_${a}`] = q(58 - 3 * s, -26 * sx, 0);
    }
    return o;
  },
  // Down on their heels over a game of nuts: reaching out for a throw, then back, a hand on the knee.
  nuts: (p) => {
    const turn: Pose = {}, free: Pose = {}, s = Math.sin(p * TAU), throws = bump(p, 0.22, 0.13), back = bump(p, 0.1, 0.09);
    turn.pelvis = q(-14 + 1.5 * s, 0, 0);
    turn.spine_01 = q(-12 - 5 * throws); turn.spine_02 = q(-12 - 5 * throws, 4 * throws); turn.spine_03 = q(-7, 6 * throws);
    turn.neck_01 = q(6); turn.head = q(2 - 8 * throws, 10 * Math.sin(p * TAU + 2), 0);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      free[`thigh_${a}`] = q(103 + sx * 5, 0, sx * 14);
      turn[`calf_${a}`] = q(-137 - sx * 3);
      turn[`foot_${a}`] = q(34, sx * 10); turn[`ball_${a}`] = q(22);
      free[`upperarm_${a}`] = q(48, 0, sx * 6); turn[`lowerarm_${a}`] = q(48, -30 * sx, 0);
    }
    free.upperarm_r = q(46 + 30 * throws - 22 * back, 0, -4); turn.lowerarm_r = q(52 - 34 * throws + 30 * back, 14, 0); turn.hand_r = q(20 * throws - 25 * back);
    return { turn, free, aside: 0 };
  },
  // The ball game for three (trigon): thrown at the start of the round, caught just before its end.
  ball: (p, m) => {
    const o = standing(p, m, 1, 1.5), wind = bump(p, 0.965, 0.05), out = bump(p, 0.03, 0.07), ready = bump(p, 0.83, 0.2), take = bump(p, 0.9, 0.06);
    const hop = 0.5 + 0.5 * Math.sin(p * TAU * 4);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      o.free[`thigh_${a}`] = q(12 + 7 * hop + sx * 5 * out, 0, sx * 5); o.turn[`calf_${a}`] = q(-24 - 13 * hop); o.turn[`foot_${a}`] = q(12 + 6 * hop, sx * 6);
      o.free[`upperarm_${a}`] = q(18 + 34 * ready + 8 * take, 0, -5 * sx); o.turn[`lowerarm_${a}`] = q(38 + 30 * ready + 14 * take, -18 * sx, 0);
    }
    o.free.upperarm_r = q(18 + 34 * ready - 78 * wind + 62 * out, 0, 4); o.turn.lowerarm_r = q(38 + 30 * ready + 26 * wind - 14 * out, 12, 0);
    o.turn.spine_02 = q(-5 + 4 * wind - 9 * out, -14 * wind + 12 * out); o.turn.spine_03 = q(-4, -10 * wind + 9 * out);
    o.turn.head = q(2 + 5 * ready, 16 * Math.sin(p * TAU + 0.9), 0);
    return o;
  },
  stand: (p, m) => {
    const o = standing(p, m, 1);
    o.turn.head = q(m.stoop * 0.7 - 2, 14 * Math.sin(p * TAU) + 5 * Math.sin(p * TAU * 2 + 1), 1.5 * Math.sin(p * TAU));
    return o;
  },
  // Looking at something on show: a hand to the chin, or to the belt under a mantle.
  look: (p, m) => {
    const o = standing(p, m, -1, 0.6), k = Math.min(1, m.arms * 1.1);
    o.turn.spine_03 = q(-5);
    o.turn.head = q(-9 + 4 * Math.sin(p * TAU * 2), 11 * Math.sin(p * TAU), 0);
    o.free.upperarm_r = q(3 + 27 * k, 0, 3 + 5 * k);
    o.turn.lowerarm_r = q(10 + (99 + 4 * Math.sin(p * TAU)) * k, 36 * k, -10 * k);
    o.turn.hand_r = q(14 * k);
    o.free.upperarm_l = q(3 + 10 * k, 0, -3);
    o.turn.lowerarm_l = q(8 + 70 * k, -46 * k, 0);
    return o;
  },
  talk: (p, m) => {
    const o = standing(p, m, 1), k = m.arms, beat = bump(p, 0.12, 0.13) + bump(p, 0.31, 0.12) * 0.8 + bump(p, 0.68, 0.16), up = bump(p, 0.4, 0.42);
    o.free.upperarm_r = q((8 + 26 * up) * k, 0, 3 - 14 * up * k);
    o.turn.lowerarm_r = q(12 + (48 + 34 * up + 15 * beat) * k, 16 * up * k, 0);
    o.turn.hand_r = q(-14 * beat * k, 0, 0);
    o.free.upperarm_l = q((5 + 12 * bump(p, 0.68, 0.2)) * k, 0, -2);
    o.turn.lowerarm_l = q(10 + (26 + 44 * bump(p, 0.68, 0.24)) * k);
    o.turn.spine_03 = q(-1 - 2.5 * beat, 3 * Math.sin(p * TAU));
    o.turn.head = q(-1 - 4 * beat, 7 * Math.sin(p * TAU + 0.5), 2 * Math.sin(p * TAU * 2));
    return o;
  },
  // Hands held before them, nodding now and then.
  listen: (p, m) => {
    const o = standing(p, m, -1, 0.7), k = m.arms, nod = bump(p, 0.3, 0.05) + bump(p, 0.4, 0.05) + bump(p, 0.82, 0.06);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      o.free[`upperarm_${a}`] = q(4 + 6 * k, 0, -2 * sx);
      o.turn[`lowerarm_${a}`] = q(8 + 52 * k, -40 * sx * k, -8 * sx * k);
      o.turn[`hand_${a}`] = q(0, -8 * sx * k);
    }
    o.turn.head = q(-2 - 7 * nod, 4 * Math.sin(p * TAU), 2.5);
    return o;
  },
  counter: (p, m) => {
    const o = standing(p, m, 1, 0.5), s = Math.sin(p * TAU), c = Math.cos(p * TAU);
    o.turn.spine_01 = q(-6 - m.stoop * 0.4);
    o.turn.spine_02 = q(-5);
    o.turn.spine_03 = q(-3, 4 * s);
    o.free.upperarm_l = q(20 + 5 * s, 0, -2);
    o.turn.lowerarm_l = q(56 - 7 * s, -14, 0);
    o.free.upperarm_r = q(24 - 9 * s, 0, 1 - 4 * c);
    o.turn.lowerarm_r = q(54 + 10 * c, 16 + 9 * s, 0);
    o.turn.head = q(-13 + 12 * bump(p, 0.75, 0.25), 9 * bump(p, 0.75, 0.25) - 3 * s);
    return o;
  },
  photo: (p, m) => {
    const o = standing(p, m, -1, 0.6);
    for (const [a, sx] of [['l', 1], ['r', -1]] as const) {
      o.free[`upperarm_${a}`] = q(48 + 2 * Math.sin(p * TAU), 0, -4 * sx);
      o.turn[`lowerarm_${a}`] = q(58, -24 * sx, 0);
      o.turn[`hand_${a}`] = q(8, -10 * sx);
    }
    o.turn.head = q(3, 5 * Math.sin(p * TAU));
    return o;
  },
};

const FREE = new Set(['thigh_l', 'thigh_r', 'upperarm_l', 'upperarm_r']);
/** The place everyone's bones are measured from, in the picture: nearer than the ground, so that half precision holds. */
export const MIDDLE = 0.9;

/** One body in one moment: each bone's turn and where it is. */
function bones(joints: number[][], o: Moment, R: THREE.Quaternion[], at: THREE.Vector3[], hipsAt: number) {
  const v = new THREE.Vector3();
  for (let i = 0; i < BONES.length; i++) {
    const b = BONES[i], up = PARENT[i];
    if (up < 0) at[i].set(joints[i][0] + o.aside, hipsAt, joints[i][2]);
    else at[i].copy(v.set(joints[i][0] - joints[up][0], joints[i][1] - joints[up][1], joints[i][2] - joints[up][2]).applyQuaternion(R[up])).add(at[up]);
    if (FREE.has(b)) R[i].copy(o.free[b] ?? R[up]);
    else {
      if (up < 0) R[i].identity(); else R[i].copy(R[up]);
      const t = o.turn[b];
      if (t) R[i].multiply(t);
    }
  }
}

const IDX = Object.fromEntries(BONES.map((b, i) => [b, i]));
/** The soles: under the heel, under the ball of the foot and at the toes' end, from their bones (metres for a grown person). */
const SOLES: [string, number, number][] = [['foot', 0, -0.055], ['ball', 1, 0], ['ball', 1, 0.055]];

/** Everyone's movements, as a picture of half-precision numbers; and how far each goes in one whole walk (both feet), and
 * in one whole run. */
export function bake(people: { joints: number[][]; manner: Manner }[]): { map: THREE.DataTexture; stride: number[]; bound: number[] } {
  const N = BONES.length, w = N * 3 * people.length, data = new Uint16Array(w * ROWS * 4), half = THREE.DataUtils.toHalfFloat;
  const R = BONES.map(() => new THREE.Quaternion()), at = BONES.map(() => new THREE.Vector3()), v = new THREE.Vector3(), M = new THREE.Matrix4();
  const stride: number[] = [], bound: number[] = [];
  people.forEach(({ joints, manner }, k) => {
    /** How high the lowest sole is with the hips where they stand in the file. */
    const lowest = () => {
      let y = Infinity;
      for (const s of ['l', 'r']) for (const [b, , dz] of SOLES) {
        const i = IDX[`${b}_${s}`], j = joints[i];
        y = Math.min(y, v.set(0, -j[1] + 0.004, dz * (joints[0][1] / 0.9)).applyQuaternion(R[i]).add(at[i]).y);
      }
      return y;
    };
    for (const clip of NAMES) {
      const { rows } = CLIPS[clip];
      let first = 0;
      for (let r = 0; r <= rows; r++) {
        const o = POSES[clip]((r % rows) / rows, manner);
        bones(joints, o, R, at, joints[0][1]);
        const y = o.hips !== undefined ? (o.hips * joints[0][1]) / 0.9 : joints[0][1] - lowest() + 0.004 + (o.up ?? 0);
        bones(joints, o, R, at, y);
        if (clip === 'walk' || clip === 'run') {
          // How far the foot on the ground goes back between its heel's touch and the other's: half of a whole walk; in a
          // run, whose feet leave the ground, some way further.
          if (r === 0) first = at[IDX.foot_l].z;
          if (r === rows / 2) (clip === 'walk' ? stride : bound)[k] = 2 * (first - at[IDX.foot_l].z) * (clip === 'walk' ? 1.04 : 1.35);
        }
        const row = (START[clip] + r) * w * 4 + k * N * 3 * 4;
        for (let i = 0; i < N; i++) {
          M.makeRotationFromQuaternion(R[i]);
          const e = M.elements, j = joints[i], x = j[0], jy = j[1] - MIDDLE, z = j[2];
          for (let c = 0; c < 3; c++) {
            const a = e[c], b = e[4 + c], d = e[8 + c], p = (c === 0 ? at[i].x : c === 1 ? at[i].y - MIDDLE : at[i].z) - (a * x + b * jy + d * z), o4 = row + (i * 3 + c) * 4;
            data[o4] = half(a); data[o4 + 1] = half(b); data[o4 + 2] = half(d); data[o4 + 3] = half(p);
          }
        }
      }
    }
  });
  const map = new THREE.DataTexture(data, w, ROWS, THREE.RGBAFormat, THREE.HalfFloatType);
  // Between two rows the card blends them by itself.
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.colorSpace = THREE.NoColorSpace;
  map.needsUpdate = true;
  return { map, stride, bound };
}
