// Cities of the past in 3D (v0.82.0): which past cities can be walked through, and the way in. The viewer (three.js
// and the city's model) is only loaded when one is opened, so the app itself stays as small as it was.
import { L } from '../app/i18n';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { City3DView } from './viewer';

export interface City3DDef {
  /** The past city's id in data/cities/ancient.json. */
  id: string;
  name: () => string;
  /** The part of the city that is modelled. */
  area: () => string;
  /** The model: data/<file>.json (the plan) and data/<file>.bin (the meshes). */
  file: string;
  /** The whole town around it, from the air (v0.83.0): data/<town>.json and .bin. */
  town?: string;
  /** Where the model's 0, 0 is (the crossing of the two main streets). */
  lat: number; lon: number;
  /** The day the Sun is worked out for: year (AD), month, day of the proleptic Gregorian calendar. */
  day: [number, number, number];
  /** That day in words. */
  dayName: () => string;
  /** The year of the reconstruction, in words ("AD 79"). */
  then: () => string;
}

export const CITIES_3D: City3DDef[] = [{
  id: 'pompeii',
  name: () => L('Pompeii', 'Pompeya'),
  area: () => L('The whole town inside its walls, and the crossroads of Via dell’Abbondanza and Via Stabiana in detail', 'Toda la ciudad dentro de sus murallas, y el cruce de la Via dell’Abbondanza y la Via Stabiana en detalle'),
  file: 'city3d/pompeii/crossroads',
  town: 'city3d/pompeii/city',
  lat: 40.7499502, lon: 14.4880982,
  // A day in mid-October AD 79 (17 October in the Romans' own calendar): a charcoal note found in 2018 suggests the
  // eruption came a week later, in the autumn, not in August.
  day: [79, 10, 15],
  dayName: () => L('a day in October, AD 79', 'un día de octubre del 79 d. C.'),
  then: () => L('AD 79', '79 d. C.'),
}];

export const city3dOf = (id: string) => CITIES_3D.find((c) => c.id === id) ?? null;

/** The 3D view as tests and the rest of the app see it. */
export class Cities3D {
  view: City3DView | null = null;
  private loading: Promise<typeof import('./viewer')> | null = null;
  constructor(private app: App, private shell: Shell) {
    shell.onBack(() => { if (!this.view) return false; this.close(); return true; }, () => !!this.view);
    // The search: "Pompeii 3D", "walk through Pompeii", "Roman town in 3D".
    shell.search.extra.push((_q, score) => CITIES_3D.flatMap((c) => {
      const words = [L('{0} in 3D', '{0} en 3D', c.name()), L('Walk through {0}', 'Recorrer {0}', c.name()), L('A Roman town in 3D', 'Una ciudad romana en 3D')];
      const s = Math.max(...words.map(score));
      if (s <= 0) return [];
      return [{ kind: 'place' as const, lon: c.lon, lat: c.lat, label: L('{0} in 3D', '{0} en 3D', c.name()), sub: c.area(), icon: '🏛️', score: s + 8, tag: `🏛️ ${L('3D (preview)', '3D (avance)')}`, pick: () => void this.open(c.id) }];
    }));
  }
  get isOpen() { return !!this.view; }
  get info() { return this.view?.info ?? null; }
  /** Opens a city's 3D view; false when there is none for it. */
  async open(id: string): Promise<boolean> {
    const def = city3dOf(id);
    if (!def) return false;
    this.close();
    this.shell.sheet.close();
    this.loading ??= import('./viewer');
    let m: typeof import('./viewer');
    try { m = await this.loading; } catch {
      this.loading = null;
      this.shell.toast(L('The 3D view could not be loaded; check the connection and try again.', 'No se pudo cargar la vista 3D; revisa la conexión y vuelve a intentarlo.'));
      return false;
    }
    if (this.view) return true;
    this.view = new m.City3DView(this.app, def, () => { this.view = null; });
    return true;
  }
  close() { this.view?.close(); this.view = null; }
}
