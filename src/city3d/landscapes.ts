// The land round each city in 3D, as scenery.ts draws it (Phase 6, docs/pompeii-3d-plan.md): its shape (site.ts and its like), how
// finely it is cut, where the map of its fields lies, where the shallows are, and the names on it.
import { L } from '../app/i18n';
import { REACH } from './fields';
import { SEA, pompeii, type Epoch, type P2 } from './site';
import { MAP_OSTIA, SEA_OSTIA, ostia } from './site-ostia';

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
  /** The names on the land, by time (none: both): where, and how high. */
  labels(): { text: string; at: [number, number, number]; epoch?: Epoch }[];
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
export const landscapeOf = (id: string): Landscape => (id === 'ostia' ? OSTIA : POMPEII);
