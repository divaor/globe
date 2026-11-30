// Find it (v0.60.0): everything to put a telescope on one object tonight. Where it is right now, every second (how
// high, which way, its right ascension and declination for setting circles, its hour angle); when it rises, is
// highest and sets; a star-hop from a bright star with a chart turned as the eye, the finder or the eyepiece shows
// the sky; its height through the night; the eyepiece and filter to use and what to expect; a pointing table minute by
// minute; and a phone held against the telescope that shows which way to move.
import { Star, Check, Smartphone, Copy, Sparkles } from 'lucide';
import { h, icon, clear } from '../ui/dom';
import { L, tx, fmtNumber } from '../app/i18n';
import { starName } from './data';
import type { V3 } from './astro';
import * as A from './tonight-astro';
import { fmtRA, fmtDec, pointing, passage, track, stepDir, starHop, finderSpec, viewFlip, bestEyepiece, filterFor, starLimit, angleBetween, type HopStar } from './scope-astro';
import { loadScope, loadFaint, nameOf, catalogueOf, kindOf, iconOf, sizeOf, expect, type Deep, type ScopeData } from './scope-data';
import { telescope, saveTelescope, myScope, onList, toggleList, logSeen, seenCount } from './scope-store';
import { drawChart, frameFor, drawAltitude, drawSteer, type ChartStar, type ChartObj } from './scope-draw';
import { startAim, onAim, calibrate, resetCalibration, steer, type Aim } from './scope-point';
import { type Ctx, IN_DIR, SHORT_DIR, REACH_WORD, conName, darkWindow, upTonight, reachOf, upAt, scopeName } from './scope-views';
import { seenFor, moonCost, skyNote, skyWord } from './scope-yoursky';
import { bestSeen } from './scope-sky';

const pad = (n: number) => String(n).padStart(2, '0');
/** −2h 14m */
const fmtHA = (h: number) => `${h < 0 ? '−' : '+'}${Math.floor(Math.abs(h))}h ${pad(Math.round((Math.abs(h) % 1) * 60) % 60)}m`;

/** A step on the sky as the eye sees it facing that way: up, down, left, right, or between. */
export function dirWord(screen: number): string {
  const k = Math.round((((screen % 360) + 360) % 360) / 45) % 8;
  return [
    () => L('to the right', 'a la derecha'), () => L('up and to the right', 'hacia arriba y a la derecha'), () => L('straight up', 'hacia arriba'), () => L('up and to the left', 'hacia arriba y a la izquierda'),
    () => L('to the left', 'a la izquierda'), () => L('down and to the left', 'hacia abajo y a la izquierda'), () => L('straight down', 'hacia abajo'), () => L('down and to the right', 'hacia abajo y a la derecha'),
  ][k]();
}
/** A distance on the sky by hand at arm's length: a finger is about 2°, three fingers 5°, a fist 10°. */
export function handWord(deg: number): string {
  if (deg < 1.3) return L('less than a finger’s width', 'menos que el ancho de un dedo');
  if (deg < 4) return L('about {0, plural, one {a finger’s} other {# fingers’}} width', '{0, plural, one {un dedo} other {unos # dedos}} de ancho', Math.max(1, Math.round(deg / 2)));
  if (deg < 7.5) return L('about three fingers’ width', 'unos tres dedos de ancho');
  if (deg < 15) return L('about a fist', 'más o menos un puño');
  return L('about {0} fists', 'unos {0} puños', Math.round(deg / 10));
}
/** How high, by hand: "a fist and a half above the horizon". */
const heightWord = (alt: number) => (alt >= 80 ? L('almost straight overhead', 'casi justo arriba')
  : alt >= 55 ? L('high up, about {0}° (two thirds of the way to overhead or more)', 'muy alto, a unos {0}° (dos tercios del camino hacia el cenit o más)', Math.round(alt / 5) * 5)
    : alt < 8 ? L('just above the horizon', 'justo sobre el horizonte')
      : L('{0, plural, one {a fist} other {# fists}} above the horizon', '{0, plural, one {un puño} other {# puños}} sobre el horizonte', Math.max(1, Math.round(alt / 5) / 2)));

export function guideView(ctx: Ctx, id: string, info: { guide: string | null; hop: number; live: number }): HTMLElement {
  const box = h('div', { class: 'scope-guide', 'data-guide': id });
  box.append(h('div', { class: 'muted small' }, L('Loading…', 'Cargando…')));
  void loadScope().then((d) => {
    const o = d.byId.get(id);
    clear(box);
    if (!o) { box.append(h('p', null, L('This object isn’t in the catalogue.', 'Este objeto no está en el catálogo.'))); return; }
    info.guide = id;
    build(ctx, d, o, box, info);
  });
  return box;
}

function build(ctx: Ctx, d: ScopeData, o: Deep, box: HTMLElement, info: { guide: string | null; hop: number; live: number }) {
  const p = ctx.place, scope = myScope(), t = telescope();
  const n = ctx.night, dark = darkWindow(n);
  const win = dark ? upTonight(o, dark, p) : null;
  // The sky behind it at its best tonight: the Moon, the towns' glow and its height all count.
  const seen = seenFor(ctx, o, win);
  const nelm = seen.nelm;
  const r = reachOf(o, scope.aperture, nelm);
  const cat = catalogueOf(o), name = nameOf(o);

  // ---- the head: name, kind, facts, the list, I saw it
  const star = h('button', { type: 'button', class: `pill${onList(o.id) ? ' on' : ''}`, 'data-guide': 'list', 'aria-pressed': String(onList(o.id)) }, icon(Star, 16), onList(o.id) ? L('On my list', 'En mi lista') : L('Add to my list', 'Agregar a mi lista'));
  star.addEventListener('click', () => { toggleList(o.id); ctx.go({ k: 'guide', id: o.id }); });
  const sawBtn = h('button', { type: 'button', class: 'pill', 'data-guide': 'saw' }, icon(Check, 16), seenCount(o.id) ? L('Seen {0}× · log again', 'Visto {0}× · anotar otra vez', seenCount(o.id)) : L('I saw it', 'Lo vi'));
  const sawForm = h('div', { class: 'scope-saw', hidden: true });
  sawBtn.addEventListener('click', () => { sawForm.hidden = !sawForm.hidden; });
  {
    let rating = 2;
    const stars = h('div', { class: 'chip-row' });
    const paintStars = () => { clear(stars); for (const [k, l] of [[1, L('Barely', 'Apenas')], [2, L('Clearly', 'Claramente')], [3, L('Wonderful', 'Maravilloso')]] as const) { const b = h('button', { type: 'button', class: `chip${rating === k ? ' on' : ''}`, 'data-rating': String(k) }, `${'★'.repeat(k)} ${l}`); b.addEventListener('click', () => { rating = k; paintStars(); }); stars.append(b); } };
    paintStars();
    const notes = h('textarea', { class: 'scope-notes', rows: '3', placeholder: L('Notes: what you saw, the eyepiece, the sky…', 'Notas: qué viste, el ocular, el cielo…'), 'data-guide': 'notes' }) as HTMLTextAreaElement;
    const save = h('button', { type: 'button', class: 'pill on', 'data-guide': 'save-log' }, L('Save to my log', 'Guardar en mi registro'));
    save.addEventListener('click', () => {
      const got = logSeen(o.id, { at: new Date().toISOString(), place: p.label, lon: Math.round(p.lon * 10) / 10, lat: Math.round(p.lat * 10) / 10, scope: scopeName(scope, t.preset), rating, notes: notes.value.trim() || undefined }, { m: o.m, c: o.c, t: o.t });
      ctx.toast(got.length ? `${L('Saved', 'Guardado')} · ${got.map((b) => `${b.icon} ${tx({ en: b.en, es: b.es })}`).join(' · ')}` : L('Saved to your observing log', 'Guardado en tu registro de observación'), got.length ? 4000 : 1600);
      ctx.go({ k: 'guide', id: o.id });
    });
    sawForm.append(h('div', { class: 'small' }, L('How did it look?', '¿Cómo se veía?')), stars, notes, save);
  }
  const facts = [kindOf(o), L('in {0}', 'en {0}', conName(d, o.con)), o.mag != null ? L('magnitude {0}', 'magnitud {0}', fmtNumber(o.mag, 1)) : '', sizeOf(o),
    o.card?.ly ? L('{0} light-years away', 'a {0} años luz', fmtNumber(o.card.ly)) : ''].filter(Boolean).join(' · ');
  box.append(
    h('div', { class: 'scope-head' }, h('span', { class: 'scope-icon' }, iconOf(o)),
      h('div', null, h('h3', { class: 'scope-name' }, name), cat && cat !== name ? h('div', { class: 'scope-cat' }, cat) : null, h('div', { class: 'muted small' }, facts))),
    h('div', { class: 'chip-row' }, star, sawBtn), sawForm);
  const reachLine = h('p', { class: `scope-reachline r-${r}`, 'data-guide': 'reach' },
    h('span', { class: `tn-how scope-reach r-${r}` }, REACH_WORD[r]()), ' ',
    t.scope && scope.optics === 'eye' ? L('by eye under a {0} sky', 'a simple vista bajo un cielo {0}', skyWord(ctx.sky.kind))
      : t.scope ? L('in your {0} under a {1} sky', 'con tu {0} bajo un cielo {1}', scopeName(scope, t.preset), skyWord(ctx.sky.kind))
      : L('in a 150 mm telescope under a {0} sky', 'con un telescopio de 150 mm bajo un cielo {0}', skyWord(ctx.sky.kind)), ' ');
  const change = h('button', { type: 'button', class: 'linkish', 'data-guide': 'gear' }, t.scope ? L('Change', 'Cambiar') : L('Set your telescope', 'Configura tu telescopio'));
  change.addEventListener('click', () => ctx.go({ k: 'gear' }));
  reachLine.append(change);
  box.append(reachLine, skyLine(ctx, o, win, seen, r));

  // ---- where it is now (every second)
  const live = h('div', { class: 'scope-live', 'data-guide': 'live' });
  const big = h('div', { class: 'scope-big' });
  const say = h('div', { class: 'scope-say' });
  const coords = h('div', { class: 'scope-coords small' });
  live.append(h('div', { class: 'tn-sub' }, L('Where it is now', 'Dónde está ahora')), big, say, coords);
  box.append(live);
  const pas = passage(o.v, win?.best ?? ctx.jd, p.lon, p.lat);
  const timesLine = h('p', { class: 'small scope-times', 'data-guide': 'times' },
    pas.never ? L('It never rises from here.', 'Nunca sale desde aquí.')
      : pas.always ? L('It never sets from here: it circles the pole. Highest at {0} ({1}° up).', 'Nunca se pone desde aquí: gira alrededor del polo. En lo más alto a las {0} ({1}° de altura).', ctx.time(pas.transit), Math.round(pas.transitAlt))
        : L('Rises {0} · highest at {1} ({2}° up) · sets {3}', 'Sale {0} · en lo más alto a las {1} ({2}° de altura) · se pone {3}', ctx.time(pas.rise), ctx.time(pas.transit), Math.round(pas.transitAlt), ctx.time(pas.set)));
  box.append(timesLine);
  box.append(h('p', { class: 'small scope-best', 'data-guide': 'best' }, win
    ? Math.abs(seen.jd - win.best) > 25 / 1440
      ? L('Best tonight: {0} to {1}; the darkest sky behind it at {2}, {3}.', 'Lo mejor esta noche: de {0} a {1}; el cielo más oscuro detrás a las {2}, {3}.', ctx.time(win.from), ctx.time(win.to), ctx.time(seen.jd), upAt(seen.alt, seen.az))
      : L('Best tonight: {0} to {1}, highest at {2}, {3}.', 'Lo mejor esta noche: de {0} a {1}, en lo más alto a las {2}, {3}.', ctx.time(win.from), ctx.time(win.to), ctx.time(win.best), upAt(win.bestAlt, win.bestAz))
    : dark ? L('Not high enough in the dark hours tonight.', 'Esta noche no sube lo suficiente en las horas oscuras.') : L('The sky doesn’t get dark enough tonight.', 'Esta noche el cielo no oscurece lo suficiente.')));
  const nowPos = () => {
    const jd = ctx.live ? Date.now() / 86400000 + 2440587.5 : ctx.jd;
    const q = pointing(o.v, jd, p.lon, p.lat);
    clear(big); clear(say); clear(coords);
    big.append(h('span', { class: 'scope-alt' }, `${fmtNumber(q.alt, 1)}°`), h('span', { class: 'muted small' }, L('up', 'de altura')),
      h('span', { class: 'scope-az' }, `${fmtNumber(q.az, 1)}°`), h('span', { class: 'muted small' }, `${L('azimuth', 'azimut')} (${SHORT_DIR()[A.compass8(q.az)]})`));
    say.append(q.alt < 0
      ? L('Below the horizon now.', 'Ahora está bajo el horizonte.')
      : L('Face the {0} and look {1}.', 'Mira hacia {0} y levanta la vista {1}.', IN_DIR[A.compass8(q.az)](), heightWord(q.alt)));
    if (q.alt > 0 && q.alt < 15) say.append(' ', L('Low: the air blurs and dims it; it gets better higher up.', 'Bajo: el aire lo nubla y lo apaga; mejora más arriba.'));
    const eq = scope.mount === 'eq', goto = scope.mount === 'goto';
    coords.append(...[
      h('div', null, h('strong', null, L('Right ascension', 'Ascensión recta')), ` ${fmtRA(q.ra)} · `, h('strong', null, L('Declination', 'Declinación')), ` ${fmtDec(q.dec)} `, h('span', { class: 'muted' }, L('(today)', '(hoy)'))),
      h('div', { class: 'muted' }, `J2000: ${fmtRA(q.ra2000)} · ${fmtDec(q.dec2000)}`),
      h('div', null, h('strong', null, L('Hour angle', 'Ángulo horario')), ` ${fmtHA(q.ha)} · `, Math.abs(q.ha) < 0.25 ? L('on the meridian, as high as it gets', 'en el meridiano, lo más alto que llega') : q.ha < 0 ? L('east of the meridian, still climbing', 'al este del meridiano, todavía subiendo') : L('west of the meridian, sinking', 'al oeste del meridiano, bajando')),
      eq ? h('div', { class: 'muted' }, L('Equatorial mount: set the declination circle to the declination, then the hour angle (or the right ascension, once the circle is set on a known star).', 'Montura ecuatorial: pon el círculo de declinación en la declinación y luego el ángulo horario (o la ascensión recta, una vez ajustado el círculo con una estrella conocida).')) : null,
      goto ? h('div', { class: 'muted' }, L('GoTo: after aligning, choose {0} on the hand controller.', 'GoTo: tras alinear, elige {0} en el control de mano.', cat || name)) : null].filter((x): x is HTMLDivElement => !!x));
    info.live++;
  };
  nowPos();
  const timer = window.setInterval(nowPos, 1000);
  ctx.onLeave(() => clearInterval(timer));

  // ---- point with your phone
  const phone = h('div', { class: 'scope-phone', hidden: true, 'data-guide': 'phone-box' });
  const phoneBtn = h('button', { type: 'button', class: 'pill', 'data-guide': 'phone' }, icon(Smartphone, 16), L('Point with your phone', 'Apunta con tu teléfono'));
  phoneBtn.addEventListener('click', () => void startPhone(ctx, o, phone, phoneBtn));
  box.append(h('div', { class: 'chip-row' }, phoneBtn,
    (() => { const b = h('button', { type: 'button', class: 'pill', 'data-guide': 'sky' }, icon(Sparkles, 16), L('See it in the sky', 'Verlo en el cielo')); b.addEventListener('click', () => ctx.inSky(o.id, ctx.live ? undefined : ctx.jd)); return b; })()), phone);

  // ---- the star-hop and its chart
  const hopBox = h('div', { class: 'scope-hop', 'data-guide': 'hop' }, h('div', { class: 'muted small' }, L('Working out a route…', 'Calculando una ruta…')));
  box.append(h('h3', { class: 'sec-title' }, L('Find it: a star-hop', 'Encuéntralo: de estrella en estrella')), hopBox);
  void hopRoute(ctx, d, o, hopBox, info, nelm);

  // ---- its height through the night
  const alt = h('canvas', { class: 'scope-altcurve', role: 'img', 'aria-label': L('Its height through the night', 'Su altura durante la noche') }) as HTMLCanvasElement;
  box.append(h('h3', { class: 'sec-title' }, L('Its height through the night', 'Su altura durante la noche')), alt);
  requestAnimationFrame(() => {
    const alts = n.s.t.map((_, k) => n.s.altOf(o.v, k));
    drawAltitude(alt, Math.min(420, box.clientWidth || 320), 110, n.s.t, alts, n.s.sun, ctx.jd, (j) => ctx.time(j), telescope().red);
  });

  // ---- the view in the eyepiece
  const view = h('div', { class: 'scope-view' });
  const lines: (string | HTMLElement)[] = [];
  if (scope.optics !== 'eye') {
    if (o.dbl) {
      const need = Math.ceil(240 / Math.max(0.3, o.dbl.sep) / 10) * 10;
      lines.push(L('{0} and {1}, {2}″ apart (at {3}°, measured {4}). Use at least ×{5}; the steadier the air, the closer the pair you can split.', '{0} y {1}, a {2}″ (a {3}°, medido en {4}). Usa al menos ×{5}; cuanto más estable el aire, más cercana la pareja que puedes separar.',
        L('magnitude {0}', 'magnitud {0}', fmtNumber(o.dbl.mags[0], 1)), L('magnitude {0}', 'magnitud {0}', fmtNumber(o.dbl.mags[1], 1)), fmtNumber(o.dbl.sep, 1), o.dbl.pa ?? '—', o.dbl.epoch ?? '—', Math.max(need, 20)));
    } else {
      const be = bestEyepiece(scope, o);
      if (be) lines.push(L('Eyepiece: the {0} mm{1}, ×{2}, {3}° of sky ({4}).', 'Ocular: el de {0} mm{1}, ×{2}, {3}° de cielo ({4}).', fmtNumber(be.e.f), be.barlow ? L(' with the Barlow', ' con la Barlow') : '', fmtNumber(be.mag, 0), fmtNumber(be.field, 2),
        !o.sz?.[0] ? L('a small target: more power helps', 'un objetivo pequeño: más aumento ayuda')
          : o.sz[0] / 60 > be.field ? L('it is wider than the field: sweep along it', 'es más ancho que el campo: recórrelo de lado a lado')
            : L('it fills {0}% of the field', 'ocupa el {0}% del campo', Math.max(1, Math.round(((o.sz[0] / 60) / be.field) * 100)))));
      const fl = filterFor(o);
      if (fl) lines.push(fl === 'oiii' ? L('Filter: an OIII filter makes it stand out.', 'Filtro: un filtro OIII lo hace resaltar.') : L('Filter: a UHC (nebula) filter shows more of it.', 'Filtro: un filtro UHC (de nebulosas) muestra más.'));
    }
  }
  lines.push(expect(o, r, scope.optics === 'eye' ? 7 : scope.aperture));
  view.append(...lines.map((x) => h('p', null, x)));
  if (o.card?.text) view.append(h('p', { class: 'muted' }, tx(o.card.text)));
  box.append(h('h3', { class: 'sec-title' }, L('In the eyepiece', 'En el ocular')), view);

  // ---- minute by minute
  box.append(h('h3', { class: 'sec-title' }, L('Minute by minute', 'Minuto a minuto')), minuteTable(ctx, o, win, info));
}

/** The sky behind it: how bright at its best moment, what the Moon costs, and when it is better. */
function skyLine(ctx: Ctx, o: Deep, win: ReturnType<typeof upTonight>, seen: ReturnType<typeof seenFor>, r: ReturnType<typeof reachOf>): HTMLElement {
  const scope = myScope();
  const parts: string[] = [L('The sky behind it at {0}: {1} mag/arcsec², stars to magnitude {2} there.', 'El cielo detrás a las {0}: {1} mag/arcseg², estrellas hasta magnitud {2} ahí.', ctx.time(seen.jd), fmtNumber(seen.sqm, 1), fmtNumber(seen.nelm, 1))];
  if (moonCost(seen) > 0.3) {
    parts.push(L('The Moon, {0}° away, makes it {1} times brighter.', 'La Luna, a {0}°, lo hace {1} veces más brillante.', Math.round(seen.moonSep), fmtNumber(1 + seen.moon, seen.moon < 9 ? 1 : 0)));
    if (win) {
      const dark = bestSeen(ctx.sky.night.filter((m) => m.moonLight === 0), o.v, ctx.sky.glow, win.from, win.to, 8);
      const r2 = dark ? reachOf(o, scope.aperture, dark.nelm) : null;
      if (dark && r2 !== r) parts.push(L('With the Moon down, at {0}: {1}.', 'Con la Luna abajo, a las {0}: {1}.', ctx.time(dark.jd), REACH_WORD[r2!]()));
      else if (!dark) {
        const nm0 = A.nextPhases(ctx.jd, 4).find((x) => x.k === 0);
        if (nm0) parts.push(L('The Moon is up all the while it is well placed tonight: the nights around the new moon ({0}) are darker.', 'La Luna está arriba durante todo el tiempo en que se ve bien esta noche: las noches cercanas a la luna nueva ({0}) son más oscuras.', ctx.day(nm0.jd)));
      }
    }
  }
  const note = skyNote(o, seen, ctx.sky);
  if (note && moonCost(seen) <= 0.8) parts.push(L('It is {0}: it looks better higher up.', 'Está {0}: se ve mejor más arriba.', note));
  const more = h('button', { type: 'button', class: 'linkish', 'data-guide': 'your-sky' }, L('Your sky', 'Tu cielo'));
  more.addEventListener('click', () => ctx.go({ k: 'sky' }));
  return h('p', { class: 'small scope-skyline', 'data-guide': 'skyline' }, parts.join(' '), ' ', more);
}

/** The star-hop: words, then a chart turned three ways. */
async function hopRoute(ctx: Ctx, d: ScopeData, o: Deep, box: HTMLElement, info: { hop: number }, nelm: number) {
  const scope = myScope(), t = telescope();
  const fs = finderSpec(scope.optics === 'binoculars' ? 'finder8x50' : scope.optics === 'eye' ? 'none' : scope.finder, nelm);
  const optical = !fs.rings && scope.finder !== 'none' && scope.optics !== 'eye';
  const faint = optical || scope.optics === 'binoculars' ? await loadFaint().catch(() => []) : [];
  const p = ctx.place, jd = ctx.jd;
  const zen = A.zenithJ2000(jd, p.lon, p.lat);
  const seen = (v: V3) => pointing(v, jd, p.lon, p.lat).alt > 5;
  const hopMax = optical || scope.optics === 'binoculars' ? fs.field * 0.8 : 5;
  const faintest = optical || scope.optics === 'binoculars' ? Math.min(7.5, fs.limit - 0.5) : Math.min(5.5, nelm - 0.5);
  const cand: (HopStar & { hip?: number })[] = [];
  for (const s of d.sky.stars) cand.push({ v: s.v, mag: s.mag, i: cand.length, hip: s.hip });
  for (const s of faint) if (s.mag <= faintest) cand.push({ v: s.v, mag: s.mag, i: cand.length });
  const path = starHop(o.v, cand, { hop: hopMax, faintest, startMax: 3.2, reach: 40, seen });
  clear(box);
  const steps = h('ol', { class: 'scope-steps', 'data-guide': 'steps' });
  const nameStar = (k: number): string => {
    const c = cand[k];
    const s = c.hip != null ? d.sky.byHip.get(c.hip) : null;
    if (s && (s.name || d.sky.info.has(s.hip) || s.desig)) return starName(d.sky, s);
    return L('a magnitude {0} star', 'una estrella de magnitud {0}', fmtNumber(c.mag, 1));
  };
  info.hop = path.length;
  if (!path.length) {
    steps.append(h('li', null, L('No bright star to start from is up near it now: use the chart and the numbers above.', 'Ahora no hay una estrella brillante cerca desde donde empezar: usa la carta y los números de arriba.')));
  } else {
    const first = cand[path[0]], fp = pointing(first.v, jd, p.lon, p.lat);
    steps.append(h('li', null, L('Start at {0}, a bright star (magnitude {1}) {2}.', 'Empieza en {0}, una estrella brillante (magnitud {1}) {2}.', nameStar(path[0]), fmtNumber(first.mag, 1), upAt(fp.alt, fp.az)),
      optical ? ` ${L('Centre it in the finder.', 'Céntrala en el buscador.')}` : fs.rings ? ` ${L('Put it in the middle ring.', 'Ponla en el anillo central.')}` : ''));
    const all = [...path.map((k) => cand[k].v), o.v];
    for (let k = 1; k < all.length; k++) {
      const st = stepDir(all[k - 1], all[k], zen);
      const field = optical ? ` (${L('{0} of the finder’s field', '{0} del campo del buscador', fieldFrac(st.dist / fs.field))})` : '';
      const where = L('{0}° {1}, {2}{3}', '{0}° {1}, {2}{3}', fmtNumber(st.dist, 1), dirWord(st.screen), handWord(st.dist), field);
      if (k < all.length - 1) steps.append(h('li', null, L('Move {0}, to {1}.', 'Muévete {0}, hasta {1}.', where, nameStar(path[k]))));
      else steps.append(h('li', null, h('strong', null, L('{0} is {1} from there.', '{0} está {1} desde ahí.', nameOf(o), where)),
        ` ${L('Centre that spot in the finder, then look in your lowest-power eyepiece.', 'Centra ese punto en el buscador y luego mira por tu ocular de menor aumento.')}`));
    }
    steps.append(h('li', { class: 'muted small' }, L('Directions are as your eyes see the sky right now, facing it with the ground below. The sky turns, so they change through the night.', 'Las direcciones son como tus ojos ven el cielo ahora mismo, de frente y con el suelo abajo. El cielo gira, así que cambian durante la noche.')));
  }
  // The chart: as the eye sees the sky, in the finder, in the eyepiece.
  const tabs = h('div', { class: 'chip-row scope-chart-tabs' });
  const canvas = h('canvas', { class: 'scope-chart', role: 'img', 'data-guide': 'chart' }) as HTMLCanvasElement;
  const note = h('div', { class: 'muted small' });
  const stars: ChartStar[] = [];
  for (const s of d.sky.stars) stars.push({ v: s.v, mag: s.mag, bv: s.bv, label: s.mag <= 4.6 && (s.name || d.sky.info.has(s.hip) || s.desig) ? starName(d.sky, s) : undefined });
  const fainter = await loadFaint().catch(() => []);
  for (const s of fainter) stars.push({ v: s.v, mag: s.mag, bv: s.bv });
  const paint = () => {
    const mode = telescope().chart;
    clear(tabs);
    for (const [k, l] of [['eye', L('As the eye sees it', 'Como lo ve el ojo')], ['finder', L('In the finder', 'En el buscador')], ['eyepiece', L('In the eyepiece', 'En el ocular')]] as const) {
      const b = h('button', { type: 'button', class: `chip${mode === k ? ' on' : ''}`, 'data-chart': k }, l);
      b.addEventListener('click', () => { saveTelescope({ chart: k }); paint(); });
      tabs.append(b);
    }
    const route = path.map((k) => cand[k].v);
    const flip = viewFlip(mode, scope);
    const be = bestEyepiece(scope, o);
    const epField = be?.field ?? 1;
    let frame: { centre: V3; fov: number };
    let faintestShown = 8;
    if (mode === 'eyepiece') { frame = { centre: o.v, fov: Math.max(0.15, epField * 1.15) }; faintestShown = 8; }
    else if (mode === 'finder') { frame = { centre: o.v, fov: optical ? fs.field * 1.2 : 12 }; faintestShown = Math.min(8, fs.limit); }
    else frame = frameFor([...route, o.v], optical ? fs.field * 1.6 : 12);
    if (mode === 'eye') faintestShown = Math.min(8, Math.max(5.5, starLimit(7, nelm) + (frame.fov < 20 ? 1.5 : 0)));
    const circles: { r: number; label: string; dashed?: boolean }[] = [];
    if (mode !== 'eye' && fs.rings) for (const rr of fs.rings) circles.push({ r: rr, label: `${rr}°` });
    if (mode === 'finder' && optical) circles.push({ r: fs.field, label: L('finder', 'buscador'), dashed: true });
    if (mode !== 'eye' && be) circles.push({ r: be.field, label: `×${Math.round(be.mag)}` });
    if (mode === 'eye' && optical) circles.push({ r: fs.field, label: L('finder', 'buscador'), dashed: true });
    // Up: the zenith as the sky stands now (an equatorial mount's charts: north up).
    const up = scope.mount === 'eq' && mode !== 'eye' ? [0, 0, 1] as V3 : zen;
    const objs: ChartObj[] = d.deep.filter((x) => x !== o && x.t !== 'double' && angleBetween(x.v, frame.centre) < frame.fov).slice(0, 80)
      .map((x) => ({ v: x.v, sz: x.sz, label: x.m ? `M${x.m}` : x.c ? `C${x.c}` : x.mag != null && x.mag < 10 ? x.id : undefined, color: 'rgba(150,200,255,0.7)' }));
    objs.push({ v: o.v, sz: o.sz, label: nameOf(o), color: '#ffd479', target: true });
    const w = Math.min(460, box.clientWidth || 340);
    drawChart(canvas, w, Math.round(w * 0.86), {
      centre: frame.centre, fov: frame.fov, up, rot180: flip.rot180, mirror: flip.mirror, stars, faintest: faintestShown, objects: objs,
      route: mode === 'eyepiece' ? undefined : [...route, o.v], circles, north: [0, 0, 1], red: telescope().red,
      note: `${fmtNumber(frame.fov, frame.fov < 2 ? 2 : 0)}°`,
    });
    note.textContent = [
      mode === 'eye' ? L('Up is straight up from the horizon, as you see it now.', 'Arriba es hacia el cenit, como lo ves ahora.') : '',
      flip.rot180 ? L('Turned upside down, as your {0} shows it.', 'Girada de cabeza, como la muestra tu {0}.', mode === 'finder' ? L('finder', 'buscador') : L('telescope', 'telescopio')) : '',
      flip.mirror ? L('Mirrored, as the star diagonal shows it.', 'Reflejada, como la muestra el diagonal.') : '',
      L('Stars to magnitude {0}.', 'Estrellas hasta magnitud {0}.', fmtNumber(faintestShown, 1)),
    ].filter(Boolean).join(' ');
  };
  box.append(steps, tabs, canvas, note);
  requestAnimationFrame(paint);
}
const fieldFrac = (f: number) => (f < 0.35 ? L('a third', 'un tercio') : f < 0.6 ? L('half', 'la mitad') : f < 0.85 ? L('three quarters', 'tres cuartos') : L('about all', 'casi todo'));

/** The pointing table: altitude and azimuth every 1, 5, 15 or 30 minutes through the dark hours (or from now). */
function minuteTable(ctx: Ctx, o: Deep, win: ReturnType<typeof upTonight>, info: { live: number }): HTMLElement {
  const box = h('div', { class: 'scope-minutes' });
  let step = 5;
  const chips = h('div', { class: 'chip-row' });
  const table = h('div', { class: 'scope-table', role: 'table', 'data-guide': 'table' });
  const copy = h('button', { type: 'button', class: 'pill', 'data-guide': 'copy-table' }, icon(Copy, 15), L('Copy the table', 'Copiar la tabla'));
  const p = ctx.place;
  const range = (): [number, number] => {
    const dark = darkWindow(ctx.night) ?? [ctx.night.w[0], ctx.night.w[1]];
    const from = Math.max(ctx.jd, win?.from ?? dark[0]) - 1 / 1440, to = win?.to ?? dark[1];
    return to > from ? [from, Math.min(to, from + 0.5)] : [ctx.jd, ctx.jd + 2 / 24];
  };
  let rows: ReturnType<typeof track> = [];
  const paint = () => {
    clear(chips); clear(table);
    for (const s of [1, 5, 15, 30]) {
      const b = h('button', { type: 'button', class: `chip${step === s ? ' on' : ''}`, 'data-step': String(s) }, L('{0} min', '{0} min', s));
      b.addEventListener('click', () => { step = s; paint(); });
      chips.append(b);
    }
    const [a, b] = range();
    rows = track(o.v, a, b, p.lon, p.lat, step);
    table.append(h('div', { class: 'scope-tr scope-th', role: 'row' }, h('span', null, L('Local time', 'Hora local')), h('span', null, L('Altitude', 'Altura')), h('span', null, L('Azimuth', 'Azimut')), h('span', null, L('Toward', 'Hacia'))));
    const now = Date.now() / 86400000 + 2440587.5;
    let cur: HTMLElement | null = null;
    for (const r of rows) {
      const isNow = Math.abs(r.jd - now) < step / 2880;
      const el = h('div', { class: `scope-tr${r.alt < 0 ? ' below' : ''}${isNow ? ' now' : ''}`, role: 'row' },
        h('span', null, ctx.time(r.jd)), h('span', null, `${fmtNumber(r.alt, 1)}°`), h('span', null, `${fmtNumber(r.az, 1)}°`), h('span', null, SHORT_DIR()[A.compass8(r.az)]));
      if (isNow) cur = el;
      table.append(el);
    }
    if (cur) requestAnimationFrame(() => { table.scrollTop = Math.max(0, cur!.offsetTop - table.clientHeight / 3); });
    info.live++;
  };
  copy.addEventListener('click', () => {
    const text = [`${nameOf(o)} · ${ctx.place.label}`, ...rows.map((r) => `${ctx.time(r.jd)}\t${r.alt.toFixed(1)}°\t${r.az.toFixed(1)}°\t${SHORT_DIR()[A.compass8(r.az)]}`)].join('\n');
    void navigator.clipboard?.writeText(text).then(() => ctx.toast(L('Copied', 'Copiado'), 1200), () => {});
  });
  paint();
  box.append(h('p', { class: 'muted small' }, L('Altitude above the horizon and azimuth from north toward east, the air’s bending included. The highlighted row is now.', 'Altura sobre el horizonte y azimut desde el norte hacia el este, con la refracción del aire incluida. La fila resaltada es ahora.')), chips, table, copy);
  return box;
}

/** Steering with the phone: an arrow and words, every moment; a correction on something bright. */
async function startPhone(ctx: Ctx, o: Deep, box: HTMLElement, btn: HTMLElement) {
  if (!box.hidden) { box.hidden = true; return; }
  const ok = await startAim();
  if (!ok) { ctx.toast(L('This device can’t tell which way it points (or the permission was refused).', 'Este dispositivo no puede saber hacia dónde apunta (o se negó el permiso).'), 3500); return; }
  box.hidden = false;
  clear(box);
  const arrow = h('canvas', { class: 'scope-arrow', 'data-guide': 'arrow' }) as HTMLCanvasElement;
  const words = h('div', { class: 'scope-steer', 'data-guide': 'steer' });
  const p = ctx.place;
  // The moment the guide shows: now, or the time chosen in Tonight's sky.
  const when = () => (ctx.live ? Date.now() / 86400000 + 2440587.5 : ctx.jd);
  // Something bright to correct the compass on: the Moon if it is up, else the target itself.
  const m = A.moonAt(when(), p.lon, p.lat);
  const cal = h('button', { type: 'button', class: 'pill', 'data-guide': 'calibrate' }, m.alt > 5 ? L('Point at the Moon and tap here', 'Apunta a la Luna y toca aquí') : L('Point at {0} and tap here', 'Apunta a {0} y toca aquí', nameOf(o)));
  cal.addEventListener('click', () => {
    const jd = when();
    const tgt = m.alt > 5 ? A.moonAt(jd, p.lon, p.lat) : pointing(o.v, jd, p.lon, p.lat);
    if (calibrate(tgt.alt, tgt.az)) ctx.toast(L('Corrected: the arrow now allows for this phone’s compass.', 'Corregido: la flecha ahora tiene en cuenta la brújula de este teléfono.'), 2500);
  });
  const reset = h('button', { type: 'button', class: 'linkish small' }, L('Forget the correction', 'Olvidar la corrección'));
  reset.addEventListener('click', () => resetCalibration());
  box.append(h('p', { class: 'muted small' }, L('Hold the phone flat against the telescope’s tube, its back toward the sky, and follow the arrow. Phone compasses are rough: correct it on something bright first.', 'Sostén el teléfono plano contra el tubo del telescopio, con la parte de atrás hacia el cielo, y sigue la flecha. Las brújulas de los teléfonos son aproximadas: corrígela primero con algo brillante.')),
    h('div', { class: 'scope-steerbox' }, arrow, words), h('div', { class: 'chip-row' }, cal, reset));
  const off = onAim((a: Aim) => {
    const jd = when();
    const q = pointing(o.v, jd, p.lon, p.lat);
    const s = steer(a, q);
    drawSteer(arrow, 120, s.turn, s.raise, s.off, telescope().red);
    clear(words);
    words.append(...[s.off < 2 ? h('strong', null, L('On target: look in the finder.', 'En el objetivo: mira por el buscador.'))
      : h('span', null, [Math.abs(s.turn) >= 1 ? (s.turn > 0 ? L('turn right {0}°', 'gira a la derecha {0}°', Math.round(s.turn)) : L('turn left {0}°', 'gira a la izquierda {0}°', Math.round(-s.turn))) : '',
        Math.abs(s.raise) >= 1 ? (s.raise > 0 ? L('raise {0}°', 'sube {0}°', Math.round(s.raise)) : L('lower {0}°', 'baja {0}°', Math.round(-s.raise))) : ''].filter(Boolean).join(' · ')),
    h('div', { class: 'muted small' }, L('Phone: {0}° up, {1}°. Target: {2}° up, {3}°.', 'Teléfono: {0}° de altura, {1}°. Objetivo: {2}° de altura, {3}°.', Math.round(a.alt), Math.round(a.az), Math.round(q.alt), Math.round(q.az))),
    a.absolute ? null : h('div', { class: 'muted small' }, L('This phone gives no true north: correct it on the Moon or a bright star.', 'Este teléfono no da el norte verdadero: corrígelo con la Luna o una estrella brillante.'))].filter((x): x is HTMLElement => !!x));
  });
  ctx.onLeave(off);
  btn.classList.add('on');
}
