// The guided tours of the 3D cities (Phase 5, docs/pompeii-3d-plan.md): where each stop is, as plain data, so that
// scripts/test/pompeii-tours.mjs can try them on the real town. What is told at them is tour-texts.ts.
import type { DateId } from './seasons';

type XY = [number, number];
export interface TourStop {
  id: string;
  /** What is shown: AD 79 unless it says otherwise. */
  epoch?: 'now' | 'compare';
  /** The day of the farming year (the usual one if left out), and the hour. */
  date?: DateId; hour: number;
  /** On foot: where one stands, what one looks at (plan metres: x east, y north), how far up from level (radians), and upstairs
   * how high the floor is. */
  stand?: { at: XY; look: XY; up?: number; floor?: number };
  /** How much more the eye opens there, in stops: for a hall lit by the hole in its roof. */
  dim?: number;
  /** From the air: what one looks at, from where (east and north of it), and how high up. */
  over?: { at: XY; from: XY; high: number };
}
export interface TourPlan { id: string; icon: string; stops: TourStop[] }

export const POMPEII_TOURS: TourPlan[] = [
  { id: 'town', icon: '🏛️', stops: [
    { id: 'air', hour: 9, over: { at: [-20, 60], from: [560, -700], high: 260 } },
    { id: 'street', hour: 9.75, stand: { at: [10, -12.5], look: [0, 0], up: -0.13 } },
    { id: 'forum', hour: 10.25, stand: { at: [-268, -82], look: [-303, 0], up: 0.06 } },
    { id: 'basilica', hour: 10.75, stand: { at: [-291, -127.5], look: [-336, -146], up: 0.08 } },
    { id: 'faun', hour: 11.5, stand: { at: [-289.5, 119.2], look: [-297, 132] }, dim: 1.1 },
    { id: 'baths', hour: 14.5, stand: { at: [-70, -2], look: [-45, 3] } },
    { id: 'theatre', hour: 15.25, over: { at: [22, -122], from: [-14, 50], high: 72 } },
    { id: 'arena', hour: 16, over: { at: [597, 146], from: [110, -150], high: 85 } },
    { id: 'end', epoch: 'now', hour: 10, stand: { at: [-268, -82], look: [-303, 0], up: 0.08 } },
  ] },
  { id: 'table', icon: '🍞', stops: [
    { id: 'tower', hour: 9, stand: { at: [-325.8, 350.5], look: [-332, 357.2], up: 0.05 } },
    { id: 'fountain', hour: 9.66, stand: { at: [-400.7, 60.7], look: [-404, 57], up: -0.05 } },
    { id: 'mill', hour: 10, stand: { at: [-196.7, 104.9], look: [-195.12, 107.13], up: -0.05 } },
    { id: 'market', hour: 10.5, stand: { at: [-262, 8], look: [-251, 13] } },
    { id: 'bar', hour: 12, stand: { at: [6.5, 5.5], look: [9.4, 9.8] } },
    { id: 'vines', date: 'september', hour: 9.5, stand: { at: [545, 262], look: [500, 262] } },
    { id: 'cellar', date: 'september', hour: 11, stand: { at: [-1414, 1275.5], look: [-1405, 1269] } },
    { id: 'port', date: 'september', hour: 15.5, stand: { at: [-118, -480], look: [40, -500] } },
  ] },
  { id: 'road', icon: '🛤️', stops: [
    { id: 'gate', hour: 9, stand: { at: [-562, 195], look: [-587, 206], up: 0.06 } },
    { id: 'tombs', hour: 9.25, stand: { at: [-706, 254], look: [-760, 277], up: 0.05 } },
    { id: 'naevoleia', hour: 9.5, stand: { at: [-744, 271], look: [-749.8, 264.3], up: 0.08 } },
    { id: 'diomedes', hour: 10, over: { at: [-811, 255], from: [-34, -34], high: 26 } },
    { id: 'terrace', hour: 15.5, over: { at: [-890, 408], from: [-70, -80], high: 42 } },
    { id: 'room', hour: 16, stand: { at: [-904.6, 395.9], look: [-901.7, 401.7], up: 0.03 } },
    { id: 'mountain', hour: 16.8, stand: { at: [372, 667], look: [303.6, 855], up: 0.05 } },
    { id: 'shore', epoch: 'compare', hour: 11, over: { at: [-330, -430], from: [330, -640], high: 480 } },
  ] },
];
