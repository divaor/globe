// The journeys of the masterpieces (v0.67.0): where each work was made or found, where it has been since and how it
// reached its museum (public/data/artguide/journeys.json: written by hand for the best-known works, from Wikidata for
// the others; scripts/data/artguide/build-journeys.mjs). A work's card lists its journey and the map draws it, a line
// from where it began to the museum with the years; the museum's card draws where its works came from. At a past date
// (the Time machine), whereAt() says where a work was then: there, still in the ground ("not yet found"), or not
// known.
import { loadJSON } from '../data/store';
import { L, Lc, nm as nameIn } from '../app/i18n';
import { h } from '../ui/dom';
import type { RenderCtx } from '../layers/types';
import { dateText } from '../then/filters';
import type { Work, Museum } from './data';

export type What = 'made' | 'kept' | 'lost' | 'found' | 'taken' | 'hidden' | 'museum' | 'unknown';
const WHAT: What[] = ['made', 'kept', 'lost', 'found', 'taken', 'hidden', 'museum', 'unknown'];
export interface Step {
  /** The year it began (BC negative); null when not known. */
  y: number | null;
  /** "About" that year. */
  c: boolean;
  what: What;
  at: [number, number] | null;
  place: [string, string];
  /** False when the place is a likely guess. */
  sure: boolean;
  note: [string, string] | null;
}
export interface Journey { hand: boolean; steps: Step[] }

let data: Promise<Map<string, Journey>> | null = null;
let ready: Map<string, Journey> | null = null;
type Row = [number | null, number, number, number | null, number | null, string, string | 0, number, string, string | 0];
/** Every work's journey, by its Wikidata id (loaded once). */
export function loadJourneys(): Promise<Map<string, Journey>> {
  data ??= loadJSON<{ journeys: Record<string, { h?: number; s: Row[] }> }>('artguide/journeys.json').then((d) => {
    const m = new Map<string, Journey>();
    for (const [id, j] of Object.entries(d.journeys)) {
      m.set(id, { hand: !!j.h, steps: j.s.map((r) => ({
        y: r[0], c: !!r[1], what: WHAT[r[2]] ?? 'unknown', at: r[3] != null && r[4] != null ? [r[3], r[4]] : null,
        place: [r[5], r[6] || r[5]], sure: r[7] !== 0, note: r[8] ? [r[8], r[9] || r[8]] : null,
      })) });
    }
    ready = m;
    return m;
  }).catch(() => { data = null; return new Map(); });
  return data;
}
export const journeysLoaded = () => ready != null;
/** A work's journey, once loaded (null before, or when it has none). */
export const journeyOf = (id: string): Journey | null => ready?.get(id) ?? null;

// ---- Where it was at a date ------------------------------------------------------------------------------------------
/**
 * - `there`: at this step's place;
 * - `lost`: lying there, not yet found;
 * - `unsure`: where it was is not known; `step` is the last place known;
 * - `notyet`: not made yet;
 * - `none`: nothing known (no journey, or no dated step by then).
 */
export type State = 'there' | 'lost' | 'unsure' | 'notyet' | 'none';
export interface Where { state: State; step: Step | null; i: number }

/** Where a work was in year `y`. */
export function whereAt(w: Work, j: Journey | null, y: number): Where {
  const made = j?.steps[0]?.y ?? w.year;
  if (made != null && y < made) return { state: 'notyet', step: null, i: -1 };
  if (!j) return { state: 'none', step: null, i: -1 };
  const s = j.steps;
  let i = -1;
  for (let k = 0; k < s.length; k++) if (s[k].y != null && s[k].y! <= y) i = k;
  if (i < 0) return { state: 'none', step: null, i: -1 };
  // A step whose place is not known, or a move whose date is not known before the next dated step: the last place
  // known, but not sure it was still there.
  let unsure = s[i].what === 'unknown';
  for (let k = i + 1; k < s.length && s[k].y == null; k++) unsure = true;
  let at = i;
  while (at >= 0 && !s[at].at) at--;
  if (at < 0) return { state: 'none', step: null, i };
  if (unsure) return { state: 'unsure', step: s[at], i };
  return { state: s[at].what === 'lost' ? 'lost' : 'there', step: s[at], i };
}

/** Where it began: the first step with a place (made, or lying where it was found). */
export const originOf = (j: Journey | null): Step | null => j?.steps.find((s) => s.at && s.what !== 'museum') ?? null;
/** Where it began, for a line of text: made there, or (for a work that lay in the ground) found there, with the year. */
export function beginning(j: Journey | null): { found: boolean; step: Step; year: string } | null {
  const o = originOf(j);
  if (!o) return null;
  // Found somewhere, made where isn't sure (the Rosetta Stone, probably carved for a temple at Sais): where it was found.
  const found = !o.sure && o.what === 'made' ? j!.steps.find((s) => s.what === 'found' && s.at) : null;
  if (found) return { found: true, step: found, year: stepYear(found) };
  if (o.what === 'lost' || o.what === 'found') {
    const f = j!.steps.find((s) => s.what === 'found') ?? o;
    return { found: true, step: f.at ? f : o, year: stepYear(f) };
  }
  return { found: false, step: o, year: stepYear(o) };
}
/** The step a line from the museum goes back to: where it was found when where it was made isn't sure, else where it began. */
export const startOf = (j: Journey | null): Step | null => beginning(j)?.step ?? null;

// ---- Words ---------------------------------------------------------------------------------------------------------
export const ICON: Record<What, string> = { made: '🎨', kept: '🏰', lost: '⛏️', found: '🔎', taken: '⚔️', hidden: '🛡️', museum: '🏛️', unknown: '❔' };
/** What a step says, short: "Made", "Not yet found", "Carried off"… */
export function whatText(s: Step, w?: Work): string {
  switch (s.what) {
    case 'made': return w?.kind === 'painting' ? L('Painted', 'Pintada') : L('Made', 'Hecha');
    case 'kept': return L('Kept', 'Guardada');
    case 'lost': return L('Lost, not yet found', 'Perdida, aún sin encontrar');
    case 'found': return Lc('a work of art', 'Found', 'Hallada');
    case 'taken': return L('Carried off', 'Llevada');
    case 'hidden': return L('Kept safe', 'Puesta a salvo');
    case 'museum': return L('In the museum', 'En el museo');
    default: return L('Where it was isn’t known', 'No se sabe dónde estaba');
  }
}
/** "1503", "about 1470", "196 BC", or "?" for a step with no date. */
export function stepYear(s: Step): string {
  if (s.y == null) return '?';
  return s.c ? Lc('a year', 'about {0}', 'hacia {0}', dateText(s.y)) : dateText(s.y);
}
export const placeOf = (s: Step) => nameIn(s.place[0], s.place[1]);
/** " (probably)" after a step not sure, unless its place already says so ("Probably Berlin", "perhaps at Colmar"). */
const HEDGED = /\b(probabl|perhaps|possibl|quizá|quizás|posiblemente)/i;
export const probably = (s: Step) => (s.sure || HEDGED.test(s.place[0]) || HEDGED.test(s.place[1] || '') ? '' : ` (${L('probably', 'probablemente')})`);
export const noteOf = (s: Step) => (s.note ? nameIn(s.note[0], s.note[1]) : '');

/** The card's line for a work at a date: "In 1000: not yet found, near Rashid". */
export function whereText(where: Where, y: number): string | null {
  const d = dateText(y), st = where.step;
  switch (where.state) {
    case 'notyet': return L('In {0}: not made yet', 'En {0}: aún no estaba hecha', d);
    case 'lost': return L('In {0}: not yet found ({1})', 'En {0}: aún sin encontrar ({1})', d, placeOf(st!));
    case 'there': return L('In {0}: {1}', 'En {0}: {1}', d, `${placeOf(st!)}${probably(st!)}`);
    case 'unsure': return L('In {0}: not known (last known: {1})', 'En {0}: no se sabe (lo último conocido: {1})', d, placeOf(st!));
    default: return null;
  }
}

/**
 * The journey in a work's card: one line per step (its icon, year, what and place, and its note), the step of the
 * Time machine's date marked; a tap on a step's place turns the globe to it.
 */
export function journeyEl(w: Work, j: Journey | null, when: number | null, go: (at: [number, number]) => void): HTMLElement {
  const box = h('div', { class: 'art-journey', 'data-journey': w.id });
  if (!j) {
    box.append(h('p', { class: 'card-note' }, L('Where it was made and how it reached the museum isn’t recorded here yet.', 'Aquí aún no consta dónde se hizo ni cómo llegó al museo.')));
    return box;
  }
  const at = when != null ? whereAt(w, j, when) : null;
  box.append(h('h4', { class: 'art-journey-title' }, `🧭 ${L('Its journey', 'Su recorrido')}`));
  const list = h('ol', { class: 'art-journey-steps' });
  j.steps.forEach((s, k) => {
    const now = at != null && at.i === k && at.state !== 'notyet';
    const place = s.at ? h('button', { type: 'button', class: 'linklike art-journey-place' }, placeOf(s)) : null;
    place?.addEventListener('click', () => go(s.at!));
    list.append(h('li', { class: `art-journey-step${now ? ' now' : ''}${s.sure ? '' : ' unsure'}`, 'data-what': s.what },
      h('span', { class: 'art-journey-icon', 'aria-hidden': 'true' }, ICON[s.what]),
      h('div', { class: 'art-journey-body' },
        h('div', { class: 'art-journey-head' }, h('b', {}, stepYear(s)), ` · ${whatText(s, w)}${probably(s)}`, place ? ': ' : '', place ?? ''),
        noteOf(s) ? h('div', { class: 'art-journey-note' }, noteOf(s)) : null)));
  });
  box.append(list);
  box.append(h('p', { class: 'card-note muted' }, j.hand
    ? L('Written for Mundora from the museums’ and historians’ accounts.', 'Escrito para Mundora a partir de los relatos de los museos y los historiadores.')
    : L('From Wikidata: where it was made or found and the collections it has been in, with their dates when known.', 'De Wikidata: dónde se hizo o se halló y las colecciones en que ha estado, con sus fechas cuando se conocen.')));
  return box;
}

// ---- On the map ------------------------------------------------------------------------------------------------------
/** What the map draws: the open card's work and its journey, or a place's works and where they went or came from. */
export type Focus =
  | { kind: 'work'; w: Work; el: HTMLElement }
  | { kind: 'museum'; m: Museum; works: Work[]; el: HTMLElement }
  | { kind: 'origin'; at: [number, number]; works: Work[]; el: HTMLElement };
let focus: Focus | null = null;
let rerender: () => void = () => {};
/** The card that shows this (its element: the lines go when the card does). */
export function setFocus(f: Focus | null) { focus = f; rerender(); }
export const focusInfo = () => (focus && focus.el.isConnected && !focus.el.closest('[hidden]') ? focus : null);

const GOLD = '#f5c542', INK = 'rgba(20,20,20,0.7)';
/** An arrowhead halfway along a great-circle segment. */
function arrow(rc: RenderCtx, a: [number, number], b: [number, number], color: string) {
  const r = Math.PI / 180;
  // The middle of the great circle, and a point a little before it, for the direction.
  const mid = (t: number): [number, number] => {
    const [l1, p1, l2, p2] = [a[0] * r, a[1] * r, b[0] * r, b[1] * r];
    const d = Math.acos(Math.min(1, Math.max(-1, Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(l2 - l1))));
    if (d < 1e-9) return a;
    const A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    return [Math.atan2(y, x) / r, Math.atan2(z, Math.hypot(x, y)) / r];
  };
  const p = rc.project(...mid(0.5)), q = rc.project(...mid(0.47));
  if (!p || !q || Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.5) return;
  const ang = Math.atan2(p[1] - q[1], p[0] - q[0]), { ctx } = rc;
  ctx.beginPath();
  ctx.moveTo(p[0] + Math.cos(ang) * 6, p[1] + Math.sin(ang) * 6);
  ctx.lineTo(p[0] + Math.cos(ang + 2.5) * 6, p[1] + Math.sin(ang + 2.5) * 6);
  ctx.lineTo(p[0] + Math.cos(ang - 2.5) * 6, p[1] + Math.sin(ang - 2.5) * 6);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
}
function segment(rc: RenderCtx, a: [number, number], b: [number, number], o: { color?: string; width?: number; dash?: boolean; faint?: boolean; arrow?: boolean } = {}) {
  if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) return;
  const { ctx } = rc;
  ctx.save();
  ctx.globalAlpha *= o.faint ? 0.35 : 0.95;
  ctx.beginPath(); rc.path({ type: 'LineString', coordinates: [a, b] } as never);
  ctx.setLineDash([]); ctx.lineWidth = (o.width ?? 2.6) + 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); rc.path({ type: 'LineString', coordinates: [a, b] } as never);
  ctx.setLineDash(o.dash ? [6, 5] : []); ctx.lineWidth = o.width ?? 2.6; ctx.strokeStyle = o.color ?? GOLD; ctx.stroke();
  ctx.setLineDash([]);
  if (o.arrow !== false) arrow(rc, a, b, o.color ?? GOLD);
  ctx.restore();
}
function dot(rc: RenderCtx, at: [number, number], r: number, o: { ring?: boolean; faint?: boolean; color?: string } = {}) {
  const p = rc.project(at[0], at[1]);
  if (!p) return null;
  const { ctx } = rc;
  ctx.save();
  ctx.globalAlpha *= o.faint ? 0.45 : 1;
  ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  if (o.ring) { ctx.lineWidth = 2.5; ctx.strokeStyle = o.color ?? GOLD; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); }
  else { ctx.fillStyle = o.color ?? GOLD; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
  return p;
}

/** A work's journey on the map: the line through its places, oldest first; at a date, the part still to come faint. */
function drawWork(rc: RenderCtx, w: Work, j: Journey) {
  const when = rc.when;
  const at = when != null ? whereAt(w, j, when) : null;
  const pts = j.steps.map((s, k) => ({ s, k })).filter((x) => x.s.at);
  for (let n = 1; n < pts.length; n++) {
    const a = pts[n - 1], b = pts[n];
    // A gap in between (an unknown step, or a move with no date) is dashed; so is a likely place.
    const gap = j.steps.slice(a.k + 1, b.k + 1).some((s) => s.what === 'unknown' || s.y == null) || !b.s.sure || !a.s.sure;
    const later = at != null && at.state !== 'none' && b.k > at.i;
    segment(rc, a.s.at!, b.s.at!, { dash: gap, faint: later });
  }
  // The places, each with its years: where it began bigger, its museum ringed.
  const seen = new Map<string, { p: [number, number]; years: string[]; place: string; k: number }>();
  for (const { s, k } of pts) {
    const key = `${s.at![0].toFixed(2)},${s.at![1].toFixed(2)}`;
    const later = at != null && at.state !== 'none' && k > at.i;
    const p = dot(rc, s.at!, k === pts[0].k ? 7 : s.what === 'museum' && k === j.steps.length - 1 ? 6 : 4.5, { faint: later, ring: s.what === 'lost' });
    if (!p) continue;
    const e = seen.get(key);
    if (e) e.years.push(stepYear(s));
    else seen.set(key, { p, years: [stepYear(s)], place: placeOf(s), k });
  }
  for (const e of seen.values()) {
    rc.labels.add({ text: e.place, sub: e.years.join(', '), x: e.p[0], y: e.p[1], gap: 9, priority: 3000 - e.k, size: 11.5, weight: 750, color: '#fff', halo: 'rgba(0,0,0,0.85)', subColor: GOLD });
  }
  // At a date: where it was then, ringed.
  if (at?.step?.at && at.state !== 'none' && at.state !== 'notyet') {
    const p = rc.project(at.step.at[0], at.step.at[1]);
    if (p) {
      const { ctx } = rc;
      ctx.save(); ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = rc.theme.label;
      if (at.state !== 'there') ctx.setLineDash([4, 3]);
      ctx.stroke(); ctx.restore();
    }
  }
}

/** A place's works and where each came from (a museum) or went (where they were made or found): thin lines. */
function drawFan(rc: RenderCtx, home: [number, number], works: Work[], out: boolean) {
  let n = 0;
  for (const w of works) {
    const o = startOf(journeyOf(w.id));
    if (!o) continue;
    const other = out ? w.museum.at : o.at!;
    segment(rc, out ? home : other, out ? other : home, { width: 1.6, dash: !o.sure, arrow: true });
    const p = dot(rc, other, 4);
    if (p && n++ < 14) rc.labels.add({ text: nameIn(w.name[0], w.name[1]), sub: out ? nameIn(w.museum.name[0], w.museum.name[1]) : `${placeOf(o)} · ${stepYear(o)}`, x: p[0], y: p[1], gap: 7, priority: 2600 - n, size: 10.5, weight: 700, color: '#fff', halo: 'rgba(0,0,0,0.85)', subColor: GOLD });
  }
  dot(rc, home, 7);
}

/** The overlay (registered once, by the art guide): draws what the open card shows. */
export function drawFocus(rc: RenderCtx) {
  const f = focusInfo();
  if (!f || !ready) return;
  if (f.kind === 'work') { const j = journeyOf(f.w.id); if (j) drawWork(rc, f.w, j); }
  else if (f.kind === 'museum') drawFan(rc, f.m.at, f.works, false);
  else drawFan(rc, f.at, f.works, true);
}
export function journeyOverlay(add: (fn: (rc: RenderCtx) => void) => void, render: () => void) {
  rerender = render;
  add(drawFocus);
}
