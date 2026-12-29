// The parts of the world told by Languages through time: how each is called, where the map flies to, the date it opens at and the
// dates offered under the slider. The zones of each are in scripts/data/tongues (WORLDS in build-tongues.mjs).
import { L } from '../app/i18n';

export interface PartLook { at: [number, number]; zoom: number; first: number; dates: number[] }
const LOOK: Record<string, PartLook> = {
  europe: { at: [8, 47], zoom: 4, first: 1200, dates: [-500, 100, 500, 800, 1000, 1200, 1500, 1800] },
  americas: { at: [-84, 14], zoom: 2.3, first: 1450, dates: [-500, 500, 1000, 1450, 1600, 1750, 1850, 1920] },
  africa: { at: [24, 8], zoom: 2.4, first: 1300, dates: [-500, 1, 600, 1000, 1300, 1600, 1850, 1950] },
  asia: { at: [78, 34], zoom: 2.4, first: 1000, dates: [-500, -250, 400, 1000, 1300, 1600, 1850, 1950] },
  fareast: { at: [113, 20], zoom: 2.4, first: 1100, dates: [-500, -200, 700, 1100, 1300, 1600, 1850, 1950] },
  pacific: { at: [160, -16], zoom: 2, first: 1300, dates: [-500, 800, 1000, 1300, 1600, 1780, 1850, 1930] },
};
export const look = (id: string): PartLook => LOOK[id] ?? LOOK.europe;
export const partName = (id: string): string => (id === 'americas' ? L('The Americas', 'América') : id === 'africa' ? L('Africa and the Middle East', 'África y Medio Oriente') : id === 'asia' ? L('North, Central and South Asia', 'Asia del Norte, Central y del Sur') : id === 'fareast' ? L('East and Southeast Asia', 'Este y Sudeste de Asia') : id === 'pacific' ? L('Australia and the Pacific', 'Australia y el Pacífico') : L('Europe', 'Europa'));

/** Where the boxes of two parts overlap and the zones aren't loaded yet: the part that most of that land is in. */
const FIRST_LOOK: [string, [number, number, number, number]][] = [['africa', [-26, -41, 66, 27]], ['africa', [26, 27, 48, 42]],
  ['americas', [-161, 18, -154, 23]], ['pacific', [-180, -56, -110, 18]], ['pacific', [112, -56, 154, -10.5]], ['pacific', [138, -10.5, 180, 22]], ['fareast', [97, -11, 138, 50]], ['fareast', [138, 30, 149, 46]], ['fareast', [79, 30, 97, 49]],
  ['asia', [44, -12, 180, 40]], ['asia', [62, 40, 180, 82]], ['asia', [50, 36, 62, 50]]];
export const firstLook = (lon: number, lat: number): string | null => FIRST_LOOK.find(([, b]) => lon > b[0] && lon < b[2] && lat > b[1] && lat < b[3])?.[0] ?? null;
