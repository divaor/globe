// The land round each city in 3D, as scenery.ts draws it (Phase 6, docs/pompeii-3d-plan.md): its shape (site.ts and its like), how
// finely it is cut, where the map of its fields lies, where the shallows are, and the names on it.
import { L } from '../app/i18n';
import { REACH } from './fields';
import { SEA, pompeii, type Epoch, type P2 } from './site';
import { MAP_OSTIA, SEA_OSTIA, ostia } from './site-ostia';
import { MAP_TENOCHTITLAN, SEA_TENOCHTITLAN, tenochtitlan } from './site-tenochtitlan';

export interface Site {
  height(x: number, z: number): number; colour(x: number, z: number, y: number): [number, number, number];
  shore(x: number, z: number): number; sharp(x: number, z: number, near: number): boolean; sea: number;
}
/** The land's grid lines along an axis: from where to where; `near`: the stretch with lines every 80 m; `peak`: one with lines
 * every `step` metres, for the mountains on the skyline. */
export interface Axis { from: number; to: number; near: P2; peak: P2; step: number }
export interface Landscape {
  site(epoch: Epoch, half: number, ring?: P2[]): Site;
  sea: Record<Epoch, number>;
  x: Axis; z: Axis; /** How fine the ground is drawn where it turns: a cliff, a bank, a shore (m). */ fine: number;
  /** The map of the fields: its middle, and how far it reaches to each side of that. */
  map: { mid: P2; reach: number };
  /** The part of it that is laid to and fro over the plain beyond: x from and to, z from and to. */
  fold: [number, number, number, number];
  /** The map of the shallows: from where, how far across, and a point's side (m); the times whose shore it holds. */
  shoal: { x: number; z: number; w: number; h: number; cell: number; times: Epoch[] };
  /** Whether what grows in rows is on a map of its own (fields.ts). */
  crops: boolean;
  /** A lake, not a sea: no swell and no surf. */
  calm?: boolean;
  /** The land and its water go on inside the town's ring (Tenochtitlan, whose canals are the lake itself). */
  whole?: boolean;
  /** The names on the land, by time (none: both): where, and how high; from how far off they show, if not from 40 km. */
  labels(): { text: string; at: [number, number, number]; epoch?: Epoch; far?: number }[];
}

const POMPEII: Landscape = {
  site: pompeii, sea: SEA, fine: 5.4,
  x: { from: -27000, to: 17000, near: [-REACH - 100, REACH + 100], peak: [-11400, 0], step: 125 }, z: { from: -27000, to: 24000, near: [-REACH - 100, REACH + 100], peak: [-14700, 0], step: 125 },
  map: { mid: [0, 0], reach: REACH }, fold: [700, 2050, -2050, -650], shoal: { x: -1560, z: -860, w: 3360, h: 3360, cell: 7, times: ['then'] }, crops: true,
  labels: () => [
    { text: L('Vesuvius', 'Vesubio'), at: [-4900, 1800, -8300], epoch: 'then' },
    { text: L('Vesuvius', 'Vesubio'), at: [-5220, 1330, -7930], epoch: 'now' }, { text: 'Monte Somma', at: [-4300, 1180, -10400], epoch: 'now' },
    { text: L('Bay of Naples', 'Golfo de Nápoles'), at: [-9000, 0, 4500] }, { text: L('Lattari mountains', 'Montes Lattari'), at: [-2500, 1300, 10200] },
  ],
};
const OSTIA: Landscape = {
  site: ostia, sea: SEA_OSTIA, fine: 9,
  // The delta with both harbours, and the Alban hills 35 km inland.
  x: { from: -30000, to: 48000, near: [-5100, 5600], peak: [22000, 48000], step: 650 }, z: { from: -36000, to: 34000, near: [-6000, 3700], peak: [-14500, 14500], step: 650 },
  map: MAP_OSTIA, fold: [-250, 650, -3350, -2500], shoal: { x: -5900, z: -5900, w: 11500, h: 9400, cell: 25, times: ['then', 'now'] }, crops: false,
  labels: () => [
    { text: L('Tyrrhenian Sea', 'Mar Tirreno'), at: [-7000, 0, 4200] }, { text: L('Alban Hills', 'Colinas Albanas'), at: [33000, 950, -200] },
    { text: L('To Rome', 'Hacia Roma'), at: [5000, 10, -3600] }, { text: 'Fiumicino', at: [-4700, 15, -1500], epoch: 'now' },
  ],
};
const TENOCHTITLAN: Landscape = {
  site: tenochtitlan, sea: SEA_TENOCHTITLAN, fine: 16, calm: true, whole: true,
  // The Valley of Mexico with the lakes, and the two volcanoes 60 and 70 km off in the south-east.
  x: { from: -45000, to: 75000, near: [-6300, 4300], peak: [40000, 63000], step: 550 }, z: { from: -45000, to: 62000, near: [-6600, 6200], peak: [20000, 54000], step: 550 },
  map: MAP_TENOCHTITLAN, fold: [-6150, -5480, -3800, -1700], shoal: { x: -6300, z: -6600, w: 12600, h: 13200, cell: 30, times: ['then'] }, crops: false,
  labels: () => [
    { text: 'Popocatépetl', at: [53300, 3250, 45600], far: 120000 }, { text: 'Iztaccíhuatl', at: [51400, 3100, 28300], far: 120000 },
    { text: L('Lake Texcoco', 'Lago de Texcoco'), at: [5600, 10, 1900], epoch: 'then' }, { text: L('To Tepeyac', 'Hacia el Tepeyac'), at: [1500, 70, -5700], epoch: 'then' },
    { text: 'Chapultepec', at: [-5300, 70, 1620] }, { text: 'Iztapalapa', at: [3900, 20, 8700] }, { text: 'Coyoacán', at: [-3600, 20, 9300] }, { text: 'Tlacopan', at: [-5900, 15, -2500], epoch: 'then' }, { text: 'Tacuba', at: [-5900, 15, -2500], epoch: 'now' },
    { text: 'Azcapotzalco', at: [-5700, 15, -4850] }, { text: 'Cerro de la Estrella', at: [4378, 260, 10107], epoch: 'now' }, { text: 'Huixachtécatl', at: [4378, 260, 10107], epoch: 'then' },
  ],
};
export const landscapeOf = (id: string): Landscape => (id === 'ostia' ? OSTIA : id === 'tenochtitlan' ? TENOCHTITLAN : POMPEII);
