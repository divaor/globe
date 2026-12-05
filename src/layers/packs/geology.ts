// The rocks below (v0.72.0): five filters for the ground under our feet.
// - Peel the Earth: its layers, one at a time, from CRUST1.0 (a 1° model of the crust, Laske et al. 2013): the oceans'
//   water, the ice sheets, the sediments, the upper, middle and lower crust, and how deep the mantle starts.
// - Rock types at the surface: GLiM, the Global Lithological Map (Hartmann & Moosdorf 2012), on a 0.5° grid; a tap asks
//   Macrostrat's geological map for the rock there.
// - Rocks by age: Macrostrat's geological map tiles, coloured by age on the geological time scale.
// - Fossils: GBIF's fossil specimens from the world's museums, binned in hexagons, by group; famous fossil sites.
// - Mines and minerals: the USGS's major mineral deposits of the world, by commodity and by how they formed.
import type { App } from '../../app/app';
import type { LayerDef, LayerInstance, LayerTapUi, LayerHit, RenderCtx } from '../types';
import type { GLRaster, RasterTexture } from '../../engine/gl';
import type { TileSource } from '../../engine/tiles';
import { DetailMosaic } from '../../engine/detail';
import { fmtNumber, L, Lc, lang } from '../../app/i18n';
import { LC } from '../context';
import { outside } from '../../data/outside';
import { h } from '../../ui/dom';
import { abgr, ramp, canvasOf } from '../paint';
import {
  PEELS, peelOf, loadCrust, columnAt, crustReady, crustThickness, columnBar, kmText, ROCKS, rockOf, familyName, loadRocks, rocksGrid, rockAt,
  macrostratAt, ageText, PERIODS, periodOf, loadDeposits, KINDS, GROUPS, commodityName, isElement, RESOURCE, FOSSIL_GROUPS, CLASS_NAMES, SITES,
  FAMOUS_ROCKS, coordText, type Deposits, type PeelId, type Family,
} from '../../geology/data';

let APP: App | null = null;
let GL: GLRaster | null = null;
const atlas = () => window.atlas;

/** Whether the card is still open (a slow answer does not reopen a card the reader closed). */
const cardOpen = () => { const el = document.querySelector<HTMLElement>('.country-card'); return !!el && !el.hidden; };
let tapSeq = 0;

/** A 1 × 1 transparent picture, drawn under a detail mosaic so the coarse world picture does not show in its gaps. */
let empty: RasterTexture | null = null;
const emptyTex = () => (empty ??= GL!.upload(canvasOf(1, 1, () => null), null));

async function bitmap(url: string): Promise<ImageBitmap> {
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/** The nearest of some points to a tap, within 16 px. */
function nearest<T>(items: T[], at: (t: T) => [number, number], ui: LayerTapUi): T | null {
  let best: T | null = null, bd = 16 * 16;
  for (const it of items) {
    const [lon, lat] = at(it);
    const p = ui.project(lon, lat);
    if (!p) continue;
    const d = (p[0] - ui.x) ** 2 + (p[1] - ui.y) ** 2;
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}

// ---- Peel the Earth ------------------------------------------------------------------------------------------------

/** Places to name on each layer: [lon, lat, name]; the number under each is the model's, there. */
const PEEL_PLACES: Record<PeelId, [number, number, () => string][]> = {
  water: [[142.5, 11.5, () => L('Mariana Trench', 'Fosa de las Marianas')], [-150, -15, () => L('The Pacific', 'El Pacífico')], [-29.5, 0.5, () => L('Mid-Atlantic Ridge', 'Dorsal mesoatlántica')]],
  ice: [[107.5, -72.5, () => L('East Antarctica', 'Antártida Oriental')], [-40.5, 72.5, () => L('Greenland', 'Groenlandia')], [-110.5, -79.5, () => L('West Antarctica', 'Antártida Occidental')]],
  sediments: [[48.5, 49.5, () => L('Caspian basin', 'Cuenca del Caspio')], [89.5, 17.5, () => L('Bay of Bengal', 'Golfo de Bengala')], [-91.5, 26.5, () => L('Gulf of Mexico', 'Golfo de México')], [34.5, 43.5, () => L('Black Sea', 'Mar Negro')], [-29.5, 0.5, () => L('Mid-Atlantic Ridge', 'Dorsal mesoatlántica')]],
  upper: [[85.5, 33.5, () => L('Tibet', 'Tíbet')], [-68.5, -18.5, () => L('The Andes', 'Los Andes')], [-150, -15, () => L('The Pacific', 'El Pacífico')], [-90.5, 55.5, () => L('Canadian Shield', 'Escudo canadiense')]],
  middle: [[85.5, 33.5, () => L('Tibet', 'Tíbet')], [-65.5, -20.5, () => L('The Andes', 'Los Andes')], [-150, -15, () => L('The Pacific', 'El Pacífico')]],
  lower: [[85.5, 33.5, () => L('Tibet', 'Tíbet')], [-71.5, -14.5, () => L('The Andes', 'Los Andes')], [-18.5, 64.5, () => L('Iceland', 'Islandia')], [-150, -15, () => L('The Pacific', 'El Pacífico')]],
  mantle: [[79.5, 35.5, () => L('Tibet', 'Tíbet')], [-68.5, -18.5, () => L('The Andes', 'Los Andes')], [-150, -15, () => L('The Pacific', 'El Pacífico')], [-18.5, 64.5, () => L('Iceland', 'Islandia')], [-29.5, 0.5, () => L('Mid-Atlantic Ridge', 'Dorsal mesoatlántica')]],
};
const peelTex = new Map<string, RasterTexture>();

const earthLayers: LayerDef = {
  id: 'earth-layers', category: 'earth', icon: '🧅', kind: 'raster', defaultOpacity: 0.85, stackOrder: 2,
  name: { en: 'Peel the Earth: its layers', es: 'Pela la Tierra: sus capas' },
  desc: { en: 'The Earth’s skin, one layer at a time: the oceans’ water, the ice sheets, the sediments, the upper, middle and lower crust, and how deep the mantle starts, coloured by how thick each is. Tap anywhere for the whole column there.', es: 'La piel de la Tierra, capa por capa: el agua de los océanos, los mantos de hielo, los sedimentos, la corteza superior, media e inferior, y a qué profundidad empieza el manto, coloreados según su grosor. Toca cualquier lugar para ver la columna entera.' },
  keywords: 'peel layers crust sediments moho mantle ice sheet ocean thickness geology onion pelar capas corteza sedimentos manto hielo grosor geologia cebolla',
  credit: 'CRUST1.0 (Laske, Masters, Ma and Pasyanos, 2013)',
  options: [{ id: 'peel', label: { en: 'Layer', es: 'Capa' }, type: 'select', default: 'sediments', choices: [
    { value: 'water', icon: '🌊', label: { en: '1 · The oceans’ water', es: '1 · El agua de los océanos' } },
    { value: 'ice', icon: '🧊', label: { en: '2 · The ice sheets', es: '2 · Los mantos de hielo' } },
    { value: 'sediments', icon: '🏜️', label: { en: '3 · The sediments', es: '3 · Los sedimentos' } },
    { value: 'upper', icon: '🪨', label: { en: '4 · The upper crust', es: '4 · La corteza superior' } },
    { value: 'middle', icon: '🟫', label: { en: '5 · The middle crust', es: '5 · La corteza media' } },
    { value: 'lower', icon: '⬛', label: { en: '6 · The lower crust', es: '6 · La corteza inferior' } },
    { value: 'mantle', icon: '🔥', label: { en: '7 · Down to the mantle', es: '7 · Hasta el manto' } },
  ] }],
  async load(ctx) { if (!ctx.gl) throw new Error('WebGL2 is needed for this filter'); GL = ctx.gl; await loadCrust(); },
  raster(_rc, inst) {
    if (!GL || !crustReady()) return null;
    const p = peelOf(String(inst.options.peel));
    let tex = peelTex.get(p.id);
    if (!tex) {
      const min = p.id === 'mantle' ? -1 : 0.04;
      tex = GL.upload(canvasOf(360, 180, (i) => {
        const c = columnAt(-179.5 + (i % 360), 89.5 - Math.floor(i / 360))!;
        const v = p.value(c);
        return v > min ? ramp(p.stops, v, 225) : null;
      }), null);
      peelTex.set(p.id, tex);
    }
    return [{ texture: tex, opacity: inst.opacity }];
  },
  labels(rc, inst) {
    const p = peelOf(String(inst.options.peel));
    for (const [lon, lat, name] of PEEL_PLACES[p.id]) {
      const c = columnAt(lon, lat), pt = rc.project(lon, lat);
      if (!c || !pt) continue;
      const v = p.value(c);
      rc.labels.add({ text: name(), sub: p.id === 'mantle' ? L('{0} down', 'a {0}', kmText(v)) : v < 0.04 ? L('almost none', 'casi nada') : kmText(v), x: pt[0], y: pt[1], priority: 760, size: 11.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  tap(lon, lat, inst, ui) {
    const c = columnAt(lon, lat);
    if (!c) return false;
    const p = peelOf(String(inst.options.peel)), k = PEELS.indexOf(p);
    const rows = PEELS.slice(0, 6).filter((x) => x.value(c) >= 0.04).map((x) => ({ label: x.name(), value: kmText(x.value(c)), icon: x.e }));
    rows.push({ label: L('The mantle starts', 'El manto empieza'), value: L('{0} below sea level', '{0} bajo el nivel del mar', kmText(c.moho)), icon: '🔥' });
    rows.push({ label: L('The crust in all', 'La corteza en total'), value: kmText(crustThickness(c)), icon: '📏' });
    const extra = h('div', { class: 'geo-card-bar' }, columnBar(c, k - 1), h('p', { class: 'muted small' }, L('Top to bottom, to scale: water, ice, sediments, the three crusts, the mantle.', 'De arriba abajo, a escala: agua, hielo, sedimentos, las tres cortezas, el manto.')));
    ui.card('🧅', L('The layers here', 'Las capas aquí'), coordText(lon, lat), rows, [
      { label: L('🧅 Peel it in The rocks below', '🧅 Pelarla en Las rocas bajo nosotros'), onClick: () => void atlas()?.rocks.peelAt(lon, lat) },
      { label: L('⛏️ Dig down from here', '⛏️ Excavar desde aquí'), onClick: () => void atlas()?.inside.digAt(lon, lat) },
    ], [p.text(), L('The model averages each 1° square (about 110 km), so a deep trench or a high peak reads shallower or lower than it is.', 'El modelo promedia cada cuadro de 1° (unos 110 km), así que una fosa profunda o una cumbre alta salen menos hondas o altas de lo que son.')], undefined, extra);
    return true;
  },
  legend(inst) {
    const p = peelOf(String(inst.options.peel)), k = PEELS.indexOf(p), next = PEELS[k + 1];
    const last = p.stops[p.stops.length - 1][0], mid = p.stops[Math.floor(p.stops.length / 2)][0];
    return {
      kind: 'gradient', title: `${k + 1}/7 · ${p.name()} · ${p.id === 'mantle' ? L('how deep it starts, below sea level', 'a qué profundidad empieza, bajo el nivel del mar') : L('how thick', 'qué grosor')}`,
      stops: p.stops.map(([, c]) => c), min: kmText(p.stops[0][0]), mid: kmText(mid), max: kmText(last),
      note: `${p.text()} ${p.id === 'mantle' ? '' : L('Clear where there is none.', 'Transparente donde no hay.')}`,
      actions: [
        ...(next ? [{ icon: '🧅', label: L('Peel it: show the next layer', 'Pelarla: ver la capa siguiente'), primary: true, onClick: () => APP?.setOption('earth-layers', 'peel', next.id) }] : []),
        ...(k > 0 ? [{ icon: '↩️', label: L('Back to the layer above', 'Volver a la capa de arriba'), onClick: () => APP?.setOption('earth-layers', 'peel', PEELS[k - 1].id) }] : []),
        { icon: '🪨', label: L('The rocks below', 'Las rocas bajo nosotros'), onClick: () => void atlas()?.rocks.open('peel') },
      ],
    };
  },
};

// ---- Rock types at the surface -------------------------------------------------------------------------------------

const FAMILIES: Record<string, Family[]> = { sedimentary: ['sedimentary'], igneous: ['volcanic', 'plutonic'], metamorphic: ['metamorphic'] };
const rockTex = new Map<string, RasterTexture>();
const shown = (family: Family, show: string) => show === 'all' ? true : (FAMILIES[show] ?? []).includes(family);

function famousTap(ui: LayerTapUi): boolean {
  const f = nearest(FAMOUS_ROCKS, (r) => [r.lon, r.lat], ui);
  if (!f) return false;
  ui.card(f.e, f.name(), coordText(f.lon, f.lat), [], [{ label: L('⛏️ Dig down from here', '⛏️ Excavar desde aquí'), onClick: () => void atlas()?.inside.digAt(f.lon, f.lat) }], [f.text()]);
  return true;
}
function drawFamous(rc: RenderCtx) {
  const { ctx } = rc;
  for (const f of FAMOUS_ROCKS) {
    const p = rc.project(f.lon, f.lat);
    if (!p) continue;
    ctx.beginPath(); ctx.moveTo(p[0], p[1] - 6); ctx.lineTo(p[0] + 6, p[1]); ctx.lineTo(p[0], p[1] + 6); ctx.lineTo(p[0] - 6, p[1]); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1.5; ctx.fill(); ctx.stroke();
  }
}
function famousLabels(rc: RenderCtx) {
  for (const f of FAMOUS_ROCKS) {
    const p = rc.project(f.lon, f.lat);
    if (p) rc.labels.add({ text: `${f.e} ${f.name()}`, x: p[0], y: p[1], gap: 8, priority: 700, size: 11, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
  }
}

/** The local geological map's rock at a point, added to a card once Macrostrat answers. */
function withMacrostrat(lon: number, lat: number, show: (rows: { label: string; value: string; icon: string }[], done: boolean) => void) {
  const my = ++tapSeq;
  show([{ label: L('The local geological map', 'El mapa geológico local'), value: L('Asking Macrostrat…', 'Consultando Macrostrat…'), icon: '🗺️' }], false);
  void macrostratAt(lon, lat).then((r) => {
    if (my !== tapSeq || !cardOpen()) return;
    if (!r) { show([{ label: L('The local geological map', 'El mapa geológico local'), value: L('No unit mapped here', 'Ninguna unidad cartografiada aquí'), icon: '🗺️' }], true); return; }
    const rows = [{ label: L('The local geological map', 'El mapa geológico local'), value: r.strat ?? r.name, icon: '🗺️' }];
    if (r.lith) rows.push({ label: L('Rocks', 'Rocas'), value: r.lith, icon: '🪨' });
    if (r.ma) rows.push({ label: L('Age', 'Edad'), value: `${periodOf((r.ma[0] + r.ma[1]) / 2).name()} · ${r.ma[0] < 0.001 ? L('up to {0}', 'hasta {0}', ageText(r.ma[1])) : `${ageText(r.ma[0])} – ${ageText(r.ma[1])}`}`, icon: '⏳' });
    show(rows, true);
  }).catch(() => { if (my === tapSeq && cardOpen()) show([{ label: L('The local geological map', 'El mapa geológico local'), value: L('Could not reach Macrostrat', 'No se pudo consultar Macrostrat'), icon: '🗺️' }], true); });
}

const rockTypes: LayerDef = {
  id: 'rock-types', category: 'earth', icon: '🪨', kind: 'raster', defaultOpacity: 0.85, stackOrder: 2,
  name: { en: 'Rock types at the surface', es: 'Tipos de roca en la superficie' },
  desc: { en: 'The main rock at the surface everywhere on land, under the soil: sediments, limestone, basalt, granite, metamorphic rock and more, grouped as sedimentary, igneous and metamorphic. Tap for the rock and the local geological map.', es: 'La roca principal en la superficie de toda la tierra firme, bajo el suelo: sedimentos, caliza, basalto, granito, roca metamórfica y más, agrupados en sedimentarias, ígneas y metamórficas. Toca para ver la roca y el mapa geológico local.' },
  keywords: 'rocks rock types lithology geology granite basalt limestone sandstone sedimentary igneous metamorphic rocas tipos de roca litologia geologia granito basalto caliza arenisca sedimentaria ignea metamorfica',
  credit: 'GLiM, the Global Lithological Map (Hartmann and Moosdorf, 2012), CC BY 3.0; at a tap, Macrostrat (CC BY 4.0)',
  options: [{ id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
    { value: 'all', label: { en: 'All rock types', es: 'Todos los tipos de roca' } },
    { value: 'sedimentary', icon: '🏜️', label: { en: 'Sedimentary: laid down in layers', es: 'Sedimentarias: depositadas en capas' } },
    { value: 'igneous', icon: '🌋', label: { en: 'Igneous: cooled from magma', es: 'Ígneas: enfriadas del magma' } },
    { value: 'metamorphic', icon: '💎', label: { en: 'Metamorphic: changed by heat and pressure', es: 'Metamórficas: transformadas por calor y presión' } },
  ] }],
  async load(ctx) { if (!ctx.gl) throw new Error('WebGL2 is needed for this filter'); GL = ctx.gl; await loadRocks(); },
  raster(_rc, inst) {
    const g = rocksGrid();
    if (!GL || !g) return null;
    const show = String(inst.options.show ?? 'all');
    let tex = rockTex.get(show);
    if (!tex) {
      const cols = new Array<number | null>(17).fill(null);
      for (const r of ROCKS) if (r.code !== 'nd' && r.code !== 'wb' && shown(r.family, show)) cols[r.n] = abgr(r.color, r.code === 'ig' ? 120 : 230);
      // Twice the grid's size, without smoothing, so each cell keeps its colour when the texture is blended.
      const small = canvasOf(720, 360, (i) => cols[g[i]] ?? null);
      const big = document.createElement('canvas');
      big.width = 1440; big.height = 720;
      const c2 = big.getContext('2d')!;
      c2.imageSmoothingEnabled = false;
      c2.drawImage(small, 0, 0, 1440, 720);
      tex = GL.upload(big, null);
      rockTex.set(show, tex);
    }
    return [{ texture: tex, opacity: inst.opacity }];
  },
  drawOverlay(rc) { drawFamous(rc); },
  labels(rc) { famousLabels(rc); },
  tap(lon, lat, _inst, ui) {
    if (famousTap(ui)) return true;
    const r = rockOf(rockAt(lon, lat));
    if (!r || r.code === 'nd' || r.code === 'wb') return false;
    const base = [{ label: L('Family', 'Familia'), value: familyName(r.family) || r.name(), icon: r.family === 'sedimentary' ? '🏜️' : r.family === 'metamorphic' ? '💎' : r.family === 'other' ? '🧊' : '🌋' }];
    const notes = [r.text(), L('The map shows the main rock of squares about 55 km wide; the local map, where it exists, is much finer.', 'El mapa muestra la roca principal de cuadros de unos 55 km; el mapa local, donde existe, es mucho más fino.')];
    withMacrostrat(lon, lat, (more) => ui.card('🪨', r.name(), coordText(lon, lat), [...base, ...more], [{ label: L('⛏️ Dig down from here', '⛏️ Excavar desde aquí'), onClick: () => void atlas()?.inside.digAt(lon, lat) }], notes));
    return true;
  },
  legend(inst) {
    const show = String(inst.options.show ?? 'all');
    const items = ROCKS.filter((r) => r.code !== 'nd' && r.code !== 'wb' && shown(r.family, show)).map((r) => ({ color: r.color, label: r.name() }));
    return {
      kind: 'categories', title: L('The main rock at the surface', 'La roca principal en la superficie'), items,
      note: L('Sedimentary rocks cover about two thirds of the land, but they are a thin skin: below them, the crust is mostly igneous and metamorphic. ◆ famous rocks.', 'Las rocas sedimentarias cubren unas dos terceras partes de la tierra, pero son una piel fina: debajo, la corteza es sobre todo ígnea y metamórfica. ◆ rocas famosas.'),
      actions: [{ icon: '⏳', label: L('Rocks by age', 'Rocas por edad'), onClick: () => void APP?.activate('rocks-age') }, { icon: '🪨', label: L('The rocks below', 'Las rocas bajo nosotros'), onClick: () => void atlas()?.rocks.open('rocks') }],
    };
  },
};

// ---- Rocks by age (Macrostrat) -------------------------------------------------------------------------------------

const MACROSTRAT: TileSource = {
  id: 'macrostrat-carto', kind: 'rgb', minZoom: 0, maxZoom: 14,
  url: (z, x, y) => `https://tiles.macrostrat.org/carto/${z}/${x}/${y}.png`,
  credit: 'Macrostrat geological map (CC BY 4.0)',
};
/** The world picture: zoom 1's four Mercator tiles, laid out by latitude and longitude. */
async function macrostratWorld(): Promise<HTMLCanvasElement> {
  const tiles = await Promise.all([[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => bitmap(MACROSTRAT.url(1, x, y)).then((b) => ({ x, y, b }))));
  const T = tiles[0].b.width, merc = document.createElement('canvas');
  merc.width = 2 * T; merc.height = 2 * T;
  const m = merc.getContext('2d')!;
  for (const t of tiles) { m.drawImage(t.b, t.x * T, t.y * T); t.b.close(); }
  const W = 2 * T, H = T, out = document.createElement('canvas');
  out.width = W; out.height = H;
  const o = out.getContext('2d')!;
  for (let y = 0; y < H; y++) {
    const lat = ((90 - ((y + 0.5) * 180) / H) * Math.PI) / 180;
    if (Math.abs(lat) > 1.4844) continue;
    const my = ((1 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / Math.PI) / 2) * 2 * T;
    o.drawImage(merc, 0, my, W, 1, 0, y, W, 1);
  }
  return out;
}

const rocksAge: LayerDef = {
  id: 'rocks-age', category: 'earth', icon: '⏳', kind: 'raster', defaultOpacity: 0.9, stackOrder: 2,
  name: { en: 'Rocks by age: the geological map', es: 'Rocas por edad: el mapa geológico' },
  desc: { en: 'The world’s geological maps joined into one, coloured by the age of the rocks at the surface, from the last ice age to over 2.5 billion years; lines are faults. Zoom in for more detail; tap for the rock and its age.', es: 'Los mapas geológicos del mundo unidos en uno, coloreados por la edad de las rocas en la superficie, de la última glaciación a más de 2500 millones de años; las líneas son fallas. Acércate para ver más detalle; toca para ver la roca y su edad.' },
  keywords: 'geological map geology rock age period jurassic cretaceous precambrian faults macrostrat mapa geologico geologia edad roca periodo jurasico cretacico precambrico fallas',
  credit: 'Macrostrat geological map, compiled from many geological surveys (CC BY 4.0)',
  async load(ctx, inst) {
    if (!ctx.gl) throw new Error('WebGL2 is needed for this filter');
    GL = ctx.gl;
    void loadRocks().catch(() => null);
    inst.state.tex = GL.upload(await macrostratWorld(), null);
  },
  raster(rc, inst) {
    const tex = inst.state.tex as RasterTexture | undefined;
    if (!tex || !GL) return null;
    const m = (inst.state.mosaic ??= new DetailMosaic(GL, MACROSTRAT, 1)) as DetailMosaic;
    const detail = m.update(rc.view, 2, LC.requestRender);
    return [{ texture: detail ? emptyTex() : tex, opacity: inst.opacity, detail }];
  },
  onDeactivate(inst) { (inst.state.mosaic as DetailMosaic | undefined)?.free(); inst.state.mosaic = undefined; },
  tap(lon, lat, _inst, ui) {
    if (rocksGrid() && rockAt(lon, lat) === 0) return false;
    const my = ++tapSeq;
    ui.card('⏳', L('The rock here', 'La roca aquí'), coordText(lon, lat), [{ label: L('The local geological map', 'El mapa geológico local'), value: L('Asking Macrostrat…', 'Consultando Macrostrat…'), icon: '🗺️' }]);
    void macrostratAt(lon, lat).then((r) => {
      if (my !== tapSeq || !cardOpen()) return;
      if (!r) { ui.card('⏳', L('The rock here', 'La roca aquí'), coordText(lon, lat), [], [], [L('No geological unit is mapped here.', 'No hay ninguna unidad geológica cartografiada aquí.')]); return; }
      const old = r.ma ? r.ma[1] : null, per = old != null ? periodOf((r.ma![0] + r.ma![1]) / 2) : null;
      const rows = [];
      if (r.lith) rows.push({ label: L('Rocks', 'Rocas'), value: r.lith, icon: '🪨' });
      if (r.ma) rows.push({ label: L('Age', 'Edad'), value: r.ma[0] < 0.001 ? L('up to {0}', 'hasta {0}', ageText(r.ma[1])) : `${ageText(r.ma[0])} – ${ageText(r.ma[1])}`, icon: '⏳' });
      if (per) rows.push({ label: Lc('geology', 'Period', 'Periodo'), value: per.name(), icon: '🗓️' });
      ui.card('⏳', r.strat ?? r.name, coordText(lon, lat), rows, [{ label: L('⛏️ Dig down from here', '⛏️ Excavar desde aquí'), onClick: () => void atlas()?.inside.digAt(lon, lat) }],
        [L('From Macrostrat, which joins the geological maps of many surveys; the names are theirs, in English.', 'De Macrostrat, que une los mapas geológicos de muchos servicios geológicos; los nombres son suyos, en inglés.')]);
    }).catch(() => { if (my === tapSeq && cardOpen()) ui.card('⏳', L('The rock here', 'La roca aquí'), coordText(lon, lat), [], [], [L('Could not reach Macrostrat', 'No se pudo consultar Macrostrat')]); });
    return true;
  },
  legend() {
    return {
      kind: 'categories', title: L('The age of the rocks at the surface', 'La edad de las rocas en la superficie'),
      items: PERIODS.map((p) => ({ color: p.color, label: `${p.name()} · ${p.to >= 1000 ? `${fmtNumber(p.from / 1000, 1)}–${fmtNumber(p.to / 1000, 1)}` : `${fmtNumber(p.from, p.from < 10 ? 1 : 0)}–${fmtNumber(p.to, p.to < 10 ? 1 : 0)}`} ${p.to >= 1000 ? L('billion years', 'mil millones de años') : L('million years', 'millones de años')}` })),
      note: L('Colours follow the geological time scale; the maps of each country use their own shades. The sea floor too: youngest at the ridges where it is made, older away from them. Thin lines are faults. Zoom in for more detail.', 'Los colores siguen la escala del tiempo geológico; los mapas de cada país usan sus propios tonos. También el fondo del mar: más joven en las dorsales donde se forma, más antiguo lejos de ellas. Las líneas finas son fallas. Acércate para ver más detalle.'),
      actions: [{ icon: '🪨', label: L('Rock types', 'Tipos de roca'), onClick: () => void APP?.activate('rock-types') }],
    };
  },
};

// ---- Fossils (GBIF) ------------------------------------------------------------------------------------------------

const gbifTile = (z: number, x: number, y: number, key: number | null) =>
  `https://api.gbif.org/v2/map/occurrence/density/${z}/${x}/${y}@1x.png?srs=EPSG:4326&basisOfRecord=FOSSIL_SPECIMEN&bin=hex&hexPerTile=${z === 0 ? 72 : 48}&style=purpleYellow.poly${key ? `&taxonKey=${key}` : ''}`;
const groupOf = (inst: LayerInstance) => FOSSIL_GROUPS.find((g) => g.id === inst.options.group) ?? FOSSIL_GROUPS[0];
function fossilSource(key: number | null): TileSource {
  return { id: `gbif-fossils-${key ?? 'all'}`, kind: 'rgb', minZoom: 0, maxZoom: 12, scheme: 'geo', url: (z, x, y) => gbifTile(z, x, y, key), credit: 'GBIF.org' };
}
async function fossilWorld(inst: LayerInstance) {
  const g = groupOf(inst);
  if (inst.state.key === g.id && inst.state.tex) return;
  const [a, b] = await Promise.all([bitmap(gbifTile(0, 0, 0, g.key)), bitmap(gbifTile(0, 1, 0, g.key))]);
  const c = document.createElement('canvas');
  c.width = a.width * 2; c.height = a.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(a, 0, 0); ctx.drawImage(b, a.width, 0);
  a.close(); b.close();
  inst.state.tex = GL!.upload(c, inst.state.tex as RasterTexture | null);
  (inst.state.mosaic as DetailMosaic | undefined)?.free();
  inst.state.mosaic = new DetailMosaic(GL!, fossilSource(g.key), 1);
  inst.state.key = g.id;
  inst.state.error = undefined;
}

const PERIOD_ALIASES: Record<string, string> = { Pennsylvanian: 'Carboniferous', Mississippian: 'Carboniferous' };
const classNames = new Map<string, Promise<string>>();
const className = (key: string) => {
  let p = classNames.get(key);
  if (!p) {
    p = outside(`https://api.gbif.org/v1/species/${key}`).then((r) => (r.ok ? r.json() : null)).then((j: { canonicalName?: string } | null) => j?.canonicalName ?? '').catch(() => '');
    classNames.set(key, p);
  }
  return p.then((n) => (n ? (CLASS_NAMES[n]?.() ?? n) : ''));
};
interface Facets { count: number; facets: { field: string; counts: { name: string; count: number }[] }[] }

function siteCard(s: (typeof SITES)[number], ui: LayerTapUi) {
  ui.card(s.e, s.name(), s.ma ? L('{0} ago', 'hace {0}', ageText(s.ma)) : L('Alive today', 'Vivos hoy'), [], [
    { label: L('🦴 Fossils recorded near here', '🦴 Fósiles registrados cerca'), onClick: () => fossilsNear(s.lon, s.lat, null, ui, 0.5) },
  ], [s.text()]);
}

function fossilsNear(lon: number, lat: number, g: (typeof FOSSIL_GROUPS)[number] | null, ui: LayerTapUi, d: number) {
  const my = ++tapSeq;
  const title = g && g.key ? `${g.e} ${g.name()}` : L('🦴 Fossils here', '🦴 Fósiles aquí');
  const sub = `${coordText(lon, lat)} · ± ${fmtNumber(d, d < 1 ? 1 : 0)}°`;
  const box = `decimalLatitude=${(lat - d).toFixed(3)},${(lat + d).toFixed(3)}&decimalLongitude=${(lon - d).toFixed(3)},${(lon + d).toFixed(3)}`;
  const wkt = `POLYGON((${[[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d], [lon - d, lat - d]].map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(',')}))`;
  const link = { label: L('See them on GBIF', 'Verlos en GBIF'), href: `https://www.gbif.org/occurrence/search?basis_of_record=FOSSIL_SPECIMEN&geometry=${encodeURIComponent(wkt)}${g?.key ? `&taxon_key=${g.key}` : ''}` };
  ui.card('🦴', title, sub, [{ label: L('Fossil records', 'Registros de fósiles'), value: L('Asking GBIF…', 'Consultando GBIF…'), icon: '🔎' }], [link]);
  const url = `https://api.gbif.org/v1/occurrence/search?basisOfRecord=FOSSIL_SPECIMEN&${box}&limit=0&facet=classKey&facet=earliestPeriodOrLowestSystem&facet=formation&facetLimit=10${g?.key ? `&taxonKey=${g.key}` : ''}`;
  void outside(url).then((r) => (r.ok ? r.json() as Promise<Facets> : Promise.reject(new Error(String(r.status))))).then(async (j) => {
    const f = (field: string) => j.facets.find((x) => x.field === field)?.counts ?? [];
    const classes = await Promise.all(f('CLASS_KEY').slice(0, 5).map(async (c) => ({ name: await className(c.name), n: c.count })));
    if (my !== tapSeq || !cardOpen()) return;
    if (!j.count) {
      ui.card('🦴', title, sub, [{ label: L('Fossil records', 'Registros de fósiles'), value: '0', icon: '🔎' }], [link],
        [L('No fossils recorded here yet. Fossils are found where sedimentary rocks of the right age reach the surface and people have searched and shared what they found.', 'Aún no hay fósiles registrados aquí. Se hallan donde rocas sedimentarias de la edad adecuada llegan a la superficie y alguien ha buscado y compartido lo hallado.')]);
      return;
    }
    const periods: string[] = [];
    for (const c of f('EARLIEST_PERIOD_OR_LOWEST_SYSTEM')) {
      const id = PERIOD_ALIASES[c.name] ?? c.name, p = PERIODS.find((x) => x.id === id);
      const name = p ? p.name() : c.name === 'Tertiary' ? L('Tertiary', 'Terciario') : null;
      if (name && !periods.includes(name)) periods.push(name);
    }
    const rows = [{ label: L('Fossil records', 'Registros de fósiles'), value: fmtNumber(j.count), icon: '🔎' }];
    const named = classes.filter((c) => c.name);
    if (named.length) rows.push({ label: L('Mostly', 'Sobre todo'), value: named.map((c) => `${c.name} (${fmtNumber(c.n)})`).join(' · '), icon: '🐚' });
    if (periods.length) rows.push({ label: L('From the', 'Del'), value: periods.slice(0, 4).join(' · '), icon: '⏳' });
    const forms = f('FORMATION').slice(0, 3).map((c) => c.name);
    if (forms.length) rows.push({ label: L('Rock formations', 'Formaciones rocosas'), value: forms.join(' · '), icon: '🪨' });
    ui.card('🦴', title, sub, rows, [link], [L('Specimens in museums and collections that share their records with GBIF; many finds are not online yet.', 'Ejemplares de museos y colecciones que comparten sus registros con GBIF; muchos hallazgos aún no están en línea.')]);
  }).catch(() => { if (my === tapSeq && cardOpen()) ui.card('🦴', title, sub, [], [link], [L('Could not reach GBIF', 'No se pudo consultar GBIF')]); });
}

const fossils: LayerDef = {
  id: 'fossils', category: 'earth', icon: '🦴', kind: 'raster', defaultOpacity: 0.9, stackOrder: 3,
  name: { en: 'Fossils: where they are found', es: 'Fósiles: dónde se encuentran' },
  desc: { en: 'Where the fossils in the world’s museums were found, over ten million of them: all, or one group (mammals, trilobites, ammonites, plants, our own family…). Famous fossil sites, from the first life to the mammoths. Tap for what was found there.', es: 'Dónde se hallaron los fósiles de los museos del mundo, más de diez millones: todos, o un grupo (mamíferos, trilobites, amonites, plantas, nuestra propia familia…). Yacimientos fósiles famosos, de la primera vida a los mamuts. Toca para ver qué se halló allí.' },
  keywords: 'fossils dinosaurs trilobites ammonites paleontology bones mammoth fossil sites burgess shale fosiles dinosaurios trilobites amonites paleontologia huesos mamut yacimientos',
  credit: 'GBIF.org: fossil specimen occurrences (each dataset under its own CC licence); famous sites compiled',
  options: [
    { id: 'group', label: { en: 'Group', es: 'Grupo' }, type: 'select', default: 'all', choices: [
      { value: 'all', icon: '🦴', label: { en: 'All fossils', es: 'Todos los fósiles' } },
      { value: 'mammals', icon: '🦣', label: { en: 'Mammals', es: 'Mamíferos' } },
      { value: 'birds', icon: '🪶', label: { en: 'Birds', es: 'Aves' } },
      { value: 'turtles', icon: '🐢', label: { en: 'Turtles', es: 'Tortugas' } },
      { value: 'sharks', icon: '🦈', label: { en: 'Sharks and rays', es: 'Tiburones y rayas' } },
      { value: 'trilobites', icon: '🪳', label: { en: 'Trilobites', es: 'Trilobites' } },
      { value: 'ammonites', icon: '🐚', label: { en: 'Ammonites, squid and nautilus', es: 'Amonites, calamares y nautilos' } },
      { value: 'molluscs', icon: '🦪', label: { en: 'Shells: snails, clams and kin', es: 'Conchas: caracoles, almejas y parientes' } },
      { value: 'brachiopods', icon: '🫓', label: { en: 'Lamp shells (brachiopods)', es: 'Braquiópodos' } },
      { value: 'corals', icon: '🪸', label: { en: 'Corals', es: 'Corales' } },
      { value: 'echinoderms', icon: '⭐', label: { en: 'Sea urchins, starfish and sea lilies', es: 'Erizos, estrellas y lirios de mar' } },
      { value: 'insects', icon: '🦟', label: { en: 'Insects', es: 'Insectos' } },
      { value: 'forams', icon: '🔬', label: { en: 'Forams: tiny shells', es: 'Foraminíferos: conchas diminutas' } },
      { value: 'plants', icon: '🌿', label: { en: 'Plants', es: 'Plantas' } },
      { value: 'humans', icon: '🧍', label: { en: 'The human family (great apes)', es: 'La familia humana (grandes simios)' } },
    ] },
    { id: 'sites', label: { en: 'Famous fossil sites', es: 'Yacimientos fósiles famosos' }, type: 'toggle', default: true },
  ],
  async load(ctx, inst) {
    if (!ctx.gl) throw new Error('WebGL2 is needed for this filter');
    GL = ctx.gl;
    await fossilWorld(inst);
  },
  onOptionsChanged(inst) {
    void fossilWorld(inst).catch((e) => { inst.state.error = String((e as Error).message ?? e); }).finally(() => { LC.requestRender(); LC.notify?.(); });
  },
  raster(rc, inst) {
    const tex = inst.state.tex as RasterTexture | undefined;
    if (!tex || !GL) return null;
    const m = inst.state.mosaic as DetailMosaic | undefined;
    const detail = m ? m.update(rc.view, 1, LC.requestRender) : null;
    return [{ texture: detail ? emptyTex() : tex, opacity: inst.opacity, detail }];
  },
  onDeactivate(inst) { (inst.state.mosaic as DetailMosaic | undefined)?.free(); inst.state.mosaic = undefined; inst.state.key = undefined; },
  drawOverlay(rc, inst) {
    if (inst.options.sites === false) return;
    const { ctx } = rc;
    for (const s of SITES) {
      const p = rc.project(s.lon, s.lat);
      if (!p) continue;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 3 : 7, a = -Math.PI / 2 + (k * Math.PI) / 5; ctx.lineTo(p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)); }
      ctx.closePath();
      ctx.fillStyle = '#ffe066'; ctx.strokeStyle = '#3d2c00'; ctx.lineWidth = 1.3; ctx.fill(); ctx.stroke();
    }
  },
  labels(rc, inst) {
    if (inst.options.sites === false) return;
    for (const s of SITES) {
      const p = rc.project(s.lon, s.lat);
      if (p) rc.labels.add({ text: `${s.e} ${s.name()}`, sub: s.ma ? L('{0} ago', 'hace {0}', ageText(s.ma)) : L('Alive today', 'Vivos hoy'), x: p[0], y: p[1], gap: 8, priority: 720, size: 11, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  tap(lon, lat, inst, ui) {
    if (inst.options.sites !== false) { const s = nearest(SITES, (x) => [x.lon, x.lat], ui); if (s) { siteCard(s, ui); return true; } }
    const wz = APP?.renderer.view.webZoom ?? 2;
    const d = Math.max(0.05, Math.min(2, 2 / 2 ** Math.max(0, wz - 2)));
    fossilsNear(lon, lat, groupOf(inst), ui, Math.round(d * 100) / 100);
    return true;
  },
  search(match, inst) {
    if (inst.options.sites === false) return [];
    return SITES.flatMap((s): LayerHit[] => { const sc = match(s.name()); return sc > 0 ? [{ label: s.name(), sub: s.ma ? L('Fossils from {0} ago', 'Fósiles de hace {0}', ageText(s.ma)) : L('Alive today', 'Vivos hoy'), icon: s.e, lon: s.lon, lat: s.lat, score: sc, wz: 7, open: (ui) => siteCard(s, ui) }] : []; });
  },
  searchHint: { en: 'fossil sites', es: 'yacimientos fósiles' },
  legend(inst) {
    const g = groupOf(inst), err = inst.state.error as string | undefined;
    return {
      kind: 'gradient', title: `${g.e} ${g.name()}`, stops: ['#4b0c5e', '#8a2470', '#c6465f', '#ec8b58', '#fde9a6'], min: L('few', 'pocos'), max: L('many', 'muchos'),
      note: `${err ? `${L('Could not load the map ({0}).', 'No se pudo cargar el mapa ({0}).', err)} ` : ''}${L('Fossil specimens kept in museums and collections that share their records through GBIF, by where they were found. The dinosaurs have no group of their own in GBIF’s list of species: look for them at the famous sites (★).', 'Ejemplares fósiles de museos y colecciones que comparten sus registros a través de GBIF, según dónde se hallaron. Los dinosaurios no tienen grupo propio en la lista de especies de GBIF: búscalos en los yacimientos famosos (★).')}`,
      actions: [{ icon: '🪨', label: L('The rocks below', 'Las rocas bajo nosotros'), onClick: () => void atlas()?.rocks.open('fossils') }],
    };
  },
};

// ---- Mines and minerals (USGS) -------------------------------------------------------------------------------------

let deposits: Deposits | null = null;
const groupCodes = (inst: LayerInstance) => GROUPS.find((g) => g.id === inst.options.what) ?? GROUPS[0];
function visibleDeposits(inst: LayerInstance) {
  if (!deposits) return [];
  const g = groupCodes(inst);
  if (!g.codes) return deposits.d;
  const want = new Set(g.codes.map((c) => deposits!.codes.indexOf(c)).filter((i) => i >= 0));
  return deposits.d.filter((x) => x[3].some((c) => want.has(c)));
}
const kindOf = (i: number) => KINDS[i] ?? KINDS[5];

function depositCard(dep: Deposits['d'][number], ui: LayerTapUi) {
  const [name, lon, lat, cs, k] = dep;
  const codes = cs.map((c) => deposits!.codes[c]);
  const id = APP?.renderer.countryAt(lon, lat);
  const country = id && APP ? APP.data.name(id, lang()) : '';
  const kind = kindOf(k);
  const links: { label: string; onClick: () => void }[] = [];
  const res = codes.find((c) => RESOURCE[c]);
  if (res) links.push({ label: L('⛏️ Who mines the most: {0}', '⛏️ Quién extrae más: {0}', commodityName(res)), onClick: () => {
    const app = APP!, key = RESOURCE[res];
    if (app.layers.some((l) => l.def.id === 'resources')) app.setOption('resources', 'res', key);
    else void app.activate('resources', { options: { res: key } });
  } });
  const el = codes.find((c) => isElement(c));
  if (el) links.push({ label: L('⚗️ {0} in the periodic table', '⚗️ {0} en la tabla periódica', commodityName(el)), onClick: () => void atlas()?.elements.open(el) });
  ui.card('⛏️', name, [country, coordText(lon, lat)].filter(Boolean).join(' · '), [
    { label: L('What it holds', 'Qué contiene'), value: codes.map(commodityName).join(', '), icon: '💎' },
    { label: L('How it formed', 'Cómo se formó'), value: kind.name(), icon: '🔥' },
  ], links, [kind.text(), L('One of the world’s major mineral deposits known in 2005 (USGS); some are worked out or closed, some not yet mined.', 'Uno de los grandes yacimientos minerales del mundo conocidos en 2005 (USGS); algunos están agotados o cerrados, otros aún sin explotar.')]);
}

const mines: LayerDef = {
  id: 'mines', category: 'earth', icon: '⛏️', kind: 'overlay', stackOrder: 4,
  name: { en: 'Mines and minerals: major deposits', es: 'Minas y minerales: grandes yacimientos' },
  desc: { en: 'The world’s major deposits of metals and minerals, over 3,000 of them, coloured by how they formed: from hot water, in layers, from magma, at the surface. Pick gold, copper, lithium, rare earths, diamonds… Tap one for what it holds.', es: 'Los grandes yacimientos de metales y minerales del mundo, más de 3000, coloreados según cómo se formaron: por agua caliente, en capas, del magma, en la superficie. Elige oro, cobre, litio, tierras raras, diamantes… Toca uno para ver qué contiene.' },
  keywords: 'mines minerals deposits ore gold copper iron lithium cobalt rare earths diamonds geology mining minas minerales yacimientos mena oro cobre hierro litio cobalto tierras raras diamantes mineria',
  credit: 'USGS Open-File Report 2005-1294: Major Mineral Deposits of the World (public domain)',
  options: [{ id: 'what', label: { en: 'Commodity', es: 'Materia prima' }, type: 'select', default: 'all', choices: [
    { value: 'all', icon: '⛏️', label: { en: 'All the major deposits', es: 'Todos los grandes yacimientos' } },
    { value: 'gold', icon: '🪙', label: { en: 'Gold', es: 'Oro' } },
    { value: 'silver', icon: '🥈', label: { en: 'Silver', es: 'Plata' } },
    { value: 'copper', icon: '🟠', label: { en: 'Copper', es: 'Cobre' } },
    { value: 'iron', icon: '🧲', label: { en: 'Iron', es: 'Hierro' } },
    { value: 'lead-zinc', icon: '🔩', label: { en: 'Lead and zinc', es: 'Plomo y zinc' } },
    { value: 'aluminium', icon: '🥫', label: { en: 'Aluminium (bauxite)', es: 'Aluminio (bauxita)' } },
    { value: 'battery', icon: '🔋', label: { en: 'Battery metals: lithium, cobalt, nickel, graphite, manganese', es: 'Metales de baterías: litio, cobalto, níquel, grafito, manganeso' } },
    { value: 'rare-earths', icon: '🧪', label: { en: 'Rare earths', es: 'Tierras raras' } },
    { value: 'platinum', icon: '💍', label: { en: 'Platinum and palladium', es: 'Platino y paladio' } },
    { value: 'alloys', icon: '⚙️', label: { en: 'Metals for steel and electronics: chromium, tungsten, tin, titanium…', es: 'Metales para acero y electrónica: cromo, wolframio, estaño, titanio…' } },
    { value: 'uranium', icon: '☢️', label: { en: 'Uranium and thorium', es: 'Uranio y torio' } },
    { value: 'gems', icon: '💎', label: { en: 'Diamonds and gems', es: 'Diamantes y gemas' } },
    { value: 'fertiliser', icon: '🌾', label: { en: 'Fertilisers: phosphate and potash', es: 'Fertilizantes: fosfato y potasa' } },
    { value: 'salts', icon: '🧂', label: { en: 'Salt, borates and soda', es: 'Sal, boratos y soda' } },
    { value: 'industry', icon: '🏗️', label: { en: 'Building and industry: clay, limestone, talc, sand…', es: 'Construcción e industria: arcilla, caliza, talco, arena…' } },
  ] }],
  async load() { deposits = await loadDeposits(); },
  async searchLoad() { deposits = await loadDeposits(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc;
    const r = rc.webZoom > 5 ? 5.5 : rc.webZoom > 3 ? 4.5 : 3.5;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(20,20,20,0.85)';
    for (const d of visibleDeposits(inst)) {
      const p = rc.project(d[1], d[2]);
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fillStyle = kindOf(d[4]).color; ctx.fill(); ctx.stroke();
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 4.5) return;
    for (const d of visibleDeposits(inst)) {
      const p = rc.project(d[1], d[2]);
      if (p) rc.labels.add({ text: d[0], x: p[0], y: p[1], gap: 6, priority: 300, size: 10.5, weight: 600, color: rc.theme.label, halo: rc.theme.labelHalo });
    }
  },
  tap(_lon, _lat, inst, ui) {
    const d = nearest(visibleDeposits(inst), (x) => [x[1], x[2]], ui);
    if (!d) return false;
    depositCard(d, ui);
    return true;
  },
  search(match) {
    if (!deposits) return [];
    return deposits.d.flatMap((d): LayerHit[] => { const sc = match(d[0]); return sc > 0 ? [{ label: d[0], sub: `${L('Mineral deposit', 'Yacimiento mineral')} · ${d[3].slice(0, 3).map((c) => commodityName(deposits!.codes[c])).join(', ')}`, icon: '⛏️', lon: d[1], lat: d[2], score: sc - 4, wz: 7, prepare: (i) => { i.options.what = 'all'; }, open: (ui) => depositCard(d, ui) }] : []; });
  },
  searchHint: { en: 'mines', es: 'minas' },
  legend(inst) {
    const g = groupCodes(inst), list = visibleDeposits(inst);
    const n = new Array(KINDS.length).fill(0);
    for (const d of list) n[d[4]]++;
    const res = g.codes?.find((c) => RESOURCE[c]);
    return {
      kind: 'categories', title: `${g.e} ${g.name()} · ${L('{0} deposits', '{0} yacimientos', fmtNumber(list.length))}`,
      items: KINDS.map((k, i) => ({ k, i })).filter(({ i }) => n[i] > 0).map(({ k, i }) => ({ color: k.color, shape: 'dot' as const, label: `${k.name()} (${fmtNumber(n[i])})` })),
      note: L('Coloured by how each deposit formed. The biggest known in 2005; tap one for what it holds.', 'Coloreados según cómo se formó cada yacimiento. Los más grandes conocidos en 2005; toca uno para ver qué contiene.'),
      actions: [
        ...(res ? [{ icon: '📊', label: L('Who mines the most', 'Quién extrae más'), onClick: () => {
          const app = APP!, key = RESOURCE[res];
          if (app.layers.some((l) => l.def.id === 'resources')) app.setOption('resources', 'res', key);
          else void app.activate('resources', { options: { res: key } });
        } }] : []),
        { icon: '🪨', label: L('The rocks below', 'Las rocas bajo nosotros'), onClick: () => void atlas()?.rocks.open('minerals') },
      ],
    };
  },
};

export default function register(app: App) {
  APP = app;
  app.register([earthLayers, rockTypes, rocksAge, fossils, mines]);
}
