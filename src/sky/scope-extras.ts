// More of the telescope companion (v0.60.0): what is coming up in the sky (eclipses, the Moon by planets and stars,
// oppositions, Mercury and Venus at their best, meteor showers, supermoons, equinoxes) in words for the place; the
// Moon through a telescope (the craters, mountains and seas on the line of sunrise or sunset tonight, named on the
// Moon); and tonight's clouds, steadiness and dew from Open-Meteo, fetched only when the reader allows it.
import { Sparkles, Cloud, Orbit } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, tx, fmtNumber } from '../app/i18n';
import { loadJSON } from '../data/store';
import { vec, type V3 } from './astro';
import * as A from './tonight-astro';
import { terminatorFeatures, subSolar, type MoonFeature } from './scope-astro';
import { loadScope, type ShowerInfo } from './scope-data';
import { telescope, saveTelescope } from './scope-store';
import { drawDisc, type Tex } from './tonight-draw';
import { type Ctx, darkWindow } from './scope-views';
import type { SkyEvent } from './scope-events';
import type { SkyTrack } from './sky';
import { loadNeo, neoById, seenHere, easyToSee, trackOf, closeWords, seenWords } from './scope-neoview';
import { utc, neoName, AU_KM, LD_KM, type Approach } from './scope-neo';

// ---- coming up ----------------------------------------------------------------------------------------------------------

const BODY: Record<string, () => string> = {
  moon: () => L('the Moon', 'la Luna'), mercury: () => L('Mercury', 'Mercurio'), venus: () => L('Venus', 'Venus'), mars: () => L('Mars', 'Marte'),
  jupiter: () => L('Jupiter', 'Júpiter'), saturn: () => L('Saturn', 'Saturno'), uranus: () => L('Uranus', 'Urano'), neptune: () => L('Neptune', 'Neptuno'),
  regulus: () => L('Regulus', 'Régulo'), spica: () => L('Spica', 'Espiga'), antares: () => L('Antares', 'Antares'), aldebaran: () => L('Aldebaran', 'Aldebarán'),
  pollux: () => L('Pollux', 'Pólux'), M45: () => L('the Pleiades', 'las Pléyades'), M44: () => L('the Beehive Cluster', 'el cúmulo del Pesebre'),
};
const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const ICON: Record<SkyEvent['kind'], string> = { 'lunar-eclipse': '🌘', 'solar-eclipse': '🌞', conjunction: '🤝', opposition: '🪐', elongation: '🌅', shower: '🌠', season: '🗓️', supermoon: '🌕', asteroid: '☄️' };

let cache: { key: string; events: SkyEvent[] } | null = null;
/** The events from tonight for `days` days (eclipses for a year), worked out once per place and day. */
export async function eventsFor(ctx: Ctx, days = 120): Promise<SkyEvent[]> {
  const p = ctx.place;
  const key = `${p.lon},${p.lat},${Math.floor(ctx.night.w[0])},${days}`;
  if (cache?.key === key) return cache.events;
  const [E, d, neo] = await Promise.all([import('./scope-events'), loadScope(), loadNeo().catch(() => [] as Approach[])]);
  const events = E.skyEvents(ctx.night.w[0], days, p.lon, p.lat, d.showers.map((s) => ({ id: s.id, peakSL: s.peakSL, ra: s.ra, dec: s.dec, zhr: s.zhr })));
  // Asteroids passing close (v0.61.0): those closer than the Moon, and those you can see from here.
  const jd1 = ctx.night.w[0] + days;
  for (const a of neo) {
    const ca = utc(a.jd);
    if (ca < ctx.night.w[0] || ca > jd1) continue;
    const s = seenHere(ctx, a), near = a.au * AU_KM < LD_KM;
    if (!near && !easyToSee(s)) continue;
    events.push({ kind: 'asteroid', jd: ca, a: a.id, value: a.au * AU_KM, visible: easyToSee(s), best: easyToSee(s) ? s!.jd : undefined, alt: s?.alt });
  }
  events.sort((x, y) => x.jd - y.jd);
  cache = { key, events };
  return events;
}

/** An event in words: a title and a line of detail for the place. */
export function eventWords(ctx: Ctx, e: SkyEvent, showers: ShowerInfo[]): { title: string; detail: string; target?: string; track?: SkyTrack; neo?: Approach } {
  const t = (jd: number | undefined) => (jd == null ? '—' : ctx.time(jd));
  switch (e.kind) {
    case 'lunar-eclipse': {
      const kind = e.sub === 'total' ? L('Total eclipse of the Moon', 'Eclipse total de Luna') : e.sub === 'partial' ? L('Partial eclipse of the Moon', 'Eclipse parcial de Luna') : L('Penumbral eclipse of the Moon (a faint shading)', 'Eclipse penumbral de Luna (un sombreado tenue)');
      return { title: kind, target: 'moon', detail: e.visible ? L('Seen from here: {0} to {1}, greatest at {2}.', 'Visible desde aquí: de {0} a {1}, máximo a las {2}.', t(e.from), t(e.to), t(e.jd)) : L('Not seen from here: the Moon is below the horizon.', 'No se ve desde aquí: la Luna está bajo el horizonte.') };
    }
    case 'solar-eclipse': {
      const kind = e.sub === 'total' ? L('Total eclipse of the Sun', 'Eclipse total de Sol') : e.sub === 'annular' ? L('Annular eclipse of the Sun (a ring of fire)', 'Eclipse anular de Sol (un anillo de fuego)') : e.sub === 'hybrid' ? L('Hybrid eclipse of the Sun', 'Eclipse híbrido de Sol') : L('Partial eclipse of the Sun', 'Eclipse parcial de Sol');
      if (e.visible) return { title: kind, detail: `${L('From here {0}% of the Sun is covered: {1} to {2}, greatest at {3} with the Sun {4}° up.', 'Desde aquí se cubre el {0}% del Sol: de {1} a {2}, máximo a las {3} con el Sol a {4}° de altura.', Math.round((e.value ?? 0) * 100), t(e.from), t(e.to), t(e.jd), Math.round(e.alt ?? 0))} ${L('Never look at the Sun without certified eclipse glasses or a solar filter.', 'Nunca mires al Sol sin lentes certificados para eclipses o un filtro solar.')}` };
      const id = e.at ? ctx.app.renderer.countryAt(e.at[0], e.at[1]) : null;
      return { title: kind, detail: id ? L('Not seen from here; greatest near {0}.', 'No se ve desde aquí; máximo cerca de {0}.', ctx.app.data.name(id, ctx.app.lang))
        : e.at ? L('Not seen from here; greatest over the ocean.', 'No se ve desde aquí; máximo sobre el océano.') : L('Not seen from here.', 'No se ve desde aquí.') };
    }
    case 'conjunction': {
      const a = BODY[e.a]?.() ?? e.a, b = BODY[e.b ?? '']?.() ?? e.b ?? '';
      const title = e.a === 'moon' ? L('{0} passes {1}', '{0} pasa junto a {1}', cap(a), b) : L('{0} and {1} meet', '{0} y {1} se juntan', cap(a), b);
      const apart = (e.value ?? 0) < 0.3 && e.a === 'moon' ? L('so close that from some places the Moon covers it', 'tan cerca que desde algunos lugares la Luna lo tapa') : L('{0}° apart', 'a {0}° de distancia', fmtNumber(e.value ?? 0, 1));
      return { title, target: e.b, detail: e.visible ? L('{0}; best seen at {1}, {2}° up.', '{0}; mejor a las {1}, a {2}° de altura.', apart, t(e.best), Math.round(e.alt ?? 0)) : L('{0}; not well placed from here.', '{0}; no está bien situado desde aquí.', apart) };
    }
    case 'opposition':
      return { title: L('{0} at opposition', '{0} en oposición', cap(BODY[e.a]?.() ?? e.a)), target: e.a, detail: L('Opposite the Sun: up all night, at its closest and brightest. Highest at {0}.', 'Opuesto al Sol: arriba toda la noche, en su punto más cercano y brillante. En lo más alto a las {0}.', t(e.best)) };
    case 'elongation':
      return { title: L('{0} at its farthest from the Sun', '{0} en su máxima distancia del Sol', cap(BODY[e.a]?.() ?? e.a)), target: e.a,
        detail: `${e.sub === 'morning' ? L('In the morning sky before dawn, {0}° from the Sun.', 'En el cielo de la mañana antes del amanecer, a {0}° del Sol.', Math.round(e.value ?? 0)) : L('In the evening sky after sunset, {0}° from the Sun.', 'En el cielo de la tarde tras la puesta del Sol, a {0}° del Sol.', Math.round(e.value ?? 0))} ${e.visible ? L('Look low at {0}.', 'Búscalo bajo a las {0}.', t(e.best)) : L('Too low to see well from here.', 'Demasiado bajo para verlo bien desde aquí.')}` };
    case 'shower': {
      const s = showers.find((x) => x.id === e.a);
      const name = s ? tx(s.name) : e.a;
      const moon = (e.moonLit ?? 0) > 0.6 ? L('a bright Moon will hide the fainter ones', 'una Luna brillante ocultará las más tenues') : (e.moonLit ?? 0) > 0.25 ? L('some moonlight', 'algo de luz de Luna') : L('a dark, moonless sky', 'un cielo oscuro, sin Luna');
      return { title: L('{0} peak', 'Máximo de las {0}', name), detail: e.visible
        ? L('Up to {0} meteors an hour under a dark sky; the radiant is {1}° up at {2}; {3}.', 'Hasta {0} meteoros por hora con cielo oscuro; el radiante está a {1}° de altura a las {2}; {3}.', typeof e.value === 'number' ? e.value : '?', Math.round(e.alt ?? 0), t(e.best), moon)
        : L('Its radiant stays low from here: few meteors.', 'Su radiante queda bajo desde aquí: pocos meteoros.') };
    }
    case 'supermoon':
      return { title: L('Supermoon', 'Superluna'), target: 'moon', detail: L('The full Moon only {0} km away: a little bigger and brighter.', 'La Luna llena a solo {0} km: un poco más grande y brillante.', fmtNumber(Math.round((e.value ?? 0) / 100) * 100)) };
    case 'asteroid': {
      const a = neoById(e.a);
      if (!a) return { title: e.a, detail: '' };
      return { title: L('Asteroid {0} passes the Earth', 'El asteroide {0} pasa junto a la Tierra', neoName(a)), detail: `${closeWords(a)}. ${seenWords(ctx, seenHere(ctx, a))}`, target: `neo:${a.id}`, track: trackOf(a), neo: a };
    }
    case 'season': {
      const w = { march: L('March equinox', 'Equinoccio de marzo'), june: L('June solstice', 'Solsticio de junio'), september: L('September equinox', 'Equinoccio de septiembre'), december: L('December solstice', 'Solsticio de diciembre') }[e.a] ?? e.a;
      return { title: w, detail: ctx.place.lat >= 0 ? ({ march: L('Spring begins in the north.', 'Empieza la primavera en el norte.'), june: L('The longest day in the north.', 'El día más largo en el norte.'), september: L('Autumn begins in the north.', 'Empieza el otoño en el norte.'), december: L('The longest night in the north.', 'La noche más larga en el norte.') }[e.a] ?? '')
        : ({ march: L('Autumn begins in the south.', 'Empieza el otoño en el sur.'), june: L('The longest night in the south.', 'La noche más larga en el sur.'), september: L('Spring begins in the south.', 'Empieza la primavera en el sur.'), december: L('The longest day in the south.', 'El día más largo en el sur.') }[e.a] ?? '') };
    }
  }
}

/** The coming events as rows (all, or only those seen from here). */
export function eventsList(ctx: Ctx, max: number, onlyVisible: boolean, info: { events: number }): HTMLElement {
  const box = h('div', { class: 'scope-events', 'data-scope': 'events' }, h('div', { class: 'muted small' }, L('Working out the coming events…', 'Calculando los próximos eventos…')));
  void Promise.all([eventsFor(ctx), loadScope()]).then(([events, d]) => {
    clear(box);
    const list = events.filter((e) => (onlyVisible ? e.visible : true)).slice(0, max);
    info.events = list.length;
    if (!list.length) { box.append(h('div', { class: 'muted small' }, L('Nothing special in the coming weeks.', 'Nada especial en las próximas semanas.'))); return; }
    for (const e of list) {
      const w = eventWords(ctx, e, d.showers);
      const when = `${ctx.day(e.best ?? e.jd)}`;
      const row = h('div', { class: `scope-event${e.visible ? '' : ' off'}`, 'data-event': e.kind },
        h('span', { class: 'scope-event-icon' }, ICON[e.kind]),
        h('div', { class: 'scope-event-text' }, h('div', null, h('strong', null, w.title), h('span', { class: 'muted small' }, ` · ${when}`)), h('div', { class: 'small' }, w.detail)));
      if (w.neo) {
        const f = h('button', { type: 'button', class: 'icon-btn sm', 'data-neo-act': 'flyby', 'aria-label': L('See the flyby', 'Ver el paso') }, icon(Orbit, 16));
        f.addEventListener('click', () => ctx.flyby(w.neo!));
        row.append(f);
      }
      if (w.target && e.visible) {
        const b = h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': L('See it in the sky', 'Verlo en el cielo') }, icon(Sparkles, 16));
        b.addEventListener('click', () => ctx.inSky(w.target!, e.best ?? e.jd, w.track));
        row.append(b);
      }
      box.append(row);
    }
  }).catch(() => { clear(box); box.append(h('div', { class: 'muted small' }, L('Couldn’t work out the coming events.', 'No se pudieron calcular los próximos eventos.'))); });
  return box;
}

export function eventsView(ctx: Ctx, info: { events: number }): HTMLElement {
  return h('div', { class: 'scope-eventsview' },
    h('p', { class: 'muted small' }, L('The coming months from {0}, worked out on your device; eclipses for the year ahead.', 'Los próximos meses desde {0}, calculados en tu dispositivo; los eclipses del año que viene.', ctx.place.label)),
    eventsList(ctx, 80, false, info));
}

// ---- the Moon through a telescope -------------------------------------------------------------------------------------

let names: Promise<MoonFeature[]> | null = null;
const moonNames = () => (names ??= loadJSON<{ rows: [number, number, string, string, number][] }>('worlds/moon-names.json').then((j) => j.rows.map(([lon, lat, name, type, km]) => ({ lon, lat, name, type, km }))));
const FEATURE: Record<string, () => string> = {
  cr: () => L('crater', 'cráter'), mo: () => L('mountains', 'montañas'), ma: () => L('sea', 'mar'), ri: () => L('rille', 'grieta'), va: () => L('valley', 'valle'),
  do: () => L('ridge', 'cresta'), pr: () => L('cape', 'cabo'), ru: () => L('scarp', 'escarpe'), la: () => L('lake', 'lago'), si: () => L('bay', 'bahía'), oc: () => L('ocean', 'océano'), pl: () => L('plain', 'llanura'), ca: () => L('chain of craters', 'cadena de cráteres'),
};

/** What stands on the terminator tonight, named on the Moon as you see it. */
export function terminatorBox(ctx: Ctx, tex: Tex | null | undefined, info: { terminator: string[] }): HTMLElement | null {
  const p = ctx.place, jd = ctx.jd;
  const m = A.moonAt(jd, p.lon, p.lat);
  if (m.lit < 0.03 || m.lit > 0.97) return null;
  const box = h('div', { class: 'scope-term', 'data-scope': 'terminator' });
  void moonNames().then((fs) => {
    const sun = A.sunDir(jd).dir;
    // From the Moon to the Sun (the Sun is 400 times farther: its direction from us is close, but not close enough).
    const toSun: V3 = [sun[0] * 1.496e8 - m.dir[0] * m.km, sun[1] * 1.496e8 - m.dir[1] * m.km, sun[2] * 1.496e8 - m.dir[2] * m.km];
    const l = Math.hypot(...toSun), sunward: V3 = [toSun[0] / l, toSun[1] / l, toSun[2] / l];
    const axes = A.bodyAxes('moon', jd);
    const picks = terminatorFeatures(fs, axes, sunward, m.dir, 12);
    info.terminator = picks.map((x) => x.name);
    if (!picks.length) return;
    const canvas = h('canvas', { class: 'scope-moonmap', role: 'img', 'aria-label': L('The Moon with tonight’s terminator features named', 'La Luna con los relieves del terminador de esta noche') }) as HTMLCanvasElement;
    const size = Math.min(320, (box.clientWidth || 300));
    const zen = A.zenithJ2000(jd, p.lon, p.lat);
    const ax = drawDisc(canvas, size, size, { dir: m.dir, up: zen, sunward, axes, tex, color: [170, 170, 165], earthshine: 0.04 }, 0.86);
    // Their names on the disc.
    const ctx2 = canvas.getContext('2d')!;
    const dpr = canvas.width / size;
    ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx2.font = '600 10px system-ui, sans-serif';
    // Names where there is room (the biggest first); each feature keeps its dot.
    const boxes: number[][] = [];
    for (const f of picks) {
      const q = vec(f.lon, f.lat);
      const P: V3 = [0, 1, 2].map((k) => q[0] * axes.X[k] + q[1] * axes.Y[k] + q[2] * axes.pole[k]) as V3;
      const x = size / 2 + (P[0] * ax.right[0] + P[1] * ax.right[1] + P[2] * ax.right[2]) * ax.px;
      const y = size / 2 - (P[0] * ax.up[0] + P[1] * ax.up[1] + P[2] * ax.up[2]) * ax.px;
      ctx2.fillStyle = telescope().red ? '#ff6a50' : '#ffd479';
      ctx2.beginPath(); ctx2.arc(x, y, 2.2, 0, Math.PI * 2); ctx2.fill();
      const tw = ctx2.measureText(f.name).width;
      // Try the label to the right, to the left, then a line below or above.
      const tries: [number, number, CanvasTextAlign][] = [[x + 5, y + 3, 'left'], [x - 5, y + 3, 'right'], [x + 5, y + 14, 'left'], [x - 5, y - 8, 'right']];
      for (const [lx, ly, al] of tries) {
        const b = al === 'left' ? [lx, ly - 9, lx + tw, ly + 2] : [lx - tw, ly - 9, lx, ly + 2];
        if (b[0] < 2 || b[2] > size - 2 || boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) continue;
        boxes.push(b);
        ctx2.textAlign = al;
        ctx2.lineWidth = 3; ctx2.strokeStyle = 'rgba(0,0,0,0.85)'; ctx2.strokeText(f.name, lx, ly);
        ctx2.fillText(f.name, lx, ly);
        break;
      }
    }
    const [sl] = subSolar(axes, sunward);
    const list = h('ul', { class: 'scope-features small' }, ...picks.map((f) => h('li', null, h('strong', null, f.name), ` · ${FEATURE[f.type]?.() ?? ''}${f.km ? `, ${fmtNumber(Math.round(f.km))} km` : ''} · ${f.rising ? L('sunrise', 'amanecer') : L('sunset', 'atardecer')}`)));
    box.append(h('p', { class: 'small' }, L('The best detail is along the terminator, the line between day and night, where shadows are long. Tonight it crosses:', 'El mejor detalle está a lo largo del terminador, la línea entre el día y la noche, donde las sombras son largas. Esta noche cruza:')),
      canvas, list, h('p', { class: 'muted small' }, L('As your eyes see the Moon now; in a telescope it may be upside down or mirrored. Sun’s colongitude {0}°.', 'Como tus ojos ven la Luna ahora; en un telescopio puede verse de cabeza o reflejada. Colongitud del Sol {0}°.', fmtNumber(((90 - sl) % 360 + 360) % 360, 1))));
  });
  return box;
}

// ---- clouds, steadiness and dew ---------------------------------------------------------------------------------------

interface Hourly { time: string[]; cloud_cover: number[]; cloud_cover_low: number[]; cloud_cover_high: number[]; relative_humidity_2m: number[]; temperature_2m: number[]; dew_point_2m: number[]; wind_speed_10m: number[]; wind_speed_250hPa: number[]; visibility: number[] }
const forecasts = new Map<string, Promise<Hourly>>();

/** Open-Meteo's hourly forecast for a place rounded to a tenth of a degree (about 10 km): nothing else is sent. */
export function fetchForecast(lon: number, lat: number): Promise<Hourly> {
  const la = (Math.round(lat * 10) / 10).toFixed(1), lo = (Math.round(lon * 10) / 10).toFixed(1);
  const key = `${lo},${la}`;
  let pr = forecasts.get(key);
  if (!pr) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=cloud_cover,cloud_cover_low,cloud_cover_high,relative_humidity_2m,temperature_2m,dew_point_2m,wind_speed_10m,wind_speed_250hPa,visibility&wind_speed_unit=ms&timezone=GMT&forecast_days=3`;
    pr = fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((j) => j.hourly as Hourly);
    pr.catch(() => forecasts.delete(key));
    forecasts.set(key, pr);
  }
  return pr;
}

/** Steadiness of the air (seeing) from the jet stream and the ground wind; transparency from humidity, haze and high
 *  cloud. Estimates, as amateur forecasts make them. */
export function seeingOf(jet: number, wind: number): 0 | 1 | 2 { return jet > 40 || wind > 9 ? 0 : jet > 25 || wind > 6 ? 1 : 2; }
export function transparencyOf(rh: number, vis: number, high: number): 0 | 1 | 2 { return rh > 90 || vis < 8000 || high > 60 ? 0 : rh > 75 || vis < 20000 || high > 25 ? 1 : 2; }

export function forecastBox(ctx: Ctx, info: { forecast: string }): HTMLElement {
  const box = h('div', { class: 'scope-forecast', 'data-scope': 'forecast' });
  const paint = () => {
    clear(box);
    if (!telescope().forecast) {
      const ok = h('button', { type: 'button', class: 'pill', 'data-scope': 'forecast-on' }, icon(Cloud, 16), L('Show tonight’s clouds', 'Mostrar las nubes de esta noche'));
      ok.addEventListener('click', () => { saveTelescope({ forecast: true }); paint(); });
      box.append(h('p', { class: 'muted small' }, L('Clouds, steadiness of the air and dew hour by hour come from Open-Meteo. To ask for them the app sends your place, rounded to about 10 km; nothing else.', 'Las nubes, la estabilidad del aire y el rocío hora por hora vienen de Open-Meteo. Para pedirlos, la app envía tu lugar, redondeado a unos 10 km; nada más.')), ok);
      info.forecast = 'off';
      return;
    }
    box.append(h('div', { class: 'muted small' }, L('Loading the forecast…', 'Cargando el pronóstico…')));
    const p = ctx.place, n = ctx.night;
    fetchForecast(p.lon, p.lat).then((f) => {
      clear(box);
      const dark = darkWindow(n) ?? [n.w[0] + 0.25, n.w[1] - 0.25];
      const rows: { jd: number; c: number; low: number; s: 0 | 1 | 2; tr: 0 | 1 | 2; dew: boolean; t: number }[] = [];
      f.time.forEach((iso, k) => {
        const jd = Date.parse(`${iso}:00Z`) / 86400000 + 2440587.5;
        if (jd < dark[0] - 1 / 24 || jd > dark[1] + 1 / 24) return;
        rows.push({ jd, c: f.cloud_cover[k], low: f.cloud_cover_low[k], s: seeingOf(f.wind_speed_250hPa[k] ?? 0, f.wind_speed_10m[k] ?? 0), tr: transparencyOf(f.relative_humidity_2m[k] ?? 0, f.visibility[k] ?? 50000, f.cloud_cover_high[k] ?? 0), dew: (f.temperature_2m[k] ?? 10) - (f.dew_point_2m[k] ?? 0) < 2.5, t: f.temperature_2m[k] });
      });
      info.forecast = rows.length ? 'shown' : 'none';
      if (!rows.length) { box.append(h('div', { class: 'muted small' }, L('No forecast for tonight’s hours.', 'No hay pronóstico para las horas de esta noche.'))); return; }
      const word3 = (k: 0 | 1 | 2) => [L('poor', 'mala'), L('fair', 'regular'), L('good', 'buena')][k];
      const strip = h('div', { class: 'scope-fc', role: 'table' });
      for (const r of rows) strip.append(h('div', { class: 'scope-fc-h', role: 'row', title: `${ctx.time(r.jd)} · ${L('clouds {0}%', 'nubes {0}%', r.c)}` },
        h('span', { class: 'scope-fc-t' }, ctx.fmt(r.jd, { hour: 'numeric' })),
        h('span', { class: 'scope-fc-bar' }, h('i', { style: `height:${Math.max(2, r.c)}%` })),
        h('span', { class: `scope-fc-dot s${r.s}`, title: L('Steadiness: {0}', 'Estabilidad: {0}', word3(r.s)) }),
        h('span', { class: `scope-fc-dot s${r.tr}`, title: L('Transparency: {0}', 'Transparencia: {0}', word3(r.tr)) })));
      // The clearest stretch.
      let best: [number, number] | null = null, run: [number, number] | null = null;
      for (const r of rows) { if (r.c <= 25) { run = run ? [run[0], r.jd] : [r.jd, r.jd]; if (!best || run[1] - run[0] > best[1] - best[0]) best = [run[0], run[1]]; } else run = null; }
      const lines: string[] = [];
      lines.push(best ? L('Clearest: {0} to {1}.', 'Más despejado: de {0} a {1}.', ctx.time(best[0]), ctx.time(best[1] + 1 / 24)) : L('Cloudy most of the night.', 'Nublado la mayor parte de la noche.'));
      const s = Math.round(rows.reduce((a, r) => a + r.s, 0) / rows.length) as 0 | 1 | 2, tr = Math.round(rows.reduce((a, r) => a + r.tr, 0) / rows.length) as 0 | 1 | 2;
      lines.push(L('Steadiness of the air: {0} (for planets and double stars). Transparency: {1} (for galaxies and nebulae).', 'Estabilidad del aire: {0} (para planetas y estrellas dobles). Transparencia: {1} (para galaxias y nebulosas).', word3(s), word3(tr)));
      if (rows.some((r) => r.dew)) lines.push(L('Dew likely: cap the telescope when you stop, and keep the finder and eyepieces covered.', 'Probable rocío: tapa el telescopio cuando pares y mantén cubiertos el buscador y los oculares.'));
      lines.push(L('Down to {0}° tonight: dress warmly.', 'Hasta {0}° esta noche: abrígate.', Math.round(Math.min(...rows.map((r) => r.t)))));
      box.append(strip, h('div', { class: 'scope-fc-legend muted small' }, h('span', null, L('Bars: cloud', 'Barras: nubes')), h('span', null, L('Dots: steadiness, transparency', 'Puntos: estabilidad, transparencia'))),
        ...lines.map((x) => h('p', { class: 'small' }, x)),
        h('p', { class: 'muted small' }, L('Weather data by Open-Meteo.com (CC BY 4.0). Steadiness and transparency are estimates from the winds and humidity.', 'Datos del tiempo de Open-Meteo.com (CC BY 4.0). La estabilidad y la transparencia son estimaciones a partir de los vientos y la humedad.')));
      const off = h('button', { type: 'button', class: 'linkish small', 'data-scope': 'forecast-off' }, L('Stop asking for the forecast', 'Dejar de pedir el pronóstico'));
      off.addEventListener('click', () => { saveTelescope({ forecast: false }); paint(); });
      box.append(off);
    }).catch(() => { clear(box); info.forecast = 'error'; box.append(h('div', { class: 'muted small' }, L('Couldn’t get the forecast (no connection?).', 'No se pudo obtener el pronóstico (¿sin conexión?).'))); });
  };
  paint();
  return box;
}
