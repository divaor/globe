// A point and its other side (v0.70.0): tap anywhere, or search for coordinates, in any mode of the map. The point,
// its antipode (straight through the Earth's centre) and the great circle through both are drawn; on the globe, a
// line runs from the point into the Earth towards the other side. Its card says where the point is in every way of
// writing coordinates (each one copied with a tap), what is there and on the other side (land or sea, how high or
// deep, the nearest city), the trip through the Earth, the sun and the time on both sides, how fast the ground spins
// there, gravity, and where a compass points.
import { geoDistance } from 'd3-geo';
import { Info, LocateFixed, ArrowLeftRight, Copy } from 'lucide';
import { h, icon } from '../ui/dom';
import { L, fmtNumber, lang, nm } from '../app/i18n';
import { loadJSON } from '../data/store';
import { subsolarPoint } from '../layers/sun';
import { declination, type WMM } from '../earth/wmm';
import { loadDepths, heightAt, oceanAt, OCEAN_NAMES, type Depths } from '../ocean/depth';
import { antipode, fmtDecimal, fmtDms, fmtDdm, fmtSigned, fmtUtm, toMgrs, toPlusCode, type LatLon } from './coords';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { InfoRow, RenderCtx } from '../layers/types';

const D = Math.PI / 180;
const A_KM = 6378.137, B_KM = 6356.752314245, E2 = 0.00669437999013, OMEGA = 7.2921159e-5;
const POINT = '#ff6b6b', OTHER = '#4dabf7';

export interface PointHost {
  app: App; shell: Shell;
  bar(title: string, hint: string, value: string, extra: HTMLElement[]): void;
  btn(ic: Parameters<typeof icon>[0], label: string, fn: () => void): HTMLElement;
  /** Inside the Earth, to dig down at the point. */
  dig: ((lon: number, lat: number) => void) | null;
}

// ---- What the point is ----------------------------------------------------------------------------------------------

/** Distance from the Earth's centre (km) at a latitude, on the WGS 84 ellipsoid. */
export function radiusAt(lat: number): number {
  const c = Math.cos(lat * D), s = Math.sin(lat * D);
  return Math.sqrt(((A_KM * A_KM * c) ** 2 + (B_KM * B_KM * s) ** 2) / ((A_KM * c) ** 2 + (B_KM * s) ** 2));
}
/** Normal gravity (m/s²) at sea level at a latitude (Somigliana, WGS 84). */
export const gravityAt = (lat: number) => { const s2 = Math.sin(lat * D) ** 2; return (9.7803253359 * (1 + 0.00193185265241 * s2)) / Math.sqrt(1 - E2 * s2); };
/** How fast the ground goes round the Earth's axis (km/h). */
export const spinAt = (lat: number) => (OMEGA * 3600 * A_KM * Math.cos(lat * D)) / Math.sqrt(1 - E2 * Math.sin(lat * D) ** 2);
/** Length (km) of one degree of longitude and of latitude there. */
export const degreeKm = (lat: number): [number, number] => {
  const s2 = Math.sin(lat * D) ** 2;
  const n = A_KM / Math.sqrt(1 - E2 * s2), m = (A_KM * (1 - E2)) / (1 - E2 * s2) ** 1.5;
  return [n * Math.cos(lat * D) * D, m * D];
};

/** Hours of daylight on a day (the sun's declination dec), with the sun's disc and the air's bending (−0.833°). */
export function dayLength(lat: number, dec: number): number {
  const c = (Math.sin(-0.833 * D) - Math.sin(lat * D) * Math.sin(dec * D)) / (Math.cos(lat * D) * Math.cos(dec * D));
  return c <= -1 ? 24 : c >= 1 ? 0 : (2 * Math.acos(c)) / D / 15;
}
/** The sun's height (degrees) at a place now; sub: the point under the sun. */
export const sunHeight = (lat: number, lon: number, sub: [number, number]) =>
  Math.asin(Math.sin(lat * D) * Math.sin(sub[1] * D) + Math.cos(lat * D) * Math.cos(sub[1] * D) * Math.cos((lon - sub[0]) * D)) / D;
/** The sun's time (hours, 0–24) at a longitude: noon when the sun is highest. */
export const sunTime = (lon: number, sub: [number, number]) => (((12 + (lon - sub[0]) / 15) % 24) + 24) % 24;

const hm = (hours: number) => { const m = Math.round(hours * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dur = (hours: number) => {
  const m = Math.round(hours * 60);
  return m >= 1440 ? L('24 h: the sun does not set', '24 h: el sol no se pone') : m <= 0 ? L('none: the sun does not rise', 'nada: el sol no sale') : L('{0} h {1} min', '{0} h {1} min', Math.floor(m / 60), m % 60);
};
const km = (v: number) => `${fmtNumber(v, v < 10 ? 1 : 0)} km`;

/** The days of a year when the sun is straight overhead at a latitude (none outside the tropics). */
function overheadDays(lat: number, year: number): Date[] {
  if (Math.abs(lat) > 23.44) return [];
  const out: Date[] = [];
  let prev = subsolarPoint(new Date(Date.UTC(year, 0, 1, 12)))[1] - lat;
  for (let d = 1; d <= 365; d++) {
    const t = new Date(Date.UTC(year, 0, 1 + d, 12));
    const v = subsolarPoint(t)[1] - lat;
    if ((v >= 0) !== (prev >= 0)) out.push(Math.abs(v) < Math.abs(prev) ? t : new Date(Date.UTC(year, 0, d, 12)));
    prev = v;
  }
  return out;
}

// ---- The tool --------------------------------------------------------------------------------------------------------

export function pointTool(host: PointHost) {
  const { app, shell } = host;
  let p: LatLon | null = null;
  let depths: Depths | null = null, wmm: WMM | null = null;
  const loadExtras = () => {
    if (!depths) void loadDepths().then((d) => { depths = d; if (p) card(); }).catch(() => {});
    if (!wmm) void loadJSON<{ wmm: WMM }>('earth/magnetic.json').then((m) => { wmm = m.wmm; if (p) card(); }).catch(() => {});
  };

  /** A country, or the sea, at a point; with the nearest city. */
  const where = (lat: number, lon: number) => {
    const id = app.renderer.countryAt(lon, lat);
    const m = id ? app.data.meta[id] : null;
    let best: { name: string; d: number; country: string } | null = null;
    for (const c of app.data.cities) {
      if (c.pop < 50000) continue;
      const d = geoDistance([lon, lat], [c.lon, c.lat]) * 6371;
      if (!best || d < best.d) best = { name: nm(c.name, c.es), d, country: c.country };
    }
    const cm = best ? app.data.meta[best.country] : null;
    return { id, name: m ? nm(m.n, m.es) : null, sea: m ? null : OCEAN_NAMES[oceanAt(lon, lat)](), city: best && { ...best, countryName: cm ? nm(cm.n, cm.es) : '' } };
  };
  const height = (lat: number, lon: number) => {
    if (!depths) return null;
    const c = heightAt(depths, lon, lat);
    return c.mean;
  };

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); shell.toast(L('Copied: {0}', 'Copiado: {0}', text)); } catch { prompt(L('Copy it:', 'Cópialo:'), text); }
  };

  /** The coordinates in every way of writing them, each copied with a tap. */
  const formats = (at: LatLon) => {
    const rows: [string, string | null][] = [
      [L('Decimal degrees', 'Grados decimales'), fmtDecimal(at)],
      [L('For other apps', 'Para otras apps'), fmtSigned(at)],
      [L('Degrees, minutes, seconds', 'Grados, minutos, segundos'), fmtDms(at)],
      [L('Degrees and minutes (GPS)', 'Grados y minutos (GPS)'), fmtDdm(at)],
      ['UTM', fmtUtm(at)],
      ['MGRS', toMgrs(at[0], at[1])],
      ['Plus Code', toPlusCode(at[0], at[1])],
    ];
    return h('div', { class: 'pt-formats' }, rows.filter(([, v]) => v).map(([label, v]) => {
      const b = h('button', { type: 'button', class: 'pt-format', title: L('Copy', 'Copiar'), 'aria-label': `${label}: ${v} (${L('copy', 'copiar')})` },
        h('span', { class: 'pt-format-label' }, label), h('span', { class: 'pt-format-value' }, v!), icon(Copy, 14));
      b.addEventListener('click', () => void copy(v!));
      return b;
    }));
  };

  const card = () => {
    if (!p) return;
    const [lat, lon] = p, o = antipode(p);
    const here = where(lat, lon), there = where(o[0], o[1]);
    const sub = subsolarPoint(new Date());
    const hHere = height(lat, lon), hThere = height(o[0], o[1]);
    const place = (w: ReturnType<typeof where>, alt: number | null) => {
      const what = w.name ?? L('The sea: {0}', 'El mar: {0}', w.sea!);
      const tall = alt == null ? '' : alt < 0 ? L('about {0} m deep', 'unos {0} m de profundidad', fmtNumber(Math.round(-alt / 10) * 10)) : L('about {0} m above the sea', 'unos {0} m sobre el mar', fmtNumber(Math.round(alt / 10) * 10));
      return [what, tall].filter(Boolean).join(' · ');
    };
    const near = (w: ReturnType<typeof where>) => w.city ? L('{0} km from {1} ({2})', 'a {0} km de {1} ({2})', fmtNumber(Math.round(w.city.d)), w.city.name, w.city.countryName) : '';
    const dayHere = dayLength(lat, sub[1]), dayThere = dayLength(o[0], sub[1]);
    const g = gravityAt(lat), gEq = gravityAt(0), gPole = gravityAt(90);
    const [dLon, dLat] = degreeKm(lat);
    const rows: InfoRow[] = [
      { icon: '📍', label: L('Here', 'Aquí'), value: place(here, hHere) },
      ...(near(here) ? [{ icon: '🏙️', label: L('Nearest city', 'Ciudad más cercana'), value: near(here) }] : []),
      { icon: '🔄', label: L('The other side', 'El otro lado'), value: `${place(there, hThere)} · ${fmtDecimal(o, 4)}` },
      ...(near(there) ? [{ icon: '🏙️', label: L('Nearest city there', 'Ciudad más cercana allí'), value: near(there) }] : []),
      { icon: '🕳️', label: L('Straight through the Earth', 'Atravesando la Tierra'), value: L('{0} through the centre', '{0} por el centro', km(2 * radiusAt(lat))) },
      { icon: '⏱️', label: L('Falling through a tunnel', 'Cayendo por un túnel'), value: L('about 38 minutes, without air', 'unos 38 minutos, sin aire') },
      { icon: '🌍', label: L('Around the surface', 'Por la superficie'), value: L('about 20,000 km: half the way round', 'unos 20 000 km: media vuelta') },
      { icon: '🕛', label: L('Sun time', 'Hora solar'), value: L('{0} here, {1} there: always 12 hours apart', '{0} aquí, {1} allí: siempre 12 horas de diferencia', hm(sunTime(lon, sub)), hm(sunTime(o[1], sub))) },
      { icon: '☀️', label: L('Daylight today', 'Luz del día hoy'), value: L('{0} here, {1} there', '{0} aquí, {1} allí', dur(dayHere), dur(dayThere)) },
      { icon: '📐', label: L('The sun at noon today', 'El sol a mediodía hoy'), value: L('{0}° above the horizon', '{0}° sobre el horizonte', fmtNumber(Math.max(-90, 90 - Math.abs(lat - sub[1])), 0)) },
      { icon: '💨', label: L('The ground spins at', 'El suelo gira a'), value: L('{0} km/h around the Earth’s axis', '{0} km/h alrededor del eje de la Tierra', fmtNumber(Math.round(spinAt(lat)))) },
      { icon: '⚖️', label: L('Gravity', 'Gravedad'), value: L('{0} m/s²: you weigh {1}% less at the equator, {2}% more at a pole', '{0} m/s²: pesas un {1}% menos en el ecuador y un {2}% más en un polo', fmtNumber(g, 3), fmtNumber(((g - gEq) / g) * 100, 2), fmtNumber(((gPole - g) / g) * 100, 2)) },
      { icon: '📏', label: L('One degree here', 'Un grado aquí'), value: L('{0} of longitude, {1} of latitude', '{0} de longitud, {1} de latitud', km(dLon), km(dLat)) },
      { icon: '↕️', label: L('To the equator', 'Al ecuador'), value: L('{0}; to the {1} Pole {2}', '{0}; al Polo {1} {2}', km(Math.abs(lat) * dLat), lat >= 0 ? L('North', 'Norte') : L('South', 'Sur'), km((90 - Math.abs(lat)) * dLat)) },
    ];
    if (wmm && Math.abs(lat) < 89) {
      const now = new Date(), year = now.getUTCFullYear() + (now.getUTCMonth() + 0.5) / 12;
      const dec = declination(wmm, lon, lat, year);
      rows.push({ icon: '🧭', label: L('A compass here', 'Una brújula aquí'), value: Math.abs(dec) < 0.5 ? L('points to true north', 'apunta al norte verdadero') : dec > 0 ? L('points {0}° east of true north', 'apunta {0}° al este del norte verdadero', fmtNumber(Math.abs(dec), 1)) : L('points {0}° west of true north', 'apunta {0}° al oeste del norte verdadero', fmtNumber(Math.abs(dec), 1)) });
    }
    const notes: string[] = [];
    const zone = Math.abs(lat) < 23.44 ? L('In the tropics.', 'En los trópicos.') : Math.abs(lat) < 66.56 ? (lat > 0 ? L('Between the Tropic of Cancer and the Arctic Circle.', 'Entre el trópico de Cáncer y el círculo polar ártico.') : L('Between the Tropic of Capricorn and the Antarctic Circle.', 'Entre el trópico de Capricornio y el círculo polar antártico.')) : (lat > 0 ? L('Inside the Arctic Circle: days without night in summer, and nights without day in winter.', 'Dentro del círculo polar ártico: días sin noche en verano y noches sin día en invierno.') : L('Inside the Antarctic Circle: days without night in summer, and nights without day in winter.', 'Dentro del círculo polar antártico: días sin noche en verano y noches sin día en invierno.'));
    const days = overheadDays(lat, new Date().getUTCFullYear());
    const fmtDay = (d: Date) => d.toLocaleDateString(lang(), { day: 'numeric', month: 'long', timeZone: 'UTC' });
    notes.push(days.length ? `${zone} ${days.length > 1 ? L('The sun is straight overhead at noon twice a year: about {0} and {1}.', 'El sol está justo encima a mediodía dos veces al año: hacia el {0} y el {1}.', fmtDay(days[0]), fmtDay(days[1])) : L('The sun is straight overhead at noon once a year: about {0}.', 'El sol está justo encima a mediodía una vez al año: hacia el {0}.', fmtDay(days[0]))}` : zone);
    notes.push(L('On the other side the seasons are the opposite: when it is summer here, it is winter there.', 'En el otro lado las estaciones son las contrarias: cuando aquí es verano, allí es invierno.'));
    if (here.id && there.id) notes.push(L('Land with land on its other side: only about one place in seven on land has that.', 'Tierra con tierra en su otro lado: solo uno de cada siete lugares en tierra lo tiene.'));
    else if (here.id || there.id) notes.push(L('Most land has sea on its other side, because the oceans cover most of the Earth.', 'Casi toda la tierra tiene mar en su otro lado, porque los océanos cubren la mayor parte de la Tierra.'));
    notes.push(L('The tunnel: a fall without air straight through the centre takes about 38 minutes (Klotz, 2015, with the Earth’s real density). If the Earth were equally dense all through, any straight tunnel, through the centre or not, would take 42 minutes.', 'El túnel: una caída sin aire en línea recta por el centro dura unos 38 minutos (Klotz, 2015, con la densidad real de la Tierra). Si la Tierra fuera igual de densa por dentro, cualquier túnel recto, pase o no por el centro, tardaría 42 minutos.'));
    const links: { label: string; onClick: () => void }[] = [
      { label: L('Go to the other side', 'Ir al otro lado'), onClick: () => fly(o) },
      { label: L('Swap the two points', 'Cambiar los dos puntos'), onClick: () => set(o[1], o[0]) },
    ];
    if (host.dig) links.push({ label: L('The layers on the way down', 'Las capas en el camino'), onClick: () => { const at = p!; stop(); host.dig!(at[1], at[0]); } });
    const full = () => { expanded = true; shell.card.showCustom('📍', fmtDecimal(p!, 4), here.name ?? here.sea ?? '', rows, links, notes, undefined, formats(p!)); };
    // On a phone, a strip first, so the point stays in sight; a tap on it opens the whole card.
    if (!expanded && matchMedia('(max-width: 720px)').matches) shell.card.showStrip(h('span', { class: 'flag-emoji' }, '📍'), fmtDecimal(p, 4), [rows[0], rows[2], rows[4]], full);
    else full();
  };
  let expanded = false;

  /** The camera on a point; on the globe a little off it, so the way down to the centre shows. */
  const fly = (to: LatLon) => {
    const v = app.renderer.view, flat = v.current.kind === 'flat';
    if (flat) { app.flyTo(to[1], to[0]); return; }
    // Off to one side and towards the equator: the line from the point to the centre is a diagonal of its own.
    const lat = to[0] - 20 * Math.sign(to[0] || 1);
    app.flyTo(to[1] - 28, Math.max(-75, Math.min(75, lat)), Math.min(Math.max(v.zoom, 1.2), 2.2));
  };

  const update = () => {
    host.bar(L('A point and its other side', 'Un punto y su otro lado'), p ? L('Tap anywhere to move the point. Its card has the coordinates and more.', 'Toca cualquier lugar para mover el punto. Su tarjeta tiene las coordenadas y más.') : L('Tap a place on the map, or search for coordinates.', 'Toca un lugar del mapa o busca unas coordenadas.'),
      p ? fmtDecimal(p, 4) : '', [
        host.btn(LocateFixed, L('Where I am', 'Donde estoy'), () => locate()),
        ...(p ? [
          host.btn(ArrowLeftRight, L('The other side', 'El otro lado'), () => fly(antipode(p!))),
          host.btn(Info, L('All about it', 'Todo sobre él'), () => { expanded = true; card(); }),
        ] : []),
      ]);
  };

  /** The device's location, once (not kept). */
  const locate = () => {
    if (!navigator.geolocation) { shell.toast(L('This device cannot tell where it is.', 'Este dispositivo no puede decir dónde está.')); return; }
    navigator.geolocation.getCurrentPosition((pos) => { set(pos.coords.longitude, pos.coords.latitude); fly([pos.coords.latitude, pos.coords.longitude]); },
      () => shell.toast(L('The location is not available.', 'La ubicación no está disponible.')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  const set = (lon: number, lat: number) => {
    expanded = false;
    p = [Math.max(-90, Math.min(90, lat)), ((((lon + 180) % 360) + 360) % 360) - 180];
    loadExtras();
    update(); card();
    app.renderer.requestRender();
  };
  const stop = () => { p = null; shell.card.hide(); };

  const marker = (rc: RenderCtx, at: LatLon, colour: string, text: string) => {
    const s = rc.project(at[1], at[0]);
    if (!s) return;
    const { ctx } = rc;
    // The map's names keep off the marker.
    rc.labels.reserve(s[0] - 13, s[1] - 13, s[0] + 13, s[1] + 13);
    ctx.beginPath(); ctx.arc(s[0], s[1], 11, 0, Math.PI * 2); ctx.fillStyle = colour + '44'; ctx.fill();
    ctx.beginPath(); ctx.arc(s[0], s[1], 6, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    rc.labels.add({ text, x: s[0], y: s[1] - 26, priority: 2100, size: 13, weight: 800, color: '#fff', halo: 'rgba(0,0,0,0.85)' });
  };

  return {
    id: 'point',
    fly,
    start: () => { p = null; update(); },
    stop,
    tap: (lon: number, lat: number) => set(lon, lat),
    set,
    /** Tests read this. */
    get point() { return p; },
    overlay: (rc: RenderCtx) => {
      if (!p) return;
      const { ctx, path } = rc, o = antipode(p);
      // The great circle through both (a meridian): two halves, each 20,000 km.
      ctx.beginPath();
      path({ type: 'LineString', coordinates: [[p[1], p[0]], [p[1], 89.999 * Math.sign(p[0] || 1)], [o[1], 89.999 * Math.sign(p[0] || 1)], [o[1], o[0]], [o[1], -89.999 * Math.sign(p[0] || 1)], [p[1], -89.999 * Math.sign(p[0] || 1)], [p[1], p[0]]] } as never);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
      // On the globe: the way down, from the point towards the centre (and the other side behind it).
      const s = rc.project(p[1], p[0]);
      if (s && rc.view.current.kind === 'globe' && !rc.view.morphing) {
        const c = rc.view.projection.translate();
        const len = Math.hypot(c[0] - s[0], c[1] - s[1]);
        if (len > 24) {
          const g = ctx.createLinearGradient(s[0], s[1], c[0], c[1]);
          g.addColorStop(0, POINT); g.addColorStop(1, OTHER);
          ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(c[0], c[1]);
          ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.setLineDash([4, 5]); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(c[0], c[1], 4, 0, Math.PI * 2); ctx.fillStyle = '#ffd43b'; ctx.fill();
          rc.labels.add({ text: L('{0} to the other side', '{0} al otro lado', km(2 * radiusAt(p[0]))), x: (s[0] + c[0]) / 2, y: (s[1] + c[1]) / 2 - 12, priority: 2050, size: 12, weight: 700, color: '#ffd43b', halo: 'rgba(0,0,0,0.85)' });
        }
      }
      marker(rc, o, OTHER, L('The other side', 'El otro lado'));
      marker(rc, p, POINT, L('Your point', 'Tu punto'));
    },
  };
}
