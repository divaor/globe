// Cities of the past in 3D (v0.82.0): which past cities can be walked through, and the way in. The viewer (three.js
// and the city's model) is only loaded when one is opened, so the app itself stays as small as it was.
import { L } from '../app/i18n';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import { POMPEII_LIVES, type LifePlan } from './lives';
import { OSTIA_LIVES } from './ostia-lives';
import { OSTIA_TOURS } from './ostia-tour';
import { POMPEII_TOURS, type TourPlan } from './tour-stops';
import type { City3DView } from './viewer';

export interface City3DDef {
  /** The past city's id in data/cities/ancient.json. */
  id: string;
  name: () => string;
  /** The part of the city that is modelled. */
  area: () => string;
  /** The model: data/<file>.json (the plan) and data/<file>.bin (the meshes); of a `bare` city, the town's own. */
  file: string;
  /** Made in the shorter way of Phase 6: one file with the town, one with its rooms and one map for walkers, their light in their
   * meshes; one day of the year. */
  bare?: boolean;
  /** Only its ground plan so far (Phase 7, step 1): looked at from the air; nobody in it, no walking, no sound. */
  sketch?: boolean;
  /** Not Roman: the clock without Rome's hours. */
  hours?: 'plain';
  /** The hour it opens at; left out: three and a half after sunrise. */
  hour?: number;
  /** How far the camera sees (m; left out: 45 km), and how thick the haze is against Pompeii's: thinner where the horizon is far. */
  sight?: { far: number; haze: number };
  /** Where the camera starts: the point looked at (x east, y north) and how far from it, east, up and south; how far that point may
   * go (west, south, east, north), and how far off the camera. Left out: as for Pompeii. */
  start?: { at: [number, number]; off: [number, number, number] }; reach?: [number, number, number, number]; farthest?: number;
  /** The whole town around it, from the air (v0.83.0): data/<town>.json and .bin. */
  town?: string;
  /** What stands outside its walls (Phase 4), each data/<file>.json (cards, names, places to go to) and .bin (the meshes). */
  outside?: string[];
  /** Where the model's 0, 0 is (the crossing of the two main streets). */
  lat: number; lon: number;
  /** Where a walker stands who goes to a place in the Go to list, and what they look at: plan metres, x east and y
   * north. In a place without one they stand as near its middle as they can. */
  stands?: Record<string, { at: [number, number]; look: [number, number]; /** how far up from level (radians) */ up?: number; /** upstairs: how high the floor there is */ floor?: number }>;
  /** Open squares where people walk across and stand about: along the middle from one end to the other, and how far to
   * each side it is clear; `ways`: how one comes in from the streets round it; `school`: where a teacher has his class,
   * under the colonnade. */
  squares?: { from: [number, number]; to: [number, number]; half: number; ways?: [number, number][][]; school?: [number, number] }[];
  /** The public baths that were open: their street doors, and how many of ten bathers went to each. */
  baths?: { at: [number, number]; share: number }[];
  /** The roads (Phase 3, step 3): streets no wheels went into, by name; streets open to them on one side of a point only
   * (x, y, and the way that stays open); streets kept clear of beasts too; the gates carts came in by from the country,
   * and the one on the harbour side. */
  roads?: { closed: string[]; ends: Record<string, [number, number, number, number]>; quiet: string[]; country: [number, number][]; harbour: [number, number] | [number, number][]; /** a square no wheels cross, nor beasts: its middle and how far round it */ apart?: [number, number, number] };
  /** How full its streets are against Pompeii's (day.ts); left out: as its doors are to Pompeii's. */
  full?: number;
  /** A cart standing unyoked before a tavern, its mules beside it: where its axle is, and which way it points. */
  tavern?: { at: [number, number]; to: [number, number] };
  /** People whose day can be followed (lives.ts). */
  lives?: LifePlan[];
  /** The guided tours (tour-stops.ts). */
  tours?: TourPlan[];
  /** The day the Sun is worked out for: year (AD), month, day of the proleptic Gregorian calendar. */
  day: [number, number, number];
  /** The year of the reconstruction, in words ("AD 79"). */
  then: () => string;
}

export const CITIES_3D: City3DDef[] = [{
  id: 'pompeii',
  name: () => L('Pompeii', 'Pompeya'),
  area: () => L('The whole town, and its harbour, river and shore outside the walls', 'Toda la ciudad y, fuera de las murallas, su puerto, su río y su costa'),
  file: 'city3d/pompeii/crossroads',
  town: 'city3d/pompeii/city',
  outside: ['city3d/pompeii/port', 'city3d/pompeii/villas'],
  lat: 40.7499502, lon: 14.4880982,
  // A day in mid-October AD 79 (17 October in the Romans' own calendar): a charcoal note found in 2018 suggests the
  // eruption came a week later, in the autumn, not in August (which is still debated). The town's people, shops and lamps are
  // worked out for this day; the other days of the farming year are in seasons.ts.
  day: [79, 10, 15],
  then: () => L('AD 79', '79 d. C.'),
  squares: [{ // the forum
    from: [-256, -110], to: [-295, -18], half: 17, school: [-254.9, -60.7],
    ways: [[[-282.9, -15.6], [-292.5, -24]], [[-314.2, -22.8], [-292.5, -24]], [[-317.4, 1.7], [-303.1, -15.7], [-292.5, -24]], [[-297.8, 18.3], [-293.1, -7.9], [-292.5, -24]],
      [[-240, -93.2], [-251.3, -98.7], [-257.9, -105.4]], [[-281.2, -105.1], [-257.9, -105.4]], [[-266.6, -129.9], [-257.9, -105.4]], [[-225.7, -41.5], [-248.1, -48.9], [-255.5, -51.3], [-281.4, -50.2]]],
  }],
  // The Forum Baths, by the men's door, and the Stabian Baths, partly under repair since the earthquake.
  baths: [{ at: [-352.4, 31.1], share: 7 }, { at: [-34.08, -18.72], share: 3 }],
  // The forum was closed to carts, and so was Via dell'Abbondanza up to it from the crossroads, where it lies 0.4 m higher
  // than Via Stabiana; the steep Marina Gate was for people and beasts.
  roads: {
    closed: ['Via del Foro', 'Via Marina', 'Via dei Teatri', 'Via di Mercurio'], quiet: ['Via del Foro', 'Via Marina'],
    ends: { "Via dell'Abbondanza": [0, 0, 1, 0.53] },
    country: [[-335.91, 376.7], [225.21, 415.4], [-586.96, 206.15], [530.56, 315.1], [449.11, -46.4]], harbour: [155.73, -176.67],
  },
  // By the tavern on Via di Mercurio whose painting shows wine being brought by cart, the mules resting unyoked.
  tavern: { at: [-371.9, 175.8], to: [-374.1, 180.3] },
  lives: POMPEII_LIVES,
  tours: POMPEII_TOURS,
  stands: {
    crossroads: { at: [2.5, -6], look: [-6, 15] }, // up Via Stabiana, to Vesuvius
    ow395802069: { at: [-268, -82], look: [-303, 0] }, // the forum, before the Temple of Jupiter
    ow240573968: { at: [-300, -100], look: [-314, -86] }, // the Temple of Apollo, from its court
    ow240573966: { at: [-281, -122], look: [-336, -146] }, // the basilica, down its nave
    ow240639210: { at: [-42, -6], look: [-67, 2] }, // the Stabian Baths' exercise court and pool
    ow1363332206: { at: [-26, -158], look: [-10, -182] }, // the Triangular Forum, before the Doric temple
    ow1101753181: { at: [21.5, -81.5], look: [12, -92] }, // the Temple of Isis, by its altar
    or14673806: { at: [27, -127], look: [18, -105] }, // the Large Theatre, from the orchestra up to the seats
    or57304: { at: [597, 146], look: [601, 155.5] }, // the amphitheatre's arena
    lw28929970: { at: [466, 83], look: [597, 130] }, // the Large Palaestra, over the pool to the amphitheatre
    ow240573967: { at: [-99, 34.5], look: [-107, 41] }, // the Lupanar, on the left at its corner
    ow240715554: { at: [-289.5, 119.2], look: [-297, 132] }, // the atrium of the House of the Faun
    or3247807: { at: [-288, 241.5], look: [-302.8, 231] }, // the atrium of the House of the Vettii
    or4192268: { at: [-371, 82.8], look: [-364, 85.9] }, // the House of the Tragic Poet, before its door: the dog inside it
    or14481353: { at: [168.5, -14.4], look: [154, -27] }, // the atrium of the House of Menander
    notice: { at: [-353.7, 66.6], look: [-355.7, 70], up: 0.2 }, // (not in Go to:) a candidate's notice on a wall
  },
}, {
  id: 'ostia',
  name: () => L('Ostia', 'Ostia'),
  area: () => L('Rome’s port, with its blocks of flats, warehouses, temples and theatre, with people in its streets and ships at the quay', 'El puerto de Roma, con sus bloques de viviendas, almacenes, templos y teatro, con gente en las calles y barcos en el muelle'),
  file: 'city3d/ostia/city', town: 'city3d/ostia/city', bare: true,
  lat: 41.754074, lon: 12.288301,
  // Our choice of a time, for no one day is known: the theatre had just been enlarged, and most of the famous blocks stood.
  day: [200, 7, 5],
  then: () => L('about AD 200', 'hacia el 200 d. C.'),
  // The forum, from the Capitolium's steps to the Temple of Roma and Augustus; round both temples to the streets behind. The last
  // six are lanes the map has loose from the rest, by the theatre to the Square of the Guilds among them.
  squares: [{
    from: [-7.8, 18.8], to: [23.5, -33], half: 13, school: [29.5, -14],
    ways: [[[-41.1, 51.1], [-25.9, 25.9], [-18.5, 15.7], [-4, 12.6]], [[-24.4, 61.3], [-20.1, 62.4], [-15, 47.4], [-6.2, 38], [-6.3, 28], [-3.5, 22], [1, 4.1]], [[27.7, -72], [31, -70], [14.6, -43], [21, -29]], [[52.6, -58.3], [48.9, -60.4], [35.5, -37], [21, -29]], [[37.5, -33.6], [31, -31], [21, -29]],
      [[-140, 192], [-133.9, 197.9], [-120, 203]], [[181.5, 160.2], [194, 164.4], [217.9, 129.9]], [[213.3, 231.6], [242.9, 232.4], [259.6, 247.1]], [[268.5, 161], [272.8, 169.4], [272.4, 177.2], [272.8, 221.6], [269.4, 227], [259.6, 247.1]], [[287.9, 237.4], [281.4, 233.8], [269.4, 242]], [[339.5, 338.2], [343.2, 339.5], [354.9, 324], [355.8, 321.9]]],
  }],
  baths: [{ at: [83.9, -12.2], share: 4 }, { at: [355, 240], share: 4 }, { at: [183, -131.8], share: 1 }, { at: [-331.9, -45.7], share: 1 }],
  // In by the Roman and the Laurentine Gate and down to the quay by the Via dei Molini; by the Marine Gate and along the Via della
  // Foce to the river below the town. That no cart crossed the forum is our choice.
  roads: { closed: [], quiet: [], ends: {}, country: [[753.3, 443], [284.2, -158.3], [-269.6, -424.2]], harbour: [[3, 227.8], [-386.3, -39.8]], apart: [3, 2, 40] },
  full: 1,
  lives: OSTIA_LIVES,
  tours: OSTIA_TOURS,
  // From the south, over the sea: the town, the river's bend behind it.
  start: { at: [20, 0], off: [-420, 620, 820] }, reach: [-4600, -1300, 1600, 4200], farthest: 5200,
  stands: {
    forum: { at: [12, -14], look: [-25, 43], up: 0.08 }, // the square, the Capitolium at its end
    capitolium: { at: [-17.9, 33.8], look: [3, 8] }, // its porch: the forum below
    theatre: { at: [246.4, 179.3], look: [254.7, 214.4], up: -0.18 }, // among the seats: the stage
    corporations: { at: [267.7, 247.6], look: [237.2, 299.3], up: -0.1 }, // the double walk with its mosaics
    neptune: { at: [322, 290], look: [345, 262] }, // the yard for exercise
    horrea: { at: [85.1, 128.6], look: [95, 165] }, hortensius: { at: [352, 150], look: [368, 120] }, // their yards
    diana: { at: [38.4, 92], look: [40.1, 99], up: 0.02 }, // the yard: the three arches
    'diana-top': { at: [50.5, 93.4], look: [52.5, 91.5], up: -0.06, floor: 12.2 }, // the poor room on the top floor, to its window over the street
    volte: { at: [-211.8, -229.1], look: [-210.7, -231.7], up: 0.42 }, // the room with the painted vault
    bar: { at: [20, 59.4], look: [15.6, 61.3], up: -0.1 }, // before the counter
    epagathiana: { at: [-104.3, 29.7], look: [-115.7, 33.5] }, // its yard
    mithras: { at: [184.5, 184.3], look: [180.6, 191], up: -0.12 }, // between the benches: the seven arches
    forumbaths: { at: [90.6, -30.4], look: [105.8, -11], up: 0.1 }, // the cold room
    gardens: { at: [-299.6, -249], look: [-280, -230] },
    palace: { at: [-508, -9], look: [-522, -14] }, // the end of the street that leads to it
    mill: { at: [70.7, 106.4], look: [69, 104], up: -0.1 }, // one of its mills, from inside the door
    hercules: { at: [-151.5, -36], look: [-166, -29.5], up: 0.06 }, // the ground before it
    romana: { at: [645, 380], look: [617, 367], up: 0.05 }, // outside the gate
    marina: { at: [-229, -318], look: [-245, -360] }, tiber: { at: [470, 482], look: [463, 496], up: -0.1 }, // the quay: ships, a crane
    // (Not in Go to:) the firemen's yard, before the emperors' shrine; the temple of Serapis; a shop for poultry.
    barracks: { at: [313.8, 320.8], look: [294, 311.6] }, serapis: { at: [-364, -85], look: [-376, -87], up: 0.08 }, poultry: { at: [-243.4, -51.6], look: [-241, -46.4], up: -0.05 },
  },
}, {
  id: 'tenochtitlan',
  name: () => L('Tenochtitlan', 'Tenochtitlan'),
  area: () => L('The ground plan of the city in the lake, with its canals, gardens and causeways', 'El plano de la ciudad en el lago, con sus canales, chinampas y calzadas'),
  file: 'city3d/tenochtitlan/city', town: 'city3d/tenochtitlan/city', bare: true, sketch: true, hours: 'plain',
  // The Great Temple.
  lat: 19.435, lon: -99.1314,
  // Autumn 1519: the rains over, the maize ripe, the Spaniards (who came on 8 November, by the calendar of the time) not yet there. No one day is
  // known, so this one is our choice.
  day: [1519, 11, 1],
  then: () => L('autumn 1519', 'otoño de 1519'),
  // From the north-west, over the lake: the city, the volcanoes behind it.
  start: { at: [-100, 250], off: [-2250, 820, -2350] }, hour: 15.5, reach: [-6800, -6500, 5500, 6800], farthest: 9000, sight: { far: 120000, haze: 0.42 },
}];

/** The tours' names (their stories are in tour-texts.ts, which comes with the 3D view). */
export const tourName = (id: string) => id === 'town' ? L('A walk through the town', 'Un paseo por la ciudad')
  : id === 'port' ? L('A day in Rome’s port', 'Un día en el puerto de Roma') : id === 'table' ? L('Water, bread and wine', 'Agua, pan y vino') : L('Out of the Herculaneum Gate', 'Por la puerta de Herculano');

export const city3dOf = (id: string) => CITIES_3D.find((c) => c.id === id) ?? null;

/** The 3D view as tests and the rest of the app see it. */
export class Cities3D {
  view: City3DView | null = null;
  private loading: Promise<typeof import('./viewer')> | null = null;
  constructor(private app: App, private shell: Shell) {
    shell.onBack(() => { if (!this.view) return false; this.close(); return true; }, () => !!this.view);
    // The search: "Pompeii 3D", "walk through Pompeii", "Roman town in 3D".
    shell.search.extra.push((_q, score) => CITIES_3D.flatMap((c) => {
      const words = [L('{0} in 3D', '{0} en 3D', c.name()), L('Walk through {0}', 'Recorrer {0}', c.name()), ...(c.hours ? [] : [L('A Roman town in 3D', 'Una ciudad romana en 3D')])];
      const s = Math.max(...words.map(score));
      if (s <= 0) return [];
      return [{ kind: 'place' as const, lon: c.lon, lat: c.lat, label: L('{0} in 3D', '{0} en 3D', c.name()), sub: c.area(), icon: '🏛️', score: s + 8, tag: `🏛️ ${L('3D (preview)', '3D (avance)')}`, pick: () => void this.open(c.id) }];
    }));
  }
  get isOpen() { return !!this.view; }
  get info() { return this.view?.info ?? null; }
  /** Told of a tour followed to its last stop, by the name it is counted under. */
  toured: ((name: string) => void) | null = null;
  /** The guided tours in the 3D cities, for the app's list of tours. */
  tours() { return CITIES_3D.flatMap((c) => (c.tours ?? []).map((t) => ({ city: L('{0} in 3D', '{0} en 3D', c.name()), id: t.id, icon: t.icon, name: tourName(t.id), stops: t.stops.length, open: () => void this.open(c.id, t.id) }))); }
  /** The app's quiz about a city, for its list of tours. */
  quiz: ((city: string) => void) | null = null;
  /** Opens a city's 3D view, and starts one of its tours if asked to, or goes to a place in it (viewer.ts, `see`); false when
   * there is none for it. */
  async open(id: string, tour = '', place = ''): Promise<boolean> {
    const def = city3dOf(id);
    if (!def) return false;
    this.close();
    this.shell.sheet.close();
    this.loading ??= import('./viewer');
    let m: typeof import('./viewer');
    try { m = await this.loading; } catch {
      this.loading = null;
      this.shell.toast(L('The 3D view could not be loaded; check the connection and try again.', 'No se pudo cargar la vista 3D; revisa la conexión y vuelve a intentarlo.'));
      return false;
    }
    if (this.view) return true;
    this.view = new m.City3DView(this.app, def, () => { this.view = null; });
    this.view.toured = (t) => this.toured?.(`${id} 3D: ${t}`);
    this.view.quiz = this.quiz && (() => this.quiz!(id));
    if (tour) this.view.startTour(tour);
    if (place) this.view.see(place);
    return true;
  }
  close() { this.view?.close(); this.view = null; }
}
