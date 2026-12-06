// The rocks below (v0.72.0), Explore → The rocks below: the ground under our feet, as Inside the Earth goes to the
// centre and The sky above goes up. Peel: the Earth's skin layer by layer (the oceans, the ice, the sediments, the
// three layers of the crust, the mantle), on the globe and in a slice through any place. Rocks: the three families and
// the rock cycle, famous rocks, the maps of rock types and ages. Fossils: how they form and where they are found.
// Minerals: what the crust is made of, how ores form, and where the major deposits are.
import { Gem } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import { h, segmented, slider } from '../ui/dom';
import { fmtNumber, L, lang } from '../app/i18n';
import {
  PEELS, loadCrust, columnAt, columnBar, kmText, crustThickness, coordText, ROCKS, FAMOUS_ROCKS, SITES, FOSSIL_GROUPS, GROUPS, KINDS,
  CRUST_ELEMENTS, ageText, type Column, type Family,
} from './data';

type Tab = 'peel' | 'rocks' | 'fossils' | 'minerals';
const SVG = 'http://www.w3.org/2000/svg';
const s = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, text?: string) => {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
};

/** The three families of rock. */
const FAMILIES: { id: 'sedimentary' | 'igneous' | 'metamorphic'; e: string; families: Family[]; name: () => string; how: () => string; examples: () => string }[] = [
  {
    id: 'igneous', e: '🌋', families: ['volcanic', 'plutonic'], name: () => L('Igneous: born from fire', 'Ígneas: nacidas del fuego'),
    how: () => L('Magma, rock melted deep down, cools and sets. Out of a volcano it cools fast into fine-grained lava rock; trapped underground it cools over thousands of years into big crystals.', 'El magma, roca fundida en lo profundo, se enfría y solidifica. Si sale por un volcán se enfría rápido en roca de lava de grano fino; atrapado bajo tierra se enfría durante miles de años en grandes cristales.'),
    examples: () => L('Basalt, pumice and obsidian from lava; granite and gabbro from underground.', 'Basalto, piedra pómez y obsidiana de la lava; granito y gabro de bajo tierra.'),
  },
  {
    id: 'sedimentary', e: '🏜️', families: ['sedimentary'], name: () => L('Sedimentary: laid down in layers', 'Sedimentarias: depositadas en capas'),
    how: () => L('Rivers, wind, ice and the sea wear rocks into sand and mud and lay them down in layers, with shells and bones; buried and pressed, they turn to stone. Each layer is a page of the Earth’s history, the oldest at the bottom.', 'Ríos, viento, hielo y mar desgastan las rocas en arena y barro y los depositan en capas, con conchas y huesos; enterrados y prensados, se vuelven piedra. Cada capa es una página de la historia de la Tierra, la más antigua abajo.'),
    examples: () => L('Sandstone, shale, limestone, chalk, coal, rock salt. Almost all fossils are in them.', 'Arenisca, lutita, caliza, creta, carbón, sal gema. Casi todos los fósiles están en ellas.'),
  },
  {
    id: 'metamorphic', e: '💎', families: ['metamorphic'], name: () => L('Metamorphic: changed by heat and pressure', 'Metamórficas: transformadas por calor y presión'),
    how: () => L('Any rock pushed deep under growing mountains is squeezed and baked without melting: its minerals grow again into new ones, often in bands.', 'Cualquier roca empujada en lo profundo bajo montañas que crecen es apretada y cocida sin fundirse: sus minerales crecen de nuevo en otros, a menudo en bandas.'),
    examples: () => L('Mud becomes slate, then schist, then gneiss; limestone becomes marble; sandstone becomes quartzite.', 'El barro se vuelve pizarra, luego esquisto, luego gneis; la caliza se vuelve mármol; la arenisca, cuarcita.'),
  },
];

const ELEMENT_NAMES: Record<string, () => string> = {
  O: () => L('Oxygen', 'Oxígeno'), Si: () => L('Silicon', 'Silicio'), Al: () => L('Aluminium', 'Aluminio'), Fe: () => L('Iron', 'Hierro'),
  Ca: () => L('Calcium', 'Calcio'), Na: () => L('Sodium', 'Sodio'), Mg: () => L('Magnesium', 'Magnesio'), K: () => L('Potassium', 'Potasio'),
};

export class RocksBelow {
  private tab: Tab = 'peel';
  private at: [number, number] | null = null;
  /** How many layers are peeled away: the map shows layer `peel` (0: the oceans' water). */
  private peel = 2;
  private insetSet = false;
  /** Tests read this. */
  get info() { return { open: this.shell.sheet.isOpen('rocks'), tab: this.tab, at: this.at, peel: PEELS[this.peel].id, column: this.at ? columnAt(this.at[0], this.at[1]) : null }; }

  constructor(private app: App, private shell: Shell) {
    shell.addMenu({ id: 'rocks', icon: Gem, label: () => L('The rocks below', 'Las rocas bajo nosotros'), order: 28.85, group: 'explore', onClick: () => void this.open() });
    // On the Peel tab, a tap on the map shows the layers there.
    shell.tapHandlers.unshift((_x, _y, g) => {
      if (!this.shell.sheet.isOpen('rocks') || this.tab !== 'peel' || app.mode || !g) return false;
      void this.peelAt(g[0], g[1]);
      return true;
    });
    document.addEventListener('sheet-resized', () => { if (this.shell.sheet.isOpen('rocks')) this.inset(true); });
    app.on('lang', () => { if (this.shell.sheet.isOpen('rocks')) this.render(); });
    // The place being looked at, and the slice through it (west to east).
    app.renderer.overlays.add((rc) => {
      if (!this.at || !this.shell.sheet.isOpen('rocks') || this.tab !== 'peel') return;
      const [lon, lat] = this.at, { ctx } = rc;
      ctx.beginPath();
      let pen = false;
      for (let d = -30; d <= 30; d += 1) {
        const p = rc.project(lon + d, lat);
        if (!p) { pen = false; continue; }
        if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
        pen = true;
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
      const p = rc.project(lon, lat);
      if (!p) return;
      ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd43b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
    });
  }

  async open(tab?: Tab) {
    if (tab) this.tab = tab;
    await loadCrust().catch(() => null);
    if (this.tab === 'peel') this.showPeel();
    this.render();
  }

  /** The layers under a point, on the Peel tab. */
  async peelAt(lon: number, lat: number) {
    this.at = [lon, lat];
    this.tab = 'peel';
    if (!this.app.renderer.view.project(lon, lat)) this.fly(lon, lat, Math.max(1, Math.min(3, this.app.renderer.view.webZoom)));
    this.app.renderer.requestRender();
    await this.open('peel');
  }

  /** The peel filter on, at the layer the slider is on. */
  private showPeel() {
    const id = PEELS[this.peel].id;
    if (this.app.layers.some((l) => l.def.id === 'earth-layers')) this.app.setOption('earth-layers', 'peel', id);
    else void this.app.activate('earth-layers', { options: { peel: id } });
  }

  /** A map filter from a tab, with an option: turned on, and the panel out of its way. */
  private filter(id: string, options?: Record<string, string>) {
    if (this.app.layers.some((l) => l.def.id === id)) for (const [k, v] of Object.entries(options ?? {})) this.app.setOption(id, k, v);
    else void this.app.activate(id, options ? { options } : undefined);
    this.shell.sheet.close();
  }

  private fly(lon: number, lat: number, wz = 5) {
    const v = this.app.renderer.view;
    v.flyTo({ lon, lat, zoom: Math.min(v.maxZoom, v.zoom * 2 ** (wz - v.webZoom)) }, 1400);
  }

  private inset(on: boolean) {
    const v = this.app.renderer.view;
    if (on && !this.app.mode) {
      const r = document.querySelector('.sheet:not([hidden])')?.getBoundingClientRect();
      v.insetBottom = r && r.left < 40 && r.top > 80 ? Math.max(0, Math.round(window.innerHeight - r.top)) : 0;
      this.insetSet = true;
    } else if (!on && this.insetSet) { v.insetBottom = 0; this.insetSet = false; }
    this.app.renderer.requestRender();
  }

  private render() {
    const tabs = segmented<Tab>(this.tab, [
      { value: 'peel', label: L('Peel', 'Pelar') },
      { value: 'rocks', label: L('Rocks', 'Rocas') },
      { value: 'fossils', label: L('Fossils', 'Fósiles') },
      { value: 'minerals', label: L('Minerals', 'Minerales') },
    ], (v) => { this.tab = v; if (v === 'peel') this.showPeel(); this.render(); this.app.renderer.requestRender(); });
    const body = h('div', { class: 'deep geo' }, tabs, this.tab === 'peel' ? this.peelTab() : this.tab === 'rocks' ? this.rocksTab() : this.tab === 'fossils' ? this.fossilsTab() : this.mineralsTab());
    this.shell.openPanel('rocks', L('The rocks below', 'Las rocas bajo nosotros'), body, () => { this.inset(false); this.app.renderer.requestRender(); });
    requestAnimationFrame(() => { this.inset(true); if (body.parentElement) body.parentElement.scrollTop = 0; });
  }

  // ---- Peel ----

  private peelTab(): HTMLElement {
    const live = h('div', { class: 'geo-live' });
    const draw = () => { live.replaceChildren(this.peelNow()); };
    const name = h('b', { class: 'geo-peel-name' });
    const label = () => { const p = PEELS[this.peel]; name.textContent = `${p.e} ${this.peel + 1}/7 · ${p.name()}`; };
    const sl = slider(this.peel, 0, PEELS.length - 1, 1, (v) => { this.peel = v; label(); this.showPeel(); draw(); }, L('Peel the layers', 'Pelar las capas'));
    sl.setAttribute('data-geo', 'peel');
    label(); draw();
    return h('div', null,
      h('p', { class: 'small' }, L('The Earth is not quite an onion: at the surface, rocks of every kind lie side by side like a patchwork (see Rocks). But going down, it really is in layers. Peel them one at a time: the map shows the layer you reach, coloured by how thick it is.',
        'La Tierra no es exactamente una cebolla: en la superficie, rocas de todo tipo están una junto a otra como un mosaico (mira Rocas). Pero hacia abajo, de verdad está en capas. Pélalas una a una: el mapa muestra la capa a la que llegas, coloreada según su grosor.')),
      h('div', { class: 'geo-peel' }, name, sl, h('div', { class: 'geo-peel-ends muted small' }, h('span', null, L('The surface', 'La superficie')), h('span', null, L('The mantle', 'El manto')))),
      live);
  }

  private peelNow(): HTMLElement {
    const p = PEELS[this.peel];
    const out = h('div', null, h('p', { class: 'small' }, p.text()));
    if (!this.at) {
      const go = h('button', { type: 'button', class: 'pill sm primary', 'data-geo': 'here' }, L('The layers where I look', 'Las capas donde miro'));
      go.addEventListener('click', () => { const v = this.app.renderer.view; void this.peelAt(v.lon, v.lat); });
      out.append(h('p', { class: 'muted small' }, L('Tap any place on the map to see its layers, and a slice through the Earth’s skin there.', 'Toca cualquier lugar del mapa para ver sus capas, y un corte de la piel de la Tierra allí.')), h('div', { class: 'hop-actions' }, go));
    } else {
      const [lon, lat] = this.at, c = columnAt(lon, lat);
      if (c) {
        const id = this.app.renderer.countryAt(lon, lat);
        const where = id ? this.app.data.name(id, lang()) : c.water > 0.05 ? L('At sea', 'En el mar') : L('Here', 'Aquí');
        const rows = PEELS.slice(0, 6).filter((x) => x.value(c) >= 0.04).map((x) => h('div', { class: `geo-row${PEELS.indexOf(x) < this.peel ? ' peeled' : ''}` }, h('span', { class: 'geo-sw', style: `background: ${x.color}` }), h('span', null, x.name()), h('b', null, kmText(x.value(c)))));
        const dig = h('button', { type: 'button', class: 'pill sm' }, L('⛏️ Dig down to the centre', '⛏️ Excavar hasta el centro'));
        dig.addEventListener('click', () => void window.atlas?.inside.digAt(lon, lat));
        const cut = h('button', { type: 'button', class: 'pill sm' }, L('🌐 The mantle and the core', '🌐 El manto y el núcleo'));
        cut.addEventListener('click', () => void window.atlas?.inside.open());
        out.append(
          h('p', { class: 'small' }, h('b', null, `📍 ${where} · ${coordText(lon, lat)}`), h('br'),
            L('The crust here is {0} thick; the mantle starts {1} below sea level.', 'La corteza aquí tiene {0} de grosor; el manto empieza {1} bajo el nivel del mar.', kmText(crustThickness(c)), kmText(c.moho))),
          columnBar(c, this.peel - 1), h('div', { class: 'geo-rows' }, ...rows),
          ...this.slice(lon, lat),
          h('div', { class: 'hop-actions' }, dig, cut));
      }
    }
    return out;
  }

  /** A slice 60° wide through the point, west to east: each 1° column's layers, the peeled ones faded; with its
   *  caption, which says how much the depths are stretched. */
  private slice(lon: number, lat: number): HTMLElement[] {
    const W = 320, H = 190, X0 = 46, PW = W - X0 - 4;
    const cols: Column[] = [];
    for (let d = -30; d <= 30; d++) { const c = columnAt(((lon + d + 540) % 360) - 180, lat); if (c) cols.push(c); }
    const deep = Math.max(...cols.map((c) => c.moho)) + 8, high = Math.max(2, ...cols.map((c) => c.top)) + 1;
    const Y = (z: number) => 4 + ((high - z) / (high + deep)) * (H - 8);
    const cw = PW / cols.length;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'geo-slice', role: 'img', 'aria-label': L('A slice through the layers, west to east', 'Un corte de las capas, de oeste a este') });
    cols.forEach((c, i) => {
      const x = X0 + i * cw;
      let z = c.top;
      PEELS.slice(0, 6).forEach((p, k) => {
        const t = p.value(c);
        if (t > 0.01) svg.append(s('rect', { x: x.toFixed(2), y: Y(z).toFixed(2), width: (cw + 0.4).toFixed(2), height: Math.max(0.5, Y(z - t) - Y(z)).toFixed(2), fill: p.color, opacity: k < this.peel ? 0.15 : 1 }));
        z -= t;
      });
      svg.append(s('rect', { x: x.toFixed(2), y: Y(z).toFixed(2), width: (cw + 0.4).toFixed(2), height: Math.max(0, H - 4 - Y(z)).toFixed(2), fill: PEELS[6].color }));
    });
    // Sea level, the depth scale, and the place itself.
    svg.append(s('line', { x1: X0, x2: W - 4, y1: Y(0), y2: Y(0), class: 'geo-sea' }));
    for (let km = 0; km <= deep; km += deep > 60 ? 20 : 10) {
      svg.append(s('line', { x1: X0 - 3, x2: X0, y1: Y(-km), y2: Y(-km), class: 'geo-tick' }));
      svg.append(s('text', { x: X0 - 5, y: Y(-km) + 3.5, class: 'geo-label', 'text-anchor': 'end' }, km ? `${km} km` : '0'));
    }
    const mid = X0 + 30 * cw + cw / 2;
    svg.append(s('line', { x1: mid, x2: mid, y1: 2, y2: H - 2, class: 'geo-here' }));
    svg.append(s('text', { x: X0 + 2, y: H - 6, class: 'geo-label' }, L('W', 'O')), s('text', { x: W - 6, y: H - 6, class: 'geo-label', 'text-anchor': 'end' }, 'E'));
    // How much the depths are stretched: pixels per km down against pixels per km across.
    const wideKm = 60 * 111.2 * Math.max(0.05, Math.cos((lat * Math.PI) / 180));
    const k = Math.max(1, Math.round(((H - 8) / (high + deep)) / (PW / wideKm)));
    return [
      h('p', { class: 'small' }, h('b', null, L('A slice through the skin, west to east', 'Un corte de la piel, de oeste a este')), ' ',
        h('span', { class: 'muted' }, L('(depths stretched {0} times)', '(profundidades estiradas {0} veces)', fmtNumber(k)))),
      h('div', { class: 'geo-slice-wrap' }, svg),
    ];
  }

  // ---- Rocks ----

  private rocksTab(): HTMLElement {
    const fams = FAMILIES.map((f) => {
      const go = h('button', { type: 'button', class: 'pill sm', 'data-geo-rock': f.id }, L('Where on the map', 'Dónde en el mapa'));
      go.addEventListener('click', () => this.filter('rock-types', { show: f.id }));
      const kinds = ROCKS.filter((r) => f.families.includes(r.family)).map((r) => h('span', { class: 'geo-chip' }, h('span', { class: 'geo-sw', style: `background: ${r.color}` }), r.name()));
      return h('div', { class: 'deep-zone', 'data-family': f.id }, h('b', null, `${f.e} ${f.name()}`), h('p', { class: 'small' }, f.how()), h('p', { class: 'muted small' }, f.examples()), h('div', { class: 'geo-chips' }, ...kinds), h('div', { class: 'hop-actions' }, go));
    });
    const types = h('button', { type: 'button', class: 'pill sm primary' }, L('🪨 Rock types at the surface', '🪨 Tipos de roca en la superficie'));
    types.addEventListener('click', () => this.filter('rock-types', { show: 'all' }));
    const ages = h('button', { type: 'button', class: 'pill sm' }, L('⏳ Rocks by age', '⏳ Rocas por edad'));
    ages.addEventListener('click', () => this.filter('rocks-age'));
    const famous = FAMOUS_ROCKS.map((r) => {
      const go = h('button', { type: 'button', class: 'pill sm' }, L('Go', 'Ir'));
      go.addEventListener('click', () => { this.filter('rock-types', { show: 'all' }); this.fly(r.lon, r.lat, 5.5); });
      return h('div', { class: 'geo-item' }, h('div', null, h('b', null, `${r.e} ${r.name()}`), h('p', { class: 'small' }, r.text())), go);
    });
    return h('div', null,
      h('p', { class: 'small' }, L('Every rock is one of three kinds, by how it was made, and each can become the others: the rock cycle. Mountains rise and wear away into sand; sand becomes sandstone; buried deep it bakes into metamorphic rock, or melts and rises again as magma. It turns over about every few hundred million years.',
        'Toda roca es de uno de tres tipos, según cómo se formó, y cada uno puede convertirse en los otros: el ciclo de las rocas. Las montañas se levantan y se desgastan en arena; la arena se vuelve arenisca; enterrada en lo profundo se cuece en roca metamórfica, o se funde y vuelve a subir como magma. Da una vuelta cada pocos cientos de millones de años.')),
      ...fams,
      h('div', { class: 'hop-actions' }, types, ages),
      h('p', { class: 'small' }, h('b', null, L('Famous rocks', 'Rocas famosas'))), ...famous);
  }

  // ---- Fossils ----

  private fossilsTab(): HTMLElement {
    const chips = FOSSIL_GROUPS.map((g) => {
      const b = h('button', { type: 'button', class: 'pill sm', 'data-geo-fossil': g.id }, `${g.e} ${g.name()}`);
      b.addEventListener('click', () => this.filter('fossils', { group: g.id }));
      return b;
    });
    const sites = [...SITES].sort((a, b) => b.ma - a.ma).map((x) => {
      const go = h('button', { type: 'button', class: 'pill sm' }, L('Go', 'Ir'));
      go.addEventListener('click', () => { this.filter('fossils'); this.fly(x.lon, x.lat, 5.5); });
      return h('div', { class: 'geo-item' }, h('div', null, h('b', null, `${x.e} ${x.name()}`), h('span', { class: 'muted small' }, ` · ${x.ma ? L('{0} ago', 'hace {0}', ageText(x.ma)) : L('Alive today', 'Vivos hoy')}`), h('p', { class: 'small' }, x.text())), go);
    });
    return h('div', null,
      h('p', { class: 'small' }, L('A fossil is what is left of a living thing in rock: a bone, a shell, a leaf, a footprint. Most living things rot away; a few are buried fast in mud or sand, and over millions of years minerals in the water fill or replace them, turning them to stone.',
        'Un fósil es lo que queda de un ser vivo en la roca: un hueso, una concha, una hoja, una huella. Casi todos los seres vivos se pudren; unos pocos quedan enterrados rápido en barro o arena, y durante millones de años los minerales del agua los rellenan o sustituyen, convirtiéndolos en piedra.')),
      h('p', { class: 'small' }, L('So fossils are found in sedimentary rock, where rock of the right age reaches the surface: in deserts and badlands with no plants to hide it, in sea cliffs, quarries and road cuts, and where people have looked. Peel the sediments to see where they are thickest.',
        'Por eso los fósiles se hallan en roca sedimentaria, donde roca de la edad adecuada llega a la superficie: en desiertos y tierras baldías sin plantas que la tapen, en acantilados, canteras y taludes, y donde alguien ha buscado. Pela los sedimentos para ver dónde son más gruesos.')),
      h('p', { class: 'small' }, h('b', null, L('Where they are found, by group', 'Dónde se hallan, por grupo'))),
      h('div', { class: 'geo-chips' }, ...chips),
      h('p', { class: 'small' }, h('b', null, L('Famous fossil sites, oldest first', 'Yacimientos fósiles famosos, del más antiguo'))), ...sites);
  }

  // ---- Minerals ----

  private mineralsTab(): HTMLElement {
    const bar = h('div', { class: 'geo-bar geo-elements', role: 'img', 'aria-label': L('What the crust is made of', 'De qué está hecha la corteza') });
    let rest = 100;
    for (const [sym, pct, color] of CRUST_ELEMENTS) { rest -= pct; bar.append(h('div', { class: 'geo-bar-part', style: `flex: ${pct} 0 0; background: ${color}`, title: `${ELEMENT_NAMES[sym]()} ${fmtNumber(pct, 1)} %` }, pct > 4 ? sym : '')); }
    bar.append(h('div', { class: 'geo-bar-part', style: `flex: ${rest} 0 0; background: #495057`, title: L('Everything else', 'Todo lo demás') }));
    const els = CRUST_ELEMENTS.map(([sym, pct, color]) => {
      const b = h('button', { type: 'button', class: 'geo-chip geo-el' }, h('span', { class: 'geo-sw', style: `background: ${color}` }), `${ELEMENT_NAMES[sym]()} ${fmtNumber(pct, 1)} %`);
      b.addEventListener('click', () => { this.shell.sheet.close(); void window.atlas?.elements.open(sym); });
      return b;
    });
    const kinds = KINDS.slice(0, 5).map((k) => h('div', { class: 'geo-row' }, h('span', { class: 'geo-sw round', style: `background: ${k.color}` }), h('div', null, h('b', null, k.name()), h('p', { class: 'small' }, k.text()))));
    const groups = GROUPS.map((g) => {
      const b = h('button', { type: 'button', class: 'pill sm', 'data-geo-mine': g.id }, `${g.e} ${g.name()}`);
      b.addEventListener('click', () => this.filter('mines', { what: g.id }));
      return b;
    });
    const table = h('button', { type: 'button', class: 'pill sm' }, L('⚗️ Where the elements come from', '⚗️ De dónde vienen los elementos'));
    table.addEventListener('click', () => { this.shell.sheet.close(); void window.atlas?.elements.open(); });
    const who = h('button', { type: 'button', class: 'pill sm' }, L('📊 Who mines the most', '📊 Quién extrae más'));
    who.addEventListener('click', () => this.filter('resources'));
    return h('div', null,
      h('p', { class: 'small' }, L('Rocks are made of minerals, and minerals of elements. Just eight elements make up 99 % of the crust, by weight; most rocks are silicates, oxygen and silicon joined with metals, like quartz, feldspar and mica.',
        'Las rocas están hechas de minerales, y los minerales de elementos. Solo ocho elementos forman el 99 % de la corteza, en peso; casi todas las rocas son silicatos, oxígeno y silicio unidos a metales, como el cuarzo, el feldespato y la mica.')),
      bar, h('div', { class: 'geo-chips' }, ...els),
      h('p', { class: 'small' }, L('Gold, copper or lithium are rare: a mine needs a place where nature gathered them hundreds or thousands of times above the usual. These ores form in a few ways:',
        'El oro, el cobre o el litio son raros: una mina necesita un lugar donde la naturaleza los reunió cientos o miles de veces por encima de lo normal. Estas menas se forman de unas pocas maneras:')),
      ...kinds,
      h('p', { class: 'small' }, h('b', null, L('Where the major deposits are', 'Dónde están los grandes yacimientos'))),
      h('div', { class: 'geo-chips' }, ...groups),
      h('div', { class: 'hop-actions' }, table, who));
  }
}

