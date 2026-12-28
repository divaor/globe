// Who lives upstairs in Ostia's two houses about AD 200, and in the lodging house's hall (Phase 6, docs/pompeii-3d-plan.md): a family
// of four in the room under the roof of the House of Diana; on its first floor a woman who rents the whole of it and lets the
// rooms again, her maid, and her lodgers, Saturninus among them (ostia-lives.ts); in the House of the Painted Vaults the innkeeper, his
// maid and four guests. Each has a whole day here, from midnight to midnight, one thing after the other, with the ways between them
// up and down the stairs; work.ts (`dayAt`) says where they are at any moment, country.ts gives them bodies. Nothing of three.js
// here: scripts/test/ostia-tenants.mjs tries it on the floors' own maps.
//
// What it rests on. A whole house let for thirty gold pieces and its rooms let on for forty: Digest 19.2.30. Several people in one
// upstairs flat: Digest 9.3.5. The poor under the tiles: Juvenal 3.193-211; what a family owned that was put out for its rent:
// Martial 12.32. A midwife of Ostia at work: the relief from Tomb 100 of the Isola Sacra. The people, their hours and who sleeps
// where are made up; where the walls, doors and beds are is scripts/data/city3d/ostia/upstairs.mjs's.
import type { Clip } from './gait';
import type { Status } from './lives';
import { dayAt, wayTakes, type Act, type Burden, type Gang, type Hand, type High, type Now, type Prop, type Say, type Spot, type Tool } from './work';

type XY = [number, number];
/** Along a house's walls: x along its front, y into it (m), as scripts/data/city3d/ostia/places.mjs has them; and how high. A last
 * number: people keep so far to the right there (stairs, corridors). */
type Node = [number, number, number, number?];
/** A place to be at: the node it is reached from; if it is a step further, where, and how high (a bed, a stool); what one looks at (lying:
 * where the feet point). */
interface Nook { by: string; at?: XY; lift?: number; look: XY }
interface House { key: string; o: XY; u: XY; nodes: Record<string, Node>; /** which can be walked between, in rows */ ways: string[]; nooks: Record<string, Nook>;
  /** low stools of our own, and which way they look; sacks of straw, from head to foot, and when they are laid out */ stools: [XY, XY, number][]; mats: [XY, XY, number, [number, number][]][];
  /** lamps: x, y, the flame's height; when they burn */ lamps: [number, number, number, [number, number][]][] }

/** What they do for each thing said on their cards, unless told otherwise. */
const CLIP: Record<Say, Clip> = { asleep: 'lie', rest: 'sit', eat: 'eat', cook: 'counter', sew: 'mend', sweep: 'sweep', window: 'look', write: 'write', talk: 'talk', play: 'nuts', wash: 'counter', pray: 'listen', stand: 'stand', guests: 'stand', out: 'stand' };
interface More { clip?: Clip; tool?: Tool; /** carried on the way there */ burden?: Burden }
/** Till when, where, at what. In the street: till they come in again (and whoever goes out is in the street at the hour before it). */
type Step = [number, string, Say, More?] | { till: number; round: [string, Say, /** minutes */ number, More?][] };
export interface Tenancy { id: string; house: string; kind: string; status: Status; speed: number; scale?: number; day: Step[]; life?: string }

// ---- the House of Diana: up the stairs from the street, first one flight along the wall and then one back
const F1 = 5.2, F2 = 8.7, F3 = 12.2, S1 = 3.34, S2 = 7.053, S3 = 10.553;
const DIANA: House = {
  key: 'diana', o: [31.86, 79.25], u: [0.8661, 0.4998],
  nodes: {
    street: [26.75, -1.3, 0], door: [26.75, 0.2, 0.03], a0: [26.75, 0.95, 0.03, 0.22], a1: [26.75, 5.38, S1, 0.22], a2: [26.85, 5.95, S1, 0.1], a3: [28.25, 5.95, S1, 0.1], a4: [28.35, 5.38, S1, 0.22], a5: [28.35, 2.8, F1, 0.22],
    l1: [27.5, 1.75, F1, 0.1], b0: [26.75, 2.8, F1, 0.22], b1: [26.75, 5.38, S2, 0.22], b2: [26.85, 5.95, S2, 0.1], b3: [28.25, 5.95, S2, 0.1], b4: [28.35, 5.38, S2, 0.22], b5: [28.35, 3.05, F2, 0.22],
    l2: [27.5, 1.75, F2, 0.1], c0: [26.75, 2.8, F2, 0.22], c1: [26.75, 5.38, S3, 0.22], c2: [26.85, 5.95, S3, 0.1], c3: [28.25, 5.95, S3, 0.1], c4: [28.35, 5.38, S3, 0.22], c5: [28.35, 3.05, F3, 0.22], l3: [27.5, 1.75, F3, 0.1],
    // First floor: the hall, the rooms north of it, the kitchen, the passage and the two painted rooms.
    d1: [25.85, 1.75, F1], hall: [25, 1.8, F1], hall2: [23.3, 2.1, F1], hall3: [21.2, 1.5, F1], n0: [23.3, 5.4, F1], n1: [23.2, 6.65, F1], n2: [23.1, 7.7, F1], n3: [23, 9.8, F1], n4: [22.8, 10.7, F1], n5: [20.95, 12.15, F1], n6: [20.8, 12.85, F1], n7: [20.8, 15.05, F1],
    q0: [21.8, 15.1, F1], q1: [22.7, 15.1, F1], stove: [24.45, 14.6, F1], jars: [22.9, 14.15, F1], p1: [19.75, 15.05, F1], p2: [12.5, 15.05, F1], p3: [5.4, 15.05, F1], p4: [4.8, 15.05, F1], own: [3.95, 15.3, F1], own2: [2.6, 15.85, F1], p5: [3.7, 14.7, F1], p6: [3.7, 14.2, F1], wise: [3.5, 13.4, F1], wise2: [2.7, 12.1, F1],
    // The corridor along the street, the long room, the room at the corner.
    c18: [18.2, 1.5, F1, 0.2], c15: [15, 1.5, F1, 0.2], c12: [11.8, 1.5, F1, 0.2], c7: [7, 1.5, F1, 0.2], c6: [5.8, 1.5, F1], long1: [18.2, 3.2, F1], long2: [15.2, 3.3, F1], long3: [11.8, 3.3, F1], long4: [12.1, 5, F1], long5: [15.1, 5.3, F1], corner: [5.05, 1.5, F1], corner2: [3.4, 1.7, F1], corner3: [1.5, 2.1, F1], corner4: [3.9, 4.3, F1],
    // Under the roof.
    d3: [25.85, 1.75, F3], top: [25.1, 1.8, F3], top2: [24.3, 2.35, F3], top3: [23.4, 2.75, F3], top4: [22.3, 2.55, F3], top5: [22.3, 1.95, F3], top6: [21.65, 1.95, F3], top7: [21.4, 1.12, F3], sill: [24.35, 0.95, F3],
  },
  ways: ['street door a0 a1 a2 a3 a4 a5 l1 b0 b1 b2 b3 b4 b5 l2 c0 c1 c2 c3 c4 c5 l3 d3 top top2 top3 top4 top5', 'top4 top6 top7', 'top sill', 'l1 d1 hall hall2 hall3 c18 c15 c12 c7 c6 corner corner2 corner3', 'hall2 n0 n1 n2 n3 n4 n5 n6 n7 q0 q1 stove', 'q1 jars', 'hall n0', 'n7 p1 p2 p3 p4 own own2', 'own p5 p6 wise wise2',
    'c18 long1 long2 long3 long4', 'c15 long2 long5', 'c12 long3', 'long3 long5', 'corner2 corner4'],
  nooks: {
    // The family under the roof.
    bedOne: { by: 'top4', at: [21.72, 3.95], lift: 0.66, look: [24, 3.95] }, bedTwo: { by: 'top3', at: [24.62, 3.95], lift: 0.66, look: [22, 3.95] }, bedEdge: { by: 'top4', at: [22.1, 3.62], lift: 0.4, look: [22.6, 1] }, matOne: { by: 'top2', at: [23.68, 2.9], lift: 0.09, look: [26, 2.9] }, matTwo: { by: 'top4', at: [21.95, 2.85], lift: 0.09, look: [24, 2.85] },
    needle: { by: 'top5', at: [22.3, 1.38], look: [21.7, -1] }, elder: { by: 'top2', at: [24.85, 2.75], look: [23.2, 1.7] }, chest: { by: 'top4', at: [21.05, 2.2], lift: 0.17, look: [23, 2.2] }, embers: { by: 'top3', at: [23.72, 2.12], look: [23.7, 1.4] }, street3: { by: 'sill', look: [24.2, -4] }, west3: { by: 'top7', look: [21.4, -4] }, floor3: { by: 'top4', at: [21.8, 3], look: [23, 2.4] },
    // On the first floor.
    owner: { by: 'long3', at: [11.62, 5.9], lift: 0.66, look: [14, 5.9] }, ledger: { by: 'long2', at: [16.8, 3.88], lift: 0.03, look: [16.85, 5] }, board: { by: 'long4', at: [13.1, 4.28], lift: 0.03, look: [13.1, 5.4] }, guestAt: { by: 'long5', at: [13.5, 5.52], lift: 0.03, look: [13.5, 4.4] }, owns: { by: 'long1', look: [18.2, 6] }, niches: { by: 'c12', look: [12.6, 0] },
    hallSweep: { by: 'hall2', look: [22.4, 4] }, hallSweep2: { by: 'hall3', look: [22, 3] }, runSweep: { by: 'c18', look: [16, 1.4] }, runSweep2: { by: 'c12', look: [9, 1.6] }, runSweep3: { by: 'c7', look: [9, 1.3] }, pastSweep: { by: 'p2', look: [15, 15.1] }, pastSweep2: { by: 'p3', look: [8, 15] },
    stove: { by: 'stove', look: [26, 14.6] }, jars: { by: 'jars', look: [22.6, 13.4] }, hallBench: { by: 'n0', at: [21.9, 6], lift: 0.05, look: [21.9, 3] }, maidMat: { by: 'n4', at: [24.4, 11.4], lift: 0.09, look: [22, 11.4] },
    clerkBed: { by: 'corner4', at: [3.35, 5.8], lift: 0.66, look: [6, 5.8] }, clerkSeat: { by: 'corner3', at: [1.7, 3], lift: 0.05, look: [2.5, 3.55] }, lowSill: { by: 'corner2', look: [4, -4] }, lowSill2: { by: 'corner3', look: [1.6, -4] },
    ownBed: { by: 'own2', at: [1.75, 16.75], lift: 0.66, look: [4, 16.75] }, ownSeat: { by: 'own', at: [3.8, 16.5], lift: 0.05, look: [2.2, 15.4] },
    wiseBed: { by: 'wise2', at: [3.5, 11.1], lift: 0.66, look: [6, 11.1] }, wiseSeat: { by: 'wise2', at: [2.1, 12.9], look: [1.4, 12.3] },
  },
  stools: [[[22.3, 1.38], [21.7, -1], F3], [[24.85, 2.75], [23.2, 1.7], F3], [[2.1, 12.9], [1.4, 12.3], F1]],
  mats: [[[22.85, 2.9], [24.5, 2.9], F3, [[0, 4.15], [20.45, 24]]], [[21.3, 2.85], [22.65, 2.85], F3, [[0, 5.1], [20.2, 24]]], [[25.35, 11.4], [23.5, 11.4], F1, [[0, 4.15], [21, 24]]]],
  lamps: [[22.9, 2.1, F3 + 0.5, [[4.05, 4.75], [19.5, 20.95]]], [18.9, 5.9, F1 + 1.22, [[19.5, 21.05]]], [20.8, 5.9, F1 + 1.22, [[4, 4.8], [19.5, 21.2]]], [5.2, 5.3, F1 + 1.22, [[4.2, 4.9], [19.9, 21.7]]]],
};

// ---- the House of the Painted Vaults: its stairs have a street door of their own, on the north like that of the ground floor
const G1 = 4.2, SV = 2.115;
const VOLTE: House = {
  key: 'volte', o: [-220.29, -229.43], u: [0.9055, -0.4244],
  nodes: {
    north: [5.8, 19.9, 0], street: [10, 20, 0], door: [10.015, 18.7, 0.03], a0: [10.015, 17.05, 0.03, 0.28], a1: [10.015, 14.32, SV, 0.28], a2: [9.9, 13.75, SV, 0.1], a3: [8.05, 13.75, SV, 0.1], a4: [7.905, 14.32, SV, 0.28], a5: [7.905, 17.1, G1, 0.28], land: [7.8, 17.7, G1], up: [6.825, 17.75, G1],
    e17: [5.85, 17.5, G1, 0.2], e16: [5.8, 16.2, G1, 0.2], e13: [5.8, 13.15, G1, 0.2], e10: [5.8, 10.1, G1, 0.2], e9: [5.8, 9.55, G1, 0.2], e6: [5.8, 5.75, G1, 0.2], e2: [5.8, 2.25, G1, 0.2], e1: [5.8, 1.2, G1],
    w5: [4.775, 16.2, G1], five: [3.9, 16.6, G1], w4: [4.775, 13.15, G1], four: [3.9, 13.1, G1], w3: [4.775, 9.55, G1], three: [3.9, 9.6, G1], w2: [4.775, 5.95, G1], two: [4, 5.95, G1], two2: [2.6, 6, G1], sill2: [1.1, 5.95, G1], w1: [4.775, 2.3, G1], one: [3.9, 2.3, G1],
    o1: [6.825, 2.15, G1], east: [7.7, 2.15, G1], east2: [9, 2.15, G1], sillE: [10.3, 2.15, G1], o2: [6.825, 5.55, G1], mates: [7.7, 5.45, G1], mates2: [9, 5.5, G1],
    o3: [6.825, 10.1, G1], wash: [8.1, 10.1, G1], k0: [8.1, 10.75, G1], k1: [8.2, 11.25, G1], stove: [9.75, 11.35, G1],
    // Downstairs: the hall by the main door, the corridor, the large room, the innkeeper's own.
    n0: [5.8, 18.72, 0.03], g16: [5.8, 16.2, 0.03, 0.2], g8: [5.8, 7.8, 0.03, 0.2], g3: [5.8, 3.4, 0.03], h0: [4.775, 7.7, 0.03], hall: [3.9, 7.7, 0.03], hall2: [2.6, 7.5, 0.03], hall3: [1.3, 7.5, 0.03], main: [0.1, 7.7, 0.03], front: [-1.2, 7.7, 0], r0: [2.6, 8.975, 0.03], own: [2.5, 10, 0.03], s0: [4.775, 3.4, 0.03], big: [4, 3.4, 0.03], big2: [3.85, 4.6, 0.03], big3: [2.3, 5, 0.03], big4: [1.6, 4.7, 0.03],
  },
  ways: ['street door a0 a1 a2 a3 a4 a5 land up e17 e16 e13 e10 e9 e6 e2 e1', 'e16 w5 five', 'e13 w4 four', 'e9 w3 three', 'e6 w2 two two2 sill2', 'e2 w1 one', 'e2 o1 east east2 sillE', 'e6 o2 mates mates2', 'e10 o3 wash k0 k1 stove',
    'street north n0 g16 g8 g3 s0 big big2 big3 big4', 'g8 h0 hall hall2 hall3 main front', 'hall2 r0 own'],
  nooks: {
    altar: { by: 'a3', at: [8.96, 13.95], look: [8.96, 12.5] }, stove: { by: 'stove', look: [9.8, 13] }, basin: { by: 'k1', at: [7.75, 11.45], look: [7.6, 13] }, maidMat: { by: 'k1', at: [9.75, 11.28], lift: 0.09, look: [7.6, 11.28] },
    run1: { by: 'e2', look: [5.6, 5] }, run2: { by: 'e6', look: [6, 9] }, run3: { by: 'e13', look: [5.7, 9] }, run4: { by: 'e16', look: [5.9, 12] }, room1: { by: 'one', look: [2, 1.8] }, room3: { by: 'three', look: [2, 9.2] }, room4: { by: 'four', look: [2, 13] }, room5: { by: 'five', look: [2, 17] },
    traderBed: { by: 'east2', at: [9.75, 3.2], lift: 0.66, look: [7, 3.2] }, traderSeat: { by: 'east', at: [8.25, 2.5], look: [8.2, 4] }, traderSill: { by: 'sillE', look: [14, 2.1] },
    mateBed: { by: 'mates2', at: [9.75, 6.6], lift: 0.66, look: [7, 6.6] }, mateBed2: { by: 'mates2', at: [9.75, 4.5], lift: 0.66, look: [7, 4.5] }, dice1: { by: 'mates', at: [8.2, 5.5], look: [9.4, 5.6] }, dice2: { by: 'mates2', at: [9.3, 5.6], look: [8, 5.5] },
    ladyBed: { by: 'two2', at: [1.7, 7.1], lift: 0.66, look: [4, 7.1] }, ladySeat: { by: 'two', at: [3.5, 7.1], lift: 0.05, look: [3.1, 4.6] }, ladySill: { by: 'sill2', look: [-4, 5.8] },
    greets: { by: 'hall', look: [0, 7.4] }, greets2: { by: 'hall3', look: [-3, 7.6] }, bench: { by: 'hall3', at: [1.6, 8.42], lift: 0.05, look: [1.9, 6] }, hostBed: { by: 'own', at: [1.06, 10.15], lift: 0.69, look: [1.06, 13] },
    seat1: { by: 'big', at: [3.02, 3.2], lift: 0.03, look: [1, 3.2] }, seat2: { by: 'big4', at: [1.78, 3.6], lift: 0.03, look: [4, 3.6] }, serves: { by: 'big2', at: [3.25, 5.45], look: [2.4, 3.6] }, hosts: { by: 'big3', at: [2.15, 5.5], look: [2.6, 3.2] },
  },
  stools: [[[8.25, 2.5], [8.2, 4], G1]],
  mats: [[[10.6, 11.28], [8.8, 11.28], G1, [[0, 4.25], [13, 14.1], [20.8, 24]]]],
  lamps: [[7.4, 0.95, G1 + 1.22, [[19.5, 20.9]]], [7.4, 4.35, G1 + 1.22, [[22.4, 23.4]]], [0.95, 4.75, G1 + 1.22, [[19.5, 20.7]]], [9.35, 12.06, G1 + 0.98, [[19.5, 20.85]]], [4.2, 5.8, 1.25, [[19.4, 21.7]]], [4.2, 1, 1.25, [[19.4, 20.1]]]],
};
export const HOUSES: Record<string, House> = { diana: DIANA, volte: VOLTE };

// ---- the people. The hours are the Sun's, as the town's are: it rises about 4:25 and sets about 19:35.
const JUG: More = { burden: 'jug' }, BROOM: More = { tool: 'broom' }, TABLET: More = { tool: 'tablet' }, SACK: More = { burden: 'sack' };
export const TENANTS: Tenancy[] = [
  // Under the roof: he carries sacks at the river, she mends clothes; her father, a porter once; their girl.
  { id: 'porter', house: 'diana', kind: 'porter', status: 'free', speed: 0.92, day: [[4.1, 'matOne', 'asleep'], [4.62, 'chest', 'eat'], [11.28, 'street', 'out'], [11.65, 'chest', 'eat'], [12.95, 'bedOne', 'asleep'], [18.5, 'street', 'out'], [19, 'west3', 'window'], [19.5, 'chest', 'eat'], [20.55, 'chest', 'talk', { clip: 'sit' }], [24, 'matOne', 'asleep']] },
  { id: 'mender', house: 'diana', kind: 'woman', status: 'free', speed: 0.8, day: [[4.2, 'bedOne', 'asleep'], [4.45, 'embers', 'cook', { clip: 'nuts' }], [4.75, 'needle', 'eat'], [7.2, 'needle', 'sew'], [8.4, 'street', 'out'], [10.5, 'needle', 'sew'], [11.25, 'embers', 'cook', { clip: 'nuts' }], [11.6, 'needle', 'eat'], [14.1, 'needle', 'sew'], [16.1, 'street', 'out'], [18.1, 'needle', 'sew'], [19.05, 'embers', 'cook', { clip: 'nuts' }], [19.5, 'needle', 'eat'], [20.8, 'needle', 'sew'], [24, 'bedOne', 'asleep']] },
  { id: 'elder', house: 'diana', kind: 'old', status: 'freed', speed: 0.55, day: [[5.2, 'bedTwo', 'asleep'], [6.1, 'elder', 'eat'], [7, 'street3', 'window'], [8.6, 'elder', 'rest'], [9.3, 'street3', 'window'], [11.3, 'elder', 'rest'], [11.6, 'elder', 'eat'], [14, 'bedTwo', 'asleep'], [16.4, 'elder', 'rest'], [17.2, 'street3', 'window'], [19.05, 'elder', 'rest'], [19.5, 'elder', 'eat'], [20.3, 'elder', 'rest'], [24, 'bedTwo', 'asleep']] },
  { id: 'girl', house: 'diana', kind: 'girl', status: 'free', speed: 1, day: [[5, 'matTwo', 'asleep'], [5.3, 'bedEdge', 'eat'], [5.72, 'street', 'out'], [7.17, 'floor3', 'play', JUG], [8.42, 'street', 'out'], [9.9, 'west3', 'window'], [10.35, 'street', 'out'], [11.36, 'floor3', 'play', JUG], [11.6, 'bedEdge', 'eat'], [13.3, 'west3', 'window'], [17.6, 'street', 'out'], [19.05, 'floor3', 'play', JUG], [19.5, 'bedEdge', 'eat'], [20.1, 'street3', 'window'], [20.3, 'bedEdge', 'rest'], [24, 'matTwo', 'asleep']] },
  // On the first floor: she rents all of it and lets the rooms; the maid is hers.
  { id: 'landlady', house: 'diana', kind: 'matron', status: 'freed', speed: 0.75, day: [[5.2, 'owner', 'asleep'], [5.75, 'board', 'eat'], [8.6, 'ledger', 'write', TABLET], [10.4, 'street', 'out'], [11.7, 'ledger', 'write', TABLET], [12.2, 'board', 'eat'], [13.8, 'owner', 'asleep'], [14.6, 'niches', 'window'], [16.8, 'street', 'out'], [18.4, 'owns', 'stand'], [19.1, 'board', 'eat'], [20.9, 'ledger', 'write', TABLET], [24, 'owner', 'asleep']] },
  { id: 'maid', house: 'diana', kind: 'woman', status: 'enslaved', speed: 0.85, day: [[4.1, 'maidMat', 'asleep'], { till: 5.25, round: [['stove', 'cook', 11], ['jars', 'wash', 4]] }, { till: 5.95, round: [['guestAt', 'eat', 24]] }, { till: 8.3, round: [['hallSweep', 'sweep', 8, BROOM], ['hallSweep2', 'sweep', 6, BROOM], ['runSweep', 'sweep', 9, BROOM], ['runSweep2', 'sweep', 9, BROOM], ['runSweep3', 'sweep', 7, BROOM]] },
    [8.8, 'street', 'out'], [9.05, 'jars', 'wash', JUG], [9.5, 'street', 'out'], [9.8, 'jars', 'wash', JUG], { till: 12.1, round: [['stove', 'cook', 14], ['jars', 'wash', 5]] }, [12.5, 'hallBench', 'eat'], [14.4, 'hallBench', 'sew'], { till: 16.6, round: [['pastSweep2', 'sweep', 8, BROOM], ['jars', 'wash', 14], ['pastSweep', 'sweep', 11, BROOM]] }, { till: 18.7, round: [['stove', 'cook', 15], ['jars', 'wash', 5]] }, [19.2, 'jars', 'wash'], [21, 'hallBench', 'sew'], [24, 'maidMat', 'asleep']] },
  { id: 'clerk', house: 'diana', kind: 'citizen', status: 'freed', speed: 1, day: [[4.35, 'clerkBed', 'asleep'], [4.8, 'clerkSeat', 'eat'], [5.5, 'lowSill', 'window'], [11.4, 'street', 'out'], [11.8, 'clerkSeat', 'eat'], [12.8, 'clerkBed', 'asleep'], [16.3, 'street', 'out'], [17.7, 'clerkSeat', 'write', TABLET], [18.1, 'lowSill2', 'window'], [20, 'street', 'out'], [21.6, 'clerkSeat', 'write', TABLET], [24, 'clerkBed', 'asleep']] },
  // Called out in the night to a birth; asleep in the morning.
  { id: 'midwife', house: 'diana', kind: 'veiled', status: 'freed', speed: 0.85, day: [[1.4, 'wiseBed', 'asleep'], [5.6, 'street', 'out'], [10, 'wiseBed', 'asleep'], [10.5, 'wiseSeat', 'eat'], [11.2, 'wiseSeat', 'sew'], [13.2, 'street', 'out'], [14.4, 'wiseSeat', 'rest'], [18.6, 'street', 'out'], [19.2, 'wiseSeat', 'eat'], [24, 'wiseBed', 'asleep']] },
  { id: 'saturninus', house: 'diana', kind: 'citizen', status: 'free', speed: 1, life: 'shipper', day: [[5, 'ownBed', 'asleep'], [5.4, 'ownSeat', 'eat'], [11.1, 'street', 'out'], [11.5, 'ownSeat', 'rest'], [14.2, 'ownBed', 'asleep'], [14.7, 'ownSeat', 'write', TABLET], [20.45, 'street', 'out'], [21.3, 'ownSeat', 'rest'], [24, 'ownBed', 'asleep']] },

  // The House of the Painted Vaults: the innkeeper and his maid.
  { id: 'host', house: 'volte', kind: 'citizen', status: 'freed', speed: 0.9, day: [[4.6, 'hostBed', 'asleep'], { till: 7, round: [['greets', 'guests', 16], ['greets2', 'guests', 12]] }, [9.2, 'bench', 'write', TABLET], [10.6, 'front', 'out'], { till: 11.7, round: [['greets', 'guests', 14], ['bench', 'rest', 12]] }, [12.2, 'seat1', 'eat'], [13.7, 'hostBed', 'asleep'], { till: 17.4, round: [['bench', 'write', 22, TABLET], ['greets2', 'guests', 11], ['greets', 'guests', 9]] }, [18.3, 'greets2', 'guests'], [19.6, 'hosts', 'talk'], [21.6, 'seat1', 'write', TABLET], [24, 'hostBed', 'asleep']] },
  { id: 'servant', house: 'volte', kind: 'woman', status: 'enslaved', speed: 0.88, day: [[4.2, 'maidMat', 'asleep'], [4.7, 'street', 'out'], { till: 5.9, round: [['stove', 'cook', 10], ['basin', 'wash', 4]] }, { till: 7.3, round: [['run4', 'sweep', 8, BROOM], ['run3', 'sweep', 8, BROOM], ['run2', 'sweep', 8, BROOM], ['run1', 'sweep', 7, BROOM]] }, { till: 9.1, round: [['room1', 'sweep', 14, BROOM], ['room3', 'sweep', 13, BROOM], ['room4', 'sweep', 13, BROOM], ['room5', 'sweep', 13, BROOM]] },
    [9.5, 'street', 'out'], [9.7, 'basin', 'wash', JUG], [10.1, 'street', 'out'], [10.25, 'basin', 'wash', JUG], { till: 11.6, round: [['stove', 'cook', 15], ['basin', 'wash', 5]] }, [12.1, 'serves', 'guests'], [12.9, 'basin', 'wash'], [14.05, 'maidMat', 'asleep'], { till: 16.2, round: [['run4', 'sweep', 9, BROOM], ['run3', 'sweep', 9, BROOM], ['run2', 'sweep', 9, BROOM], ['run1', 'sweep', 9, BROOM]] }, { till: 18.25, round: [['stove', 'cook', 16], ['basin', 'wash', 5]] }, [19.56, 'serves', 'guests'], [20.75, 'basin', 'wash'], [24, 'maidMat', 'asleep']] },
  // The guests: a Greek trader, two sailors, a woman on her way to Africa.
  { id: 'trader', house: 'volte', kind: 'citizen', status: 'free', speed: 0.95, day: [[4.9, 'traderBed', 'asleep'], [5.5, 'traderSill', 'window'], [5.62, 'altar', 'pray'], [11.75, 'street', 'out'], [12.6, 'traderSeat', 'write', TABLET], [14, 'traderBed', 'asleep'], [18.3, 'street', 'out'], [19.5, 'seat1', 'eat'], [20.8, 'traderSeat', 'write', TABLET], [24, 'traderBed', 'asleep']] },
  { id: 'sailor', house: 'volte', kind: 'worker', status: 'free', speed: 0.95, day: [[8.3, 'mateBed', 'asleep'], [10.3, 'dice1', 'play'], [14.6, 'street', 'out'], [17.1, 'dice1', 'play'], [22.5, 'street', 'out'], [24, 'mateBed', 'asleep']] },
  { id: 'shipmate', house: 'volte', kind: 'porter', status: 'freed', speed: 0.95, day: [[8.5, 'mateBed2', 'asleep'], [10.31, 'dice2', 'play'], [14.59, 'street', 'out'], [17.11, 'dice2', 'play'], [22.49, 'street', 'out'], [24, 'mateBed2', 'asleep']] },
  { id: 'passenger', house: 'volte', kind: 'veiled', status: 'free', speed: 0.78, day: [[5.8, 'ladyBed', 'asleep'], [6.4, 'ladySeat', 'eat'], [7.2, 'ladySill', 'window'], [9, 'ladySeat', 'sew'], [11.2, 'street', 'out'], [12.3, 'ladySeat', 'eat'], [14.3, 'ladyBed', 'asleep'], [15.6, 'ladySeat', 'sew'], [16.3, 'ladySill', 'window'], [17.9, 'ladySeat', 'sew'], [19.45, 'seat2', 'eat'], [20.6, 'ladySeat', 'sew'], [24, 'ladyBed', 'asleep']] },
];

/** A place of a house in the scene. */
export function placer(h: House) { const k = Math.hypot(...h.u), a = h.u[0] / k, b = h.u[1] / k; return ([x, y]: XY): Spot => [h.o[0] + a * x - b * y, -(h.o[1] + b * x + a * y)]; }

/** The shortest way between two of a house's nodes. */
function route(h: House, from: string, to: string): string[] {
  const next = new Map<string, string[]>(), link = (a: string, b: string) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (const w of h.ways) w.split(' ').forEach((n, i, all) => { if (i) { link(all[i - 1], n); link(n, all[i - 1]); } });
  const far = new Map([[from, 0]]), came = new Map<string, string>(), left = new Set([from]);
  while (left.size) {
    const n = [...left].reduce((a, b) => (far.get(b)! < far.get(a)! ? b : a));
    if (n === to) break;
    left.delete(n);
    for (const m of next.get(n) ?? []) {
      const [p, q] = [h.nodes[n], h.nodes[m]], d = far.get(n)! + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (d < (far.get(m) ?? Infinity)) { far.set(m, d); came.set(m, n); left.add(m); }
    }
  }
  const out = [to];
  while (out[0] !== from) { const n = came.get(out[0]); if (!n) throw new Error(`no way from ${from} to ${to}`); out.unshift(n); }
  return out;
}

/** Somebody's day, worked out: the ways between its places, and when each has to be set out on. */
export function livedOut(t: Tenancy): Act[] {
  const h = HOUSES[t.house], P = placer(h), acts: Act[] = [], steps: [number, string, Say, More?][] = [];
  let now = 0;
  for (const s of t.day) {
    if (Array.isArray(s)) { steps.push(s); now = s[0]; continue; }
    // (The last thing of a round goes on till its end, rather than something being begun for a minute.)
    for (let i = 0; now < s.till - 1e-6; i++) { const [place, say, minutes, more] = s.round[i % s.round.length], k = i % s.round.length, after = s.round[(k + 1) % s.round.length][2] / 60; let till = now + minutes / 60; if (till + after * 0.6 > s.till) till = s.till; steps.push([till, place, say, more]); now = till; }
  }
  const nook = (n: string): Nook => h.nooks[n] ?? { by: n, look: [h.nodes[n][0], h.nodes[n][1] - 5] };
  const high = (n: string): High => { const [x, y, z] = h.nodes[n]; return [...P([x, y]), z]; };
  const at = (n: string): High => { const k = nook(n), [, , z] = h.nodes[k.by]; return k.at ? [...P(k.at), z + (k.lift ?? 0)] : high(k.by); };
  steps.forEach(([, place, say, more], i) => {
    const k = nook(place), here = at(place), look = P(k.look), out = say === 'out', base = { at: here, yaw: Math.atan2(look[0] - here[0], look[1] - here[1]), clip: more?.clip ?? CLIP[say], say, tool: more?.tool, burden: more?.burden, ...(out ? { out } : {}) };
    if (!i) { acts.push({ ...base, from: 0, way: [here] }); return; }
    // (The next thing in the same place is begun without getting up.)
    if (steps[i - 1][1] === place) { acts.push({ ...base, burden: undefined, from: steps[i - 1][0] * 3600, way: [here] }); return; }
    const names = route(h, nook(steps[i - 1][1]).by, k.by), way = names.map(high);
    // To the right of the stairs and corridors, so that two can pass.
    const side = names.map((n, j): High => {
      const w = h.nodes[n][3] ?? 0, p = way[Math.max(0, j - 1)], q = way[Math.min(way.length - 1, j + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
      return w && l > 0.01 && j && j < way.length - 1 ? [way[j][0] - (dz / l) * w, way[j][1] + (dx / l) * w, way[j][2]] : way[j];
    });
    const act: Act = { ...base, from: steps[i - 1][0] * 3600, way: side };
    // Whoever goes out is in the street by the hour given.
    if (out) act.from -= wayTakes(acts[i - 1], act, t.speed);
    acts.push(act);
  });
  return acts;
}

/** One of those who can be followed (lives.ts), in their room upstairs: where they are at an hour, or null while they are out. */
export function roomOf(life: string): ((hour: number) => Now | null) | null {
  const t = TENANTS.find((q) => q.life === life);
  if (!t) return null;
  const acts = livedOut(t), now: Now = { x: 0, z: 0, y: null, yaw: null, go: 0, laden: false, here: 0 };
  return (hour) => (dayAt(acts, t.speed, hour * 3600, now).here > 0 ? now : null);
}

/** The two houses' people, their stools, mats and lamps. */
export function tenantScenes(): Gang[] {
  return Object.values(HOUSES).map((h, k): Gang => {
    const P = placer(h), one = (p: XY, z: number): High => [...P(p), z];
    const hands = TENANTS.map((t, i) => ({ t, i })).filter(({ t }) => t.house === h.key).map(({ t, i }): Hand => ({ id: 9_600_000 + i, role: 'tenant', kind: t.kind, clip: 'stand', how: 'day', p: [], yaw: null, speed: t.speed, every: 0, phase: 0, hours: [[0, 24.1]], day: { id: t.id, house: h.key, acts: livedOut(t), ...(t.life ? { life: t.life } : {}) } }));
    const props: Prop[] = [...h.stools.map(([a, b, z]): Prop => ({ what: 'stool', a: P(a), b: P(b), ha: z, hb: z })), ...h.mats.map(([a, b, z, hours]): Prop => ({ what: 'mat', a: P(a), b: P(b), ha: z, hb: z, hours }))];
    return { key: `house-${h.key}`, at: P(k ? [5.7, 9.5] : [15, 8]), r: k ? 11 : 18, near: 40, hands, props, lamps: h.lamps.map(([x, y, z, hours]) => ({ at: one([x, y], z), hours })) };
  });
}
