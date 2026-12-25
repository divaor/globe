// Four people to follow through their day (Phase 3, step 4, docs/pompeii-3d-plan.md): a baker, a fuller, a girl who fetches
// water and a man running for office. They are invented; their days are made of what is known of such people in Pompeii, and
// the houses, shops and fountains they go to are the town's own. Here: who they are, where they go and when, as plain
// data, so that scripts/test/pompeii-lives.mjs can try it on the real town; what the app tells about them is life-texts.ts.
//
// The girl is enslaved, the baker was once, and the man at his mill is: as many as a third of the town's people were.
import type { Do, Load } from './day';

type XY = [number, number];
export type Status = 'enslaved' | 'freed' | 'free';

export interface LifeStop {
  id: string;
  /** The street door or the place on the pavement, in plan metres (x east, y north). */
  at: XY;
  /** Where they stand, if not right there, and what they look at. */
  stand?: XY; look?: XY;
  /** The way in from the door to there, corner by corner: through a gate into a yard. */
  way?: XY[];
  /** Or: a free place at the bar, the bakery, the fountain, the group of people or the children's game nearest to
   * `at`. */
  by?: 'bar' | 'bakery' | 'well' | 'group' | 'game';
  do: Do;
  /** There from and till, in hours of the Sun. */
  from: number; till: number;
  /** What they carry on the way here. */
  with?: Load;
  /** Seen from behind them: what they look at is the thing to see. */
  past?: boolean;
  /** Not a part of the story: they only go home in between. */
  quiet?: boolean;
}
export interface Companion { role: string; kind: string; status: Status; /** the door they come out of, and go back in at (else one near by) */ from?: XY; /** beside them (m, + to their left) and ahead */ off: XY; do: Do; /** with them from this stop to that one */ stops: [string, string] }
export interface LifePlan {
  id: string; kind: string; status: Status; speed: number; scale: number;
  /** What they wear, as colours on a screen. */
  wear: { cloth: [number, number, number]; cloth2?: [number, number, number]; stripes?: boolean };
  home: XY;
  stops: LifeStop[];
  company?: Companion[];
}

const POET: XY = [-369.51, 83.29], FAUN: XY = [-286.26, 113.62], FULLERY: XY = [-382.97, 109.41], BAKERY: XY = [-33.96, 42.42], FORUM_BATHS: XY = [-352.4, 31.1];
/** Where the fuller treads: in his stall, on the left as one comes in (crowd.ts draws it). */
export const STALL = { at: [-381.78, 111.92] as XY, face: 0.47 };
/** The candidate's own notice, on a wall between the forum and the fullery (crowd.ts paints it): its middle, how high that
 * is, which way it faces, its size. Real ones ran like this; the name is invented. */
export const NOTICE = { at: [-355.715, 70.04] as XY, high: 2.585, face: Math.atan2(-0.86, 0.51), size: [1.8, 1.09] as XY, lines: ['C·LVCILIVM', 'AED·D·R·P·OVF', 'FVLLONES·ROG'] };

export const POMPEII_LIVES: LifePlan[] = [
  // A freedman with a bakery of his own on Via Stabiana, and people of his own in it.
  { id: 'baker', kind: 'citizen', status: 'freed', speed: 1.1, scale: 1, wear: { cloth: [0.8, 0.6, 0.29] }, home: BAKERY, stops: [
    { id: 'mill', at: BAKERY, stand: [-33.84, 44.97], look: [-31.5, 44.63], past: true, do: 'look', from: 5.06, till: 5.5 },
    { id: 'bread', at: BAKERY, stand: [-33.84, 44.97], look: [-33.96, 42.42], do: 'counter', from: 5.52, till: 8.1 },
    { id: 'isis', at: [12, -72], stand: [9.1, -75.9], look: [10, -77.4], past: true, do: 'look', from: 8.35, till: 8.5 },
    { id: 'grain', at: [-287, -40], by: 'group', do: 'talk', from: 8.75, till: 9.5 },
    { id: 'oven', at: BAKERY, stand: [-33.84, 44.97], look: [-33.96, 42.42], do: 'counter', from: 9.8, till: 14.6 },
    { id: 'baths', at: [-34.08, -18.72], do: 'in', from: 14.75, till: 16.1 },
    { id: 'bar', at: [-15, -10], by: 'bar', do: 'stand', from: 16.2, till: 17.4 },
    { id: 'home', at: BAKERY, do: 'in', from: 17.44, till: 24 },
  ], company: [
    { role: 'dealer', kind: 'citizen', status: 'free', off: [0.1, 1.05], do: 'listen', stops: ['grain', 'grain'] },
  ] },
  // A fuller: free, poor, at work beside enslaved men.
  { id: 'fuller', kind: 'worker', status: 'free', speed: 1.15, scale: 1, wear: { cloth: [0.6, 0.48, 0.35] }, home: [-386.3, 107.7], stops: [
    { id: 'tread', at: FULLERY, stand: STALL.at, look: [-384.6, 110.5], do: 'tread', from: 6.6, till: 9.3 },
    { id: 'rinse', at: [-371.8, 164.2], by: 'well', do: 'stand', from: 9.35, till: 9.43, with: 'jug' },
    { id: 'press', at: FULLERY, stand: [-380.5, 109.3], look: [-379.55, 109.97], past: true, do: 'counter', from: 9.48, till: 10.9, with: 'jug' },
    { id: 'toga', at: FAUN, stand: [-285.4, 112.6], look: [-286.9, 114.8], do: 'talk', from: 10.95, till: 11.1, with: 'cloth' },
    { id: 'tavern', at: [-371.9, 175.8], by: 'bar', do: 'stand', from: 11.2, till: 11.6 },
    { id: 'brush', at: FULLERY, stand: STALL.at, look: [-384.6, 110.5], do: 'tread', from: 11.7, till: 14.6 },
    { id: 'wash', at: FORUM_BATHS, do: 'in', from: 14.7, till: 15.9 },
    { id: 'night', at: [-386.3, 107.7], do: 'in', from: 16.1, till: 24 },
  ], company: [
    { role: 'doorman', kind: 'old', status: 'enslaved', from: FAUN, off: [-0.15, 1.15], do: 'listen', stops: ['toga', 'toga'] },
  ] },
  // A girl of about twelve, owned by the family of the house with the dog in mosaic.
  { id: 'water', kind: 'girl', status: 'enslaved', speed: 1, scale: 1.04, wear: { cloth: [0.74, 0.66, 0.52] }, home: POET, stops: [
    { id: 'up', at: POET, stand: [-365.2, 83.55], look: [-368, 83.9], do: 'stand', from: 6.25, till: 6.4 },
    { id: 'dawn', at: [-403.9, 57.1], by: 'well', do: 'stand', from: 6.45, till: 6.54, with: 'jug' },
    { id: 'jars', at: POET, stand: [-365.2, 83.55], look: [-363.4, 81.6], do: 'sweep', from: 6.6, till: 7.9, with: 'jug' },
    { id: 'loaf', at: [-210.61, 101.5], by: 'bakery', do: 'stand', from: 8, till: 8.08 },
    { id: 'bring', at: POET, do: 'in', from: 8.16, till: 9.5, with: 'bread', quiet: true },
    { id: 'talk', at: [-403.9, 57.1], by: 'well', do: 'talk', from: 9.6, till: 9.8, with: 'jug' },
    { id: 'house', at: POET, stand: [-365.2, 83.55], look: [-363.4, 81.6], do: 'sweep', from: 9.86, till: 14.2, with: 'jug' },
    { id: 'play', at: [-403.9, 57.1], by: 'game', past: true, do: 'look', from: 14.5, till: 14.62 },
    { id: 'called', at: POET, do: 'in', from: 14.75, till: 16.8, quiet: true },
    { id: 'last', at: [-403.9, 57.1], by: 'well', do: 'stand', from: 16.9, till: 17, with: 'jug' },
    { id: 'evening', at: POET, stand: [-365.2, 83.55], look: [-368, 83.9], do: 'stand', from: 17.06, till: 21.5, with: 'jug' },
    { id: 'sleep', at: POET, do: 'in', from: 21.55, till: 24 },
  ], company: [
    { role: 'water', kind: 'woman', status: 'enslaved', off: [1.05, 0.25], do: 'listen', stops: ['talk', 'talk'] },
  ] },
  // A man of the town's council class who means to stand in spring.
  { id: 'candidate', kind: 'toga', status: 'free', speed: 0.95, scale: 1.02, wear: { cloth: [0.97, 0.96, 0.92], cloth2: [0.97, 0.96, 0.92] }, home: FAUN, stops: [
    { id: 'callers', at: FAUN, stand: [-289.6, 119.5], look: [-287.6, 116], do: 'talk', from: 7.85, till: 8.2 },
    { id: 'hands', at: [-287, -52], by: 'group', do: 'talk', from: 8.4, till: 8.75 },
    { id: 'more', at: [-276, -72], by: 'group', do: 'talk', from: 8.8, till: 9.5 },
    { id: 'notice', at: [-354.7, 68.4], stand: [-354.95, 68.75], look: [-355.7, 70], past: true, do: 'look', from: 9.6, till: 9.95 },
    { id: 'fullers', at: FULLERY, stand: [-381.45, 110.25], look: STALL.at, past: true, do: 'talk', from: 10, till: 10.4 },
    { id: 'rest', at: FAUN, do: 'in', from: 10.6, till: 14.2 },
    { id: 'baths', at: FORUM_BATHS, do: 'in', from: 14.4, till: 15.6 },
    { id: 'dinner', at: FAUN, stand: [-289.6, 119.5], look: [-292, 124], do: 'talk', from: 15.9, till: 20 },
    { id: 'plans', at: FAUN, do: 'in', from: 20.05, till: 24 },
  ], company: [
    // The one who whispers the names of those they meet, and two friends.
    { role: 'names', kind: 'citizen', status: 'enslaved', off: [0.85, -0.45], do: 'listen', stops: ['callers', 'fullers'] },
    { role: 'friend', kind: 'toga', status: 'free', off: [-0.95, -0.7], do: 'stand', stops: ['callers', 'fullers'] },
    { role: 'friend', kind: 'citizen', status: 'freed', off: [0.1, -1.35], do: 'stand', stops: ['callers', 'fullers'] },
    // Two who call at dawn, and a guest at dinner.
    { role: 'caller', kind: 'citizen', status: 'freed', off: [0.35, 1.3], do: 'listen', stops: ['callers', 'callers'] },
    { role: 'caller', kind: 'worker', status: 'free', off: [-0.6, 1.45], do: 'stand', stops: ['callers', 'callers'] },
    { role: 'friend', kind: 'toga', status: 'free', off: [0.2, 1.15], do: 'listen', stops: ['dinner', 'dinner'] },
  ] },
];
