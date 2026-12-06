// The rocks below (v0.72.0): what the filters and the panel share. The Earth's skin in layers from CRUST1.0
// (public/data/geology/layers.png), the rock types at the surface from GLiM (rocks.png), the world's major mineral
// deposits from the USGS (deposits.json), famous fossil sites and rocks, and Macrostrat's geological map at a point.
import { h } from '../ui/dom';
import { dataUrl, loadJSON } from '../data/store';
import { fmtNumber, L } from '../app/i18n';
import { outside } from '../data/outside';

const where = (lon: number, lat: number) => ({ x: Math.min(359, Math.max(0, Math.floor(lon + 180))), y: Math.min(179, Math.max(0, Math.floor(90 - lat))) });

async function pixels(file: string): Promise<{ w: number; h: number; px: Uint8ClampedArray }> {
  const r = await fetch(dataUrl(file));
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  return { w: c.width, h: c.height, px: g.getImageData(0, 0, c.width, c.height).data };
}

// ---- The layers (CRUST1.0) -----------------------------------------------------------------------------------------

/** A place's skin, top to bottom, in km: the water, the ice, the sediments, the upper, middle and lower crust; the
 *  mantle's top (the Moho) below sea level, and the surface's height (the sea's, the ice's or the ground's). */
export interface Column { water: number; ice: number; sed: number; upper: number; middle: number; lower: number; moho: number; top: number }

let crust: Uint8ClampedArray | null = null;
let crustP: Promise<void> | null = null;
export const crustReady = () => !!crust;
export function loadCrust(): Promise<void> {
  return (crustP ??= pixels('geology/layers.png').then((p) => { crust = p.px; }).catch((e) => { crustP = null; throw e; }));
}
/** The column of the 1° cell a point is in (null until loaded). */
export function columnAt(lon: number, lat: number): Column | null {
  if (!crust) return null;
  const { x, y } = where(lon, lat), i = y * 360 + x;
  const b = (band: number, ch: number) => crust![(band * 64800 + i) * 4 + ch];
  return {
    water: b(0, 0) * 0.05, ice: b(0, 1) * 0.05, sed: b(0, 2) * 0.1,
    upper: b(1, 0) * 0.2, middle: b(1, 1) * 0.2, lower: b(1, 2) * 0.2,
    moho: b(2, 0) * 0.5, top: b(2, 1) * 0.025 - 0.1,
  };
}
/** The crust's thickness, from the solid surface (under any water and ice) down to the mantle. */
export const crustThickness = (c: Column) => c.sed + c.upper + c.middle + c.lower;

export type PeelId = 'water' | 'ice' | 'sediments' | 'upper' | 'middle' | 'lower' | 'mantle';
export interface Peel {
  id: PeelId; e: string; color: string;
  /** Its colours by thickness (km), for the map. */
  stops: [number, string][];
  name: () => string;
  /** What it is, and what is left when it is peeled. */
  text: () => string;
  /** The value the map shows (thickness, or the mantle's depth). */
  value: (c: Column) => number;
}
export const PEELS: Peel[] = [
  {
    id: 'water', e: '🌊', color: '#4dabf7', stops: [[0.05, '#d0ebff'], [2, '#74c0fc'], [4, '#1c7ed6'], [6, '#1c3f94'], [7.5, '#0b1f5c']],
    name: () => L('The oceans', 'Los océanos'),
    text: () => L('Seven tenths of the Earth is under water, 3.7 km deep on average and 11 km at the deepest. Peel it away and the sea floor is the biggest landscape on the planet: plains, mountain ranges and trenches.', 'Siete décimas partes de la Tierra están bajo el agua, de 3,7 km de profundidad media y 11 km en lo más hondo. Quítala y el fondo del mar es el paisaje más grande del planeta: llanuras, cordilleras y fosas.'),
    value: (c) => c.water,
  },
  {
    id: 'ice', e: '🧊', color: '#99e9f2', stops: [[0.05, '#e3fafc'], [1, '#99e9f2'], [2.5, '#3bc9db'], [4, '#0b7285']],
    name: () => L('The ice sheets', 'Los mantos de hielo'),
    text: () => L('Antarctica and Greenland are buried under ice up to 4.8 km thick, so heavy that it pushes the rock below the sea. Without it, West Antarctica would be islands.', 'La Antártida y Groenlandia están enterradas bajo hielo de hasta 4,8 km de grosor, tan pesado que hunde la roca bajo el mar. Sin él, la Antártida Occidental serían islas.'),
    value: (c) => c.ice,
  },
  {
    id: 'sediments', e: '🏜️', color: '#ffd43b', stops: [[0.05, '#fff9db'], [1, '#ffe066'], [4, '#fab005'], [10, '#e67700'], [21, '#7c4a03']],
    name: () => L('The sediments', 'Los sedimentos'),
    text: () => L('Mud, sand, shells and salt piled up in layers, some pressed into rock: sandstone, shale and limestone. Almost all fossils, oil and gas are in them. Thin on the young ocean floor, up to 20 km in old basins like the Caspian.', 'Barro, arena, conchas y sal apilados en capas, algunos prensados hasta volverse roca: arenisca, lutita y caliza. Casi todos los fósiles, el petróleo y el gas están en ellos. Finos en el fondo oceánico joven, hasta 20 km en cuencas antiguas como la del Caspio.'),
    value: (c) => c.sed,
  },
  {
    id: 'upper', e: '🪨', color: '#ff8787', stops: [[0.2, '#fff0f0'], [3, '#ffc9c9'], [12, '#ff8787'], [25, '#e03131'], [40, '#7d0c0c']],
    name: () => L('The upper crust', 'La corteza superior'),
    text: () => L('Under the continents, granite and the rocks it baked into gneiss and schist, the oldest over 4 billion years old. Under the oceans, about 2 km of basalt lava, almost all younger than 200 million years.', 'Bajo los continentes, granito y las rocas que coció hasta volverlas gneis y esquisto, las más antiguas de más de 4000 millones de años. Bajo los océanos, unos 2 km de lava basáltica, casi toda más joven que 200 millones de años.'),
    value: (c) => c.upper,
  },
  {
    id: 'middle', e: '🟫', color: '#e8590c', stops: [[0.2, '#fff4e6'], [3, '#ffc078'], [10, '#fd7e14'], [18, '#d9480f'], [25, '#6b2205']],
    name: () => L('The middle crust', 'La corteza media'),
    text: () => L('Hotter rock, squeezed and folded, partly melted under young mountains. Under the oceans, the basalt’s roots: walls of rock where lava once rose.', 'Roca más caliente, apretada y plegada, en parte fundida bajo las montañas jóvenes. Bajo los océanos, las raíces del basalto: muros de roca por donde subió la lava.'),
    value: (c) => c.middle,
  },
  {
    id: 'lower', e: '⬛', color: '#9c36b5', stops: [[0.2, '#f8f0fc'], [4, '#e599f7'], [12, '#be4bdb'], [22, '#862e9c'], [33, '#3b0a45']],
    name: () => L('The lower crust', 'La corteza inferior'),
    text: () => L('Dense, dark rock like gabbro, at about 500 to 1,000 °C. No one has drilled this far: the deepest hole, in Russia, stopped at 12 km.', 'Roca densa y oscura como el gabro, a unos 500–1000 °C. Nadie ha perforado tan hondo: el agujero más profundo, en Rusia, se detuvo a 12 km.'),
    value: (c) => c.lower,
  },
  {
    id: 'mantle', e: '🔥', color: '#40c057', stops: [[7, '#d3f9d8'], [15, '#8ce99a'], [30, '#fab005'], [45, '#f76707'], [60, '#c92a2a'], [75, '#5c0b0b']],
    name: () => L('The mantle', 'El manto'),
    text: () => L('Below the Moho, the boundary found in 1909 by Andrija Mohorovičić from earthquake waves, starts the mantle: hot, green rock (peridotite) that flows a few centimetres a year and carries the plates. It is about 10 km down under the oceans and up to 75 km under Tibet.', 'Bajo el Moho, el límite que Andrija Mohorovičić halló en 1909 por las ondas de los terremotos, empieza el manto: roca caliente y verde (peridotita) que fluye unos centímetros al año y lleva las placas. Está a unos 10 km bajo los océanos y hasta 75 km bajo el Tíbet.'),
    value: (c) => c.moho,
  },
];
export const peelOf = (id: string) => PEELS.find((p) => p.id === id) ?? PEELS[2];

/** The column as a bar, to scale: each layer's thickness, the mantle at the bottom. */
export function columnBar(c: Column, peeled = -1): HTMLElement {
  const parts: [Peel, number][] = PEELS.slice(0, 6).map((p) => [p, p.value(c)]);
  const total = parts.reduce((s, [, v]) => s + v, 0) + 6;
  const bar = h('div', { class: 'geo-bar', role: 'img', 'aria-label': L('The layers here, to scale', 'Las capas aquí, a escala') });
  parts.forEach(([p, v], i) => {
    if (v < 0.04) return;
    bar.append(h('div', { class: `geo-bar-part${i <= peeled ? ' peeled' : ''}`, style: `flex: ${v / total} 0 0; background: ${p.color}`, title: `${p.name()} · ${kmText(v)}` }));
  });
  bar.append(h('div', { class: 'geo-bar-part', style: `flex: ${6 / total} 0 0; background: ${PEELS[6].color}`, title: PEELS[6].name() }));
  return bar;
}
export const kmText = (km: number) => (km < 1 ? `${fmtNumber(Math.round(km * 1000 / 10) * 10)} m` : `${fmtNumber(km, km < 10 ? 1 : 0)} km`);

// ---- Rock types at the surface (GLiM) ------------------------------------------------------------------------------

export type Family = 'sedimentary' | 'volcanic' | 'plutonic' | 'metamorphic' | 'other';
export interface RockType { n: number; code: string; family: Family; color: string; name: () => string; text: () => string }
/** GLiM's classes (Hartmann & Moosdorf 2012), in its numbers; coloured by family. */
export const ROCKS: RockType[] = [
  { n: 1, code: 'su', family: 'sedimentary', color: '#fff3bf', name: () => L('Loose sediments: sand, gravel and clay', 'Sedimentos sueltos: arena, grava y arcilla'), text: () => L('Young sediments not yet turned to rock: river plains, deltas, deserts, and what the ice sheets left behind.', 'Sedimentos jóvenes que aún no son roca: llanuras de ríos, deltas, desiertos y lo que dejaron los mantos de hielo.') },
  { n: 3, code: 'ss', family: 'sedimentary', color: '#e9b96e', name: () => L('Sandstone and shale', 'Arenisca y lutita'), text: () => L('Sand and mud pressed and cemented into rock over millions of years.', 'Arena y barro prensados y cementados hasta volverse roca durante millones de años.') },
  { n: 5, code: 'sm', family: 'sedimentary', color: '#c9a27e', name: () => L('Mixed sedimentary rock', 'Roca sedimentaria mixta'), text: () => L('Sandstone, shale and limestone in layers together.', 'Arenisca, lutita y caliza en capas juntas.') },
  { n: 6, code: 'sc', family: 'sedimentary', color: '#74c0fc', name: () => L('Limestone and dolomite', 'Caliza y dolomía'), text: () => L('Made mostly of the shells and skeletons of sea life, on the floors of warm, shallow seas. Rain dissolves it into caves.', 'Hecha sobre todo de conchas y esqueletos de vida marina, en el fondo de mares cálidos y poco profundos. La lluvia la disuelve en cuevas.') },
  { n: 14, code: 'ev', family: 'sedimentary', color: '#f783ac', name: () => L('Salt and gypsum', 'Sal y yeso'), text: () => L('Left behind when seas and lakes dried up.', 'Lo que quedó cuando se secaron mares y lagos.') },
  { n: 2, code: 'vb', family: 'volcanic', color: '#c92a2a', name: () => L('Basalt', 'Basalto'), text: () => L('Dark, runny lava that flows far. It makes the ocean floor and huge floods of lava, like India’s Deccan Traps.', 'Lava oscura y fluida que corre lejos. Forma el fondo del océano y enormes mantos de lava, como las Traps del Decán en la India.') },
  { n: 10, code: 'vi', family: 'volcanic', color: '#fd7e14', name: () => L('Andesite', 'Andesita'), text: () => L('The lava of volcanoes above plates sinking into the mantle, as in the Andes, which gave it its name.', 'La lava de los volcanes sobre placas que se hunden en el manto, como en los Andes, que le dieron su nombre.') },
  { n: 7, code: 'va', family: 'volcanic', color: '#ffa8a8', name: () => L('Rhyolite', 'Riolita'), text: () => L('Pale, sticky lava rich in silica, from explosive volcanoes.', 'Lava clara y espesa, rica en sílice, de volcanes explosivos.') },
  { n: 12, code: 'py', family: 'volcanic', color: '#ff6b6b', name: () => L('Volcanic ash and tuff', 'Ceniza volcánica y toba'), text: () => L('Ash and rock blown out by explosive eruptions, settled and hardened.', 'Ceniza y roca lanzadas por erupciones explosivas, asentadas y endurecidas.') },
  { n: 4, code: 'pb', family: 'plutonic', color: '#5f3dc4', name: () => L('Gabbro', 'Gabro'), text: () => L('Basalt’s magma, cooled slowly underground into big dark crystals.', 'El magma del basalto, enfriado despacio bajo tierra en grandes cristales oscuros.') },
  { n: 13, code: 'pi', family: 'plutonic', color: '#9775fa', name: () => L('Diorite', 'Diorita'), text: () => L('Andesite’s magma, cooled slowly underground: speckled black and white.', 'El magma de la andesita, enfriado despacio bajo tierra: moteado de blanco y negro.') },
  { n: 9, code: 'pa', family: 'plutonic', color: '#e64980', name: () => L('Granite', 'Granito'), text: () => L('Magma rich in silica, cooled slowly deep underground: the heart of the continents, bared where mountains wore away.', 'Magma rico en sílice, enfriado despacio en lo profundo: el corazón de los continentes, al descubierto donde se gastaron las montañas.') },
  { n: 8, code: 'mt', family: 'metamorphic', color: '#37b24d', name: () => L('Gneiss, schist, slate and marble', 'Gneis, esquisto, pizarra y mármol'), text: () => L('Rocks changed by heat and pressure in the roots of mountains, without melting. The oldest parts of the continents, the shields, are made of them.', 'Rocas transformadas por el calor y la presión en las raíces de las montañas, sin fundirse. Las partes más antiguas de los continentes, los escudos, están hechas de ellas.') },
  { n: 16, code: 'ig', family: 'other', color: '#f1f3f5', name: () => L('Ice and glaciers', 'Hielo y glaciares'), text: () => L('The rock is hidden under the ice.', 'La roca está escondida bajo el hielo.') },
  { n: 11, code: 'wb', family: 'other', color: '#4dabf7', name: () => L('Lakes', 'Lagos'), text: () => '' },
  { n: 15, code: 'nd', family: 'other', color: '#adb5bd', name: () => L('No data', 'Sin datos'), text: () => '' },
];
export const rockOf = (n: number) => ROCKS.find((r) => r.n === n) ?? null;
export const familyName = (f: Family) => f === 'sedimentary' ? L('Sedimentary rock', 'Roca sedimentaria') : f === 'volcanic' ? L('Igneous rock: volcanic', 'Roca ígnea: volcánica')
  : f === 'plutonic' ? L('Igneous rock: cooled underground', 'Roca ígnea: enfriada bajo tierra') : f === 'metamorphic' ? L('Metamorphic rock', 'Roca metamórfica') : '';

let rocks: Uint8Array | null = null;
let rocksP: Promise<Uint8Array> | null = null;
export const rocksGrid = () => rocks;
export function loadRocks(): Promise<Uint8Array> {
  return (rocksP ??= pixels('geology/rocks.png').then((p) => {
    const out = new Uint8Array(p.w * p.h);
    for (let i = 0; i < out.length; i++) out[i] = p.px[i * 4];
    return (rocks = out);
  }).catch((e) => { rocksP = null; throw e; }));
}
/** GLiM's class at a point (0: sea, or not loaded). */
export function rockAt(lon: number, lat: number): number {
  if (!rocks) return 0;
  const x = Math.min(719, Math.max(0, Math.floor((lon + 180) * 2))), y = Math.min(359, Math.max(0, Math.floor((90 - lat) * 2)));
  return rocks[y * 720 + x];
}

/** What Macrostrat's geological map says is at the surface of a point (live). */
export interface MapRock { name: string; lith: string; age: string; ma: [number, number] | null; strat?: string }
export async function macrostratAt(lon: number, lat: number): Promise<MapRock | null> {
  const r = await outside(`https://macrostrat.org/api/v2/geologic_units/map?lat=${lat.toFixed(4)}&lng=${lon.toFixed(4)}`);
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json() as { success?: { data?: { name: string; strat_name?: string; lith: string; best_int_name: string; t_age: number; b_age: number; scale: string }[] } };
  const rows = j.success?.data ?? [];
  const order = ['large', 'medium', 'small', 'tiny'];
  const u = [...rows].sort((a, b) => order.indexOf(a.scale) - order.indexOf(b.scale))[0];
  if (!u) return null;
  return { name: u.name, lith: u.lith, age: u.best_int_name, ma: Number.isFinite(u.b_age) ? [u.t_age, u.b_age] : null, strat: u.strat_name || undefined };
}
export const ageText = (ma: number) => (ma >= 1000 ? L('{0} billion years', '{0} mil millones de años', fmtNumber(ma / 1000, 1))
  : ma >= 1 ? L('{0} million years', '{0} millones de años', fmtNumber(Math.round(ma)))
    : L('{0} thousand years', '{0} mil años', fmtNumber(Math.round(ma * 1000))));

/** The geological time scale's periods (the International Commission on Stratigraphy's colours), youngest first. */
export const PERIODS: { id: string; from: number; to: number; color: string; name: () => string }[] = [
  { id: 'Quaternary', from: 0, to: 2.58, color: '#f9f97f', name: () => L('Quaternary', 'Cuaternario') },
  { id: 'Neogene', from: 2.58, to: 23.03, color: '#ffe619', name: () => L('Neogene', 'Neógeno') },
  { id: 'Paleogene', from: 23.03, to: 66, color: '#fd9a52', name: () => L('Paleogene', 'Paleógeno') },
  { id: 'Cretaceous', from: 66, to: 145, color: '#7fc64e', name: () => L('Cretaceous', 'Cretácico') },
  { id: 'Jurassic', from: 145, to: 201.4, color: '#34b2c9', name: () => L('Jurassic', 'Jurásico') },
  { id: 'Triassic', from: 201.4, to: 251.9, color: '#812b92', name: () => L('Triassic', 'Triásico') },
  { id: 'Permian', from: 251.9, to: 298.9, color: '#f04028', name: () => L('Permian', 'Pérmico') },
  { id: 'Carboniferous', from: 298.9, to: 358.9, color: '#67a599', name: () => L('Carboniferous', 'Carbonífero') },
  { id: 'Devonian', from: 358.9, to: 419.2, color: '#cb8c37', name: () => L('Devonian', 'Devónico') },
  { id: 'Silurian', from: 419.2, to: 443.8, color: '#b3e1b6', name: () => L('Silurian', 'Silúrico') },
  { id: 'Ordovician', from: 443.8, to: 485.4, color: '#009270', name: () => L('Ordovician', 'Ordovícico') },
  { id: 'Cambrian', from: 485.4, to: 538.8, color: '#7fa056', name: () => L('Cambrian', 'Cámbrico') },
  { id: 'Proterozoic', from: 538.8, to: 2500, color: '#f73563', name: () => L('Proterozoic', 'Proterozoico') },
  { id: 'Archean', from: 2500, to: 4031, color: '#f0047f', name: () => L('Archean', 'Arcaico') },
];
export const periodOf = (ma: number) => PERIODS.find((p) => ma < p.to) ?? PERIODS[PERIODS.length - 1];

// ---- Mines and minerals (USGS) -------------------------------------------------------------------------------------

/** deposits.json: [name, lon, lat, commodity indices, kind index]. */
export interface Deposits { codes: string[]; kinds: string[]; d: [string, number, number, number[], number][] }
let depP: Promise<Deposits> | null = null;
export const loadDeposits = () => (depP ??= loadJSON<Deposits>('geology/deposits.json').catch((e) => { depP = null; throw e; }));

export interface Kind { id: string; color: string; name: () => string; text: () => string }
/** How the deposits formed, as the USGS sorts them (deposits.json's kinds, in its order). */
export const KINDS: Kind[] = [
  { id: 'Hydrothermal', color: '#ff922b', name: () => L('Hot water', 'Agua caliente'), text: () => L('Water heated deep in the crust, often by magma, dissolved metals and left them in cracks as it cooled: most gold, copper, silver, lead and zinc.', 'Agua calentada en lo profundo de la corteza, a menudo por magma, disolvió metales y los dejó en grietas al enfriarse: casi todo el oro, el cobre, la plata, el plomo y el zinc.') },
  { id: 'Sedimentary', color: '#fcc419', name: () => L('Laid down in layers', 'Depositados en capas'), text: () => L('Laid down in old seas and lakes: iron, phosphate, salt and potash in layers, and copper carried by water into sediments.', 'Depositados en mares y lagos antiguos: hierro, fosfato, sal y potasa en capas, y cobre llevado por el agua a los sedimentos.') },
  { id: 'Igneous', color: '#f03e3e', name: () => L('From magma', 'Del magma'), text: () => L('Crystallised in magma as it cooled: chromium, platinum and nickel that sank to the bottom of magma chambers, and diamonds carried up from the mantle in kimberlite pipes.', 'Cristalizados en el magma al enfriarse: cromo, platino y níquel que se hundieron al fondo de cámaras de magma, y diamantes subidos del manto en chimeneas de kimberlita.') },
  { id: 'Surficial', color: '#94d82d', name: () => L('Made at the surface', 'Formados en la superficie'), text: () => L('Made at the surface: rock rotted by tropical rain into bauxite and nickel laterite, or heavy minerals (gold, tin, titanium) washed into river and beach sands.', 'Formados en la superficie: roca podrida por la lluvia tropical en bauxita y laterita de níquel, o minerales pesados (oro, estaño, titanio) arrastrados a arenas de ríos y playas.') },
  { id: 'Metamorphic', color: '#845ef7', name: () => L('Changed by heat and pressure', 'Transformados por calor y presión'), text: () => L('Made as rocks were changed by heat and pressure deep down: graphite, garnet, some gold.', 'Formados al transformarse las rocas por el calor y la presión en lo profundo: grafito, granate, algo de oro.') },
  { id: 'Unclassified', color: '#adb5bd', name: () => L('Not classified', 'Sin clasificar'), text: () => L('The survey did not say how it formed.', 'El estudio no dice cómo se formó.') },
  { id: 'Gemstone', color: '#e64980', name: () => L('Gemstones', 'Piedras preciosas'), text: () => L('Gems, formed in many ways.', 'Gemas, formadas de muchas maneras.') },
];

/** The commodities' names, by the USGS's codes. */
export const COMMODITY: Record<string, () => string> = {
  Cu: () => L('Copper', 'Cobre'), Au: () => L('Gold', 'Oro'), Ag: () => L('Silver', 'Plata'), Fe: () => L('Iron', 'Hierro'), Pb: () => L('Lead', 'Plomo'),
  Zn: () => L('Zinc', 'Zinc'), phosphate: () => L('Phosphate', 'Fosfato'), PGE: () => L('Platinum-group metals', 'Metales del grupo del platino'), Cr: () => L('Chromium', 'Cromo'),
  Mo: () => L('Molybdenum', 'Molibdeno'), Ti: () => L('Titanium', 'Titanio'), Ni: () => L('Nickel', 'Níquel'), salt: () => L('Salt', 'Sal'), REE: () => L('Rare earths', 'Tierras raras'),
  Sn: () => L('Tin', 'Estaño'), Zr: () => L('Zirconium', 'Circonio'), Al: () => L('Aluminium', 'Aluminio'), W: () => L('Tungsten', 'Wolframio'), Co: () => L('Cobalt', 'Cobalto'),
  Mn: () => L('Manganese', 'Manganeso'), potash: () => L('Potash', 'Potasa'), diamond: () => L('Diamonds', 'Diamantes'), Nb: () => L('Niobium', 'Niobio'), U: () => L('Uranium', 'Uranio'),
  asbestos: () => L('Asbestos', 'Asbesto'), graphite: () => L('Graphite', 'Grafito'), barite: () => L('Barite', 'Barita'), gypsum: () => L('Gypsum', 'Yeso'), Ta: () => L('Tantalum', 'Tantalio'),
  kaolinite: () => L('Kaolin', 'Caolín'), limestone: () => L('Limestone', 'Caliza'), S: () => L('Sulfur', 'Azufre'), fluorspar: () => L('Fluorspar', 'Espato flúor'), Li: () => L('Lithium', 'Litio'),
  clay: () => L('Clay', 'Arcilla'), P: () => L('Phosphorus', 'Fósforo'), Pt: () => L('Platinum', 'Platino'), Mg: () => L('Magnesium', 'Magnesio'), 'sodium carbonate': () => L('Soda ash', 'Carbonato de sodio'),
  V: () => L('Vanadium', 'Vanadio'), talc: () => L('Talc', 'Talco'), B: () => L('Boron', 'Boro'), Hg: () => L('Mercury', 'Mercurio'), bentonite: () => L('Bentonite', 'Bentonita'),
  Sr: () => L('Strontium', 'Estroncio'), magnesite: () => L('Magnesite', 'Magnesita'), Sb: () => L('Antimony', 'Antimonio'), gem: () => L('Gemstones', 'Piedras preciosas'), fluorite: () => L('Fluorite', 'Fluorita'),
  Pd: () => L('Palladium', 'Paladio'), diatomite: () => L('Diatomite', 'Diatomita'), 'sodium sulfate': () => L('Sodium sulfate', 'Sulfato de sodio'), vermiculite: () => L('Vermiculite', 'Vermiculita'),
  Br: () => L('Bromine', 'Bromo'), emerald: () => L('Emeralds', 'Esmeraldas'), K: () => L('Potassium', 'Potasio'), wollastonite: () => L('Wollastonite', 'Wollastonita'), F: () => L('Fluorine', 'Flúor'),
  garnet: () => L('Garnet', 'Granate'), zeolite: () => L('Zeolites', 'Zeolitas'), feldspar: () => L('Feldspar', 'Feldespato'), Ba: () => L('Barium', 'Bario'), magnesia: () => L('Magnesia', 'Magnesia'),
  'silica sand': () => L('Silica sand', 'Arena de sílice'), sapphire: () => L('Sapphires', 'Zafiros'), perlite: () => L('Perlite', 'Perlita'), dolomite: () => L('Dolomite', 'Dolomita'), marble: () => L('Marble', 'Mármol'),
  Be: () => L('Beryllium', 'Berilio'), Na: () => L('Sodium', 'Sodio'), I: () => L('Iodine', 'Yodo'), ruby: () => L('Rubies', 'Rubíes'), jade: () => L('Jade', 'Jade'), olivine: () => L('Olivine', 'Olivino'),
  sylvite: () => L('Sylvite', 'Silvita'), As: () => L('Arsenic', 'Arsénico'), hectorite: () => L('Hectorite', 'Hectorita'), mica: () => L('Mica', 'Mica'), 'nepheline syenite': () => L('Nepheline syenite', 'Sienita nefelínica'),
  amethyst: () => L('Amethyst', 'Amatista'), pumice: () => L('Pumice', 'Piedra pómez'), aquamarine: () => L('Aquamarine', 'Aguamarina'), tourmaline: () => L('Tourmaline', 'Turmalina'),
  pyrophyllite: () => L('Pyrophyllite', 'Pirofilita'), halloysite: () => L('Halloysite', 'Haloisita'), Th: () => L('Thorium', 'Torio'), sepiolite: () => L('Sepiolite', 'Sepiolita'), bauxite: () => L('Bauxite', 'Bauxita'),
  calcite: () => L('Calcite', 'Calcita'), beryl: () => L('Beryl', 'Berilo'), topaz: () => L('Topaz', 'Topacio'), Rb: () => L('Rubidium', 'Rubidio'), nitrate: () => L('Nitrates', 'Nitratos'),
  kunzite: () => L('Kunzite', 'Kunzita'), 'lapis lazuli': () => L('Lapis lazuli', 'Lapislázuli'), opal: () => L('Opal', 'Ópalo'), corundum: () => L('Corundum', 'Corindón'), zircon: () => L('Zircon', 'Circón'),
  coal: () => L('Coal', 'Carbón'), Cd: () => L('Cadmium', 'Cadmio'), sillimanite: () => L('Sillimanite', 'Sillimanita'), spinel: () => L('Spinel', 'Espinela'), 'lithium mica': () => L('Lithium mica', 'Mica de litio'),
  'feldspathic sand': () => L('Feldspar sand', 'Arena feldespática'), magnetite: () => L('Magnetite', 'Magnetita'), palygorskite: () => L('Palygorskite', 'Paligorskita'), saponite: () => L('Saponite', 'Saponita'),
  anhydrite: () => L('Anhydrite', 'Anhidrita'), rhodochrosite: () => L('Rhodochrosite', 'Rodocrosita'), Se: () => L('Selenium', 'Selenio'), Te: () => L('Tellurium', 'Telurio'), phlogopite: () => L('Phlogopite', 'Flogopita'),
  Cs: () => L('Caesium', 'Cesio'), Sc: () => L('Scandium', 'Escandio'), alunite: () => L('Alunite', 'Alunita'), amber: () => L('Amber', 'Ámbar'), andalusite: () => L('Andalusite', 'Andalucita'),
  cryolite: () => L('Cryolite', 'Criolita'), muscovite: () => L('Muscovite', 'Moscovita'), peridot: () => L('Peridot', 'Peridoto'),
};
export const commodityName = (code: string) => COMMODITY[code]?.() ?? code;
/** A chemical element's symbol (for the periodic table). */
export const isElement = (code: string) => /^[A-Z][a-z]?$/.test(code);
/** The natural resources filter's key for a commodity ("who mines it"). */
export const RESOURCE: Record<string, string> = {
  Au: 'gold', Ag: 'silver', Cu: 'copper', Fe: 'iron-ore', magnetite: 'iron-ore', Al: 'bauxite', bauxite: 'bauxite', Li: 'lithium', Co: 'cobalt', Ni: 'nickel', REE: 'rare-earths',
  U: 'uranium', diamond: 'diamonds', Pt: 'platinum', PGE: 'platinum', Pd: 'palladium', Zn: 'zinc', Pb: 'lead', Sn: 'tin', phosphate: 'phosphate', P: 'phosphate', potash: 'potash',
  sylvite: 'potash', K: 'potash', graphite: 'graphite', Sb: 'antimony', As: 'arsenic', barite: 'barite', Be: 'beryllium', B: 'boron', Br: 'bromine', Cd: 'cadmium', Cr: 'chromium',
  fluorspar: 'fluorspar', fluorite: 'fluorspar', I: 'iodine', magnesite: 'magnesium-compounds', Mn: 'manganese', Hg: 'mercury', Mo: 'molybdenum', Nb: 'niobium', salt: 'salt',
  Se: 'selenium', Sr: 'strontium', S: 'sulfur', Ta: 'tantalum', Te: 'tellurium', Ti: 'titanium', W: 'tungsten', V: 'vanadium', Zr: 'zirconium', zircon: 'zirconium', coal: 'coal',
};

export interface Group { id: string; e: string; name: () => string; codes: string[] | null }
/** The mines filter's choices. */
export const GROUPS: Group[] = [
  { id: 'all', e: '⛏️', name: () => L('All the major deposits', 'Todos los grandes yacimientos'), codes: null },
  { id: 'gold', e: '🪙', name: () => L('Gold', 'Oro'), codes: ['Au'] },
  { id: 'silver', e: '🥈', name: () => L('Silver', 'Plata'), codes: ['Ag'] },
  { id: 'copper', e: '🟠', name: () => L('Copper', 'Cobre'), codes: ['Cu'] },
  { id: 'iron', e: '🧲', name: () => L('Iron', 'Hierro'), codes: ['Fe', 'magnetite'] },
  { id: 'lead-zinc', e: '🔩', name: () => L('Lead and zinc', 'Plomo y zinc'), codes: ['Pb', 'Zn'] },
  { id: 'aluminium', e: '🥫', name: () => L('Aluminium (bauxite)', 'Aluminio (bauxita)'), codes: ['Al', 'bauxite'] },
  { id: 'battery', e: '🔋', name: () => L('Battery metals: lithium, cobalt, nickel, graphite, manganese', 'Metales de baterías: litio, cobalto, níquel, grafito, manganeso'), codes: ['Li', 'lithium mica', 'Co', 'Ni', 'graphite', 'Mn'] },
  { id: 'rare-earths', e: '🧪', name: () => L('Rare earths', 'Tierras raras'), codes: ['REE', 'Sc'] },
  { id: 'platinum', e: '💍', name: () => L('Platinum and palladium', 'Platino y paladio'), codes: ['PGE', 'Pt', 'Pd'] },
  { id: 'alloys', e: '⚙️', name: () => L('Metals for steel and electronics: chromium, tungsten, tin, titanium…', 'Metales para acero y electrónica: cromo, wolframio, estaño, titanio…'), codes: ['Cr', 'Mo', 'W', 'V', 'Nb', 'Ta', 'Ti', 'Zr', 'zircon', 'Sn', 'Sb', 'Be', 'Hg', 'As', 'Cd', 'Se', 'Te', 'Rb', 'Cs'] },
  { id: 'uranium', e: '☢️', name: () => L('Uranium and thorium', 'Uranio y torio'), codes: ['U', 'Th'] },
  { id: 'gems', e: '💎', name: () => L('Diamonds and gems', 'Diamantes y gemas'), codes: ['diamond', 'gem', 'emerald', 'sapphire', 'ruby', 'jade', 'amethyst', 'aquamarine', 'tourmaline', 'topaz', 'kunzite', 'opal', 'lapis lazuli', 'peridot', 'spinel', 'beryl', 'garnet', 'amber', 'rhodochrosite', 'corundum'] },
  { id: 'fertiliser', e: '🌾', name: () => L('Fertilisers: phosphate and potash', 'Fertilizantes: fosfato y potasa'), codes: ['phosphate', 'P', 'potash', 'K', 'sylvite', 'nitrate'] },
  { id: 'salts', e: '🧂', name: () => L('Salt, borates and soda', 'Sal, boratos y soda'), codes: ['salt', 'sodium carbonate', 'sodium sulfate', 'B', 'Br', 'I', 'Na', 'Mg', 'magnesia', 'hectorite', 'Sr', 'Ba', 'barite', 'gypsum', 'anhydrite'] },
  { id: 'industry', e: '🏗️', name: () => L('Building and industry: clay, limestone, talc, sand…', 'Construcción e industria: arcilla, caliza, talco, arena…'), codes: ['limestone', 'clay', 'kaolinite', 'bentonite', 'diatomite', 'talc', 'asbestos', 'fluorspar', 'fluorite', 'F', 'S', 'magnesite', 'vermiculite', 'wollastonite', 'zeolite', 'feldspar', 'silica sand', 'perlite', 'dolomite', 'marble', 'pumice', 'mica', 'nepheline syenite', 'pyrophyllite', 'halloysite', 'sepiolite', 'calcite', 'sillimanite', 'feldspathic sand', 'palygorskite', 'saponite', 'phlogopite', 'alunite', 'andalusite', 'cryolite', 'muscovite', 'olivine', 'coal'] },
];

/** The crust's make-up by weight (CRC Handbook of Chemistry and Physics). */
export const CRUST_ELEMENTS: [string, number, string][] = [
  ['O', 46.1, '#4dabf7'], ['Si', 28.2, '#adb5bd'], ['Al', 8.2, '#ced4da'], ['Fe', 5.6, '#e8590c'], ['Ca', 4.2, '#fff3bf'],
  ['Na', 2.4, '#ffd43b'], ['Mg', 2.3, '#94d82d'], ['K', 2.1, '#da77f2'],
];

// ---- Fossils -------------------------------------------------------------------------------------------------------

/** The fossils filter's groups, as GBIF's taxon keys (its backbone has no group for the dinosaurs). */
export const FOSSIL_GROUPS: { id: string; key: number | null; e: string; name: () => string }[] = [
  { id: 'all', key: null, e: '🦴', name: () => L('All fossils', 'Todos los fósiles') },
  { id: 'mammals', key: 359, e: '🦣', name: () => L('Mammals', 'Mamíferos') },
  { id: 'birds', key: 212, e: '🪶', name: () => L('Birds', 'Aves') },
  { id: 'turtles', key: 11418114, e: '🐢', name: () => L('Turtles', 'Tortugas') },
  { id: 'sharks', key: 121, e: '🦈', name: () => L('Sharks and rays', 'Tiburones y rayas') },
  { id: 'trilobites', key: 9273948, e: '🪳', name: () => L('Trilobites', 'Trilobites') },
  { id: 'ammonites', key: 136, e: '🐚', name: () => L('Ammonites, squid and nautilus', 'Amonites, calamares y nautilos') },
  { id: 'molluscs', key: 52, e: '🦪', name: () => L('Shells: snails, clams and kin', 'Conchas: caracoles, almejas y parientes') },
  { id: 'brachiopods', key: 110, e: '🫓', name: () => L('Lamp shells (brachiopods)', 'Braquiópodos') },
  { id: 'corals', key: 206, e: '🪸', name: () => L('Corals', 'Corales') },
  { id: 'echinoderms', key: 50, e: '⭐', name: () => L('Sea urchins, starfish and sea lilies', 'Erizos, estrellas y lirios de mar') },
  { id: 'insects', key: 216, e: '🦟', name: () => L('Insects', 'Insectos') },
  { id: 'forams', key: 8376456, e: '🔬', name: () => L('Forams: tiny shells', 'Foraminíferos: conchas diminutas') },
  { id: 'plants', key: 6, e: '🌿', name: () => L('Plants', 'Plantas') },
  { id: 'humans', key: 5483, e: '🧍', name: () => L('The human family (great apes)', 'La familia humana (grandes simios)') },
];

/** Common names for the classes GBIF names in Latin. */
export const CLASS_NAMES: Record<string, () => string> = {
  Mammalia: () => L('Mammals', 'Mamíferos'), Aves: () => L('Birds', 'Aves'), Amphibia: () => L('Amphibians', 'Anfibios'), Testudines: () => L('Turtles', 'Tortugas'),
  Squamata: () => L('Lizards and snakes', 'Lagartos y serpientes'), Crocodylia: () => L('Crocodiles', 'Cocodrilos'), Elasmobranchii: () => L('Sharks and rays', 'Tiburones y rayas'),
  Holocephali: () => L('Ratfish', 'Quimeras'), Trilobita: () => L('Trilobites', 'Trilobites'), Cephalopoda: () => L('Ammonites, squid and nautilus', 'Amonites, calamares y nautilos'),
  Gastropoda: () => L('Snails', 'Caracoles'), Bivalvia: () => L('Clams, oysters and mussels', 'Almejas, ostras y mejillones'), Anthozoa: () => L('Corals', 'Corales'),
  Echinoidea: () => L('Sea urchins', 'Erizos de mar'), Crinoidea: () => L('Sea lilies', 'Lirios de mar'), Asteroidea: () => L('Starfish', 'Estrellas de mar'),
  Insecta: () => L('Insects', 'Insectos'), Arachnida: () => L('Spiders and scorpions', 'Arañas y escorpiones'), Malacostraca: () => L('Crabs, lobsters and shrimps', 'Cangrejos, langostas y gambas'),
  Ostracoda: () => L('Seed shrimps', 'Ostrácodos'), Rhynchonellata: () => L('Lamp shells (brachiopods)', 'Braquiópodos'), Strophomenata: () => L('Lamp shells (brachiopods)', 'Braquiópodos'),
  Lingulata: () => L('Lamp shells (brachiopods)', 'Braquiópodos'), Gymnolaemata: () => L('Moss animals (bryozoans)', 'Briozoos'), Stenolaemata: () => L('Moss animals (bryozoans)', 'Briozoos'),
  Magnoliopsida: () => L('Flowering plants', 'Plantas con flores'), Liliopsida: () => L('Grasses, palms and lilies', 'Pastos, palmeras y lirios'), Pinopsida: () => L('Conifers', 'Coníferas'),
  Polypodiopsida: () => L('Ferns', 'Helechos'), Lycopodiopsida: () => L('Club mosses', 'Licopodios'), Globothalamea: () => L('Forams: tiny shells', 'Foraminíferos: conchas diminutas'),
  Tubothalamea: () => L('Forams: tiny shells', 'Foraminíferos: conchas diminutas'), Graptolithoidea: () => L('Graptolites', 'Graptolitos'), Hydrozoa: () => L('Hydrozoans', 'Hidrozoos'),
  Cycadopsida: () => L('Cycads', 'Cícadas'), Ginkgoopsida: () => L('Ginkgos', 'Ginkgos'), Bryopsida: () => L('Mosses', 'Musgos'), Actinopterygii: () => L('Ray-finned fish', 'Peces de aletas radiadas'),
  Reptilia: () => L('Reptiles', 'Reptiles'), Placodermi: () => L('Armoured fish', 'Peces acorazados'), Merostomata: () => L('Horseshoe crabs and sea scorpions', 'Cangrejos herradura y escorpiones marinos'),
  Demospongiae: () => L('Sponges', 'Esponjas'), Ophiuroidea: () => L('Brittle stars', 'Ofiuras'), Polychaeta: () => L('Bristle worms', 'Gusanos poliquetos'), Scaphopoda: () => L('Tusk shells', 'Colmillos de mar'),
};

export interface Site { lon: number; lat: number; e: string; ma: number; name: () => string; text: () => string }
/** Famous fossil sites: where they are, how old, and what they keep. */
export const SITES: Site[] = [
  { lon: 119.2, lat: -21.1, e: '🦠', ma: 3480, name: () => L('Pilbara, Australia', 'Pilbara, Australia'), text: () => L('Stromatolites, mounds built by microbes 3,480 million years ago: among the oldest signs of life on Earth.', 'Estromatolitos, montículos construidos por microbios hace 3480 millones de años: de las señales de vida más antiguas de la Tierra.') },
  { lon: 114.25, lat: -26.4, e: '🪨', ma: 0, name: () => L('Shark Bay, Australia', 'Bahía Shark, Australia'), text: () => L('Living stromatolites in water twice as salty as the sea: what the oldest fossils looked like when alive.', 'Estromatolitos vivos en agua el doble de salada que el mar: así eran los fósiles más antiguos cuando estaban vivos.') },
  { lon: -53.2, lat: 46.63, e: '🌿', ma: 565, name: () => L('Mistaken Point, Canada', 'Mistaken Point, Canadá'), text: () => L('Whole sea-floor communities of strange frond-like creatures, 565 million years old: the oldest large, complex life. World Heritage.', 'Comunidades enteras del fondo marino de extrañas criaturas en forma de fronda, de 565 millones de años: la vida grande y compleja más antigua. Patrimonio Mundial.') },
  { lon: 138.13, lat: -30.8, e: '🫧', ma: 555, name: () => L('Ediacara Hills, Australia', 'Colinas de Ediacara, Australia'), text: () => L('Soft-bodied animals like Dickinsonia, 555 million years old; a whole period of time is named after these hills.', 'Animales de cuerpo blando como Dickinsonia, de 555 millones de años; todo un periodo geológico lleva el nombre de estas colinas.') },
  { lon: 102.97, lat: 24.67, e: '🦐', ma: 518, name: () => L('Chengjiang, China', 'Chengjiang, China'), text: () => L('Animals with their soft parts, 518 million years old, from the Cambrian explosion, when most animal groups appeared. World Heritage.', 'Animales con sus partes blandas, de 518 millones de años, de la explosión cámbrica, cuando aparecieron casi todos los grupos de animales. Patrimonio Mundial.') },
  { lon: -116.47, lat: 51.43, e: '🦐', ma: 508, name: () => L('Burgess Shale, Canada', 'Esquisto de Burgess, Canadá'), text: () => L('Strange Cambrian sea animals, 508 million years old, like five-eyed Opabinia and the hunter Anomalocaris, buried by mudslides. World Heritage.', 'Extraños animales marinos del Cámbrico, de 508 millones de años, como Opabinia, de cinco ojos, y el cazador Anomalocaris, sepultados por coladas de barro. Patrimonio Mundial.') },
  { lon: -2.84, lat: 57.33, e: '🌱', ma: 407, name: () => L('Rhynie, Scotland', 'Rhynie, Escocia'), text: () => L('Some of the first land plants, fungi and tiny animals, turned to stone by hot springs 407 million years ago.', 'Algunas de las primeras plantas terrestres, hongos y animales diminutos, convertidos en piedra por aguas termales hace 407 millones de años.') },
  { lon: -64.44, lat: 45.7, e: '🌳', ma: 310, name: () => L('Joggins Fossil Cliffs, Canada', 'Acantilados fósiles de Joggins, Canadá'), text: () => L('Forests of the coal age standing where they grew, 310 million years ago, with Hylonomus, one of the first reptiles, inside their hollow trunks. World Heritage.', 'Bosques de la era del carbón en pie donde crecieron, hace 310 millones de años, con Hylonomus, uno de los primeros reptiles, dentro de sus troncos huecos. Patrimonio Mundial.') },
  { lon: -88.2, lat: 41.2, e: '🦑', ma: 309, name: () => L('Mazon Creek, USA', 'Mazon Creek, EE. UU.'), text: () => L('Animals of a swampy coast 309 million years ago kept in ironstone nodules, among them the puzzling Tully monster.', 'Animales de una costa pantanosa de hace 309 millones de años guardados en nódulos de hierro, entre ellos el enigmático monstruo de Tully.') },
  { lon: 22.5, lat: -32.3, e: '🦎', ma: 255, name: () => L('The Karoo, South Africa', 'El Karoo, Sudáfrica'), text: () => L('The mammals’ ancestors, 265 to 200 million years old, before and after the greatest extinction of all.', 'Los antepasados de los mamíferos, de 265 a 200 millones de años, antes y después de la mayor extinción de todas.') },
  { lon: 8.95, lat: 45.91, e: '🐟', ma: 240, name: () => L('Monte San Giorgio, Switzerland and Italy', 'Monte San Giorgio, Suiza e Italia'), text: () => L('Sea reptiles and fish of a Triassic lagoon, 240 million years old. World Heritage.', 'Reptiles marinos y peces de una laguna del Triásico, de 240 millones de años. Patrimonio Mundial.') },
  { lon: -67.9, lat: -30.0, e: '🦖', ma: 230, name: () => L('Ischigualasto, Argentina', 'Ischigualasto, Argentina'), text: () => L('Some of the first dinosaurs, like Eoraptor and Herrerasaurus, 230 million years old, in the Valley of the Moon. World Heritage.', 'Algunos de los primeros dinosaurios, como Eoraptor y Herrerasaurus, de 230 millones de años, en el Valle de la Luna. Patrimonio Mundial.') },
  { lon: -109.78, lat: 34.91, e: '🪵', ma: 225, name: () => L('Petrified Forest, USA', 'Bosque Petrificado, EE. UU.'), text: () => L('Giant logs turned to coloured quartz, 225 million years old.', 'Troncos gigantes convertidos en cuarzo de colores, de 225 millones de años.') },
  { lon: -2.93, lat: 50.72, e: '🐊', ma: 195, name: () => L('The Jurassic Coast, England', 'La Costa Jurásica, Inglaterra'), text: () => L('Cliffs with 185 million years of rock in a row; at Lyme Regis, Mary Anning found some of the first ichthyosaur and plesiosaur skeletons in the 1810s and 1820s. World Heritage.', 'Acantilados con 185 millones de años de roca seguidos; en Lyme Regis, Mary Anning halló algunos de los primeros esqueletos de ictiosaurio y plesiosaurio en las décadas de 1810 y 1820. Patrimonio Mundial.') },
  { lon: 9.53, lat: 48.63, e: '🐬', ma: 183, name: () => L('Holzmaden, Germany', 'Holzmaden, Alemania'), text: () => L('Ichthyosaurs, some dying as they gave birth, with their skin outlines, 183 million years old.', 'Ictiosaurios, algunos muertos al dar a luz, con el contorno de su piel, de 183 millones de años.') },
  { lon: 11.0, lat: 48.89, e: '🪶', ma: 150, name: () => L('Solnhofen, Germany', 'Solnhofen, Alemania'), text: () => L('Archaeopteryx, half dinosaur and half bird, found in 1861 in fine limestone of a lagoon 150 million years old.', 'Archaeopteryx, mitad dinosaurio y mitad ave, hallado en 1861 en la caliza fina de una laguna de hace 150 millones de años.') },
  { lon: -109.3, lat: 40.44, e: '🦕', ma: 150, name: () => L('Dinosaur National Monument, USA', 'Monumento Nacional de los Dinosaurios, EE. UU.'), text: () => L('A wall of about 1,500 dinosaur bones, 150 million years old: Allosaurus, Stegosaurus, Diplodocus.', 'Una pared con unos 1500 huesos de dinosaurio, de 150 millones de años: Allosaurus, Stegosaurus, Diplodocus.') },
  { lon: 39.2, lat: -9.72, e: '🦕', ma: 150, name: () => L('Tendaguru, Tanzania', 'Tendaguru, Tanzania'), text: () => L('Giraffatitan, one of the tallest dinosaurs, dug up by hand in 1909–1913: 250 tonnes of bones went to Berlin.', 'Giraffatitan, uno de los dinosaurios más altos, excavado a mano en 1909–1913: 250 toneladas de huesos fueron a Berlín.') },
  { lon: 3.65, lat: 50.47, e: '🦕', ma: 125, name: () => L('Bernissart, Belgium', 'Bernissart, Bélgica'), text: () => L('Dozens of Iguanodons found in 1878 in a coal mine, 322 m down.', 'Decenas de iguanodontes hallados en 1878 en una mina de carbón, a 322 m de profundidad.') },
  { lon: 120.8, lat: 41.6, e: '🪶', ma: 125, name: () => L('Liaoning, China', 'Liaoning, China'), text: () => L('Dinosaurs with feathers, early birds and mammals, buried by volcanic ash 125 million years ago.', 'Dinosaurios con plumas, aves y mamíferos primitivos, sepultados por ceniza volcánica hace 125 millones de años.') },
  { lon: -39.5, lat: -7.25, e: '🐟', ma: 110, name: () => L('Araripe, Brazil', 'Araripe, Brasil'), text: () => L('Fish in stone nodules, pterosaurs and insects, 110 million years old, kept in three dimensions.', 'Peces en nódulos de piedra, pterosaurios e insectos, de 110 millones de años, conservados en tres dimensiones.') },
  { lon: -4.0, lat: 30.8, e: '🦖', ma: 95, name: () => L('Kem Kem, Morocco', 'Kem Kem, Marruecos'), text: () => L('Spinosaurus, a dinosaur that hunted fish in great rivers, about 95 million years ago.', 'Spinosaurus, un dinosaurio que cazaba peces en grandes ríos, hace unos 95 millones de años.') },
  { lon: -69.2, lat: -38.93, e: '🦕', ma: 95, name: () => L('Plaza Huincul, Argentina', 'Plaza Huincul, Argentina'), text: () => L('Argentinosaurus, maybe the heaviest land animal ever, about 70 tonnes, 95 million years old.', 'Argentinosaurus, quizá el animal terrestre más pesado de la historia, de unas 70 toneladas, de 95 millones de años.') },
  { lon: 103.72, lat: 44.14, e: '🥚', ma: 75, name: () => L('Flaming Cliffs, Mongolia', 'Acantilados Llameantes, Mongolia'), text: () => L('The first dinosaur nests known to science, found in 1923 with the first Velociraptor, 75 million years old.', 'Los primeros nidos de dinosaurio conocidos por la ciencia, hallados en 1923 con el primer Velociraptor, de 75 millones de años.') },
  { lon: -111.5, lat: 50.76, e: '🦖', ma: 76, name: () => L('Dinosaur Provincial Park, Canada', 'Parque Provincial de los Dinosaurios, Canadá'), text: () => L('Badlands with more than 50 kinds of dinosaur, 76 million years old. World Heritage.', 'Tierras baldías con más de 50 tipos de dinosaurio, de 76 millones de años. Patrimonio Mundial.') },
  { lon: -106.9, lat: 47.6, e: '🦖', ma: 66, name: () => L('Hell Creek, USA', 'Hell Creek, EE. UU.'), text: () => L('Tyrannosaurus rex and Triceratops, the last dinosaurs, up to the layer of the asteroid that ended them 66 million years ago.', 'Tyrannosaurus rex y Triceratops, los últimos dinosaurios, hasta la capa del asteroide que acabó con ellos hace 66 millones de años.') },
  { lon: 8.75, lat: 49.92, e: '🐎', ma: 47, name: () => L('Messel Pit, Germany', 'Pozo de Messel, Alemania'), text: () => L('Early horses the size of dogs, bats and birds with their last meals, from a volcanic lake 47 million years ago. World Heritage.', 'Caballos primitivos del tamaño de perros, murciélagos y aves con su última comida, de un lago volcánico de hace 47 millones de años. Patrimonio Mundial.') },
  { lon: -110.77, lat: 41.86, e: '🐟', ma: 52, name: () => L('Fossil Butte, USA', 'Fossil Butte, EE. UU.'), text: () => L('Millions of perfect fish from lakes 52 million years old, the Green River Formation.', 'Millones de peces perfectos de lagos de hace 52 millones de años, la Formación Green River.') },
  { lon: 30.03, lat: 29.27, e: '🐋', ma: 40, name: () => L('Whale Valley, Egypt', 'Valle de las Ballenas, Egipto'), text: () => L('Whales that still had small legs, 40 million years old, in the desert that was once sea. World Heritage.', 'Ballenas que aún tenían patas pequeñas, de 40 millones de años, en el desierto que fue mar. Patrimonio Mundial.') },
  { lon: 138.7, lat: -19.0, e: '🦘', ma: 20, name: () => L('Riversleigh, Australia', 'Riversleigh, Australia'), text: () => L('25 million years of Australia’s strange mammals: marsupial lions, giant platypuses. World Heritage.', '25 millones de años de los extraños mamíferos de Australia: leones marsupiales, ornitorrincos gigantes. Patrimonio Mundial.') },
  { lon: 40.6, lat: 11.1, e: '🧍', ma: 3.2, name: () => L('Hadar, Ethiopia', 'Hadar, Etiopía'), text: () => L('Lucy, who walked upright 3.2 million years ago, found in 1974.', 'Lucy, que caminaba erguida hace 3,2 millones de años, hallada en 1974.') },
  { lon: 27.73, lat: -25.97, e: '🧍', ma: 3.7, name: () => L('Cradle of Humankind, South Africa', 'Cuna de la Humanidad, Sudáfrica'), text: () => L('Caves with our relatives from 3.7 to 0.2 million years ago: Little Foot, Mrs Ples, Homo naledi. World Heritage.', 'Cuevas con parientes nuestros de hace 3,7 a 0,2 millones de años: Little Foot, la señora Ples, Homo naledi. Patrimonio Mundial.') },
  { lon: 35.35, lat: -2.99, e: '🪓', ma: 1.9, name: () => L('Olduvai Gorge, Tanzania', 'Garganta de Olduvai, Tanzania'), text: () => L('Early humans and their stone tools, about 2 million years old.', 'Humanos primitivos y sus herramientas de piedra, de unos 2 millones de años.') },
  { lon: 44.34, lat: 41.34, e: '🧍', ma: 1.8, name: () => L('Dmanisi, Georgia', 'Dmanisi, Georgia'), text: () => L('The oldest humans found outside Africa, 1.8 million years old.', 'Los humanos más antiguos hallados fuera de África, de 1,8 millones de años.') },
  { lon: -3.52, lat: 42.35, e: '🧍', ma: 1.2, name: () => L('Atapuerca, Spain', 'Atapuerca, España'), text: () => L('Caves with over a million years of human relatives, the oldest in western Europe. World Heritage.', 'Cuevas con más de un millón de años de parientes humanos, los más antiguos de Europa occidental. Patrimonio Mundial.') },
  { lon: 115.92, lat: 39.69, e: '🧍', ma: 0.75, name: () => L('Zhoukoudian, China', 'Zhoukoudian, China'), text: () => L('Peking Man, Homo erectus, who lived in these caves about 750,000 years ago. World Heritage.', 'El Hombre de Pekín, Homo erectus, que vivió en estas cuevas hace unos 750 000 años. Patrimonio Mundial.') },
  { lon: 140.5, lat: 71.5, e: '🦣', ma: 0.03, name: () => L('Yakutia, Russia', 'Yakutia, Rusia'), text: () => L('Mammoths, woolly rhinos and cave lions frozen in the ground, some with their fur and flesh, 10,000 to 50,000 years old.', 'Mamuts, rinocerontes lanudos y leones de las cavernas congelados en el suelo, algunos con su pelo y su carne, de 10 000 a 50 000 años.') },
  { lon: -118.356, lat: 34.063, e: '🐅', ma: 0.04, name: () => L('La Brea Tar Pits, USA', 'Pozos de alquitrán de La Brea, EE. UU.'), text: () => L('Sabre-toothed cats, dire wolves and mammoths trapped in sticky asphalt in the middle of Los Angeles, 50,000 to 11,000 years ago.', 'Tigres dientes de sable, lobos gigantes y mamuts atrapados en asfalto pegajoso en medio de Los Ángeles, de hace 50 000 a 11 000 años.') },
];

/** Famous rocks, for the panel's Rocks tab: [lon, lat, emoji, name, what]. */
export const FAMOUS_ROCKS: { lon: number; lat: number; e: string; name: () => string; text: () => string }[] = [
  { lon: 117.0, lat: -26.1, e: '💎', name: () => L('Jack Hills, Australia', 'Jack Hills, Australia'), text: () => L('Zircon crystals 4,400 million years old, the oldest pieces of the Earth known: water was already on the surface.', 'Cristales de circón de 4400 millones de años, los trozos de la Tierra más antiguos que se conocen: ya había agua en la superficie.') },
  { lon: -115.6, lat: 65.17, e: '🪨', name: () => L('Acasta Gneiss, Canada', 'Gneis de Acasta, Canadá'), text: () => L('The oldest rock known, 4,030 million years old.', 'La roca más antigua que se conoce, de 4030 millones de años.') },
  { lon: -112.1, lat: 36.1, e: '🏜️', name: () => L('The Grand Canyon, USA', 'El Gran Cañón, EE. UU.'), text: () => L('A river cut 1.8 km into layers of sandstone, limestone and shale, down to rocks 1,800 million years old.', 'Un río cortó 1,8 km en capas de arenisca, caliza y lutita, hasta rocas de 1800 millones de años.') },
  { lon: 131.04, lat: -25.34, e: '⛰️', name: () => L('Uluru, Australia', 'Uluru, Australia'), text: () => L('A single block of sandstone 550 million years old, tilted on end; it goes on underground for kilometres.', 'Un solo bloque de arenisca de 550 millones de años, inclinado de canto; sigue bajo tierra durante kilómetros.') },
  { lon: -6.51, lat: 55.24, e: '⬡', name: () => L('Giant’s Causeway, Northern Ireland', 'Calzada del Gigante, Irlanda del Norte'), text: () => L('40,000 columns of basalt, cracked into hexagons as a lava flow cooled 60 million years ago.', '40 000 columnas de basalto, agrietadas en hexágonos al enfriarse una colada de lava hace 60 millones de años.') },
  { lon: -119.53, lat: 37.75, e: '🧗', name: () => L('Half Dome, Yosemite, USA', 'Half Dome, Yosemite, EE. UU.'), text: () => L('Granite that cooled deep underground about 87 million years ago, bared and carved by glaciers.', 'Granito que se enfrió en lo profundo hace unos 87 millones de años, descubierto y tallado por glaciares.') },
  { lon: 1.37, lat: 51.13, e: '🤍', name: () => L('White Cliffs of Dover, England', 'Acantilados Blancos de Dover, Inglaterra'), text: () => L('Chalk: the shells of tiny sea algae, piled up 100 to 70 million years ago.', 'Creta: las conchas de algas marinas diminutas, apiladas hace 100 a 70 millones de años.') },
  { lon: 7.66, lat: 45.98, e: '🏔️', name: () => L('The Matterhorn, Switzerland and Italy', 'El Cervino, Suiza e Italia'), text: () => L('Its top is a piece of Africa: rock from the African plate pushed over Europe as the Alps rose.', 'Su cumbre es un trozo de África: roca de la placa africana empujada sobre Europa al levantarse los Alpes.') },
  { lon: 73.8, lat: 18.5, e: '🌋', name: () => L('The Deccan Traps, India', 'Las Traps del Decán, India'), text: () => L('Lava floods up to 2 km thick that poured out 66 million years ago, as the dinosaurs died out.', 'Mantos de lava de hasta 2 km de grosor que brotaron hace 66 millones de años, cuando se extinguían los dinosaurios.') },
  { lon: -67.5, lat: -20.13, e: '🧂', name: () => L('Salar de Uyuni, Bolivia', 'Salar de Uyuni, Bolivia'), text: () => L('The largest salt flat, 10,582 km², left by a dried lake; its brine holds much of the world’s lithium.', 'El salar más grande, 10 582 km², dejado por un lago seco; su salmuera guarda buena parte del litio del mundo.') },
  { lon: 25.0, lat: 65.0, e: '🪨', name: () => L('The Baltic Shield', 'El escudo báltico'), text: () => L('Europe’s oldest rock, granite and gneiss up to 3,500 million years old, scraped bare by the ice sheets.', 'La roca más antigua de Europa, granito y gneis de hasta 3500 millones de años, raspada por los mantos de hielo.') },
  { lon: 30.75, lat: -25.9, e: '🪨', name: () => L('Barberton Greenstone Belt, South Africa', 'Cinturón de rocas verdes de Barberton, Sudáfrica'), text: () => L('Some of the best-kept rocks from 3,600 to 3,200 million years ago, with traces of early life and of giant asteroid impacts. World Heritage.', 'Algunas de las rocas mejor conservadas de hace 3600 a 3200 millones de años, con rastros de vida temprana y de impactos de asteroides gigantes. Patrimonio Mundial.') },
];

/** Where a point is, in words. */
export const coordText = (lon: number, lat: number) => `${fmtNumber(Math.abs(lat), 1)}°${lat >= 0 ? 'N' : 'S'}, ${fmtNumber(Math.abs(lon), 1)}°${lon >= 0 ? 'E' : L('W', 'O')}`;
