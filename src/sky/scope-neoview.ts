// Asteroids passing close (v0.61.0) in Tonight's sky: the next ones, and a page of all of them until 2032 from NASA JPL
// (when, how close, how big, how fast, and whether, when and with what they can be seen from the place), with buttons
// to watch a flyby round the Earth in the space view and to see the path across the sky from here. The sums are
// scope-neo.ts.
import { Sparkles, Orbit } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, fmtNumber } from '../app/i18n';
import { loadJSON } from '../data/store';
import { utc, sizeOf, seenFrom, neoName, fromPlace, geoAt, AU_KM, LD_KM, type Approach, type Seen } from './scope-neo';
import { zenithJ2000 } from './tonight-astro';
import type { SkyTrack } from './sky';
import { IN_DIR, type Ctx } from './scope-views';

let all: Promise<Approach[]> | null = null;
let loaded: Approach[] | null = null;
/** The close approaches (neo.json), loaded once. */
export function loadNeo(): Promise<Approach[]> {
  return (all ??= loadJSON<{ approaches: Approach[] }>('sky/neo.json').then((j) => (loaded = j.approaches)).catch((e) => { all = null; throw e; }));
}
/** One approach by id, once loaded (for the events list). */
export const neoById = (id: string) => loaded?.find((a) => a.id === id) ?? null;

const seen = new Map<string, Seen | null>();
/** When and how it is best seen from the place (worked out once per place). */
export function seenHere(ctx: Ctx, a: Approach): Seen | null {
  const k = `${a.id}@${a.jd}|${ctx.place.lon.toFixed(2)},${ctx.place.lat.toFixed(2)}`;
  if (!seen.has(k)) seen.set(k, seenFrom(a, ctx.place.lon, ctx.place.lat));
  return seen.get(k)!;
}
/** Seen from here with the eye, binoculars or a telescope (not only a big one). */
export const easyToSee = (s: Seen | null) => !!s && (s.with === 'eye' || s.with === 'binoculars' || s.with === 'telescope');

/** Its path across the sky from a place, three days either side of closest approach, for the sky view. */
export function trackOf(a: Approach): SkyTrack {
  const mid = utc(a.jd);
  return { id: `neo:${a.id}`, name: neoName(a), from: mid - 3, to: mid + 3, mid, at: (jd, lon, lat) => fromPlace(geoAt(a, jd), zenithJ2000(jd, lon, lat)) };
}

const round = (km: number) => fmtNumber(km < 1e5 ? Math.round(km / 100) * 100 : Math.round(km / 1000) * 1000);
/** How close: km, and against the Moon's distance. */
export function closeWords(a: Approach): string {
  const km = a.au * AU_KM, ld = km / LD_KM;
  if (km < LD_KM) return L('{0} km: closer than the Moon ({1}× its distance)', '{0} km: más cerca que la Luna ({1} veces su distancia)', round(km), fmtNumber(ld, 2));
  if (km < 1e6) return L('{0} km ({1}× the Moon’s distance)', '{0} km ({1} veces la distancia a la Luna)', round(km), fmtNumber(ld, 1));
  return L('{0} million km ({1}× the Moon’s distance)', '{0} millones de km ({1} veces la distancia a la Luna)', fmtNumber(km / 1e6, 1), fmtNumber(ld, 0));
}
/** How big: measured, else a range from its brightness. */
export function sizeWords(a: Approach): string {
  const s = sizeOf(a);
  const one = (km: number) => (km >= 1 ? L('{0} km', '{0} km', fmtNumber(km, km < 10 ? 1 : 0)) : L('{0} m', '{0} m', fmtNumber(km < 0.1 ? Math.round(km * 1000) : Math.round(km * 100) * 10)));
  return s.known ? L('{0} across', '{0} de lado a lado', one(s.min)) : L('{0} to {1} across', 'de {0} a {1} de ancho', one(s.min), one(s.max));
}
/** Whether, when and with what it can be seen from here. */
export function seenWords(ctx: Ctx, s: Seen | null): string {
  if (!s) return L('Not up in the dark from here.', 'No está sobre el horizonte de noche desde aquí.');
  const mag = fmtNumber(s.mag, 1);
  if (s.with === 'none') return L('Too faint to see from here (magnitude {0}).', 'Demasiado tenue para verlo desde aquí (magnitud {0}).', mag);
  const how = { eye: L('By eye from a dark place', 'A simple vista desde un lugar oscuro'), binoculars: L('With binoculars', 'Con binoculares'), telescope: L('With a small telescope', 'Con un telescopio pequeño'), big: L('Only with a big telescope', 'Solo con un telescopio grande') }[s.with];
  return L('{0}: magnitude {1}, best on {2} at {3}, {4}° up toward {5}.', '{0}: magnitud {1}, mejor el {2} a las {3}, a {4}° de altura hacia {5}.',
    how, mag, ctx.day(s.jd), ctx.time(s.jd), Math.round(s.alt), IN_DIR[Math.round(s.az / 45) % 8]());
}

/** One approach as a row: name, date, how close, how big and fast, how it is seen from here; flyby and sky buttons. */
function row(ctx: Ctx, a: Approach): HTMLElement {
  const s = seenHere(ctx, a), ca = utc(a.jd);
  const r = h('div', { class: 'scope-event', 'data-neo': a.id },
    h('span', { class: 'scope-event-icon' }, '☄️'),
    h('div', { class: 'scope-event-text' },
      h('div', null, h('strong', null, neoName(a)), h('span', { class: 'muted small' }, ` · ${ctx.fmt(ca, { day: 'numeric', month: 'short', year: 'numeric' })}`)),
      h('div', { class: 'small' }, `${closeWords(a)} · ${sizeWords(a)} · ${L('{0} km/s', '{0} km/s', fmtNumber(a.v, 1))}`),
      h('div', { class: 'small muted' }, seenWords(ctx, s))));
  const fly = h('button', { type: 'button', class: 'icon-btn sm', 'data-neo-act': 'flyby', 'aria-label': L('See the flyby', 'Ver el paso') }, icon(Orbit, 16));
  fly.addEventListener('click', () => ctx.flyby(a));
  r.append(fly);
  if (s && s.with !== 'none') {
    const sky = h('button', { type: 'button', class: 'icon-btn sm', 'data-neo-act': 'sky', 'aria-label': L('See it in the sky', 'Verlo en el cielo') }, icon(Sparkles, 16));
    sky.addEventListener('click', () => ctx.inSky(`neo:${a.id}`, s.jd, trackOf(a)));
    r.append(sky);
  }
  return r;
}

/** The next asteroids passing close, for tonight's sky. */
export function neoBox(ctx: Ctx, max: number, info: { neo: number }): HTMLElement {
  const box = h('div', { class: 'scope-events', 'data-scope': 'neo' }, h('div', { class: 'muted small' }, L('Loading…', 'Cargando…')));
  void loadNeo().then((list) => {
    clear(box);
    const next = list.filter((a) => utc(a.jd) >= ctx.jd - 0.5).slice(0, max);
    info.neo = next.length;
    if (!next.length) { box.append(h('div', { class: 'muted small' }, L('None in the list from now on.', 'Ninguno en la lista a partir de ahora.'))); return; }
    for (const a of next) box.append(row(ctx, a));
  }).catch(() => { clear(box); box.append(h('div', { class: 'muted small' }, L('Couldn’t load the asteroids.', 'No se pudieron cargar los asteroides.'))); });
  return box;
}

type Show = 'all' | 'moon' | 'seen';
/** All of them from now on: every one, those closer than the Moon, or those you can see from here. */
export function neoView(ctx: Ctx, info: { neo: number }): HTMLElement {
  let show: Show = 'all', limit = 40;
  const list = h('div', { class: 'scope-events', 'data-scope': 'neo-all' }, h('div', { class: 'muted small' }, L('Loading…', 'Cargando…')));
  const chips = h('div', { class: 'chip-row' });
  const more = h('button', { type: 'button', class: 'pill', 'data-tonight': 'neo-more', hidden: true }, L('Show more', 'Ver más'));
  more.addEventListener('click', () => { limit += 40; void fill(); });
  const fill = async () => {
    const neo = await loadNeo();
    const from = neo.filter((a) => utc(a.jd) >= ctx.jd - 0.5);
    const pick = show === 'moon' ? from.filter((a) => a.au * AU_KM < LD_KM) : show === 'seen' ? from.filter((a) => easyToSee(seenHere(ctx, a))) : from;
    clear(list);
    const shown = pick.slice(0, limit);
    info.neo = shown.length;
    if (!shown.length) list.append(h('div', { class: 'muted small' }, show === 'seen' ? L('None bright enough to see from here before 2033.', 'Ninguno lo bastante brillante para verlo desde aquí antes de 2033.') : L('None in the list from now on.', 'Ninguno en la lista a partir de ahora.')));
    for (const a of shown) list.append(row(ctx, a));
    more.hidden = pick.length <= limit;
  };
  const opts: [Show, string][] = [['all', L('All', 'Todos')], ['moon', L('Closer than the Moon', 'Más cerca que la Luna')], ['seen', L('Seen from here', 'Visibles desde aquí')]];
  const paint = () => { for (const b of chips.children) b.classList.toggle('on', (b as HTMLElement).dataset.show === show); };
  for (const [k, label] of opts) {
    const b = h('button', { type: 'button', class: 'pill sm', 'data-show': k }, label);
    b.addEventListener('click', () => { show = k; limit = 40; paint(); void fill(); });
    chips.append(b);
  }
  paint();
  void fill().catch(() => { clear(list); list.append(h('div', { class: 'muted small' }, L('Couldn’t load the asteroids.', 'No se pudieron cargar los asteroides.'))); });
  return h('div', { class: 'scope-eventsview' },
    h('p', { class: 'muted small' }, L('Asteroids passing near the Earth until 2032, from NASA JPL: the closer ones of every size, the bigger ones farther out. Seen from {0}, worked out on your device. None of these passes can hit the Earth.', 'Asteroides que pasan cerca de la Tierra hasta 2032, según el JPL de la NASA: los más cercanos de todos los tamaños y los más grandes también más lejos. Vistos desde {0}, calculado en tu dispositivo. Ninguno de estos pasos puede chocar con la Tierra.', ctx.place.label)),
    chips, list, more);
}
