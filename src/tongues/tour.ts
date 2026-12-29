// Languages through time in a guided tour (v0.110.0): at a stop, the map of the languages at a date, or a word's journey as
// far as one of its stops. The panel stays closed: the tour's card tells the story.
import type { App } from '../app/app';
import { LAYER } from './layer';
import { loadTongues, loadTrips, tripOf } from './data';
import { setShow } from './trip-map';

/** The date; and a word's journey (trips/*.json) followed to the last stop of that date. */
export interface TonguesStop { year: number | null; view?: 'home' | 'court' | 'written'; word?: string }

let on = false;
export async function showTongues(app: App, s: TonguesStop) {
  on = true;
  await Promise.all([loadTongues(true), s.word ? loadTrips() : null]);
  if (!on) return;
  if (!app.isActive(LAYER)) await app.setStack(['political', LAYER]);
  app.setOption(LAYER, 'view', s.view ?? 'home');
  app.setOption(LAYER, 'pick', '');
  const trip = s.word ? tripOf(s.word) : null;
  if (trip) { const y = s.year ?? Infinity; let step = 0; trip.stops.forEach((x, i) => { if (x.y <= y) step = i; }); setShow({ trip, step }); } else setShow(null);
  app.setWhen(s.year);
}
/** Back to today, without a word on the map: at a stop that isn't one of these, or at the tour's end. */
export function leaveTongues(app: App) {
  if (!on) return;
  on = false;
  setShow(null);
  app.setWhen(null);
}
