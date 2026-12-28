// Four people to follow through a day in Ostia about AD 200 (Phase 6, step 5, docs/pompeii-3d-plan.md): a porter at the river, a
// woman with a food shop, a shipowner's man from Africa and a fireman. They are invented, as Pompeii's four are (lives.ts); their
// days are made of what is known of such people, and the quay, warehouses, shops and shrines they go to are the town's own. Their
// ways cross: scripts/test/ostia-tour.mjs sees to it that they meet where their stories (ostia-life-texts.ts) say so.
//
// The porter is enslaved; the woman was once; the fireman was too, and is not yet a full citizen; nor is the man from Africa.
import type { LifePlan, LifeStop } from './lives';

type XY = [number, number];
/** The street above the landing, and its edge, over one of the seagoing ships and its crew's plank. */
const QUAY: XY = [241.6, 375.2], EDGE: XY = [239, 396], SHIP: XY = [230.5, 404.9];
/** The Great Warehouse: the lane it opens on, and the way round its corner into the yard. */
const STORE = { at: [56, 140.4] as XY, way: [[67.2, 150.4], [72, 150.4]] as XY[], stand: [84.2, 130.1] as XY, look: [93, 146] as XY };
const POULTRY: XY = [-241.9, -48.56];
// The street door of the stairs in the House of Diana (its room upstairs is tenants.ts's).
const STAIRS: XY = [55.6, 91.6];
/** The firemen's gate, and their yard. */
const BARRACKS: XY = [338, 337.6];

/** To the warehouse with a sack, back for the next, from one hour to another. */
function trips(from: number, till: number, each: number): LifeStop[] {
  const out: LifeStop[] = [], n = Math.floor((till - from) / each);
  for (let i = 0; i < n; i++) {
    const h = from + i * each;
    out.push({ id: `down${i}`, at: QUAY, stand: EDGE, look: SHIP, do: 'stand', from: h, till: h + 0.03, quiet: true },
      { id: `up${i}`, ...STORE, do: 'stand', from: h + each / 2, till: h + each / 2 + 0.03, with: 'sack', quiet: true });
  }
  return out;
}

export const OSTIA_LIVES: LifePlan[] = [
  // One of the porters: enslaved, and hired out by the day.
  { id: 'porter', kind: 'porter', status: 'enslaved', speed: 1.05, scale: 1.02, wear: { cloth: [0.66, 0.56, 0.42] }, home: [246.7, 369.7], stops: [
    { id: 'hired', at: QUAY, stand: EDGE, look: SHIP, past: true, do: 'stand', from: 5.4, till: 6 },
    { id: 'sack', ...STORE, do: 'stand', from: 6.25, till: 6.4, with: 'sack' },
    ...trips(6.65, 10.9, 0.5),
    { id: 'bar', at: [16, 61], by: 'bar', do: 'stand', from: 11.2, till: 11.7 },
    { id: 'noon', at: [246.7, 369.7], do: 'in', from: 12, till: 13.2, quiet: true },
    { id: 'jars', at: QUAY, stand: EDGE, look: SHIP, do: 'stand', from: 13.3, till: 13.4, quiet: true },
    { id: 'gate', at: [-132.4, 18.8], way: [[-116.8, 29.6]], stand: [-105.6, 29.7], look: [-115, 36], do: 'look', past: true, from: 13.7, till: 14.05, with: 'amphora' },
    { id: 'pay', at: [171.4, 166.1], stand: [172.6, 164.2], look: [171.4, 166.1], do: 'stand', from: 15.6, till: 15.85 },
    { id: 'baths', at: [83.9, -12.2], do: 'in', from: 16.1, till: 17.5 },
    { id: 'mithras', at: [185.6, 182.4], stand: [184.5, 184.3], look: [180.6, 191], past: true, do: 'listen', from: 18.2, till: 20 },
    { id: 'cup', at: [16, 61], by: 'bar', do: 'stand', from: 20.35, till: 21 },
    { id: 'night', at: [246.7, 369.7], do: 'in', from: 21.3, till: 24 },
  ], company: [
    { role: 'dealer', kind: 'citizen', status: 'freed', from: [171.4, 166.1], off: [0.15, 1.1], do: 'talk', stops: ['pay', 'pay'] },
  ] },
  // A freedwoman with a shop for poultry and game on the Via della Foce, where the relief of such a shop was found.
  { id: 'poultry', kind: 'matron', status: 'freed', speed: 1, scale: 1, wear: { cloth: [0.74, 0.62, 0.4], cloth2: [0.5, 0.33, 0.24] }, home: POULTRY, stops: [
    { id: 'water', at: [-188.05, -50.88], by: 'well', do: 'stand', from: 5.3, till: 5.4, with: 'jug' },
    { id: 'open', at: POULTRY, stand: [-240.6, -46.2], look: POULTRY, do: 'counter', from: 6, till: 8.2, with: 'jug' },
    { id: 'serapis', at: [-358.8, -84], stand: [-366, -84], look: [-376, -87], past: true, do: 'look', from: 8.4, till: 8.65 },
    { id: 'goose', at: POULTRY, stand: [-240.6, -46.2], look: POULTRY, do: 'counter', from: 8.9, till: 11 },
    { id: 'patron', at: [-280.1, -116.9], stand: [-282.2, -118.6], look: [-280.1, -116.9], do: 'talk', from: 11.2, till: 11.5 },
    { id: 'daughter', at: POULTRY, stand: [-240.6, -46.2], look: POULTRY, do: 'counter', from: 11.7, till: 15.6 },
    { id: 'tomb', at: [272, -153], stand: [272, -153], look: [296, -166], past: true, do: 'look', from: 16, till: 16.4 },
    { id: 'close', at: POULTRY, stand: [-240.6, -46.2], look: POULTRY, do: 'counter', from: 16.8, till: 18.3 },
    { id: 'night', at: POULTRY, do: 'in', from: 18.35, till: 24 },
  ], company: [
    { role: 'friend', kind: 'girl', status: 'free', from: POULTRY, off: [1, 0.35], do: 'stand', stops: ['daughter', 'daughter'] },
    { role: 'doorman', kind: 'old', status: 'enslaved', from: [-280.1, -116.9], off: [0.1, 1.05], do: 'listen', stops: ['patron', 'patron'] },
  ] },
  // The man who sees to a shipowner's business: free, from Sullecthum in the province of Africa.
  { id: 'shipper', kind: 'citizen', status: 'free', speed: 1.05, scale: 1, wear: { cloth: [0.36, 0.45, 0.52], stripes: false }, home: STAIRS, stops: [
    { id: 'ship', at: QUAY, stand: [235.6, 393.9], look: SHIP, past: true, do: 'look', from: 5.5, till: 6.3 },
    { id: 'office', at: [258.4, 247.6], way: [[227.2, 302]], stand: [227.2, 314.2], look: [229, 315.3], do: 'talk', from: 7, till: 8.2 },
    { id: 'theatre', at: [270, 162.8], way: [[261.2, 172.4]], stand: [252, 184], look: [240, 172], past: true, do: 'look', from: 8.4, till: 8.6 },
    { id: 'measure', at: [-268, -48], look: [-272, -40], past: true, do: 'look', from: 8.95, till: 9.25 },
    { id: 'goose', at: POULTRY, stand: [-240.9, -49.6], look: [-240.6, -46.2], do: 'talk', from: 9.35, till: 9.55 },
    { id: 'forum', at: [4, 2], by: 'group', do: 'talk', from: 9.9, till: 11 },
    { id: 'rest', at: STAIRS, do: 'in', from: 11.1, till: 14.7 },
    { id: 'baths', at: [316, 297.2], way: [[318, 294.8]], stand: [322, 290], look: [336, 268], past: true, do: 'look', from: 15, till: 16.2 },
    { id: 'wind', at: QUAY, stand: [235.6, 393.9], look: SHIP, past: true, do: 'look', from: 16.6, till: 17.4 },
    { id: 'supper', at: [46.4, 86], way: [[40.8, 92.4]], stand: [38.4, 92], look: [40.1, 99], do: 'talk', from: 17.9, till: 20.4 },
    { id: 'night', at: STAIRS, do: 'in', from: 20.45, till: 24 },
  ], company: [
    { role: 'clerk', kind: 'worker', status: 'enslaved', off: [0.1, 1.15], do: 'listen', stops: ['office', 'office'] },
    { role: 'friend', kind: 'citizen', status: 'free', off: [0.2, 1.1], do: 'listen', stops: ['supper', 'supper'] },
  ] },
  // One of the detachment of Rome's firemen on duty here for four months.
  { id: 'fireman', kind: 'worker', status: 'freed', speed: 1.05, scale: 1.03, wear: { cloth: [0.62, 0.3, 0.22] }, home: BARRACKS, stops: [
    { id: 'drill', at: BARRACKS, way: [[315.4, 322.6]], stand: [313.8, 320.8], look: [309.2, 320.1], do: 'listen', from: 6.1, till: 8.4 },
    { id: 'emperors', at: BARRACKS, way: [[302.8, 315.6]], stand: [294, 311.6], look: [288, 308.4], past: true, do: 'look', from: 8.5, till: 8.8 },
    { id: 'pay', at: [299, 260], by: 'bar', do: 'stand', from: 9, till: 9.6 },
    { id: 'sleep', at: BARRACKS, do: 'in', from: 9.8, till: 15.8 },
    { id: 'thieves', at: [316, 297.2], way: [[318, 294.8]], stand: [324.6, 287.4], look: [336, 268], past: true, do: 'look', from: 16.4, till: 18 },
    { id: 'evening', at: BARRACKS, do: 'in', from: 18.3, till: 19.6, quiet: true },
    { id: 'oven', at: [72.4, 108], stand: [72.4, 107], look: [69, 104], past: true, do: 'talk', from: 20.1, till: 20.3 },
    { id: 'round', at: [16, 61], by: 'bar', do: 'talk', from: 20.5, till: 20.75 },
    { id: 'grain', at: STORE.at, look: [66, 146], past: true, do: 'look', from: 21, till: 21.3 },
    { id: 'river', at: QUAY, stand: EDGE, look: SHIP, past: true, do: 'look', from: 21.7, till: 22.2 },
    { id: 'night', at: BARRACKS, do: 'in', from: 22.6, till: 24 },
  ], company: [
    { role: 'fireman', kind: 'porter', status: 'freed', from: BARRACKS, off: [0.9, 0.1], do: 'look', stops: ['oven', 'river'] },
  ] },
];
