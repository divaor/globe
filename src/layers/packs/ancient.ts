// Cities of the past (v0.68.0), from public/data/cities/ancient.json (then/cities.ts). Today: the cities of history,
// the ones still lived in and the ruins of those left. At a date of the Time machine: the cities lived in then, sized
// by how many people lived there, with their names of the time, and grey rings for the ruins of those already left.
// A tap opens the city's card: the people then, the monuments that stood then and those not built yet, who ruled it,
// what it is today. (Without the filter, the Time machine names the biggest cities of the date by itself.) At a date,
// today's big cities that already existed then are shown too, in their own colour (v0.69.0): York, not Toronto, in
// 1815, with its people then.
import { L, fmtNumber, nm as nameIn } from '../../app/i18n';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { LayerDef, LayerHit, LayerInstance, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { dateText, thenKey, thenYear } from '../../then/filters';
import { type City, FIRST, TODAY, LIVED, RUINS, SEA, LOST, MODERN, two, nameAt, stateAt, peopleAt, peak, roundPeople, about, radiusOf, cities, modernCities, loadCities, cityCard } from '../../then/cities';

let APP: App | null = null;
const go = (y: number) => APP?.setWhen(y);

// ---- What the map shows ----------------------------------------------------------------------------------------------
const show = (inst: LayerInstance) => String(inst.options.show ?? 'all');
function shown(inst: LayerInstance): City[] {
  const y = thenYear(), s = show(inst);
  const list = cities().filter((c) => {
    const st = stateAt(c, y);
    return st !== 'future' && (s === 'all' || (s === 'lived' ? st === 'lived' : st === 'left'));
  });
  // At a date, today's cities that already existed (none is left).
  if (y != null && s !== 'left') for (const c of modernCities()) if (stateAt(c, y) === 'lived') list.push(c);
  return list;
}
const APART = 7;
function dots(rc: RenderCtx, inst: LayerInstance): Placed<City>[] {
  const y = thenYear(), z = rc.webZoom;
  const r = (c: City) => (stateAt(c, y) === 'left' ? Math.max(2.5, Math.min(5, 2 + z * 0.4)) : radiusOf(y == null ? peak(c)[1] : peopleAt(c, y) ?? 0, z));
  const wt = (c: City) => Math.max(1, y == null ? peak(c)[1] : peopleAt(c, y) ?? 1);
  return crowdOf<City>(inst, APART).place(rc, () => shown(inst), (c) => c.at, r, wt, `${show(inst)}|${thenKey()}`);
}
/** A left city's colour by what it is today (at a date: the ruins of the time, all alike). */
function ringColour(c: City, y: number | null): string {
  if (y != null) return RUINS;
  const t = TODAY[c.today];
  return t === 'underwater' ? SEA : t === 'lost' ? LOST : RUINS;
}

export const ancientCities: LayerDef = {
  id: 'ancient-cities', category: 'culture', icon: '🏺', kind: 'overlay', stackOrder: 4,
  name: { en: 'Cities of the past', es: 'Ciudades del pasado' },
  desc: { en: 'The great cities of history and their ruins. Go back in time to see the cities of the date, sized by how many people lived there, with their names of the time.', es: 'Las grandes ciudades de la historia y sus ruinas. Retrocede en el tiempo para ver las ciudades de esa fecha, según cuánta gente vivía en ellas, con sus nombres de entonces.' },
  keywords: 'ancient cities ruins archaeology old city past population history babylon ur troy rome teotihuacan ciudades antiguas ruinas arqueologia pasado poblacion historia',
  credit: 'Written for Mundora from historians’ and archaeologists’ estimates (Chandler, Modelski and others); pictures from Wikimedia Commons',
  then: { what: { en: 'The cities lived in at that date, by how many people, and the ruins of those already left', es: 'Las ciudades habitadas en esa fecha, según cuánta gente, y las ruinas de las ya abandonadas' }, from: FIRST },
  options: [
    { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'All cities', es: 'Todas las ciudades' }, icon: '🏺' },
      { value: 'lived', label: { en: 'Inhabited', es: 'Habitadas' }, icon: '🏘️' },
      { value: 'left', label: { en: 'Ruins', es: 'Ruinas' }, icon: '🏚️' },
    ] },
  ],
  async load() { await loadCities(); },
  onOptionsChanged() { LC.requestRender(); },
  onWhen() { LC.requestRender(); },
  drawOverlay(rc: RenderCtx, inst) {
    if (!cities().length) return;
    const { ctx } = rc, y = thenYear();
    const crowd = crowdOf<City>(inst, APART);
    const ds = dots(rc, inst);
    crowd.leaders(rc, (c) => (stateAt(c, y) === 'left' ? ringColour(c, y) : c.m ? MODERN : LIVED));
    // The ruins first, the cities lived in over them.
    for (const pass of ['left', 'lived'] as const) for (const d of ds) {
      const c = d.it;
      if (stateAt(c, y) !== pass) continue;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      if (pass === 'left') {
        const col = ringColour(c, y);
        ctx.fillStyle = rc.theme.dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.55)'; ctx.fill();
        ctx.setLineDash(TODAY[c.today] === 'lost' && y == null ? [2, 2] : []);
        ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = c.m ? MODERN : LIVED; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
        ctx.lineWidth = 1.2; ctx.strokeStyle = rc.theme.dark ? 'rgba(0,0,0,0.7)' : 'rgba(80,40,0,0.7)'; ctx.stroke();
      }
    }
  },
  labels(rc, inst) {
    if (!cities().length || rc.webZoom < 2.2) return;
    const y = thenYear(), crowd = crowdOf<City>(inst, APART);
    for (const p of dots(rc, inst)) {
      const c = p.it, st = stateAt(c, y), n = y == null ? peak(c)[1] : peopleAt(c, y) ?? 0;
      if (st === 'left' && rc.webZoom < 4) continue;
      const sub = st === 'left' ? L('ruins', 'ruinas') : y != null && n ? `~${fmtNumber(roundPeople(c, y, n))}` : undefined;
      crowd.name(rc, p, { text: nameAt(c, y), sub, priority: (st === 'left' ? 150 : 300) + Math.min(400, Math.log10(Math.max(10, n)) * 50), size: st === 'left' ? 10 : 11, weight: st === 'left' ? 500 : 700, color: rc.theme.label, halo: rc.theme.labelHalo }, p.r + 7);
    }
  },
  legend(inst) {
    const y = thenYear(), list = shown(inst);
    const lived = list.filter((c) => stateAt(c, y) === 'lived' && !c.m), left = list.filter((c) => stateAt(c, y) === 'left');
    if (y != null) {
      const now = list.filter((c) => c.m).length;
      const items = [{ color: LIVED, label: L('Lived in ({0})', 'Habitadas ({0})', lived.length) }, { color: RUINS, label: L('Already ruins ({0})', 'Ya en ruinas ({0})', left.length) }];
      if (now) items.splice(1, 0, { color: MODERN, label: L('Today’s cities, already there ({0})', 'Ciudades de hoy que ya existían ({0})', now) });
      return { kind: 'categories', title: L('Cities in {0}', 'Ciudades en {0}', dateText(y)), items,
        note: L('Sized by how many people lived there: historians’ estimates and censuses. Their names of the time; tap one for its monuments or its people then.', 'Según cuánta gente vivía en ellas: estimaciones de los historiadores y censos. Con sus nombres de entonces; toca una para ver sus monumentos o sus habitantes de entonces.') };
    }
    const sea = left.filter((c) => TODAY[c.today] === 'underwater').length, lost = left.filter((c) => TODAY[c.today] === 'lost').length;
    const items = [{ color: LIVED, label: L('Still lived in ({0})', 'Todavía habitadas ({0})', lived.length) }, { color: RUINS, label: L('Ruins ({0})', 'Ruinas ({0})', left.length - sea - lost) }];
    if (sea) items.push({ color: SEA, label: L('Under the sea ({0})', 'Bajo el mar ({0})', sea) });
    if (lost) items.push({ color: LOST, label: L('Place not known for sure ({0})', 'Lugar no seguro ({0})', lost) });
    return { kind: 'categories', title: L('{0} cities of the past', '{0} ciudades del pasado', list.length), items,
      note: L('Sized by the most people they ever had. Go back in time to see them as they were.', 'Según la mayor población que tuvieron. Retrocede en el tiempo para verlas como eran.') };
  },
  tap(_lon, _lat, inst, ui) {
    const c = crowdOf<City>(inst, APART).pick(ui, 14);
    if (!c) return false;
    cityCard(ui, c, go);
    return true;
  },
  // The cities by every name they have had ("Byzantium", "Constantinople", "Istanbul").
  searchHint: { en: 'cities of the past', es: 'ciudades del pasado' },
  async searchLoad() { await loadCities(); },
  search(match) {
    const out: LayerHit[] = [];
    for (const c of cities()) {
      const names: string[] = [c.n[0], c.n[1] || '', ...(c.names ?? []).flatMap((n) => [n[2], n[3] || '']), c.tn?.[0] ?? '', c.tn?.[1] || ''].filter(Boolean);
      let best = 0, hit = '';
      for (const n of names) { const s = match(n); if (s > best) { best = s; hit = n; } }
      if (best <= 0) continue;
      const label = two(c.n), shownName = nameIn(hit, hit);
      out.push({ label: shownName !== label && hit !== c.n[0] && hit !== c.n[1] ? `${shownName} (${label})` : label,
        sub: [two(c.cu), c.to == null ? about(c.from, c.c) : `${about(c.from, c.c)} – ${about(c.to, c.c)}`].join(' · '),
        icon: '🏺', lon: c.at[0], lat: c.at[1], score: best + Math.min(12, Math.log10(peak(c)[1]) * 2), wz: 9, dot: c,
        prepare: (i) => { const st = stateAt(c, thenYear()); if (st !== 'future' && show(i) !== 'all' && show(i) !== st) APP?.setOption(i.def.id, 'show', 'all'); },
        open: (ui) => cityCard(ui, c, go) });
    }
    // Today's cities by their old names only ("New Amsterdam", "Edo", "Bytown"): their names of today are the map's.
    for (const c of modernCities()) {
      let best = 0, hit: NonNullable<City['names']>[number] | null = null;
      for (const n of c.names ?? []) for (const t of [n[2], n[3] || '']) { const s = t ? match(t) : 0; if (s > best) { best = s; hit = n; } }
      if (!hit || best <= 0) continue;
      out.push({ label: `${nameIn(hit[2], hit[3] || hit[2])} (${two(c.n)})`, sub: [L('Its name until {0}', 'Su nombre hasta {0}', dateText(hit[1] ?? c.from)), L('a town from {0}', 'ciudad desde {0}', about(c.from, c.c))].join(' · '),
        icon: '🏙️', lon: c.at[0], lat: c.at[1], score: best + Math.min(12, Math.log10(Math.max(10, c.m!.today)) * 1.5), wz: 9, dot: c,
        prepare: () => { const end = hit![1] ?? c.from, y = thenYear(); if (y == null || y > end || y < c.from) APP?.setWhen(Math.max(c.from, end - 1)); },
        open: (ui) => cityCard(ui, c, go) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

export default function register(app: App) {
  APP = app;
  app.register([ancientCities]);
}
