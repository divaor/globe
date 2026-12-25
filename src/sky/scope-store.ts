// The telescope companion's own things (v0.60.0), kept on this device and in backups: the reader's telescope (or
// binoculars, or eyes) and its eyepieces and finder; the skies they set place by place; night-vision red light; the
// observing list (what to look at) and the log (what was seen, when, with what, and notes); and the phone's pointing
// correction. The log's Messier and Caldwell objects count toward badges (learn/progress.ts reads progress().seen.sky, which recordSky fills).
import { L } from '../app/i18n';
import { recordSeen, type Badge } from '../learn/progress';
import type { Scope } from './scope-astro';
import { distAz } from './scope-sky';

const KEY = 'atlas-globe:telescope';
const LOG = 'atlas-globe:observing';

export interface Preset extends Scope { id: string; label: () => string }
const E = (f: number, afov = 52) => ({ f, afov });
/** Common instruments, as sold (the reader can change every number). */
export const PRESETS: Preset[] = [
  { id: 'eye', label: () => L('Just my eyes', 'Solo mis ojos'), name: '', optics: 'eye', aperture: 7, focal: 17, eyepieces: [], barlow: 1, finder: 'none', mount: 'altaz', diagonal: false },
  { id: 'bino', label: () => L('10×50 binoculars', 'Binoculares 10×50'), name: '', optics: 'binoculars', aperture: 50, focal: 0, eyepieces: [{ f: 10, afov: 65 }], barlow: 1, finder: 'none', mount: 'altaz', diagonal: false },
  { id: 'r70', label: () => L('70 mm refractor (f/10)', 'Refractor de 70 mm (f/10)'), name: '', optics: 'refractor', aperture: 70, focal: 700, eyepieces: [E(25), E(10)], barlow: 2, finder: 'reddot', mount: 'altaz', diagonal: true },
  { id: 'r80', label: () => L('80 mm short refractor (f/5)', 'Refractor corto de 80 mm (f/5)'), name: '', optics: 'refractor', aperture: 80, focal: 400, eyepieces: [E(25), E(10), E(6, 60)], barlow: 2, finder: 'reddot', mount: 'altaz', diagonal: true },
  { id: 'n114', label: () => L('114 mm reflector (f/8)', 'Reflector de 114 mm (f/8)'), name: '', optics: 'newton', aperture: 114, focal: 900, eyepieces: [E(25), E(10)], barlow: 2, finder: 'reddot', mount: 'eq', diagonal: false },
  { id: 'n130', label: () => L('130 mm reflector (f/5)', 'Reflector de 130 mm (f/5)'), name: '', optics: 'newton', aperture: 130, focal: 650, eyepieces: [E(25), E(10), E(6, 60)], barlow: 2, finder: 'reddot', mount: 'eq', diagonal: false },
  { id: 'd150', label: () => L('150 mm Dobsonian (f/8)', 'Dobson de 150 mm (f/8)'), name: '', optics: 'newton', aperture: 150, focal: 1200, eyepieces: [E(25), E(10)], barlow: 2, finder: 'finder6x30', mount: 'altaz', diagonal: false },
  { id: 'd200', label: () => L('200 mm Dobsonian (f/6)', 'Dobson de 200 mm (f/6)'), name: '', optics: 'newton', aperture: 200, focal: 1200, eyepieces: [E(30, 50), E(25), E(10), E(6, 60)], barlow: 2, finder: 'finder8x50', mount: 'altaz', diagonal: false },
  { id: 'd250', label: () => L('250 mm Dobsonian (f/5)', 'Dobson de 250 mm (f/5)'), name: '', optics: 'newton', aperture: 254, focal: 1270, eyepieces: [E(30, 50), E(25), E(10), E(6, 60)], barlow: 2, finder: 'finder8x50', mount: 'altaz', diagonal: false },
  { id: 'sct8', label: () => L('8-inch Schmidt-Cassegrain (f/10)', 'Schmidt-Cassegrain de 8 pulgadas (f/10)'), name: '', optics: 'sct', aperture: 203, focal: 2032, eyepieces: [E(40, 43), E(25), E(12, 60)], barlow: 1, finder: 'reddot', mount: 'goto', diagonal: true },
];

export interface TelescopeState {
  /** The reader's instrument (a copy of a preset, changed as they like); null: not set yet (a 150 mm is assumed). */
  scope: Scope | null; preset: string | null;
  /** Red light for the eyes at night. */
  red: boolean;
  /** How the finder chart is turned: as the eye sees the sky, as in the finder, as in the eyepiece. */
  chart: 'eye' | 'finder' | 'eyepiece';
  /** The cloud forecast may be fetched (the reader allowed it once). */
  forecast: boolean;
  /** The phone's compass and tilt, corrected on a known object (degrees to add). */
  aim: { az: number; alt: number };
  /** The skies the reader set, place by place (home, a dark site…); elsewhere the sky is estimated. */
  skies: SkySpot[];
}
/** A sky the reader set for a place: picked from the four kinds, counted with the stars, or read with a sky meter. */
export interface SkySpot { lon: number; lat: number; label: string; sqm: number; how: 'kind' | 'stars' | 'meter'; at: string }
const DEFAULT: TelescopeState = { scope: null, preset: null, red: false, chart: 'eye', forecast: false, aim: { az: 0, alt: 0 }, skies: [] };

let state: TelescopeState | null = null;
export function telescope(): TelescopeState {
  if (state) return state;
  try { state = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { state = { ...DEFAULT }; }
  return state!;
}
export function saveTelescope(change: Partial<TelescopeState>) {
  state = { ...telescope(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: kept for this visit */ }
  for (const f of listeners) f();
}
const listeners: (() => void)[] = [];
export const onTelescope = (f: () => void) => listeners.push(f);

/** The instrument in use: the reader's, else a 150 mm Dobsonian (a common first telescope). */
export function myScope(): Scope {
  const s = telescope().scope;
  if (s) return s;
  const { id: _i, label: _l, ...d } = PRESETS.find((p) => p.id === 'd150')!;
  return d;
}
/** How near (km) a place must be to a sky the reader set to use it. */
const SPOT_KM = 15;
/** The sky the reader set nearest a place, if one is close enough. */
export function skySpot(lon: number, lat: number): SkySpot | null {
  let best: SkySpot | null = null, bd = SPOT_KM;
  for (const s of telescope().skies ?? []) { const d = distAz(lon, lat, s.lon, s.lat).km; if (d <= bd) { best = s; bd = d; } }
  return best;
}
/** Keeps a sky for a place (instead of any set nearby), the twelve most recent. */
export function saveSkySpot(s: SkySpot) {
  const rest = (telescope().skies ?? []).filter((x) => distAz(s.lon, s.lat, x.lon, x.lat).km > SPOT_KM);
  saveTelescope({ skies: [s, ...rest].slice(0, 12) });
}
export function forgetSkySpot(lon: number, lat: number) {
  saveTelescope({ skies: (telescope().skies ?? []).filter((x) => distAz(lon, lat, x.lon, x.lat).km > SPOT_KM) });
}
export const presetScope = (id: string): Scope => { const { id: _i, label: _l, ...d } = PRESETS.find((p) => p.id === id)!; return JSON.parse(JSON.stringify(d)); };

// ---- red light -------------------------------------------------------------------------------------------------------

/** Turns the whole screen red and dim (the eyes keep their dark adaptation): a grey layer, then a red one that keeps
 *  only the red of what is under it. */
export function applyRed(on = telescope().red) {
  document.documentElement.classList.toggle('red-light', on);
  // Two layers side by side on the page (one inside the other would blend with nothing): grey, then red multiplied.
  for (const id of ['red-light-grey', 'red-light']) {
    let el = document.getElementById(id);
    if (on && !el) {
      el = document.createElement('div');
      el.id = id;
      el.setAttribute('aria-hidden', 'true');
      document.body.append(el);
    }
    if (el) el.hidden = !on;
  }
}
export function setRed(on: boolean) { saveTelescope({ red: on }); applyRed(on); }

// ---- the observing list and the log -----------------------------------------------------------------------------------

export interface LogEntry {
  /** When (ISO), where (rounded place), with what, how it looked (1–3), and notes. */
  at: string; place?: string; lon?: number; lat?: number; scope?: string; rating?: number; notes?: string;
}
export interface Observing { list: string[]; log: Record<string, LogEntry[]> }
let obs: Observing | null = null;
export function observing(): Observing {
  if (obs) return obs;
  try { obs = { list: [], log: {}, ...JSON.parse(localStorage.getItem(LOG) || '{}') }; } catch { obs = { list: [], log: {} }; }
  return obs!;
}
function saveObs() { try { localStorage.setItem(LOG, JSON.stringify(observing())); } catch { /* private mode */ } for (const f of listeners) f(); }

export const onList = (id: string) => observing().list.includes(id);
export function toggleList(id: string): boolean {
  const o = observing();
  const i = o.list.indexOf(id);
  if (i >= 0) o.list.splice(i, 1); else o.list.push(id);
  saveObs();
  return i < 0;
}
export const seenCount = (id: string) => observing().log[id]?.length ?? 0;
/** Logs a sighting; returns the badges it earned. Messier and Caldwell objects count toward their badges. */
export function logSeen(id: string, e: LogEntry, catalogue: { m?: number; c?: number; t?: string }): Badge[] {
  const o = observing();
  (o.log[id] ??= []).push(e);
  const i = o.list.indexOf(id);
  if (i >= 0) o.list.splice(i, 1);
  saveObs();
  // The progress keeps what counts for badges: the object ("o:M31"), its Messier and Caldwell numbers ("m:31", "c:14")
  // and its kind ("t:galaxy:M31").
  let got: Badge[] = [];
  for (const k of [`o:${id}`, catalogue.m ? `m:${catalogue.m}` : null, catalogue.c ? `c:${catalogue.c}` : null, catalogue.t ? `t:${catalogue.t}:${id}` : null]) {
    if (k) got = [...got, ...recordSeen('sky', k)];
  }
  return got;
}
export function removeLog(id: string, k: number) {
  const o = observing();
  o.log[id]?.splice(k, 1);
  if (o.log[id] && !o.log[id].length) delete o.log[id];
  saveObs();
}
