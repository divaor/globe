// Explore tools: measure distances, compare two countries, and move a country's true outline
// around the globe (to see how map projections distort sizes).
import { Ruler, Scale, Scaling, X, Undo2, RotateCcw, Crosshair } from 'lucide';
import { geoDistance, geoInterpolate, geoRotation, geoCentroid, geoArea, geoContains } from 'd3-geo';
import type { Feature, Geometry, Position } from 'geojson';
import { h, icon, clear, add } from '../ui/dom';
import { t, lang, fmtNumber, fmtCompact, fmtMoney, flagEmoji, L } from '../app/i18n';
import { loadJSON } from '../data/store';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { RenderCtx } from '../layers/types';
import { pointTool } from './point';
import type { Grabber } from '../engine/interaction';

const R_KM = 6371.0088;

interface Tool { id: string; start(): void; stop(): void; tap(lon: number, lat: number, countryId: string | null): void; overlay(rc: RenderCtx): void }
type PointTool = ReturnType<typeof pointTool>;
type TrueSizeTool = ReturnType<Tools['trueSize']>;

export class Tools {
  private active: Tool | null = null;
  private bar: HTMLElement;
  private tools: Record<string, Tool>;
  /** A point and its other side (v0.70.0). */
  readonly point: PointTool;
  /** True size: countries' outlines dragged anywhere (v0.70.0). */
  readonly truesize: TrueSizeTool;
  /** Inside the Earth digs down at a point (features.ts). */
  dig: ((lon: number, lat: number) => void) | null = null;

  constructor(private app: App, private shell: Shell) {
    this.bar = h('div', { class: 'toolbar glass', hidden: true });
    app.root.append(this.bar);
    const dig = () => this.dig;
    this.point = pointTool({ app, shell, bar: (a, b, c, d) => this.renderBar(a, b, c, d), btn: (i, l, f) => this.btn(i, l, f), get dig() { return dig(); } });
    this.truesize = this.trueSize();
    this.tools = { ruler: this.ruler(), compare: this.compare(), truesize: this.truesize, point: this.point };
    shell.addMenu({ id: 'ruler', icon: Ruler, label: () => L('Measure distance', 'Medir distancias'), order: 20, group: 'map', onClick: () => this.start('ruler') });
    shell.addMenu({ id: 'compare', icon: Scale, label: () => L('Compare countries', 'Comparar países'), order: 21, group: 'map', onClick: () => this.start('compare') });
    shell.addMenu({ id: 'point', icon: Crosshair, label: () => L('A point and its other side', 'Un punto y su otro lado'), order: 19, group: 'map', onClick: () => this.start('point') });
    shell.addMenu({ id: 'truesize', icon: Scaling, label: () => L('True size of countries', 'Tamaño real de los países'), order: 22, group: 'map', onClick: () => this.start('truesize') });
    shell.tapHandlers.unshift((_x, _y, g) => {
      if (!this.active || app.mode) return false;
      if (g) this.active.tap(g[0], g[1], app.renderer.countryAt(g[0], g[1]));
      return true;
    });
    app.renderer.overlays.add((rc) => this.active?.overlay(rc));
    // Coordinates found by the search (typed, or a pasted map link): the point and its other side there.
    shell.search.onPoint = (lon, lat) => this.openPoint(lon, lat);
    shell.card.actions.push((id) => {
      const b = h('button', { type: 'button', class: 'pill' }, icon(Scale, 16), L('Compare', 'Comparar'));
      b.addEventListener('click', () => { this.start('compare'); this.tools.compare.tap(0, 0, id); });
      return b;
    });
  }

  /** The point tool at a place, the camera on it. */
  openPoint(lon: number, lat: number) {
    if (this.active !== this.point) this.start('point');
    this.point.set(lon, lat);
    this.point.fly([lat, lon]);
  }

  start(id: string) {
    this.stop();
    this.app.select(null);
    this.active = this.tools[id];
    this.active.start();
    this.bar.hidden = false;
    this.app.renderer.requestRender();
  }

  stop() {
    this.active?.stop();
    this.active = null;
    this.bar.hidden = true;
    this.app.renderer.requestRender();
  }

  private renderBar(title: string, hint: string, value: string, extra: HTMLElement[] = []) {
    clear(this.bar);
    const close = h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': t('close'), title: t('close') }, icon(X, 16));
    close.addEventListener('click', () => this.stop());
    add(this.bar,
      h('div', { class: 'tool-head' }, h('strong', null, title), close),
      value ? h('div', { class: 'tool-value' }, value) : null,
      h('div', { class: 'tool-hint' }, hint),
      extra.length ? h('div', { class: 'tool-actions' }, extra) : null,
    );
  }

  private btn(ic: Parameters<typeof icon>[0], label: string, fn: () => void) {
    const b = h('button', { type: 'button', class: 'pill sm' }, icon(ic, 15), label);
    b.addEventListener('click', fn);
    return b;
  }

  // ---- Ruler ----------------------------------------------------------------------------------
  private ruler(): Tool {
    const pts: [number, number][] = [];
    const total = () => pts.slice(1).reduce((s, p, i) => s + geoDistance(pts[i], p) * R_KM, 0);
    const update = () => {
      const km = total();
      const hours = km / 850 + 0.5;
      const value = pts.length < 2 ? '' : `${fmtNumber(km, 0)} km · ${fmtNumber(km * 0.621371, 0)} mi · ✈️ ${fmtNumber(Math.floor(hours))} h ${fmtNumber(Math.round((hours % 1) * 60))} min`;
      this.renderBar(L('Measure distance', 'Medir distancias'), pts.length < 2 ? L('Tap two or more places on the map.', 'Toca dos o más lugares del mapa.') : L('Shortest routes over the Earth (great circles).', 'Rutas más cortas sobre la Tierra (círculos máximos).'), value, [
        this.btn(Undo2, L('Undo', 'Deshacer'), () => { pts.pop(); update(); this.app.renderer.requestRender(); }),
        this.btn(RotateCcw, L('Clear', 'Borrar'), () => { pts.length = 0; update(); this.app.renderer.requestRender(); }),
      ]);
    };
    return {
      id: 'ruler',
      start: () => { pts.length = 0; update(); },
      stop: () => { pts.length = 0; },
      tap: (lon, lat) => { pts.push([lon, lat]); update(); this.app.renderer.requestRender(); },
      overlay: (rc) => {
        if (!pts.length) return;
        const { ctx, path } = rc;
        if (pts.length > 1) {
          ctx.beginPath(); path({ type: 'LineString', coordinates: pts });
          ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 6]); ctx.stroke(); ctx.setLineDash([]);
        }
        pts.forEach((p, i) => {
          const s = rc.project(p[0], p[1]);
          if (!s) return;
          ctx.beginPath(); ctx.arc(s[0], s[1], 6, 0, Math.PI * 2); ctx.fillStyle = '#ffd43b'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
          if (i > 0) {
            const m = geoInterpolate(pts[i - 1], p)(0.5);
            const ms = rc.project(m[0], m[1]);
            if (ms) rc.labels.add({ text: `${fmtNumber(geoDistance(pts[i - 1], p) * R_KM, 0)} km`, x: ms[0], y: ms[1] - 12, priority: 2000, size: 13, weight: 800, color: '#ffd43b', halo: 'rgba(0,0,0,0.8)' });
          }
        });
      },
    };
  }

  // ---- Compare --------------------------------------------------------------------------------
  private compare(): Tool {
    let ids: string[] = [];
    let facts: Record<string, Record<string, unknown>> | null = null;
    void loadJSON<{ data: Record<string, Record<string, unknown>> }>('attributes/countries.json').then((d) => { facts = d.data; }).catch(() => {});
    const COLORS = ['#3bc9db', '#f783ac'];
    const show = () => {
      const meta = this.app.data.meta;
      const names = ids.map((id) => `${flagEmoji(meta[id]?.a2)} ${this.app.data.name(id, lang())}`);
      this.renderBar(L('Compare countries', 'Comparar países'), ids.length < 2 ? L('Tap two countries on the map.', 'Toca dos países en el mapa.') : L('Tap another country to replace the second one.', 'Toca otro país para cambiar el segundo.'), names.join('  vs  '));
      if (ids.length === 2) this.shell.openPanel('compare', L('Compare', 'Comparar'), this.compareTable(ids, facts, COLORS));
    };
    return {
      id: 'compare',
      start: () => { ids = []; show(); },
      stop: () => { ids = []; if (this.shell.sheet.isOpen('compare')) this.shell.sheet.close(); },
      tap: (_lon, _lat, id) => {
        if (!id) return;
        if (ids.length < 2) { if (!ids.includes(id)) ids.push(id); } else ids = [ids[0], id];
        show();
        this.app.renderer.requestRender();
      },
      overlay: (rc) => {
        const { ctx, path } = rc;
        ids.forEach((id, i) => {
          const s = rc.level.byId.get(id);
          if (!s) return;
          ctx.beginPath(); path(s.feature as never);
          ctx.fillStyle = COLORS[i] + '88'; ctx.fill();
          ctx.strokeStyle = COLORS[i]; ctx.lineWidth = 2.5; ctx.stroke();
        });
      },
    };
  }

  private compareTable(ids: string[], facts: Record<string, Record<string, unknown>> | null, colors: string[]): HTMLElement {
    const meta = this.app.data.meta;
    const f = (id: string) => facts?.[id] ?? facts?.[meta[id]?.iso ?? ''] ?? {};
    const num = (v: unknown) => (typeof v === 'number' ? v : null);
    const rows: [string, string, (id: string) => number | null, (v: number) => string][] = [
      ['👥', L('Population', 'Población'), (id) => num(f(id).population) ?? meta[id]?.pop ?? null, (v) => fmtCompact(v)],
      ['📐', L('Area', 'Superficie'), (id) => num(f(id).area_km2), (v) => `${fmtCompact(v)} km²`],
      ['🏙️', L('People per km²', 'Personas por km²'), (id) => num(f(id).pop_density), (v) => fmtNumber(v, 0)],
      ['💰', L('GDP per person', 'PIB por persona'), (id) => num(f(id).gdp_per_capita), (v) => fmtMoney(v)],
      ['🏦', L('GDP', 'PIB'), (id) => num(f(id).gdp_usd), (v) => fmtMoney(v)],
      ['❤️', L('Life expectancy', 'Esperanza de vida'), (id) => num(f(id).life_expectancy), (v) => `${fmtNumber(v, 1)}`],
      ['🎂', L('Median age', 'Edad mediana'), (id) => num(f(id).median_age), (v) => fmtNumber(v, 1)],
      ['📈', L('Human development', 'Desarrollo humano'), (id) => num(f(id).hdi), (v) => fmtNumber(v, 3)],
      ['🌐', L('Internet users', 'Usuarios de internet'), (id) => num(f(id).internet_users_pct), (v) => `${fmtNumber(v, 0)}%`],
      ['🏭', L('CO₂ per person', 'CO₂ por persona'), (id) => num(f(id).co2_per_capita), (v) => `${fmtNumber(v, 1)} t`],
      ['♻️', L('Renewable electricity', 'Electricidad renovable'), (id) => num(f(id).renewables_share_elec), (v) => `${fmtNumber(v, 0)}%`],
      ['🏖️', L('Coastline', 'Costa'), (id) => num(f(id).coastline_km), (v) => `${fmtCompact(v)} km`],
      ['🏔️', L('Highest point', 'Punto más alto'), (id) => num(f(id).highest_point_m), (v) => `${fmtNumber(v)} m`],
      ['🏅', L('Olympic medals', 'Medallas olímpicas'), (id) => num(f(id).olympic_medals), (v) => fmtNumber(v)],
    ];
    const head = h('div', { class: 'cmp-head' }, h('span'), ...ids.map((id, i) => h('span', { class: 'cmp-name', style: { color: colors[i] } }, `${flagEmoji(meta[id]?.a2)} ${this.app.data.name(id, lang())}`)));
    const table = h('div', { class: 'cmp' }, head);
    for (const [ic, label, get, fmt] of rows) {
      const a = get(ids[0]), b = get(ids[1]);
      if (a === null && b === null) continue;
      const ratio = a && b ? (a >= b ? a / b : b / a) : null;
      table.append(h('div', { class: 'cmp-row' },
        h('span', { class: 'cmp-label' }, `${ic} ${label}`),
        h('span', { class: `cmp-val${a !== null && b !== null && a > b ? ' win' : ''}` }, a === null ? '—' : fmt(a)),
        h('span', { class: `cmp-val${a !== null && b !== null && b > a ? ' win' : ''}` }, b === null ? '—' : fmt(b)),
        ratio && ratio >= 1.05 ? h('span', { class: 'cmp-ratio' }, `×${fmtNumber(ratio, ratio < 10 ? 1 : 0)}`) : h('span')));
    }
    return table;
  }

  // ---- True size ------------------------------------------------------------------------------
  // Several countries' outlines at once (v0.70.0), each dragged with a finger or the mouse to anywhere on Earth; the
  // outline is turned over the sphere, so its size stays true while a flat map stretches it.
  private trueSize() {
    interface Outline { id: string; src: Feature<Geometry>; home: [number, number]; at: [number, number]; moved: Feature<Geometry>; colour: string; km2: number }
    const COLOURS = ['#ff922b', '#4dabf7', '#69db7c', '#f06595', '#ffd43b', '#b197fc'];
    const MAX = 6;
    const list: Outline[] = [];
    let sel: Outline | null = null;
    const view = () => this.app.renderer.view;
    const render = () => this.app.renderer.requestRender();
    const name = (o: Outline) => this.app.data.name(o.id, lang());
    const place = (o: Outline, at: [number, number]) => {
      o.at = [((((at[0] + 180) % 360) + 360) % 360) - 180, Math.max(-84, Math.min(84, at[1]))];
      const r1 = geoRotation([-o.home[0], -o.home[1]]), r2 = geoRotation([-o.at[0], -o.at[1]]);
      const map = (c: Position): Position => r2.invert(r1([c[0], c[1]]) as [number, number]) as Position;
      const g = o.src.geometry;
      const coords = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      o.moved = { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: coords.map((p) => p.map((ring) => ring.map(map))) } };
    };
    /** The outline under a point on screen: inside it, or on its name (small countries). */
    const hitAt = (sx: number, sy: number): Outline | null => {
      const g = view().invert(sx, sy);
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i], p = view().project(o.at[0], o.at[1]);
        if (p && Math.hypot(p[0] - sx, p[1] - sy) < 22) return o;
        if (g && geoContains(o.moved as never, g)) return o;
      }
      return null;
    };
    const select = (o: Outline | null) => {
      sel = o;
      if (o) { list.splice(list.indexOf(o), 1); list.push(o); }
    };
    const add = (cid: string): boolean => {
      const s = this.app.data.best('50m').byId.get(cid);
      if (!s) return false;
      if (list.length >= MAX) list.shift();
      const used = new Set(list.map((o) => o.colour));
      const src = s.feature as Feature<Geometry>, home = geoCentroid(src as never) as [number, number];
      const o: Outline = { id: cid, src, home, at: home, moved: src, colour: COLOURS.find((c) => !used.has(c)) ?? COLOURS[0], km2: geoArea(src as never) * R_KM * R_KM };
      place(o, home);
      list.push(o); sel = o;
      update(); render();
      return true;
    };
    const remove = (o: Outline) => {
      list.splice(list.indexOf(o), 1);
      if (sel === o) sel = list[list.length - 1] ?? null;
      update(); render();
    };
    /** How much bigger the map draws an area at a place than at the Equator (flat maps only). */
    const stretch = (at: [number, number]): number | null => {
      const v = view();
      if (v.current.kind !== 'flat' || v.morphing) return null;
      const P = v.projection, lon = Math.max(-179, Math.min(179, at[0]));
      const k = (lat: number) => {
        const d = 0.25, a = P([lon - d, lat - d]), b = P([lon + d, lat - d]), c = P([lon - d, lat + d]);
        return a && b && c ? Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / Math.cos((lat * Math.PI) / 180) : 0;
      };
      const k0 = k(0), k1 = k(Math.max(-80, Math.min(80, at[1])));
      return k0 > 0 && k1 > 0 ? k1 / k0 : null;
    };
    const update = () => {
      const chips = list.map((o) => {
        const b = h('button', { type: 'button', class: `pill sm ts-chip${o === sel ? ' on' : ''}`, title: name(o) },
          h('span', { class: 'ts-dot', style: `background:${o.colour}` }), h('span', { class: 'ts-name' }, name(o)));
        b.addEventListener('click', () => { select(o); update(); render(); });
        const x = h('button', { type: 'button', class: 'icon-btn sm ts-x', 'aria-label': L('Remove {name}', 'Quitar {name}').replace('{name}', name(o)), title: L('Remove', 'Quitar') }, icon(X, 14));
        x.addEventListener('click', () => remove(o));
        return h('span', { class: 'ts-item' }, b, x);
      });
      let hint: string;
      if (!list.length) hint = L('Tap a country to lay its true outline over the map, then drag it anywhere. Add up to six.', 'Toca un país para poner su contorno real sobre el mapa y arrástralo a donde quieras. Hasta seis.');
      else {
        const k = sel && stretch(sel.at);
        hint = k == null
          ? (view().current.kind === 'flat' ? L('Drag an outline to move it; tap another country to add it.', 'Arrastra un contorno para moverlo; toca otro país para añadirlo.')
            : L('Drag an outline to move it. On the globe sizes stay true; on a flat map like Mercator they stretch away from the Equator.', 'Arrastra un contorno para moverlo. En el globo los tamaños son reales; en un mapa plano como Mercator se estiran lejos del ecuador.'))
          : Math.abs(k - 1) < 0.04 ? L('This map keeps areas true: the outline keeps its size wherever it goes, only its shape bends.', 'Este mapa conserva las áreas: el contorno mantiene su tamaño vaya donde vaya; solo se deforma.')
          : L('Here this map draws it ×{k} the size it would have at the Equator.', 'Aquí este mapa lo dibuja ×{k} el tamaño que tendría en el ecuador.').replace('{k}', fmtNumber(k, k < 10 ? 1 : 0));
      }
      if (sel) hint = `${name(sel)}: ${fmtCompact(sel.km2)} km² (${fmtCompact(sel.km2 * 0.386102)} mi²). ${hint}`;
      this.renderBar(L('True size', 'Tamaño real'), hint, '', [
        ...(chips.length ? [h('div', { class: 'ts-chips' }, chips)] : []),
        ...(sel && (Math.abs(sel.at[0] - sel.home[0]) > 0.01 || Math.abs(sel.at[1] - sel.home[1]) > 0.01) ? [this.btn(Undo2, L('Back home', 'De vuelta a casa'), () => { place(sel!, sel!.home); update(); render(); })] : []),
        ...(list.length ? [this.btn(RotateCcw, L('Clear all', 'Quitar todos'), () => { list.length = 0; sel = null; update(); render(); })] : []),
        view().current.id !== 'mercator' ? this.btn(Scaling, L('Switch to Mercator', 'Cambiar a Mercator'), () => this.app.setProjection('mercator'))
          : this.btn(Scaling, L('Back to the globe', 'Volver al globo'), () => this.app.setProjection('globe')),
      ]);
    };
    // A new projection changes how much the map stretches them: the bar again once the map has turned.
    this.app.on('projection', () => { if (this.active?.id === 'truesize') setTimeout(() => { if (this.active?.id === 'truesize') update(); }, 1000); });
    const grabber: Grabber = {
      hit: (sx, sy) => !!hitAt(sx, sy),
      grab: (sx, sy) => {
        const o = hitAt(sx, sy)!, g0 = view().invert(sx, sy) ?? o.at, at0 = o.at;
        select(o);
        return {
          move: (x, y) => {
            const g = view().invert(x, y);
            if (!g) return;
            place(o, [at0[0] + (((g[0] - g0[0] + 540) % 360) - 180), at0[1] + g[1] - g0[1]]);
            render();
          },
          end: () => update(),
        };
      },
    };
    return {
      id: 'truesize',
      start: () => { list.length = 0; sel = null; update(); if (!this.app.interaction.grabbers.includes(grabber)) this.app.interaction.grabbers.push(grabber); },
      stop: () => { list.length = 0; sel = null; const i = this.app.interaction.grabbers.indexOf(grabber); if (i >= 0) this.app.interaction.grabbers.splice(i, 1); },
      tap: (lon: number, lat: number, cid: string | null) => {
        const p = view().project(lon, lat), o = p && hitAt(p[0], p[1]);
        if (o) { select(o); update(); render(); return; }
        if (cid && add(cid)) return;
        // The sea: the chosen outline goes there.
        if (sel) { place(sel, [lon, lat]); update(); render(); }
      },
      /** For the tests: add a country's outline, read where they are, move one. */
      add,
      get outlines() { return list.map((o) => ({ id: o.id, at: o.at, home: o.home, km2: o.km2, colour: o.colour })); },
      moveTo: (i: number, lon: number, lat: number) => { const o = list[i]; if (o) { place(o, [lon, lat]); update(); render(); } },
      stretchAt: (lon: number, lat: number) => stretch([lon, lat]),
      overlay: (rc: RenderCtx) => {
        const { ctx, path } = rc;
        for (const o of list) {
          ctx.beginPath(); path(o.moved as never);
          ctx.fillStyle = rgba(o.colour, o === sel ? 0.6 : 0.45); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = o === sel ? 4.5 : 3.5; ctx.stroke();
          ctx.strokeStyle = o === sel ? '#fff' : rgba('#ffffff', 0.85); ctx.lineWidth = o === sel ? 2.2 : 1.4; ctx.stroke();
          const p = rc.project(o.at[0], o.at[1]);
          if (!p) continue;
          rc.labels.add({ text: name(o), x: p[0], y: p[1] - 7, priority: o === sel ? 2100 : 2000, size: 14, weight: 800, color: '#fff', halo: 'rgba(0,0,0,0.8)' });
          rc.labels.add({ text: `${fmtCompact(o.km2)} km²`, x: p[0], y: p[1] + 10, priority: o === sel ? 2090 : 1990, size: 11, weight: 700, color: '#fff', halo: 'rgba(0,0,0,0.8)' });
        }
      },
    };
  }
}

const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
