// Your sky (v0.60.0): the sky the reader observes under, place by place, and what it means tonight. How dark it is
// here (estimated from the towns around, or set by the reader: picked, counted with the stars, or a sky meter's
// reading); the towns' glow and which way it lies; the Moon and twilight through the night; how much more a moonless
// night or a dark site would show; darker skies nearby; and how to set up for the sky there is. The sums are in
// scope-sky.ts; the deep-sky list and the Find it guide take each object's sky from here (seenFor).
import { Eye, Gauge, RotateCcw, MapPin, Map as MapIcon } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, fmtNumber, nm, appLocale } from '../app/i18n';
import type { App } from '../app/app';
import { dot, type V3 } from './astro';
import * as A from './tonight-astro';
import type { SkyDark, Reach } from './scope-astro';
import {
  townGlow, measuredGlow, skyAt, seenAt, bestSeen, frameOf, moonLight, kindOf, bortleOf, sqmFromCount, toSqm, distAz,
  SQM_OF, NATURAL, type Glow, type Town, type SkyMoment, type Seen,
} from './scope-sky';
import { telescope, skySpot, saveSkySpot, forgetSkySpot, myScope, setRed, type SkySpot } from './scope-store';
import { loadScope, loadFaint, type Deep } from './scope-data';
import { loadSky, tr } from './data';
import { drawCount, drawSkyNight } from './scope-draw';
import { loadGrid, type GridSample } from '../layers/rasterdata';
import { type Ctx, IN_DIR, darkWindow, upTonight, reachOf, scopeName, upAt } from './scope-views';

const RAD = Math.PI / 180;

export type SkyHow = 'estimate' | 'kind' | 'stars' | 'meter';
/** The sky at the place tonight, as the companion uses it. */
export interface MySky {
  /** The towns' glow by the estimate, and as used (scaled to the reader's own reading where they set one). */
  est: Glow; glow: Glow;
  /** Overhead on a moonless night: the sky meter reading, the eye's faintest star, its kind and Bortle class. */
  sqm: number; nelm: number; kind: SkyDark; bortle: number;
  how: SkyHow; spot: SkySpot | null;
  /** The towns weren't loaded yet: a guess for now. */
  pending: boolean;
  /** The night's moments (every 10 minutes), and the best sky behind each object, once worked out. */
  night: SkyMoment[]; seen: Map<string, Seen | null>;
}

export const KIND_NAME: Record<SkyDark, () => string> = {
  city: () => L('City sky', 'Cielo de ciudad'), suburb: () => L('Suburban sky', 'Cielo de las afueras'),
  rural: () => L('Countryside sky', 'Cielo de campo'), dark: () => L('Truly dark sky', 'Cielo muy oscuro'),
};
/** "under a suburban sky" */
export const skyWord = (s: SkyDark) => (s === 'city' ? L('city', 'de ciudad') : s === 'suburb' ? L('suburban', 'de las afueras') : s === 'rural' ? L('countryside', 'de campo') : L('truly dark', 'muy oscuro'));
const KIND_SAYS: Record<SkyDark, () => string> = {
  city: () => L('Only bright stars; no Milky Way', 'Solo estrellas brillantes; sin Vía Láctea'),
  suburb: () => L('Some stars; the Milky Way hidden', 'Algunas estrellas; la Vía Láctea oculta'),
  rural: () => L('The Milky Way shows', 'Se ve la Vía Láctea'),
  dark: () => L('The Milky Way casts detail', 'La Vía Láctea muestra detalles'),
};
const KINDS: SkyDark[] = ['city', 'suburb', 'rural', 'dark'];

// ---- the towns and the night ---------------------------------------------------------------------------------------

/** Light per person by the country's income group (World Bank, in Natural Earth): richer countries light more. */
const LIGHT: Record<string, number> = { 1: 1, 2: 1, 3: 0.7, 4: 0.45, 5: 0.25 };
let towns: Town[] = [];
function townsOf(app: App): Town[] {
  if (towns.length || !app.data.cities.length) return towns;
  towns = app.data.cities.filter((c) => c.pop > 0).map((c) => ({
    lon: c.lon, lat: c.lat, name: c.name, es: c.es, pop: c.pop, light: LIGHT[(app.data.meta[c.country]?.inc ?? '')[0]] ?? 0.7,
  }));
  return towns;
}

// ---- the light pollution map (v0.61.0) ------------------------------------------------------------------------------
// The same estimate as the globe's "Light pollution" filter (the towns' glow from 200,000 GeoNames places, fitted to
// reference skies): Your sky reads it at the place, the towns of the globe's own list giving the glow's direction.
let lp: GridSample | null = null;
let lpAsked = false;
const lpWaiting = new Set<() => void>();
/** Calls back once the map has come (Tonight's sky draws again). */
export function onSkyMap(f: () => void) { lpWaiting.add(f); }
function askMap() {
  if (lpAsked) return;
  lpAsked = true;
  void loadGrid('lightpollution.png').then((g) => { lp = g; for (const f of lpWaiting) f(); lpWaiting.clear(); }).catch(() => { lpAsked = false; });
}
const lpDecode = (v: number) => (v ? 21.95 + ((v - 1) / 254) * (15.0 - 21.95) : NATURAL);
/** The map's sky overhead at a place (mag/arcsec²), between its four nearest points; null until the map has come. */
export function mapSqm(lon: number, lat: number): number | null {
  if (!lp) { askMap(); return null; }
  const x = ((lon + 180) / 360) * lp.w - 0.5, y = ((90 - lat) / 180) * lp.h - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  let b = 0;
  for (const [dy, wy] of [[0, 1 - fy], [1, fy]]) for (const [dx, wx] of [[0, 1 - fx], [1, fx]]) {
    const yy = Math.max(0, Math.min(lp.h - 1, y0 + dy)), xx = (((x0 + dx) % lp.w) + lp.w) % lp.w;
    b += 10 ** (-0.4 * (lpDecode(lp.data[yy * lp.w + xx]) - NATURAL)) * wx * wy;
  }
  return Math.min(NATURAL, toSqm(b));
}

let nightCache: { key: string; night: SkyMoment[] } | null = null;
/** The night's moments: the horizon, the Sun's height, where the Moon is and how much light it gives. */
function nightOf(n: Ctx['night'], p: { lon: number; lat: number }): SkyMoment[] {
  const key = `${p.lon},${p.lat},${n.w[0]}`;
  if (nightCache?.key === key) return nightCache.night;
  const night = n.s.t.map((jd, k) => momentAt(jd, p, n.s.sun[k]));
  nightCache = { key, night };
  return night;
}
/** One moment's sky (the Sun's height given, or worked out). */
export function momentAt(jd: number, p: { lon: number; lat: number }, sun?: number): SkyMoment {
  const m = A.moonAt(jd, p.lon, p.lat);
  const alpha = Math.acos(Math.max(-1, Math.min(1, 2 * m.lit - 1))) / RAD;
  return { jd, ...frameOf(A.zenithJ2000(jd, p.lon, p.lat)), sun: sun ?? A.altAzAt(A.sunDir(jd).dir, jd, p.lon, p.lat)[0], moonAlt: m.alt, moonDir: m.dir, moonLight: moonLight(m.alt, alpha) };
}

let skyCache: { key: string; sky: MySky } | null = null;
/** The reader's sky at a place tonight. */
export function mySky(app: App, p: { lon: number; lat: number }, n: Ctx['night']): MySky {
  const t = townsOf(app), spot = skySpot(p.lon, p.lat), map = mapSqm(p.lon, p.lat);
  const key = `${p.lon},${p.lat},${n.w[0]}|${t.length}|${map ?? ''}|${spot ? `${spot.sqm}@${spot.at}` : ''}`;
  if (skyCache?.key === key) return skyCache.sky;
  const pending = !t.length && map == null;
  // The towns of the globe's list give the glow's directions; the light pollution map, how much of it there is.
  const towns: Glow = t.length ? townGlow(t, p.lon, p.lat) : { art: Math.max(0, 10 ** (-0.4 * (SQM_OF.suburb - NATURAL)) - 1), domes: [], inside: null };
  const est = map != null ? measuredGlow(towns, map) : towns;
  const glow = spot ? measuredGlow(towns, spot.sqm) : est;
  const sqm = spot ? spot.sqm : Math.min(NATURAL, toSqm(1 + est.art));
  const zen = skyAt(glow, 90, 0, null, -90);
  const sky: MySky = { est, glow, sqm, nelm: zen.nelm, kind: kindOf(sqm), bortle: bortleOf(sqm), how: spot ? spot.how : 'estimate', spot, pending, night: nightOf(n, p), seen: new Map() };
  skyCache = { key, sky };
  return sky;
}

/** For the sky view's "My sky": the faintest star overhead, how bright the sky is (times the natural sky) and the
 *  Moon's share, at a place and moment (the towns as estimated, or as the reader set them there). */
export function skyLightAt(app: App, jd: number, p: { lon: number; lat: number }): { nelm: number; bright: number; moon: number } | null {
  const t = townsOf(app);
  if (!t.length) return null;
  const spot = skySpot(p.lon, p.lat), towns = townGlow(t, p.lon, p.lat), map = mapSqm(p.lon, p.lat);
  const glow = spot ? measuredGlow(towns, spot.sqm) : map != null ? measuredGlow(towns, map) : towns;
  const m = momentAt(jd, p);
  const z = skyAt(glow, 90, 0, m.moonLight > 0 ? { light: m.moonLight, sep: 90 - m.moonAlt } : null, m.sun);
  const b = z.parts.natural + z.parts.towns + z.parts.moon + z.parts.twilight;
  return { nelm: z.nelm, bright: b, moon: z.parts.moon };
}

const nearest = (night: SkyMoment[], jd: number) => night[Math.max(0, Math.min(night.length - 1, Math.round(((jd - night[0].jd) / (night[night.length - 1].jd - night[0].jd)) * (night.length - 1))))];

/**
 * The sky behind an object: at its best moment in a window tonight (the darkest sky behind it, the Moon, the towns'
 * glow and its height all counted), or at the moment shown when no window is given.
 */
export function seenFor(ctx: Ctx, o: { id: string; v: V3 }, w: { from: number; to: number } | null): Seen {
  const sky = ctx.sky;
  if (!w || w.to - w.from < 10 / 1440) return seenAt(Math.abs(nearest(sky.night, ctx.jd).jd - ctx.jd) < 6 / 1440 ? nearest(sky.night, ctx.jd) : momentAt(ctx.jd, ctx.place), o.v, sky.glow);
  const key = `${o.id}|${w.from.toFixed(5)}|${w.to.toFixed(5)}`;
  let s = sky.seen.get(key);
  if (s === undefined) { s = bestSeen(sky.night, o.v, sky.glow, w.from, w.to, 8); sky.seen.set(key, s); }
  return s ?? seenAt(nearest(sky.night, (w.from + w.to) / 2), o.v, sky.glow);
}
/** The same, with the Moon out of the sky (what a moonless night would give), or under a dark sky too. */
export function seenWithout(ctx: Ctx, o: { v: V3 }, w: { from: number; to: number }, darkSite = false): Seen | null {
  const night = ctx.sky.night.map((m) => ({ ...m, moonLight: 0 }));
  return bestSeen(night, o.v, darkSite ? { art: 0, domes: [], inside: null } : ctx.sky.glow, w.from, w.to, 8);
}
/** How many magnitudes the Moon takes off a sky (0 when it's down). */
export const moonCost = (s: Seen) => 2.5 * Math.log10(1 + s.moon);

// ---- words -----------------------------------------------------------------------------------------------------------

const when = (iso: string) => new Date(iso).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
/** Where the sky's number comes from. */
export function sourceWords(s: MySky): string {
  if (s.pending) return L('Estimating from the towns around…', 'Estimando a partir de los pueblos y ciudades cercanos…');
  if (s.spot) return s.how === 'stars' ? L('Counted by you with the stars on {0}.', 'Lo mediste tú con las estrellas el {0}.', when(s.spot.at))
    : s.how === 'meter' ? L('Your sky meter’s reading on {0}.', 'La lectura de tu medidor de cielo el {0}.', when(s.spot.at))
      : L('Set by you on {0}.', 'Lo configuraste el {0}.', when(s.spot.at));
  const d = s.est.domes[0];
  if (s.est.inside) return L('Estimated from the towns around: you are inside the lights of {0}.', 'Estimado a partir de los pueblos y ciudades cercanos: estás dentro de las luces de {0}.', nm(s.est.inside.name, s.est.inside.es));
  if (d && d.b > 0.1) return L('Estimated from the towns around; the brightest glow is {0}, {1} km to the {2}.', 'Estimado a partir de los pueblos y ciudades cercanos; el mayor resplandor es {0}, a {1} km hacia {2}.', nm(d.name, d.es), fmtNumber(Math.round(d.km)), IN_DIR[A.compass8(d.az)]());
  if (s.est.art > 0.25) return L('Estimated from the light of the towns around.', 'Estimado a partir de la luz de los pueblos y ciudades cercanos.');
  return L('Estimated from the towns around: none big enough to light your sky.', 'Estimado a partir de los pueblos y ciudades cercanos: ninguno lo bastante grande para iluminar tu cielo.');
}
/** "Suburban sky · Bortle 6 · 19.6 mag/arcsec² · stars to 5.2 overhead" */
function headLine(s: MySky): HTMLElement {
  return h('p', { class: 'scope-skyhead', 'data-sky-kind': s.kind },
    h('strong', null, KIND_NAME[s.kind]()), ' · ',
    L('Bortle {0}', 'Bortle {0}', s.bortle), ' · ',
    L('{0} mag/arcsec²', '{0} mag/arcseg²', fmtNumber(s.sqm, 1)), ' · ',
    L('stars to magnitude {0} overhead', 'estrellas hasta magnitud {0} sobre tu cabeza', fmtNumber(s.nelm, 1)));
}

/** The faintest star overhead at each moment of the night. */
function zenithNight(s: MySky): number[] {
  return s.night.map((m) => skyAt(s.glow, 90, 0, m.moonLight > 0 ? { light: m.moonLight, sep: 90 - m.moonAlt } : null, m.sun).nelm);
}
/** The night's chart and its lines: now, the darkest hours, the Moon. */
function nightBox(ctx: Ctx): HTMLElement {
  const s = ctx.sky, n = ctx.night;
  const z = zenithNight(s);
  const canvas = h('canvas', { class: 'scope-skynight', role: 'img', 'aria-label': L('The faintest star overhead through the night', 'La estrella más débil sobre tu cabeza durante la noche'), 'data-sky': 'night' }) as HTMLCanvasElement;
  const lines: string[] = [];
  const k = s.night.indexOf(nearest(s.night, ctx.jd));
  const m = s.night[k];
  if (m.sun < -6) {
    const moonUp = m.moonLight > 0;
    const zz = skyAt(s.glow, 90, 0, moonUp ? { light: m.moonLight, sep: 90 - m.moonAlt } : null, m.sun);
    const times = (zz.parts.natural + zz.parts.towns + zz.parts.moon + zz.parts.twilight) / (zz.parts.natural + zz.parts.towns);
    lines.push(L('At {0}: stars to magnitude {1} overhead.', 'A las {0}: estrellas hasta magnitud {1} sobre tu cabeza.', ctx.time(ctx.jd), fmtNumber(zz.nelm, 1))
      + (moonUp && times > 1.15 ? ` ${L('The Moon makes the sky {0} times brighter.', 'La Luna hace el cielo {0} veces más brillante.', fmtNumber(times, times < 10 ? 1 : 0))}` : ''));
  }
  // The darkest stretch: within a tenth of a magnitude of the night's best.
  const dark = darkWindow(n);
  let best = -1;
  for (let i = 0; i < z.length; i++) if (s.night[i].sun < -12 && (best < 0 || z[i] > z[best])) best = i;
  if (best >= 0) {
    let a = best, b = best;
    while (a > 0 && s.night[a - 1].sun < -12 && z[a - 1] >= z[best] - 0.15) a--;
    while (b < z.length - 1 && s.night[b + 1].sun < -12 && z[b + 1] >= z[best] - 0.15) b++;
    lines.push(L('Darkest from {0} to {1}: stars to magnitude {2} overhead.', 'Lo más oscuro de {0} a {1}: estrellas hasta magnitud {2} sobre tu cabeza.', ctx.time(s.night[a].jd), ctx.time(s.night[b].jd), fmtNumber(z[best], 1)));
    // A bright Moon up through all the dark hours: when the dark comes back.
    const lit = A.moonAt(s.night[best].jd, ctx.place.lon, ctx.place.lat).lit;
    if (dark && s.night[best].moonLight > 0 && lit > 0.5) {
      const nm0 = A.nextPhases(ctx.jd, 4).find((x) => x.k === 0);
      if (nm0) lines.push(L('A bright Moon is up all through the dark hours: keep faint galaxies for the nights around the new moon ({0}).', 'Una Luna brillante está arriba durante todas las horas oscuras: deja las galaxias tenues para las noches cercanas a la luna nueva ({0}).', ctx.day(nm0.jd)));
    }
  } else lines.push(L('It doesn’t get dark enough tonight for the sky’s darkness to count.', 'Esta noche no oscurece lo suficiente para que cuente la oscuridad del cielo.'));
  requestAnimationFrame(() => {
    const kinds: [number, string][] = [[skyAt({ art: fromKind('city'), domes: [], inside: null }, 90, 0, null, -90).nelm, L('city sky', 'cielo de ciudad')], [skyAt({ art: fromKind('rural'), domes: [], inside: null }, 90, 0, null, -90).nelm, L('countryside sky', 'cielo de campo')]];
    drawSkyNight(canvas, Math.min(420, canvas.parentElement?.clientWidth || 320), 110, n.s.t, z, n.s.sun, s.night.map((x) => x.moonLight > 0), ctx.jd, (j) => ctx.time(j), kinds, telescope().red);
  });
  return h('div', { class: 'scope-skybox' },
    h('div', { class: 'tn-sub' }, L('The faintest star overhead through the night', 'La estrella más débil sobre tu cabeza durante la noche')),
    canvas, h('div', { class: 'tn-legend muted small' }, h('span', null, h('i', { class: 'k moon' }), L('Moon up', 'Luna arriba')), h('span', null, h('i', { class: 'k tw' }), L('Twilight', 'Crepúsculo'))),
    ...lines.map((x) => h('p', { class: 'small' }, x)));
}
const fromKind = (k: SkyDark) => Math.max(0, 10 ** (-0.4 * (SQM_OF[k] - NATURAL)) - 1);

// ---- in Tonight's sky ------------------------------------------------------------------------------------------------

/** Tonight's sky's section: the sky here, its night, and a way to the page. */
export function skyBox(ctx: Ctx): HTMLElement {
  const s = ctx.sky;
  const more = h('button', { type: 'button', class: 'pill', 'data-tonight': 'your-sky' }, icon(Eye, 16), L('Measure your sky and set up for it', 'Mide tu cielo y prepárate para él'));
  more.addEventListener('click', () => ctx.go({ k: 'sky' }));
  return h('div', { class: 'scope-yoursky', 'data-scope': 'sky-box' }, headLine(s), h('p', { class: 'muted small' }, sourceWords(s)), nightBox(ctx), h('div', { class: 'chip-row' }, more, mapButton(ctx)));
}

// ---- the page ---------------------------------------------------------------------------------------------------------

export function skyPage(ctx: Ctx, info: { skyTest: number; darker: number }): HTMLElement {
  const s = ctx.sky, p = ctx.place;
  const box = h('div', { class: 'scope-skypage', 'data-scope': 'sky' });
  box.append(headLine(s), h('p', { class: 'muted small', 'data-sky': 'source' }, sourceWords(s)));
  const glows = s.est.domes.filter((d) => d.b >= 0.1).slice(0, 3);
  if (glows.length && !s.pending) box.append(h('ul', { class: 'scope-glows small' }, ...glows.map((d) => h('li', null,
    L('The glow of {0}: low in the {1}, {2} km away', 'El resplandor de {0}: bajo, hacia {1}, a {2} km', nm(d.name, d.es), IN_DIR[A.compass8(d.az)](), fmtNumber(Math.round(d.km)))))));

  // ---- set it
  box.append(h('h3', { class: 'sec-title' }, L('Set your sky here', 'Configura tu cielo aquí')));
  box.append(h('p', { class: 'muted small' }, L('The estimate can’t see small towns, nearby lamps or haze. If you know better, set it: it is kept for this place.', 'La estimación no ve pueblos pequeños, faroles cercanos ni bruma. Si lo sabes mejor, configúralo: se guarda para este lugar.')));
  const kinds = h('div', { class: 'scope-kinds' });
  for (const k of KINDS) {
    const on = s.how === 'kind' && s.kind === k;
    const b = h('button', { type: 'button', class: `mode-card scope-kind${on ? ' on' : ''}`, 'data-sky-set': k, 'aria-pressed': String(on) },
      h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, KIND_NAME[k]()), h('span', { class: 'mode-desc' }, KIND_SAYS[k]())));
    b.addEventListener('click', () => { keep(ctx, SQM_OF[k], 'kind'); });
    kinds.append(b);
  }
  box.append(kinds);
  const test = h('div', { class: 'scope-count', hidden: true, 'data-sky': 'count' });
  const testBtn = h('button', { type: 'button', class: 'pill', 'data-sky': 'count-open' }, icon(Eye, 16), L('Measure it with your eyes', 'Mídelo con tus ojos'));
  testBtn.addEventListener('click', () => { test.hidden = !test.hidden; if (!test.hidden) void starCount(ctx, test, info); });
  const meter = h('input', { type: 'number', inputmode: 'decimal', min: '15', max: '22.5', step: '0.01', class: 'scope-num', placeholder: '19.80', 'aria-label': L('Sky meter reading', 'Lectura del medidor de cielo'), 'data-sky': 'meter', value: s.how === 'meter' ? String(s.sqm) : '' }) as HTMLInputElement;
  const meterSave = h('button', { type: 'button', class: 'pill', 'data-sky': 'meter-save' }, icon(Gauge, 16), L('Use this reading', 'Usar esta lectura'));
  meterSave.addEventListener('click', () => { const v = Number(meter.value); if (v >= 15 && v <= 22.5) keep(ctx, v, 'meter'); else ctx.toast(L('A sky meter reads between 15 and 22.5.', 'Un medidor de cielo marca entre 15 y 22.5.'), 2400); });
  const row = h('div', { class: 'chip-row' }, testBtn);
  if (s.spot) {
    const back = h('button', { type: 'button', class: 'pill', 'data-sky': 'estimate' }, icon(RotateCcw, 16), L('Back to the estimate', 'Volver a la estimación'));
    back.addEventListener('click', () => { forgetSkySpot(p.lon, p.lat); ctx.go({ k: 'sky' }); });
    row.append(back);
  }
  box.append(row, test, h('label', { class: 'scope-field scope-meter' }, h('span', null, L('Sky meter reading (mag/arcsec²)', 'Lectura del medidor de cielo (mag/arcseg²)')), h('span', { class: 'scope-unit' }, meter, meterSave)));

  // ---- tonight
  box.append(h('h3', { class: 'sec-title' }, L('Your sky tonight', 'Tu cielo esta noche')), nightBox(ctx));

  // ---- what it lets you see
  const reachBox = h('div', { class: 'scope-reachcount', 'data-sky': 'reach' }, h('div', { class: 'muted small' }, L('Counting…', 'Contando…')));
  box.append(h('h3', { class: 'sec-title' }, L('What your sky lets you see', 'Lo que tu cielo te deja ver')), reachBox);
  void reachCounts(ctx, reachBox);

  // ---- darker skies nearby
  box.append(h('h3', { class: 'sec-title' }, L('Darker skies nearby', 'Cielos más oscuros cerca')), darker(ctx, info), mapButton(ctx));

  // ---- set up
  box.append(h('h3', { class: 'sec-title' }, L('Set up for this sky', 'Prepárate para este cielo')), tips(ctx));
  return box;
}

function keep(ctx: Ctx, sqm: number, how: SkySpot['how']) {
  const p = ctx.place;
  saveSkySpot({ lon: p.lon, lat: p.lat, label: p.label, sqm: Math.round(sqm * 100) / 100, how, at: new Date().toISOString() });
  ctx.toast(L('Kept for {0}: {1}', 'Guardado para {0}: {1}', p.label, KIND_NAME[kindOf(sqm)]()), 2200);
  ctx.go({ k: 'sky' });
}

/** The count: a patch of sky high up now, drawn down to eight limits; the reader picks the one that looks like theirs. */
async function starCount(ctx: Ctx, box: HTMLElement, info: { skyTest: number }) {
  clear(box);
  box.append(h('div', { class: 'muted small' }, L('Loading…', 'Cargando…')));
  const [d, faint] = await Promise.all([loadSky(), loadFaint().catch(() => [])]);
  clear(box);
  const p = ctx.place, now = Date.now() / 86400000 + 2440587.5;
  const m = momentAt(now, p);
  if (m.sun > -12) {
    const at = ctx.night.times.nauticalDusk;
    box.append(h('p', { class: 'small' }, at && at > now ? L('Count when it is dark: from about {0}, when the Sun is 12° below the horizon.', 'Cuenta cuando esté oscuro: desde alrededor de las {0}, cuando el Sol esté 12° bajo el horizonte.', ctx.time(at))
      : L('Count when it is dark, with the Sun 12° or more below the horizon.', 'Cuenta cuando esté oscuro, con el Sol 12° o más bajo el horizonte.')));
    return;
  }
  // The well-known patterns; the highest one now.
  const PICK = ['Ori', 'Leo', 'Cyg', 'Peg', 'Cas', 'UMa', 'UMi', 'Boo', 'Sco', 'Sgr', 'Cru', 'Aur', 'Gem', 'Per', 'Lyr', 'Aql', 'Cen', 'Her', 'Tau', 'CMa', 'Crv', 'Cep'];
  let best: { name: string; c: V3; alt: number; span: number } | null = null;
  for (const id of PICK) {
    const k = d.cons.find((x) => x.id === id);
    if (!k?.lv?.length) continue;
    const pts = k.lv.flat();
    const sum = pts.reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]] as V3, [0, 0, 0] as V3);
    const l = Math.hypot(...sum), c: V3 = [sum[0] / l, sum[1] / l, sum[2] / l];
    const alt = Math.asin(dot(c, m.z)) / RAD;
    const span = Math.max(...pts.map((v) => Math.acos(Math.max(-1, Math.min(1, dot(v, c)))) / RAD));
    if (span > 30) continue;
    if (!best || alt > best.alt) best = { name: tr(k.name), c, alt, span };
  }
  if (!best || best.alt < 25) { box.append(h('p', { class: 'small' }, L('No familiar pattern is high enough right now; try again later in the night.', 'Ahora no hay ninguna figura conocida lo bastante alta; vuelve a intentarlo más tarde en la noche.'))); return; }
  const fov = Math.max(24, Math.min(44, best.span * 2.4));
  const c = best.c;
  const az = ((Math.atan2(dot(c, m.e), dot(c, m.n)) / RAD) + 360) % 360;
  const near = (v: V3) => dot(v, c) > Math.cos((fov * 0.75) * RAD);
  const stars = [...d.stars.filter((x) => near(x.v)).map((x) => ({ v: x.v, mag: x.mag })), ...faint.filter((x) => x.mag <= 6.6 && near(x.v)).map((x) => ({ v: x.v, mag: x.mag }))];
  const name = best.name;
  box.append(h('p', { class: 'small' }, L('Away from lights, give your eyes 15 minutes to adapt. Find {0}, {1}. Tap the chart that shows as many stars as you can see (the faintest from the corner of your eye).', 'Lejos de las luces, dale a tus ojos 15 minutos para adaptarse. Busca {0}, {1}. Toca la carta que muestra tantas estrellas como puedes ver (las más débiles, con el rabillo del ojo).', name, upAt(best.alt, az))));
  const grid = h('div', { class: 'scope-countgrid' });
  const LIMITS = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5];
  const sep = Math.acos(Math.max(-1, Math.min(1, dot(c, m.moonDir)))) / RAD;
  for (const lim of LIMITS) {
    const cv = h('canvas', { class: 'scope-countchart' }) as HTMLCanvasElement;
    const b = h('button', { type: 'button', class: 'scope-countpick', 'data-count': String(lim), 'aria-label': L('Stars to magnitude {0}', 'Estrellas hasta magnitud {0}', fmtNumber(lim, 1)) }, cv);
    b.addEventListener('click', () => {
      const sqm = sqmFromCount(lim, best!.alt, az, ctx.sky.est, m.moonLight > 0 ? { light: m.moonLight, sep } : null, m.sun);
      keep(ctx, sqm, 'stars');
    });
    grid.append(b);
    requestAnimationFrame(() => drawCount(cv, Math.max(120, Math.min(170, ((box.clientWidth || 340) - 16) / 2)), c, m.z, fov, stars, lim, lim === 6.5 ? L('{0} or fainter', '{0} o más débiles', fmtNumber(lim, 1)) : fmtNumber(lim, 1), telescope().red));
  }
  box.append(grid);
  if (m.moonLight > 0) box.append(h('p', { class: 'muted small' }, L('The Moon is up: the app takes its light off, to keep your sky as it is without it.', 'La Luna está arriba: la app descuenta su luz, para guardar tu cielo como es sin ella.')));
  info.skyTest++;
}

/** How many Messier objects up in the dark tonight show well (easy or fair): tonight from here, here without the Moon,
 *  and under a truly dark sky without it. */
async function reachCounts(ctx: Ctx, box: HTMLElement) {
  const d = await loadScope();
  clear(box);
  const dark = darkWindow(ctx.night);
  if (!dark) { box.append(h('p', { class: 'muted small' }, L('The sky doesn’t get dark enough tonight.', 'Esta noche el cielo no oscurece lo suficiente.'))); return; }
  const scope = myScope(), ap = scope.optics === 'eye' ? 7 : scope.aperture;
  const ok = (r: Reach) => r === 'easy' || r === 'fair';
  let up = 0, now = 0, noMoon = 0, site = 0;
  for (const o of d.deep) {
    if (!o.m) continue;
    const w = upTonight(o, dark, ctx.place);
    if (!w) continue;
    up++;
    const a = seenFor(ctx, o, w), b = seenWithout(ctx, o, w), c = seenWithout(ctx, o, w, true);
    if (ok(reachOf(o, ap, a.nelm))) now++;
    if (b && ok(reachOf(o, ap, b.nelm))) noMoon++;
    if (c && ok(reachOf(o, ap, c.nelm))) site++;
  }
  const t = telescope();
  box.append(h('p', { class: 'small' }, L('Messier objects up in the dark tonight that show well in: {0}', 'Objetos Messier arriba en la oscuridad esta noche que se ven bien con: {0}', t.scope ? scopeName(scope, t.preset) : L('a 150 mm telescope', 'un telescopio de 150 mm'))));
  const bar = (label: string, n: number, key: string) => h('div', { class: 'scope-prog', 'data-reach': key },
    h('span', null, label), h('span', { class: 'scope-bar' }, h('i', { style: `width:${up ? ((n / up) * 100).toFixed(1) : 0}%` })), h('span', { class: 'muted small' }, `${n} / ${up}`));
  box.append(bar(L('Tonight from here', 'Esta noche desde aquí'), now, 'now'), bar(L('Here without the Moon', 'Aquí sin la Luna'), noMoon, 'no-moon'), bar(L('Under a truly dark sky', 'Bajo un cielo muy oscuro'), site, 'dark'));
}

/** The globe's light pollution map, around the place (the panel steps aside); again, it goes. */
function mapButton(ctx: Ctx): HTMLElement {
  const on = ctx.app.isActive('lightpollution');
  const b = h('button', { type: 'button', class: `pill${on ? ' on' : ''}`, 'data-sky': 'map', 'aria-pressed': String(on) }, icon(MapIcon, 16), L('Light pollution map', 'Mapa de contaminación lumínica'));
  b.addEventListener('click', () => {
    if (ctx.app.isActive('lightpollution')) { ctx.app.deactivate('lightpollution'); b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); return; }
    void ctx.app.activate('lightpollution');
    ctx.app.flyTo(ctx.place.lon, ctx.place.lat, 14);
    ctx.shell.sheet.close();
    ctx.toast(L('The light pollution map: tap a place to see how dark its sky is.', 'El mapa de contaminación lumínica: toca un lugar para ver qué tan oscuro es su cielo.'), 4000);
  });
  return b;
}

/** The point km kilometres from a place toward a direction. */
function toward(lon: number, lat: number, km: number, az: number): [number, number] {
  const d = km / 6371, b = az * RAD, p1 = lat * RAD, l1 = lon * RAD;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [((((l2 / RAD) + 540) % 360) - 180), p2 / RAD];
}

/** Darker skies within 150 km on land, by the same estimate: the nearest of each darker kind. */
function darker(ctx: Ctx, info: { darker: number }): HTMLElement {
  const box = h('div', { 'data-sky': 'darker' });
  const s = ctx.sky, p = ctx.place, t = towns;
  if (!t.length) { box.append(h('p', { class: 'muted small' }, L('Estimating from the towns around…', 'Estimando a partir de los pueblos y ciudades cercanos…'))); return box; }
  const rank = (k: SkyDark) => KINDS.indexOf(k);
  if (s.kind === 'dark') { box.append(h('p', { class: 'small' }, L('By this estimate you are already under a truly dark sky.', 'Según esta estimación ya estás bajo un cielo muy oscuro.'))); return box; }
  // The nearest place of each kind darker than here (on rings 10 to 150 km out, every 22.5°).
  const byKind = new Map<SkyDark, { lon: number; lat: number; km: number; az: number; sqm: number }>();
  for (const km of [10, 20, 30, 45, 60, 80, 100, 125, 150]) {
    for (let a = 0; a < 360; a += 22.5) {
      // On the tenth of a degree Tonight's sky moves to, so that the sky said is the sky found there.
      const [lon0, lat0] = toward(p.lon, p.lat, km, a), lon = Math.round(lon0 * 10) / 10, lat = Math.round(lat0 * 10) / 10;
      if ((lon === p.lon && lat === p.lat) || !ctx.app.renderer.countryAt(lon, lat)) continue;
      const sqm = mapSqm(lon, lat) ?? Math.min(NATURAL, toSqm(1 + townGlow(t, lon, lat).art)), k = kindOf(sqm);
      const da = distAz(p.lon, p.lat, lon, lat);
      if (rank(k) > rank(s.kind) && !byKind.has(k)) byKind.set(k, { lon, lat, km: Math.round(da.km), az: da.az, sqm });
    }
    if (byKind.has('dark')) break;
  }
  const found = KINDS.filter((k) => byKind.has(k)).map((k) => byKind.get(k)!);
  if (!found.length) { box.append(h('p', { class: 'small' }, L('No darker skies on land within 150 km by this estimate.', 'Según esta estimación, no hay cielos más oscuros en tierra a menos de 150 km.'))); return box; }
  for (const x of found) {
    const go = h('button', { type: 'button', class: 'pill sm', 'data-sky': 'go-darker' }, icon(MapPin, 15), L('Plan from there', 'Planear desde ahí'));
    go.addEventListener('click', () => ctx.setPlace(x.lon, x.lat));
    box.append(h('div', { class: 'scope-darker' }, h('span', null,
      L('About {0} km to the {1}: {2} (Bortle {3}).', 'A unos {0} km hacia {1}: {2} (Bortle {3}).', fmtNumber(x.km), IN_DIR[A.compass8(x.az)](), KIND_NAME[kindOf(x.sqm)](), bortleOf(x.sqm))), go));
  }
  box.append(h('p', { class: 'muted small' }, L('An estimate from the towns’ sizes: check roads, access and local lights before you go.', 'Una estimación a partir del tamaño de los pueblos y ciudades: revisa caminos, acceso y luces locales antes de ir.')));
  info.darker = found.length;
  return box;
}

/** How to set up for the sky there is: the eyes, the telescope, the lights around, the Moon. */
function tips(ctx: Ctx): HTMLElement {
  const s = ctx.sky, scope = myScope(), t = telescope();
  const out: (string | HTMLElement)[] = [];
  const red = h('button', { type: 'button', class: 'linkish', 'data-sky': 'red' }, t.red ? L('Red light is on.', 'La luz roja está encendida.') : L('Turn on red light', 'Encender la luz roja'));
  red.addEventListener('click', () => { setRed(!telescope().red); ctx.go({ k: 'sky' }); });
  out.push(h('span', null, L('Give your eyes 20 to 30 minutes in the dark; one look at a white screen undoes it.', 'Dale a tus ojos de 20 a 30 minutos en la oscuridad; una mirada a una pantalla blanca lo deshace.'), ' ', red));
  if (scope.optics !== 'eye' && scope.optics !== 'binoculars') out.push(L('Take the telescope out 30 to 60 minutes early, so its mirror or lens cools to the night air: the view stays sharp.', 'Saca el telescopio de 30 a 60 minutos antes, para que su espejo o lente se enfríe al aire de la noche: la imagen se mantiene nítida.'));
  if (s.kind === 'city' || s.kind === 'suburb') {
    out.push(L('Set up where no lamp shines on you: in the shadow of a wall, a tree or the house. A dark cloth over your head at the eyepiece helps.', 'Instálate donde ninguna lámpara te ilumine: a la sombra de una pared, un árbol o la casa. Un paño oscuro sobre la cabeza en el ocular ayuda.'));
    const d = s.est.domes.find((x) => x.b >= 0.1);
    out.push(d ? L('Aim high and away from the glow of {0} (to the {1}): the sky is darkest overhead.', 'Apunta alto y lejos del resplandor de {0} (hacia {1}): el cielo es más oscuro sobre tu cabeza.', nm(d.name, d.es), IN_DIR[A.compass8(d.az)]())
      : L('Aim high: the sky is darkest overhead.', 'Apunta alto: el cielo es más oscuro sobre tu cabeza.'));
    out.push(L('Best under this sky: the Moon, the planets, double stars, bright clusters and the brighter planetary nebulae. Galaxies fade into the glow.', 'Lo mejor bajo este cielo: la Luna, los planetas, las estrellas dobles, los cúmulos brillantes y las nebulosas planetarias más brillantes. Las galaxias se pierden en el resplandor.'));
    if (scope.optics !== 'eye') out.push(L('A UHC or OIII filter cuts the towns’ light and helps nebulae that glow (not galaxies or clusters).', 'Un filtro UHC u OIII corta la luz de las ciudades y ayuda con las nebulosas que brillan (no con galaxias ni cúmulos).'));
  } else {
    out.push(L('Your sky shows the Milky Way: galaxies and faint nebulae are within reach. Start with the widest eyepiece and sweep slowly.', 'Tu cielo muestra la Vía Láctea: las galaxias y las nebulosas tenues están a tu alcance. Empieza con el ocular más amplio y recorre despacio.'));
    out.push(L('Dark sites are colder and damp: bring warm clothes, and a dew shield keeps the lens or the corrector clear.', 'Los sitios oscuros son más fríos y húmedos: lleva ropa abrigada, y un parasol antirrocío mantiene despejada la lente o el corrector.'));
  }
  // The Moon in the dark hours.
  const dark = darkWindow(ctx.night);
  if (dark) {
    const up = s.night.filter((m) => m.jd >= dark[0] && m.jd <= dark[1]);
    const lit = up.length ? A.moonAt(up[Math.floor(up.length / 2)].jd, ctx.place.lon, ctx.place.lat).lit : 0;
    const frac = up.length ? up.filter((m) => m.moonLight > 0).length / up.length : 0;
    if (frac > 0.2 && lit > 0.3) {
      out.push(L('With the Moon up, look at the Moon itself, the planets, double stars and clusters; keep faint galaxies for when it is down.', 'Con la Luna arriba, mira la Luna misma, los planetas, las estrellas dobles y los cúmulos; deja las galaxias tenues para cuando no esté.'));
      out.push(L('Stand where a building or a tree hides the Moon, and keep your targets far from it: the sky is brightest around it.', 'Colócate donde un edificio o un árbol tape la Luna, y mantén tus objetivos lejos de ella: el cielo es más brillante a su alrededor.'));
    } else out.push(L('No bright Moon in the dark hours tonight: a good night for faint galaxies and nebulae.', 'Esta noche no hay Luna brillante en las horas oscuras: una buena noche para galaxias y nebulosas tenues.'));
  }
  out.push(L('Low objects look dimmer and blurred through more air: wait until they climb above 30°.', 'Los objetos bajos se ven más tenues y borrosos a través de más aire: espera a que suban por encima de 30°.'));
  return h('ul', { class: 'scope-tips', 'data-sky': 'tips' }, ...out.map((x) => h('li', null, x)));
}

/** A note for an object in the list: the Moon or the towns' glow in the way at its best moment. */
export function skyNote(o: Deep, s: Seen, sky: MySky): string {
  const diffuse = ['galaxy', 'nebula', 'snr', 'dark'].includes(o.t);
  if (diffuse && moonCost(s) > 0.8) return L('the Moon makes it harder', 'la Luna lo dificulta');
  const d = sky.glow.domes.find((x) => x.b >= 0.15);
  if (diffuse && d && s.alt < 35 && Math.abs((((s.az - d.az) % 360) + 540) % 360 - 180) < 45) return L('low over the glow of {0}', 'bajo, sobre el resplandor de {0}', nm(d.name, d.es));
  return '';
}
