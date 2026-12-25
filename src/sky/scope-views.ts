// The telescope companion in Tonight's sky (v0.60.0): the deep-sky list (galaxies, nebulae, clusters, planetary nebulae
// and double stars up tonight or now, by what the reader observes with), the tools row, My telescope, and the observing
// list and log with its progress. The Find it guide is scope-guide.ts; events, the Moon's terminator and the forecast
// are scope-extras.ts.
import { Telescope, Star, ListChecks, Moon as MoonIcon, CalendarDays, Search as SearchIcon, Trash2, Eye } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, tx, fmtNumber, appLocale } from '../app/i18n';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Samples, NightTimes } from './tonight-astro';
import * as A from './tonight-astro';
import { passage, pointing, reach, starLimit, magnification, trueField, exitPupil, maxUseful, finderSpec, type Reach, type Scope, type Optics, type Finder, type Mount } from './scope-astro';
import { loadScope, nameOf, catalogueOf, kindOf, iconOf, sizeOf, doubleReach, type Deep, type ScopeData } from './scope-data';
import { telescope, saveTelescope, myScope, PRESETS, presetScope, setRed, observing, toggleList, onList, seenCount, removeLog } from './scope-store';
import { tr } from './data';
import { BADGES, progress } from '../learn/progress';
import { seenFor, moonCost, skyNote, KIND_NAME, sourceWords, type MySky } from './scope-yoursky';
import type { SkyTrack } from './sky';
import type { Approach } from './scope-neo';

export type View = { k: 'main' } | { k: 'guide'; id: string } | { k: 'gear' } | { k: 'log' } | { k: 'events' } | { k: 'sky' } | { k: 'neo' };
export interface Ctx {
  app: App; shell: Shell;
  place: { lon: number; lat: number; label: string };
  jd: number; live: boolean;
  night: { w: [number, number]; s: Samples; times: NightTimes };
  /** The sky here tonight: how dark, the towns' glow, the Moon through the night (scope-yoursky.ts). */
  sky: MySky;
  time(jd: number | null): string; day(jd: number): string; fmt(jd: number, o: Intl.DateTimeFormatOptions): string;
  go(v: View): void;
  /** Moves Tonight's sky to another place (a darker site). */
  setPlace(lon: number, lat: number): void;
  /** Shows something in the sky view at a moment; a track for something moving that no catalogue holds. */
  inSky(target: string, jd?: number, track?: SkyTrack): void;
  /** Watches an asteroid pass the Earth in the space view (Tonight's sky closes). */
  flyby(a: Approach): void;
  toast(m: string, ms?: number): void;
  /** Called when the view is left (stops intervals and sensors). */
  onLeave(f: () => void): void;
}

export const IN_DIR = [
  () => L('north', 'el norte'), () => L('north-east', 'el noreste'), () => L('east', 'el este'), () => L('south-east', 'el sureste'),
  () => L('south', 'el sur'), () => L('south-west', 'el suroeste'), () => L('west', 'el oeste'), () => L('north-west', 'el noroeste'),
];
export const SHORT_DIR = () => [L('N', 'N'), L('NE', 'NE'), L('E', 'E'), L('SE', 'SE'), L('S', 'S'), L('SW', 'SO'), L('W', 'O'), L('NW', 'NO')];
export const REACH_WORD: Record<Reach, () => string> = {
  easy: () => L('Easy', 'Fácil'), fair: () => L('Fair', 'Asequible'), hard: () => L('Hard', 'Difícil'), beyond: () => L('Out of reach', 'Fuera de alcance'),
};
export const conName = (d: ScopeData, id: string) => { const c = d.sky.cons.find((k) => k.id === id); return c ? tr(c.name) : id; };

/** The night's dark hours for deep-sky objects: astronomical night, else nautical, else civil twilight's end. */
export function darkWindow(n: Ctx['night']): [number, number] | null {
  const t = n.times;
  if (t.polar === 'day') return null;
  if (t.polar === 'night') return [n.w[0], n.w[1]];
  const a = t.astroDusk ?? t.nauticalDusk ?? t.civilDusk, b = t.astroDawn ?? t.nauticalDawn ?? t.civilDawn;
  return a != null && b != null && b > a ? [a, b] : null;
}

export interface Tonightly { o: Deep; from: number; to: number; best: number; bestAlt: number; bestAz: number; reach: Reach; moon: number; score: number; note: string }
const SIDEREAL_DAY = 0.99726957;

/** When an object is high enough (20°, or 12° for one that never climbs higher than 25°) in the dark hours tonight. */
export function upTonight(o: Deep, dark: [number, number], p: { lon: number; lat: number }): { from: number; to: number; best: number; bestAlt: number; bestAz: number } | null {
  const mid = (dark[0] + dark[1]) / 2;
  const high = passage(o.v, mid, p.lon, p.lat, 20);
  const pas = high.transitAlt < 25 ? passage(o.v, mid, p.lon, p.lat, 12) : high;
  if (pas.never) return null;
  const segs: [number, number][] = [];
  if (pas.always) segs.push([dark[0], dark[1]]);
  else for (const k of [-1, 0, 1]) {
    const f = Math.max(dark[0], pas.rise! + k * SIDEREAL_DAY), t = Math.min(dark[1], pas.set! + k * SIDEREAL_DAY);
    if (t > f + 10 / 1440) segs.push([f, t]);
  }
  if (!segs.length) return null;
  // The highest moment: a transit inside the window, else an end of it.
  const cands = segs.flat();
  for (const k of [-1, 0, 1]) { const tr2 = pas.transit + k * SIDEREAL_DAY; if (segs.some(([a, b]) => tr2 >= a && tr2 <= b)) cands.push(tr2); }
  let best = cands[0], bp = pointing(o.v, best, p.lon, p.lat);
  for (const c of cands.slice(1)) { const q = pointing(o.v, c, p.lon, p.lat); if (q.alt > bp.alt) { best = c; bp = q; } }
  return { from: Math.min(...segs.map((s) => s[0])), to: Math.max(...segs.map((s) => s[1])), best, bestAlt: bp.alt, bestAz: bp.az };
}

/** The instrument a list is for: the reader's telescope, binoculars or the eye. */
export type Using = 'mine' | 'bino' | 'eye';
export const apertureOf = (u: Using) => (u === 'eye' ? 7 : u === 'bino' ? 50 : myScope().aperture);
export function reachOf(o: Deep, aperture: number, nelm: number): Reach {
  if (o.dbl) return doubleReach(o.dbl, aperture);
  return reach(o, aperture, nelm);
}

const TYPES: { id: string; label: () => string; has: (o: Deep) => boolean }[] = [
  { id: 'all', label: () => L('All', 'Todos'), has: () => true },
  { id: 'galaxy', label: () => L('Galaxies', 'Galaxias'), has: (o) => o.t === 'galaxy' },
  { id: 'nebula', label: () => L('Nebulae', 'Nebulosas'), has: (o) => o.t === 'nebula' || o.t === 'snr' || o.t === 'dark' },
  { id: 'cluster', label: () => L('Clusters', 'Cúmulos'), has: (o) => o.t === 'open' || o.t === 'globular' },
  { id: 'planetary', label: () => L('Planetary nebulae', 'Nebulosas planetarias'), has: (o) => o.t === 'planetary' },
  { id: 'double', label: () => L('Double stars', 'Estrellas dobles'), has: (o) => o.t === 'double' },
];
const listState = { type: 'all', using: 'mine' as Using, mode: 'tonight' as 'tonight' | 'now', all: false, shown: 12, query: '' };

/** "54° up in the south" */
export const upAt = (alt: number, az: number) => (alt < 0 ? L('below the horizon', 'bajo el horizonte') : L('{0}° up in the {1}', '{0}° de altura, hacia {1}', Math.round(alt), IN_DIR[A.compass8(az)]()));

/** The list of what to see tonight (or now), with its filters and search. */
export function deepList(ctx: Ctx, info: { targets: string[] }): HTMLElement {
  const box = h('div', { class: 'scope-list', 'data-scope': 'list' });
  const body = h('div', { class: 'mode-list scope-rows' });
  const chips = h('div', { class: 'chip-row scope-types' });
  const using = h('div', { class: 'chip-row scope-using' });
  const q = h('input', { type: 'search', class: 'scope-search', placeholder: L('Find an object: M57, Ring, NGC 7000…', 'Busca un objeto: M57, Anillo, NGC 7000…'), 'aria-label': L('Find an object', 'Busca un objeto'), 'data-scope': 'search', value: listState.query }) as HTMLInputElement;
  box.append(h('div', { class: 'scope-searchrow' }, icon(SearchIcon, 16), q), chips, using, body);
  let data: ScopeData | null = null;
  const draw = () => {
    if (!data) return;
    clear(chips); clear(using); clear(body);
    for (const t of TYPES) {
      const b = h('button', { type: 'button', class: `chip${listState.type === t.id ? ' on' : ''}`, 'data-scope-type': t.id }, t.label());
      b.addEventListener('click', () => { listState.type = t.id; listState.shown = 12; draw(); });
      chips.append(b);
    }
    const scope = myScope();
    const opts: [Using, string][] = [['mine', telescope().scope ? L('My telescope', 'Mi telescopio') : L('A telescope', 'Un telescopio')], ['bino', L('Binoculars', 'Binoculares')], ['eye', L('Eyes only', 'Solo a simple vista')]];
    for (const [id, label] of opts) {
      const b = h('button', { type: 'button', class: `chip${listState.using === id ? ' on' : ''}`, 'data-scope-using': id }, label);
      b.addEventListener('click', () => { listState.using = id; listState.shown = 12; draw(); });
      using.append(b);
    }
    for (const [id, label] of [['tonight', L('Tonight', 'Esta noche')], ['now', L('Up now', 'Arriba ahora')]] as const) {
      const b = h('button', { type: 'button', class: `chip${listState.mode === id ? ' on' : ''}`, 'data-scope-mode': id }, label);
      b.addEventListener('click', () => { listState.mode = id; listState.shown = 12; draw(); });
      using.append(b);
    }
    const all = h('button', { type: 'button', class: `chip${listState.all ? ' on' : ''}`, 'data-scope-all': '1' }, L('Include out of reach', 'Incluir fuera de alcance'));
    all.addEventListener('click', () => { listState.all = !listState.all; draw(); });
    using.append(all);
    const aperture = apertureOf(listState.using);
    const p = ctx.place;
    // A search: any object, wherever it is tonight.
    const query = listState.query.trim().toLowerCase().replace(/\s+/g, ' ');
    if (query.length >= 2) {
      const squash = (s: string) => s.toLowerCase().replace(/[\s·]/g, '');
      const qs = squash(query);
      const hits = data.deep.filter((o) => squash(o.id).includes(qs) || squash(catalogueOf(o)).includes(qs) || nameOf(o).toLowerCase().includes(query)).slice(0, 30);
      if (!hits.length) body.append(h('div', { class: 'muted small' }, L('Nothing with that name.', 'Nada con ese nombre.')));
      for (const o of hits) body.append(row(ctx, data, o, reachOf(o, aperture, ctx.sky.nelm), ''));
      return;
    }
    const dark = darkWindow(ctx.night);
    if (!dark && listState.mode === 'tonight') { body.append(h('div', { class: 'muted small' }, L('The sky doesn’t get dark enough tonight.', 'Esta noche el cielo no oscurece lo suficiente.'))); return; }
    const type = TYPES.find((t) => t.id === listState.type)!;
    const picks: Tonightly[] = [];
    for (const o of data.deep) {
      if (!type.has(o)) continue;
      if (o.mag == null && !o.card?.famous && o.t !== 'dark' && !o.m && !o.c) continue;
      let w: ReturnType<typeof upTonight>;
      if (listState.mode === 'now') {
        const pt = pointing(o.v, ctx.jd, p.lon, p.lat);
        if (pt.alt < 15) continue;
        w = { from: ctx.jd, to: ctx.jd, best: ctx.jd, bestAlt: pt.alt, bestAz: pt.az };
      } else w = upTonight(o, dark!, p);
      if (!w) continue;
      // The sky behind it at its best moment tonight (the Moon, the towns' glow, its height), or now.
      const sk = seenFor(ctx, o, listState.mode === 'now' ? null : w);
      if (listState.mode !== 'now') w = { ...w, best: sk.jd, bestAlt: sk.alt, bestAz: sk.az };
      const r = reachOf(o, aperture, sk.nelm);
      if (r === 'beyond' && !listState.all) continue;
      const diffuse = ['galaxy', 'nebula', 'snr', 'dark'].includes(o.t);
      const moon = moonCost(sk);
      const score = ({ easy: 3, fair: 2.2, hard: 0.8, beyond: -4 } as const)[r] + w.bestAlt / 30 + (o.card?.famous ? 2 : 0) + (o.m ? 1.2 : o.c ? 0.8 : o.dbl ? 0.6 : 0)
        + Math.min(4, (w.to - w.from) * 24) / 4 + (10 - (o.mag ?? 10)) * 0.12 - (diffuse ? moon * 0.9 : 0);
      picks.push({ o, ...w, reach: r, moon, score, note: skyNote(o, sk, ctx.sky) });
    }
    picks.sort((a, b) => b.score - a.score);
    info.targets = picks.slice(0, 12).map((x) => x.o.id);
    if (!picks.length) { body.append(h('div', { class: 'muted small' }, L('Nothing of this kind is in reach tonight.', 'Esta noche no hay nada de este tipo a tu alcance.'))); return; }
    for (const x of picks.slice(0, listState.shown)) {
      const when = listState.mode === 'now' ? L('Now {0}', 'Ahora {0}', upAt(x.bestAlt, x.bestAz))
        : L('Best at {0}, {1} · {2}–{3}', 'Mejor a las {0}, {1} · {2}–{3}', ctx.time(x.best), upAt(x.bestAlt, x.bestAz), ctx.time(x.from), ctx.time(x.to));
      body.append(row(ctx, data, x.o, x.reach, `${when}${x.note ? ` · ${x.note}` : ''}`));
    }
    if (picks.length > listState.shown) {
      const more = h('button', { type: 'button', class: 'pill', 'data-scope': 'more' }, L('Show more ({0} in all)', 'Mostrar más ({0} en total)', fmtNumber(picks.length)));
      more.addEventListener('click', () => { listState.shown += 24; draw(); });
      body.append(more);
    }
  };
  q.addEventListener('input', () => { listState.query = q.value; draw(); });
  body.append(h('div', { class: 'muted small' }, L('Loading…', 'Cargando…')));
  void loadScope().then((d) => { data = d; draw(); }).catch(() => { clear(body); body.append(h('div', { class: 'muted small' }, L('Couldn’t load the sky’s catalogue.', 'No se pudo cargar el catálogo del cielo.'))); });
  return box;
}

function row(ctx: Ctx, d: ScopeData, o: Deep, r: Reach, when: string): HTMLElement {
  const cat = catalogueOf(o), name = nameOf(o);
  const facts = [kindOf(o), L('in {0}', 'en {0}', conName(d, o.con)), o.mag != null ? L('mag {0}', 'mag {0}', fmtNumber(o.mag, 1)) : '', sizeOf(o)].filter(Boolean).join(' · ');
  const star = h('button', { type: 'button', class: `icon-btn sm scope-star${onList(o.id) ? ' on' : ''}`, 'aria-label': L('My observing list', 'Mi lista de observación'), 'aria-pressed': String(onList(o.id)), 'data-scope-star': o.id }, icon(Star, 16));
  star.addEventListener('click', (e) => { e.stopPropagation(); const on = toggleList(o.id); star.classList.toggle('on', on); star.setAttribute('aria-pressed', String(on)); ctx.toast(on ? L('Added to your observing list', 'Agregado a tu lista de observación') : L('Taken off your list', 'Quitado de tu lista'), 1400); });
  const seen = seenCount(o.id);
  const b = h('div', { class: 'mode-card tn-target scope-row', role: 'button', tabindex: '0', 'data-target': o.id },
    h('span', { class: 'mode-icon' }, iconOf(o)),
    h('span', { class: 'mode-text' },
      h('span', { class: 'mode-title' }, name !== cat && cat ? `${name} ` : name, name !== cat && cat ? h('span', { class: 'muted scope-cat' }, cat) : null,
        h('span', { class: `tn-how scope-reach r-${r}` }, REACH_WORD[r]()), seen ? h('span', { class: 'scope-seen', title: L('Seen', 'Observado') }, '✓') : null),
      h('span', { class: 'mode-desc' }, facts),
      when ? h('span', { class: 'mode-desc scope-when' }, when) : null),
    star);
  const open = () => ctx.go({ k: 'guide', id: o.id });
  b.addEventListener('click', open);
  b.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') open(); });
  return b;
}

/** The row of tools above Tonight's sky: My telescope, red light, the list, coming up. */
export function toolsRow(ctx: Ctx, onRed: () => void): HTMLElement {
  const t = telescope();
  const gear = h('button', { type: 'button', class: 'pill', 'data-tonight': 'gear' }, icon(Telescope, 16), t.scope ? scopeName(t.scope, t.preset) : L('My telescope', 'Mi telescopio'));
  gear.addEventListener('click', () => ctx.go({ k: 'gear' }));
  const red = h('button', { type: 'button', class: `pill${t.red ? ' on' : ''}`, 'data-tonight': 'red', 'aria-pressed': String(t.red) }, icon(MoonIcon, 16), L('Red light', 'Luz roja'));
  red.addEventListener('click', () => { setRed(!telescope().red); onRed(); });
  const n = observing().list.length;
  const list = h('button', { type: 'button', class: 'pill', 'data-tonight': 'log' }, icon(ListChecks, 16), n ? L('My list ({0})', 'Mi lista ({0})', n) : L('Observing log', 'Registro de observación'));
  list.addEventListener('click', () => ctx.go({ k: 'log' }));
  const ev = h('button', { type: 'button', class: 'pill', 'data-tonight': 'events' }, icon(CalendarDays, 16), L('Coming up', 'Próximamente'));
  ev.addEventListener('click', () => ctx.go({ k: 'events' }));
  const sky = h('button', { type: 'button', class: 'pill', 'data-tonight': 'sky' }, icon(Eye, 16), KIND_NAME[ctx.sky.kind]());
  sky.addEventListener('click', () => ctx.go({ k: 'sky' }));
  return h('div', { class: 'chip-row scope-tools' }, gear, sky, red, list, ev);
}

export function scopeName(s: Scope, preset: string | null): string {
  const p = PRESETS.find((x) => x.id === preset);
  if (s.name) return s.name;
  if (p && p.aperture === s.aperture && p.focal === s.focal && p.optics === s.optics) return p.label();
  if (s.optics === 'eye') return L('Just my eyes', 'Solo mis ojos');
  if (s.optics === 'binoculars') return L('{0}×{1} binoculars', 'Binoculares {0}×{1}', s.eyepieces[0]?.f ?? 10, s.aperture);
  return L('{0} mm telescope', 'Telescopio de {0} mm', s.aperture);
}

// ---- My telescope -----------------------------------------------------------------------------------------------------

const OPTICS: [Optics, () => string][] = [['eye', () => L('Eyes', 'Ojos')], ['binoculars', () => L('Binoculars', 'Binoculares')], ['refractor', () => L('Refractor (lenses)', 'Refractor (lentes)')], ['newton', () => L('Reflector or Dobsonian', 'Reflector o Dobson')], ['sct', () => L('Schmidt-Cassegrain or Maksutov', 'Schmidt-Cassegrain o Maksutov')]];
const FINDERS: [Finder, () => string][] = [['none', () => L('No finder', 'Sin buscador')], ['reddot', () => L('Red-dot finder', 'Buscador de punto rojo')], ['telrad', () => L('Telrad (three rings)', 'Telrad (tres anillos)')], ['finder6x30', () => L('6×30 finder scope', 'Buscador 6×30')], ['finder8x50', () => L('8×50 finder scope', 'Buscador 8×50')], ['raci9x50', () => L('9×50 right-angle finder', 'Buscador acodado 9×50')]];
const MOUNTS: [Mount, () => string][] = [['altaz', () => L('Up-down and left-right (Dobsonian, alt-az)', 'Arriba-abajo e izquierda-derecha (Dobson, altazimutal)')], ['eq', () => L('Equatorial', 'Ecuatorial')], ['goto', () => L('GoTo (computerised)', 'GoTo (computarizada)')]];

export function gearView(ctx: Ctx): HTMLElement {
  const box = h('div', { class: 'scope-gear', 'data-scope': 'gear' });
  const t = telescope();
  let s: Scope = JSON.parse(JSON.stringify(t.scope ?? myScope()));
  let preset = t.preset;
  const save = () => { saveTelescope({ scope: s, preset }); paint(); };
  const sel = <T extends string>(label: string, val: T, opts: [T, () => string][], set: (v: T) => void, key: string) => {
    const el = h('select', { class: 'scope-select', 'data-gear': key, 'aria-label': label }, ...opts.map(([v, l]) => h('option', { value: v, ...(v === val ? { selected: true } : {}) }, l()))) as HTMLSelectElement;
    el.addEventListener('change', () => { set(el.value as T); preset = null; save(); });
    return h('label', { class: 'scope-field' }, h('span', null, label), el);
  };
  const numIn = (label: string, val: number, set: (v: number) => void, key: string, unit = 'mm') => {
    const el = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: 'any', value: String(val), class: 'scope-num', 'data-gear': key, 'aria-label': label }) as HTMLInputElement;
    el.addEventListener('change', () => { const v = Number(el.value); if (v > 0) { set(v); preset = null; save(); } });
    return h('label', { class: 'scope-field' }, h('span', null, label), h('span', { class: 'scope-unit' }, el, unit));
  };
  const facts = h('div', { class: 'scope-facts' });
  const eps = h('div', { class: 'scope-eps' });
  const form = h('div', { class: 'scope-form' });
  const paint = () => {
    clear(form); clear(eps); clear(facts);
    const presets = h('select', { class: 'scope-select', 'data-gear': 'preset', 'aria-label': L('Start from', 'Empezar con') },
      h('option', { value: '' }, L('Start from a common one…', 'Empezar con uno común…')),
      ...PRESETS.map((p) => h('option', { value: p.id, ...(p.id === preset ? { selected: true } : {}) }, p.label()))) as HTMLSelectElement;
    presets.addEventListener('change', () => { if (!presets.value) return; s = presetScope(presets.value); preset = presets.value; save(); });
    form.append(h('label', { class: 'scope-field wide' }, h('span', null, L('What I observe with', 'Con qué observo')), presets));
    form.append(sel(L('Kind', 'Tipo'), s.optics, OPTICS, (v) => { s.optics = v; }, 'optics'));
    if (s.optics !== 'eye') {
      form.append(numIn(s.optics === 'binoculars' ? L('Lens size', 'Tamaño de las lentes') : L('Aperture (mirror or lens)', 'Apertura (espejo o lente)'), s.aperture, (v) => { s.aperture = v; }, 'aperture'));
      if (s.optics !== 'binoculars') form.append(numIn(L('Focal length', 'Distancia focal'), s.focal, (v) => { s.focal = v; }, 'focal'));
    }
    if (s.optics !== 'eye' && s.optics !== 'binoculars') {
      form.append(sel(L('Finder', 'Buscador'), s.finder, FINDERS, (v) => { s.finder = v; }, 'finder'));
      form.append(sel(L('Mount', 'Montura'), s.mount, MOUNTS, (v) => { s.mount = v; }, 'mount'));
      if (s.optics !== 'newton') {
        const dg = h('input', { type: 'checkbox', 'data-gear': 'diagonal', ...(s.diagonal ? { checked: true } : {}) }) as HTMLInputElement;
        dg.addEventListener('change', () => { s.diagonal = dg.checked; save(); });
        form.append(h('label', { class: 'scope-check' }, dg, L('I use a star diagonal (the eyepiece at a right angle)', 'Uso un diagonal (el ocular en ángulo recto)')));
      }
    }
    // Eyepieces (or the binoculars' magnification).
    if (s.optics === 'binoculars') {
      eps.append(numIn(L('Magnification', 'Aumento'), s.eyepieces[0]?.f ?? 10, (v) => { s.eyepieces = [{ f: v, afov: s.eyepieces[0]?.afov ?? 65 }]; }, 'bino-mag', '×'));
    } else if (s.optics !== 'eye') {
      eps.append(h('div', { class: 'tn-sub' }, L('Eyepieces', 'Oculares')));
      s.eyepieces.forEach((e, k) => {
        const m = magnification(s, e), tf = trueField(s, e);
        const del = h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': L('Remove', 'Quitar') }, icon(Trash2, 15));
        del.addEventListener('click', () => { s.eyepieces.splice(k, 1); preset = null; save(); });
        eps.append(h('div', { class: 'scope-ep', 'data-ep': String(e.f) },
          numIn(L('Focal length', 'Distancia focal'), e.f, (v) => { e.f = v; }, `ep-${k}`),
          numIn(L('Apparent field', 'Campo aparente'), e.afov, (v) => { e.afov = v; }, `afov-${k}`, '°'),
          h('span', { class: 'scope-ep-out' }, L('×{0} · {1}° of sky · exit pupil {2} mm', '×{0} · {1}° de cielo · pupila de salida {2} mm', fmtNumber(m, 0), fmtNumber(tf, 2), fmtNumber(exitPupil(s, e), 1))), del));
      });
      const add = h('button', { type: 'button', class: 'pill', 'data-gear': 'add-ep' }, L('Add an eyepiece', 'Agregar un ocular'));
      add.addEventListener('click', () => { s.eyepieces.push({ f: 15, afov: 52 }); preset = null; save(); });
      eps.append(add);
      eps.append(numIn(L('Barlow lens (1 for none)', 'Lente Barlow (1 si no tienes)'), s.barlow, (v) => { s.barlow = v; }, 'barlow', '×'));
    }
    // What it all means, under the sky here.
    const nelm = ctx.sky.nelm;
    const lines: string[] = [
      L('Faintest stars: about magnitude {0} (the eye alone: {1}).', 'Estrellas más débiles: cerca de magnitud {0} (a simple vista: {1}).', fmtNumber(starLimit(s.optics === 'eye' ? 7 : s.aperture, nelm), 1), fmtNumber(nelm, 1)),
    ];
    if (s.optics !== 'eye' && s.optics !== 'binoculars') {
      lines.push(L('Most useful magnification: ×{0}; light gathered: {1} times the eye’s.', 'Aumento útil máximo: ×{0}; luz captada: {1} veces la del ojo.', maxUseful(s), fmtNumber(Math.round((s.aperture / 7) ** 2))));
      lines.push(L('Focal ratio f/{0}.', 'Relación focal f/{0}.', fmtNumber(s.focal / s.aperture, 1)));
      const fs = finderSpec(s.finder, nelm);
      if (s.finder !== 'none') lines.push(fs.rings ? L('Your finder shows the sky as the eye sees it, with rings to aim.', 'Tu buscador muestra el cielo como lo ve el ojo, con anillos para apuntar.') : L('Your finder shows {0}° of sky and stars to about magnitude {1}.', 'Tu buscador muestra {0}° de cielo y estrellas hasta magnitud {1}.', fmtNumber(fs.field, 1), fmtNumber(fs.limit, 1)));
      lines.push(s.optics === 'newton' ? L('The view in the eyepiece is upside down: charts can be turned to match.', 'La imagen en el ocular está de cabeza: las cartas se pueden girar para coincidir.')
        : s.diagonal ? L('With the diagonal the view is mirrored: charts can be flipped to match.', 'Con el diagonal la imagen está reflejada: las cartas se pueden voltear para coincidir.') : L('The view in the eyepiece is upside down: charts can be turned to match.', 'La imagen en el ocular está de cabeza: las cartas se pueden girar para coincidir.'));
    }
    facts.append(...lines.map((x) => h('p', null, x)));
    const where = h('button', { type: 'button', class: 'linkish', 'data-gear': 'sky' }, L('Your sky', 'Tu cielo'));
    where.addEventListener('click', () => ctx.go({ k: 'sky' }));
    facts.append(h('p', { class: 'muted small' }, L('Under the sky here: {0}.', 'Bajo el cielo de aquí: {0}.', KIND_NAME[ctx.sky.kind]()), ' ', sourceWords(ctx.sky), ' ', where));
  };
  paint();
  const done = h('button', { type: 'button', class: 'pill on', 'data-gear': 'done' }, L('Done', 'Hecho'));
  done.addEventListener('click', () => { if (!telescope().scope) saveTelescope({ scope: s, preset }); ctx.go({ k: 'main' }); });
  box.append(h('p', { class: 'muted small' }, L('Tell the app what you observe with: lists, charts and advice follow it. Kept on this device.', 'Dile a la app con qué observas: las listas, las cartas y los consejos lo siguen. Se guarda en este dispositivo.')), form, eps, facts, done);
  return box;
}

// ---- the observing list and log -----------------------------------------------------------------------------------------

export function logView(ctx: Ctx): HTMLElement {
  const box = h('div', { class: 'scope-log', 'data-scope': 'log' });
  const body = h('div');
  box.append(body);
  void loadScope().then((d) => {
    const o = observing();
    // The list, in the order to look tonight (by the best moment).
    const dark = darkWindow(ctx.night);
    body.append(h('h3', { class: 'sec-title' }, L('Tonight’s plan', 'El plan de esta noche')));
    if (!o.list.length) body.append(h('p', { class: 'muted small' }, L('Tap ☆ on anything in the deep-sky list to plan your night here.', 'Toca ☆ en cualquier objeto de la lista de cielo profundo para planear tu noche aquí.')));
    else {
      const items = o.list.map((id) => d.byId.get(id)).filter((x): x is Deep => !!x).map((x) => ({ x, w: dark ? upTonight(x, dark, ctx.place) : null }));
      items.sort((a, b) => (a.w?.best ?? 1e12) - (b.w?.best ?? 1e12));
      const plan = h('ol', { class: 'scope-plan' });
      for (const { x, w } of items) {
        const li = h('li', { 'data-plan': x.id },
          h('button', { type: 'button', class: 'linkish' }, nameOf(x)),
          h('span', { class: 'muted small' }, w ? ` · ${L('best at {0}, {1}', 'mejor a las {0}, {1}', ctx.time(w.best), upAt(w.bestAlt, w.bestAz))}` : ` · ${L('not up in the dark tonight', 'no está arriba en la oscuridad esta noche')}`));
        li.querySelector('button')!.addEventListener('click', () => ctx.go({ k: 'guide', id: x.id }));
        plan.append(li);
      }
      body.append(plan);
      const copy = h('button', { type: 'button', class: 'pill', 'data-scope': 'copy-plan' }, L('Copy the plan', 'Copiar el plan'));
      copy.addEventListener('click', () => {
        const text = items.map(({ x, w }, k) => `${k + 1}. ${nameOf(x)} (${catalogueOf(x)}) — ${w ? `${ctx.time(w.best)}, ${upAt(w.bestAlt, w.bestAz)}` : '—'}`).join('\n');
        void navigator.clipboard?.writeText(`${L('Tonight’s plan', 'El plan de esta noche')} · ${ctx.place.label}\n${text}`).then(() => ctx.toast(L('Copied', 'Copiado'), 1200), () => {});
      });
      body.append(copy);
    }
    // Progress.
    const seenSky = progress().seen.sky ?? [];
    const count = (pre: string) => seenSky.filter((k) => k.startsWith(pre)).length;
    body.append(h('h3', { class: 'sec-title' }, L('Your progress', 'Tu progreso')));
    const bar = (label: string, n: number, of: number, key: string) => h('div', { class: 'scope-prog', 'data-prog': key },
      h('span', null, label), h('span', { class: 'scope-bar' }, h('i', { style: `width:${Math.min(100, (n / of) * 100).toFixed(1)}%` })), h('span', { class: 'muted small' }, `${n} / ${of}`));
    body.append(bar(L('Messier objects', 'Objetos Messier'), count('m:'), 110, 'messier'), bar(L('Caldwell objects', 'Objetos Caldwell'), count('c:'), 109, 'caldwell'));
    const kinds: [string, () => string][] = [['galaxy', () => L('Galaxies', 'Galaxias')], ['nebula', () => L('Nebulae', 'Nebulosas')], ['planetary', () => L('Planetary nebulae', 'Nebulosas planetarias')], ['globular', () => L('Globular clusters', 'Cúmulos globulares')], ['open', () => L('Open clusters', 'Cúmulos abiertos')], ['double', () => L('Double stars', 'Estrellas dobles')]];
    body.append(h('p', { class: 'muted small' }, kinds.map(([k, l]) => `${l()}: ${count(`t:${k}:`)}`).join(' · ')));
    const sky = BADGES.filter((b) => b.id.startsWith('sky-'));
    const p = progress();
    body.append(h('div', { class: 'scope-badges' }, ...sky.map((b) => h('span', { class: `scope-badge${p.badges[b.id] ? ' on' : ''}`, title: tx(b.how) }, `${b.icon} ${tx({ en: b.en, es: b.es })}`))));
    // The log.
    body.append(h('h3', { class: 'sec-title' }, L('What you have seen', 'Lo que has observado')));
    const ids = Object.keys(o.log).sort((a, b) => (o.log[b][o.log[b].length - 1]?.at ?? '').localeCompare(o.log[a][o.log[a].length - 1]?.at ?? ''));
    if (!ids.length) body.append(h('p', { class: 'muted small' }, L('Nothing yet: open an object and tap “I saw it”.', 'Nada todavía: abre un objeto y toca “Lo vi”.')));
    for (const id of ids) {
      const x = d.byId.get(id);
      for (const [k, e] of o.log[id].entries()) {
        const del = h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': L('Remove', 'Quitar') }, icon(Trash2, 15));
        del.addEventListener('click', () => { removeLog(id, k); ctx.go({ k: 'log' }); });
        const when = new Date(e.at).toLocaleString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        const item = h('div', { class: 'scope-entry', 'data-log': id },
          h('div', null, h('button', { type: 'button', class: 'linkish' }, x ? nameOf(x) : id), h('span', { class: 'muted small' }, ` · ${when}${e.place ? ` · ${e.place}` : ''}${e.scope ? ` · ${e.scope}` : ''}`), e.rating ? h('span', { class: 'scope-stars' }, ' ★'.repeat(e.rating)) : null),
          e.notes ? h('div', { class: 'small' }, e.notes) : null, del);
        item.querySelector('button.linkish')!.addEventListener('click', () => ctx.go({ k: 'guide', id }));
        body.append(item);
      }
    }
    if (ids.length) {
      const exp = h('button', { type: 'button', class: 'pill', 'data-scope': 'export-log' }, L('Copy my log', 'Copiar mi registro'));
      exp.addEventListener('click', () => {
        const lines = ids.flatMap((id) => o.log[id].map((e) => `${e.at.slice(0, 16).replace('T', ' ')}\t${d.byId.get(id) ? `${nameOf(d.byId.get(id)!)} (${catalogueOf(d.byId.get(id)!)})` : id}\t${e.place ?? ''}\t${e.scope ?? ''}\t${e.rating ?? ''}\t${e.notes ?? ''}`));
        void navigator.clipboard?.writeText(lines.join('\n')).then(() => ctx.toast(L('Copied', 'Copiado'), 1200), () => {});
      });
      body.append(exp);
    }
  });
  return box;
}
