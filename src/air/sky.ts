// The sky above (v0.71.0), Explore → The sky above: the air from the ground to space, like Into the deep goes down and
// Inside the Earth goes in. Climb from here: tap any place for a column from its ground up to the satellites, with the
// cold, the air and the oxygen at every height, what lives and flies there and what a person could take. The layers:
// each one's heights, cold or heat, life and curious facts. Look up: the things to see in our sky and the map filters
// for them (aurora now, the ozone layer, thin air). While the panel is open the layers are drawn around the globe,
// stretched to be seen or to scale.
import { Wind } from 'lucide';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { RenderCtx } from '../layers/types';
import { h, segmented, toggle } from '../ui/dom';
import { fmtNumber, lang } from '../app/i18n';
import { L } from '../play/host';
import { loadDepths, heightAt, depths, oceanAt, OCEAN_NAMES } from '../ocean/depth';
import { AIR_LAYERS, MARKS, R_EARTH, yOfKm, tropopauseKm, heightText, oxygenShare, type AirMark } from './model';
import { climbColumn, readAt } from './climb';

type Tab = 'climb' | 'layers' | 'look';

interface LayerFacts { id: string; heights: () => string; temp: () => string; air: () => string; life: () => string; fly: () => string; fact: () => string }
const FACTS: LayerFacts[] = [
  {
    id: 'troposphere',
    heights: () => L('From the ground to about 17 km over the Equator, 12 km in the middle latitudes and 9 km over the poles', 'Del suelo a unos 17 km sobre el ecuador, 12 km en las latitudes medias y 9 km sobre los polos'),
    temp: () => L('Colder as you climb, about 6.5 °C less every kilometre: from 15 °C on average at the ground to −55 °C at the top (−80 °C over the Equator, where it is highest).', 'Más frío al subir, unos 6,5 °C menos cada kilómetro: de 15 °C de media en el suelo a −55 °C arriba (−80 °C sobre el ecuador, donde es más alta).'),
    air: () => L('Three quarters of all the air and almost all its water vapour.', 'Tres cuartas partes de todo el aire y casi todo su vapor de agua.'),
    life: () => L('All the life we know, the clouds and the weather. Birds, insects and spiders ride its winds; bar-headed geese cross the Himalaya at over 7 km.', 'Toda la vida que conocemos, las nubes y el clima. Aves, insectos y arañas viajan con sus vientos; los ánsares indios cruzan el Himalaya a más de 7 km.'),
    fly: () => L('Helicopters, small planes, and airliners near its top (9 to 12 km), riding the jet streams.', 'Helicópteros, avionetas, y aviones de pasajeros cerca de su techo (9 a 12 km), aprovechando las corrientes en chorro.'),
    fact: () => L('Its name means “the turning sphere”: warm air rises and cold air sinks, stirring it all the time.', 'Su nombre significa “la esfera que gira”: el aire caliente sube y el frío baja, removiéndola todo el tiempo.'),
  },
  {
    id: 'stratosphere',
    heights: () => L('From the top of the weather to about 50 km', 'Del techo del clima a unos 50 km'),
    temp: () => L('Warmer as you climb, from −55 °C to about 0 °C, because its ozone soaks up the Sun’s ultraviolet light.', 'Más cálida al subir, de −55 °C a unos 0 °C, porque su ozono absorbe la luz ultravioleta del Sol.'),
    air: () => L('Calm and very dry, in layers that hardly mix: ash from big volcanoes stays up here for years.', 'Tranquila y muy seca, en capas que casi no se mezclan: la ceniza de los grandes volcanes se queda aquí años.'),
    life: () => L('Almost none: bacteria and spores carried up by storms, found alive at 41 km.', 'Casi ninguna: bacterias y esporas subidas por las tormentas, halladas vivas a 41 km.'),
    fly: () => L('Concorde and spy planes, weather balloons (they burst at 30 to 35 km), and the highest jumps, from 41 km.', 'El Concorde y aviones espía, globos meteorológicos (revientan a 30–35 km) y los saltos más altos, desde 41 km.'),
    fact: () => L('The ozone layer is here, at 15 to 35 km. The sky above it turns dark blue, then black, even in daytime.', 'La capa de ozono está aquí, a 15–35 km. El cielo por encima se vuelve azul oscuro, luego negro, incluso de día.'),
  },
  {
    id: 'mesosphere',
    heights: () => L('From about 50 to 85 km', 'De unos 50 a 85 km'),
    temp: () => L('The coldest place in the Earth’s air: down to about −90 °C at its top, and −130 °C over the summer pole.', 'El lugar más frío del aire de la Tierra: hasta unos −90 °C en su techo, y −130 °C sobre el polo en verano.'),
    air: () => L('A thousand times thinner than at the ground, but enough to burn up meteors.', 'Mil veces más fino que en el suelo, pero suficiente para quemar los meteoros.'),
    life: () => L('None.', 'Ninguna.'),
    fly: () => L('Nothing stays here: too high for planes and balloons, too low for satellites. Only rockets pass through, so it is the least explored layer.', 'Nada se queda aquí: demasiado alta para aviones y globos, demasiado baja para satélites. Solo la cruzan cohetes, así que es la capa menos explorada.'),
    fact: () => L('Shooting stars burn up here, and the highest clouds, night-shining clouds, form at about 83 km.', 'Aquí arden las estrellas fugaces, y las nubes más altas, las noctilucentes, se forman a unos 83 km.'),
  },
  {
    id: 'thermosphere',
    heights: () => L('From about 85 km to 500 or 1,000 km, higher when the Sun is active', 'De unos 85 km a 500 o 1000 km, más alta cuando el Sol está activo'),
    temp: () => L('Hotter and hotter: 500 to 2,000 °C, heated by the Sun’s X-rays. But it would feel freezing: there are too few molecules to warm you.', 'Cada vez más caliente: de 500 a 2000 °C, calentada por los rayos X del Sol. Pero se sentiría helada: hay muy pocas moléculas para calentarte.'),
    air: () => L('Almost a vacuum. Space starts in it, at the Kármán line, 100 km up.', 'Casi el vacío. En ella empieza el espacio, en la línea de Kármán, a 100 km.'),
    life: () => L('Only the astronauts on the Space Station, 420 km up.', 'Solo los astronautas de la Estación Espacial, a 420 km.'),
    fly: () => L('The Space Station, the Hubble telescope and thousands of satellites in low orbit, all slowly braked by the last of the air.', 'La Estación Espacial, el telescopio Hubble y miles de satélites en órbita baja, todos frenados poco a poco por lo último del aire.'),
    fact: () => L('The aurora glows here, 100 to 300 km up, and radio waves bounce off its charged air, the ionosphere, round the curve of the Earth.', 'Aquí brillan las auroras, a 100–300 km, y las ondas de radio rebotan en su aire cargado, la ionosfera, alrededor de la curva de la Tierra.'),
  },
  {
    id: 'exosphere',
    heights: () => L('From about 600 km to 10,000 km, fading into space', 'De unos 600 km a 10 000 km, desvaneciéndose en el espacio'),
    temp: () => L('The few atoms here are hot, but they hardly ever meet.', 'Los pocos átomos aquí están calientes, pero casi nunca se encuentran.'),
    air: () => L('Mostly hydrogen and helium; some atoms escape the Earth for good, about 3 kg every second.', 'Sobre todo hidrógeno y helio; algunos átomos escapan de la Tierra para siempre, unos 3 kg por segundo.'),
    life: () => L('None.', 'Ninguna.'),
    fly: () => L('Weather and navigation satellites; GPS at 20,200 km and the geostationary ones at 35,786 km are far beyond it.', 'Satélites meteorológicos y de navegación; el GPS a 20 200 km y los geoestacionarios a 35 786 km están mucho más allá.'),
    fact: () => L('A faint glow of hydrogen from the Earth, the geocorona, reaches beyond the Moon.', 'Un tenue brillo de hidrógeno de la Tierra, la geocorona, llega más allá de la Luna.'),
  },
];

interface LookItem { id: string; e: string; name: () => string; text: () => string; go?: { label: () => string; run: (s: SkyAbove) => void } }
const LOOK: LookItem[] = [
  { id: 'aurora', e: '🟢', name: () => L('Aurora', 'Auroras'), text: () => L('Near the poles on dark, clear nights, strongest a few days after a storm on the Sun. The map shows where it is glowing now and where you could see it.', 'Cerca de los polos en noches oscuras y despejadas, más fuertes unos días después de una tormenta en el Sol. El mapa muestra dónde brilla ahora y desde dónde se vería.'), go: { label: () => L('Aurora now', 'Auroras ahora'), run: (s) => s.filter('aurora') } },
  { id: 'ozone', e: '🛡️', name: () => L('The ozone layer and its hole', 'La capa de ozono y su agujero'), text: () => L('Over Antarctica each spring (September to November) the ozone thins into a hole; it is slowly healing since the Montreal Protocol of 1987 banned the gases that eat it.', 'Sobre la Antártida cada primavera (septiembre a noviembre) el ozono se adelgaza en un agujero; se está curando poco a poco desde que el Protocolo de Montreal de 1987 prohibió los gases que lo destruyen.'), go: { label: () => L('The ozone layer', 'La capa de ozono'), run: (s) => s.filter('ozone') } },
  { id: 'thin-air', e: '🫁', name: () => L('Where the air is thin', 'Donde el aire es fino'), text: () => L('How much oxygen a breath holds everywhere on land, and where people can live.', 'Cuánto oxígeno tiene una respiración en cada lugar de tierra firme, y dónde puede vivir la gente.'), go: { label: () => L('Thin air', 'Aire fino'), run: (s) => s.filter('thin-air') } },
  { id: 'iss', e: '🛰️', name: () => L('The Space Station', 'La Estación Espacial'), text: () => L('A bright star that crosses the sky in a few minutes without blinking, an hour or two after sunset or before sunrise.', 'Una estrella brillante que cruza el cielo en unos minutos sin parpadear, una o dos horas después del atardecer o antes del amanecer.'), go: { label: () => L('Where it is now', 'Dónde está ahora'), run: (s) => s.filter('iss') } },
  { id: 'meteors', e: '☄️', name: () => L('Shooting stars', 'Estrellas fugaces'), text: () => L('A few an hour on any dark night, and up to a hundred or more at the big showers: the Perseids in mid-August, the Geminids in mid-December.', 'Unas pocas por hora en cualquier noche oscura, y hasta cien o más en las grandes lluvias: las Perseidas a mediados de agosto, las Gemínidas a mediados de diciembre.'), go: { label: () => L('Tonight’s sky', 'El cielo de esta noche'), run: () => void window.atlas?.tonight.open() } },
  { id: 'noctilucent', e: '🌌', name: () => L('Night-shining clouds', 'Nubes noctilucentes'), text: () => L('Silvery-blue ripples low in the north (or south) an hour or two after sunset, in the weeks around midsummer, at 50° to 70° from the Equator.', 'Ondas azul plateado bajas hacia el norte (o el sur) una o dos horas tras la puesta del sol, en las semanas alrededor del solsticio de verano, entre 50° y 70° del ecuador.') },
  { id: 'halo', e: '🌞', name: () => L('Halos and sun dogs', 'Halos y parhelios'), text: () => L('A ring 22° around the Sun or the Moon, and bright spots beside the Sun: ice crystals in thin high clouds, 6 to 12 km up, bending the light.', 'Un anillo de 22° alrededor del Sol o la Luna, y manchas brillantes a sus lados: cristales de hielo en nubes altas y finas, a 6–12 km, que desvían la luz.') },
  { id: 'blue', e: '🔵', name: () => L('Why the sky is blue', 'Por qué el cielo es azul'), text: () => L('The air scatters blue light more than red, so blue comes from every part of the sky; at sunset the light crosses so much air that only the reds get through. From 20 km up the sky is nearly black.', 'El aire dispersa más la luz azul que la roja, así que el azul llega de todo el cielo; al atardecer la luz cruza tanto aire que solo pasan los rojos. Desde 20 km el cielo es casi negro.') },
  { id: 'green-flash', e: '🟩', name: () => L('The green flash', 'El rayo verde'), text: () => L('For a second or two as the Sun sets over a clear, flat horizon (the sea is best), its last sliver turns green: the air bends green light a little more than red.', 'Durante uno o dos segundos, al ponerse el Sol sobre un horizonte limpio y plano (el mar es lo mejor), su último borde se vuelve verde: el aire desvía la luz verde un poco más que la roja.') },
  { id: 'sprites', e: '⚡', name: () => L('Sprites and blue jets', 'Duendes rojos y chorros azules'), text: () => L('Flashes above big thunderstorms, seen from a dark place 100 to 300 km away, or by astronauts looking down.', 'Destellos sobre grandes tormentas, vistos desde un lugar oscuro a 100–300 km, o por los astronautas mirando hacia abajo.') },
];

export class SkyAbove {
  private tab: Tab = 'climb';
  private at: [number, number] | null = null;
  private height: number | null = null;
  private insetSet = false;
  /** Where the panel scrolls to once drawn: the ground at the foot of the column, or the top of a tab. */
  private scrollTo: 'ground' | 'top' | null = null;
  /** The layers around the globe: stretched to be seen, or to scale. */
  toScale = false;
  /** Tests read this. */
  get info() {
    const ground = this.at && depths ? Math.max(0, heightAt(depths, this.at[0], this.at[1]).mean) / 1000 : null;
    return { open: this.shell.sheet.isOpen('air'), tab: this.tab, at: this.at, ground, height: this.height, toScale: this.toScale, reading: this.height != null && this.at ? readAt(this.height, this.at[1]) : null };
  }

  constructor(private app: App, private shell: Shell) {
    shell.addMenu({ id: 'air', icon: Wind, label: () => L('The sky above', 'El cielo sobre nosotros'), order: 28.95, group: 'explore', onClick: () => void this.open() });
    shell.tapHandlers.unshift((_x, _y, g) => {
      if (!this.shell.sheet.isOpen('air') || app.mode || !g) return false;
      void this.climbAt(g[0], g[1]);
      return true;
    });
    document.addEventListener('sheet-resized', () => { if (this.shell.sheet.isOpen('air')) this.inset(true); });
    app.on('lang', () => { if (this.shell.sheet.isOpen('air')) this.render(); });
    // The layers around the globe, and where the reader climbs.
    app.renderer.afterShade.add((rc) => { if (this.shell.sheet.isOpen('air')) this.drawShells(rc); });
    app.renderer.overlays.add((rc) => {
      if (!this.at || !this.shell.sheet.isOpen('air')) return;
      const p = rc.project(this.at[0], this.at[1]);
      if (!p) return;
      const { ctx } = rc;
      ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2);
      ctx.fillStyle = '#74c0fc'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
      rc.labels.add({ text: '🎈', x: p[0], y: p[1] - 16, priority: 6000, size: 16, color: '#fff', halo: 'rgba(0,0,0,0.6)' });
    });
  }

  async open(tab?: Tab) {
    if (tab) this.tab = tab;
    const app = this.app, v = app.renderer.view;
    // On the globe, a little smaller, so the air around it has room.
    if (app.projection !== 'globe') app.setProjection('globe');
    if (!this.shell.sheet.isOpen('air')) v.flyTo({ zoom: Math.min(v.zoom, 0.72) }, 900);
    await loadDepths().catch(() => null);
    this.render();
  }

  /** Climbs from a point: the panel opens on the column there. */
  async climbAt(lon: number, lat: number) {
    this.at = [lon, lat];
    this.tab = 'climb';
    this.scrollTo = 'ground';
    this.app.renderer.requestRender();
    await this.open('climb');
  }

  /** A map filter from the Look up tab: turned on, and the panel out of its way. */
  filter(id: string) {
    void this.app.activate(id);
    this.shell.sheet.close();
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
      { value: 'climb', label: L('Climb from here', 'Subir desde aquí') },
      { value: 'layers', label: L('The layers', 'Las capas') },
      { value: 'look', label: L('Look up', 'Mira arriba') },
    ], (v) => { this.tab = v; this.scrollTo = v === 'climb' ? 'ground' : 'top'; this.render(); });
    const scale = h('div', { class: 'air-scale' }, toggle(this.toScale, (on) => { this.toScale = on; this.app.renderer.requestRender(); }, L('The air around the globe to scale', 'El aire alrededor del globo a escala')));
    const body = h('div', { class: 'deep air' }, tabs, this.tab === 'climb' ? this.climbTab() : this.tab === 'layers' ? this.layersTab() : this.lookTab(), scale);
    this.shell.openPanel('air', L('The sky above', 'El cielo sobre nosotros'), body, () => { this.inset(false); this.app.renderer.requestRender(); });
    requestAnimationFrame(() => {
      this.inset(true);
      // A new climb starts at the ground, at the foot of the tall column; another tab at its top.
      const go = this.scrollTo;
      this.scrollTo = null;
      const col = body.querySelector('.climb-svg');
      if (go === 'ground' && col) col.scrollIntoView({ block: 'end' });
      else if (go === 'top' && body.parentElement) body.parentElement.scrollTop = 0;
    });
  }

  private climbTab(): HTMLElement {
    if (!this.at || !depths) {
      const go = h('button', { type: 'button', class: 'pill sm primary', 'data-air': 'climb-centre' }, L('Climb where I look', 'Subir donde miro'));
      go.addEventListener('click', () => { const v = this.app.renderer.view; void this.climbAt(v.lon, v.lat); });
      return h('div', null, h('p', { class: 'small' }, L('Tap anywhere to climb from the ground up to space: the cold, the air and the oxygen at every height, what lives and flies there, and how high a person could go.',
        'Toca cualquier lugar para subir del suelo al espacio: el frío, el aire y el oxígeno a cada altura, lo que vive y vuela allí, y hasta dónde podría llegar una persona.')), h('div', { class: 'hop-actions' }, go));
    }
    const [lon, lat] = this.at;
    const cell = heightAt(depths, lon, lat), ground = Math.max(0, cell.mean) / 1000;
    const id = this.app.renderer.countryAt(lon, lat);
    const where = cell.mean < 0 ? OCEAN_NAMES[oceanAt(lon, lat)]() : id ? this.app.data.name(id, lang()) : L('Here', 'Aquí');
    const coord = `${fmtNumber(Math.abs(lat), 1)}°${lat >= 0 ? 'N' : 'S'}, ${fmtNumber(Math.abs(lon), 1)}°${lon >= 0 ? 'E' : L('W', 'O')}`;
    const share = oxygenShare(ground);
    return h('div', null,
      h('p', { class: 'small' }, h('b', null, `🎈 ${where} · ${coord}`), h('br'),
        cell.mean < 0 ? L('From the sea’s surface. The top of the weather here is about {0} up.', 'Desde la superficie del mar. El techo del clima aquí está a unos {0}.', heightText(tropopauseKm(lat)))
          : L('The ground here is about {0} up: a breath holds {1} of the oxygen it would at the sea shore. The top of the weather is about {2} up.', 'El suelo aquí está a unos {0}: una respiración tiene {1} del oxígeno que tendría en la costa. El techo del clima está a unos {2}.', heightText(ground), `${fmtNumber(Math.round(share * 100))} %`, heightText(tropopauseKm(lat)))),
      h('p', { class: 'muted small' }, L('Tap the column for the cold, the air and what a person could do at that height; tap a name for its story.', 'Toca la columna para ver el frío, el aire y lo que podría hacer una persona a esa altura; toca un nombre para su historia.'), ' ',
        L('Temperatures are the world’s average at each height; the air of a place can be warmer or colder.', 'Las temperaturas son el promedio del mundo a cada altura; el aire de un lugar puede ser más cálido o más frío.')),
      climbColumn({ ground, lat, onHeight: (k) => { this.height = k; }, onMark: (m) => this.markCard(m) }),
    );
  }

  private markCard(m: AirMark) {
    const lat = this.at?.[1] ?? 45, r = readAt(m.km, lat);
    this.shell.card.showCustom(m.e, m.name(), heightText(m.km), [
      { label: L('Layer', 'Capa'), value: r.layer.name(), icon: '🌫️' },
      { label: L('Temperature', 'Temperatura'), value: `${fmtNumber(Math.round(r.temp))} °C`, icon: '🌡️' },
      ...(m.km < 100 ? [{ label: L('Oxygen in a breath', 'Oxígeno en una respiración'), value: `${fmtNumber(r.o2 * 100, r.o2 < 0.1 ? 1 : 0)} %`, icon: '🫁' }] : []),
    ], [], [m.text()]);
  }

  private layersTab(): HTMLElement {
    return h('div', null, h('p', { class: 'small' }, L('The air is layered by how its temperature changes as you climb: colder, then warmer, then colder, then hotter. Half of it is below 5.5 km; 99 % below 30 km.',
      'El aire tiene capas según cómo cambia su temperatura al subir: más frío, luego más cálido, luego más frío, luego más caliente. La mitad está por debajo de 5,5 km; el 99 % por debajo de 30 km.')),
    ...FACTS.map((f) => {
      const l = AIR_LAYERS.find((x) => x.id === f.id)!;
      return h('div', { class: 'deep-zone air-layer', 'data-layer': f.id, style: `border-left: 4px solid ${l.color}` },
        h('b', null, l.name()), h('p', { class: 'muted small' }, f.heights()),
        h('p', { class: 'small' }, `🌡️ ${f.temp()}`), h('p', { class: 'small' }, `💨 ${f.air()}`), h('p', { class: 'small' }, `🐦 ${f.life()}`),
        h('p', { class: 'small' }, `✈️ ${f.fly()}`), h('p', { class: 'muted small' }, `💡 ${f.fact()}`));
    }),
    h('div', { class: 'deep-zone air-layer', 'data-layer': 'beyond' }, h('b', null, L('Beyond the air: the magnetic shield', 'Más allá del aire: el escudo magnético')),
      h('p', { class: 'small' }, L('The Earth’s magnetic field reaches 60,000 km towards the Sun and much further behind, turning aside the wind of particles from the Sun. Two belts of trapped particles, the Van Allen belts, circle at about 1,000 to 6,000 km and 13,000 to 60,000 km; spacecraft cross them quickly.',
        'El campo magnético de la Tierra llega a 60 000 km hacia el Sol y mucho más por detrás, desviando el viento de partículas del Sol. Dos cinturones de partículas atrapadas, los cinturones de Van Allen, giran a unos 1000–6000 km y 13 000–60 000 km; las naves los cruzan deprisa.'))));
  }

  private lookTab(): HTMLElement {
    return h('div', null, h('p', { class: 'small' }, L('Things to see in our sky, from the clouds to the satellites, and the maps that show where.', 'Cosas para ver en nuestro cielo, de las nubes a los satélites, y los mapas que muestran dónde.')),
      ...LOOK.map((it) => {
        const m = MARKS.find((x) => x.id === it.id);
        const go = it.go ? h('button', { type: 'button', class: 'pill sm', 'data-air-go': it.id }, it.go.label()) : null;
        go?.addEventListener('click', () => it.go!.run(this));
        return h('div', { class: 'deep-zone air-look', 'data-look': it.id }, h('b', null, `${it.e} ${it.name()}${m ? ` · ${heightText(m.km)}` : ''}`), h('p', { class: 'small' }, it.text()), go ? h('div', { class: 'hop-actions' }, go) : null);
      }));
  }

  /** The layers drawn as shells around the globe, beyond its edge: stretched to be seen (the column's scale), or to scale. */
  private drawShells(rc: RenderCtx) {
    const v = rc.view;
    if (v.current.kind !== 'globe' || v.morphing) return;
    const { ctx } = rc;
    const [cx, cy] = v.projection.translate(), R = v.pxPerRadian;
    const lat = this.at?.[1] ?? v.lat;
    const r = (km: number) => (this.toScale ? R * (1 + km / R_EARTH) : R * (1 + 0.42 * yOfKm(km)));
    const ring = (k0: number, k1: number) => { ctx.beginPath(); ctx.arc(cx, cy, r(k1), 0, Math.PI * 2); ctx.arc(cx, cy, Math.max(R, r(k0)), 0, Math.PI * 2, true); };
    const top = this.toScale ? 1000 : 10000;
    for (const l of AIR_LAYERS) {
      const b = l.bottom(lat), t = Math.min(l.top(lat), top);
      if (b >= top) continue;
      ring(b, t);
      ctx.fillStyle = l.color; ctx.globalAlpha = l.id === 'exosphere' ? 0.35 : 0.55; ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The ozone layer, the Kármán line, and the orbits.
    ring(15, 35); ctx.fillStyle = 'rgba(255,169,77,0.32)'; ctx.fill();
    const circle = (km: number, colour: string, dash: number[]) => { ctx.beginPath(); ctx.arc(cx, cy, r(km), 0, Math.PI * 2); ctx.strokeStyle = colour; ctx.lineWidth = 1.2; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); };
    circle(100, 'rgba(255,255,255,0.8)', [4, 4]);
    const orbits: [number, () => string][] = [[420, () => L('Space Station', 'Estación Espacial')], [20200, () => L('GPS satellites', 'Satélites GPS')], [35786, () => L('Geostationary', 'Geoestacionarios')]];
    for (const [k] of orbits) if (r(k) < Math.hypot(v.w, v.h)) circle(k, 'rgba(255,214,102,0.7)', [2, 5]);
    // The names on the right, each on its own shell at its own angle, so they do not crowd one another.
    const label = (km: number, deg: number, text: string, color: string, pr: number) => {
      const a = (deg * Math.PI) / 180, x = cx + r(km) * Math.cos(a), y = cy + r(km) * Math.sin(a);
      if (x < 0 || y < 0 || x > v.w || y > v.h) return;
      rc.labels.add({ text, x: x + 4 + text.length * 3, y, priority: pr, size: 11, weight: 700, color, halo: 'rgba(0,0,0,0.85)' });
    };
    if (!this.toScale) {
      AIR_LAYERS.forEach((l, i) => { const b = l.bottom(lat), t = Math.min(l.top(lat), top); label(t > 2000 ? Math.sqrt(Math.max(b, 1) * t) : (b + t) / 2, -12 - i * 13, l.name(), '#e7f5ff', 4600); });
      label(25, 2, L('Ozone layer', 'Capa de ozono'), '#ffc078', 4500);
    }
    orbits.forEach(([k, name], i) => label(k, this.toScale ? -30 : 18 + i * 10, name(), '#ffd666', 4400));
    // To scale, the whole air is a thin skin: said once, over the globe.
    if (this.toScale) rc.labels.add({ text: L('To scale: all the air we breathe is in this thin skin', 'A escala: todo el aire que respiramos está en esta fina piel'), x: cx, y: Math.max(20, cy - R - 22), priority: 4700, size: 12, weight: 700, color: '#e7f5ff', halo: 'rgba(0,0,0,0.85)' });
  }
}
