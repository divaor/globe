// The parts of the world told by Languages through time: how each is called, where the map flies to, the date it opens at and the
// dates offered under the slider. The zones of each are in scripts/data/tongues (WORLDS in build-tongues.mjs).
import { L } from '../app/i18n';

export interface PartLook { at: [number, number]; zoom: number; first: number; dates: number[] }
const LOOK: Record<string, PartLook> = {
  europe: { at: [8, 47], zoom: 4, first: 1200, dates: [-500, 100, 500, 800, 1000, 1200, 1500, 1800] },
  americas: { at: [-84, 14], zoom: 2.3, first: 1450, dates: [-500, 500, 1000, 1450, 1600, 1750, 1850, 1920] },
  africa: { at: [24, 8], zoom: 2.4, first: 1300, dates: [-500, 1, 600, 1000, 1300, 1600, 1850, 1950] },
  asia: { at: [78, 34], zoom: 2.4, first: 1000, dates: [-500, -250, 400, 1000, 1300, 1600, 1850, 1950] },
};
export const look = (id: string): PartLook => LOOK[id] ?? LOOK.europe;
export const partName = (id: string): string => (id === 'americas' ? L('The Americas', 'América') : id === 'africa' ? L('Africa and the Middle East', 'África y Medio Oriente') : id === 'asia' ? L('Asia', 'Asia') : L('Europe', 'Europa'));

/** Where the boxes of two parts overlap and the zones aren't loaded yet: the part that most of that land is in. */
const FIRST_LOOK: [string, [number, number, number, number]][] = [['africa', [-26, -41, 66, 27]], ['africa', [26, 27, 48, 42]], ['asia', [44, -12, 180, 40]], ['asia', [62, 40, 180, 82]], ['asia', [50, 36, 62, 50]]];
export const firstLook = (lon: number, lat: number): string | null => FIRST_LOOK.find(([, b]) => lon > b[0] && lon < b[2] && lat > b[1] && lat < b[3])?.[0] ?? null;
