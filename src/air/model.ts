// The sky above (v0.71.0): the air from the ground to space. The temperature and the pressure follow the US Standard
// Atmosphere 1976 up to 86 km (a calm, average day; real days differ by a few degrees), and a typical thermosphere above
// it (it swells and heats with the Sun's activity). Oxygen stays a fifth of the air up to about 100 km, so what a breath
// holds falls with the pressure. The layers, the things at their heights, and what a person could take there.
import { fmtNumber } from '../app/i18n';
import { L } from '../play/host';

export const R_EARTH = 6371;

/** The standard atmosphere's layers below 86 km: base height (km), base temperature (K), lapse (K/km), base pressure (Pa). */
const ISA: [number, number, number, number][] = [
  [0, 288.15, -6.5, 101325], [11, 216.65, 0, 22632.06], [20, 216.65, 1, 5474.889], [32, 228.65, 2.8, 868.0187],
  [47, 270.65, 0, 110.9063], [51, 270.65, -2.8, 66.93887], [71, 214.65, -2, 3.956420],
];
const G_RM = 34.1632; // g·M/R in K/km: how fast the pressure falls for each kelvin of the air
/** Above 86 km: heights (km) and pressures (Pa) of a typical thermosphere, between which the pressure falls smoothly. */
const HIGH: [number, number][] = [[86, 0.3734], [100, 0.032], [120, 2.5e-3], [150, 4.5e-4], [200, 8.5e-5], [300, 8.8e-6], [400, 1.5e-6], [500, 3e-7], [700, 2e-8], [1000, 7.5e-9], [10000, 1e-12]];

/** The air's temperature at a height (°C): the standard atmosphere, then a thermosphere heated to about 1,000 °C. */
export function tempC(km: number): number {
  if (km < 86) {
    let b = ISA[0];
    for (const l of ISA) if (km >= l[0]) b = l;
    return b[1] + b[2] * (km - b[0]) - 273.15;
  }
  // The mesopause (about −86 °C), then the thermosphere warming to about 1,000 K far up (500 to 2,000 K with the Sun):
  // 240 K at 110 km, 360 K at 120 km, then Bates's curve.
  const k = km < 91 ? 186.87 : km < 110 ? 186.87 + ((240 - 186.87) * (km - 91)) / 19 : km < 120 ? 240 + 12 * (km - 110) : 1000 - 640 * Math.exp(-0.0188 * (km - 120));
  return k - 273.15;
}

/** The air's pressure at a height (Pa). */
export function pressurePa(km: number): number {
  if (km <= 0) return 101325 * Math.pow(1 - (6.5 * km) / 288.15, 5.2559);
  if (km < 86) {
    let b = ISA[0];
    for (const l of ISA) if (km >= l[0]) b = l;
    const [h0, t0, lapse, p0] = b;
    if (lapse === 0) return p0 * Math.exp((-G_RM * (km - h0)) / t0);
    return p0 * Math.pow((t0 + lapse * (km - h0)) / t0, -G_RM / lapse);
  }
  for (let i = 1; i < HIGH.length; i++) if (km <= HIGH[i][0]) {
    const [h0, p0] = HIGH[i - 1], [h1, p1] = HIGH[i];
    return Math.exp(Math.log(p0) + ((Math.log(p1) - Math.log(p0)) * (km - h0)) / (h1 - h0));
  }
  return 1e-12;
}

/** How much of a sea-level breath's oxygen a breath holds at a height (0–1). */
export const oxygenShare = (km: number) => pressurePa(km) / 101325;

/** Where water boils at a height (°C), or null where the air is too thin for liquid water (below 611 Pa). */
export function boilC(km: number): number | null {
  const p = pressurePa(km);
  if (p < 611.657) return null;
  return 1 / (1 / 373.15 - (8.314 / 40650) * Math.log(p / 101325)) - 273.15;
}

/** The top of the weather (the tropopause, km): about 17 km over the Equator, 9 km over the poles. */
export const tropopauseKm = (lat: number) => 8.5 + 8.5 * Math.cos((lat * Math.PI) / 180) ** 2;

export interface AirLayer { id: string; top: (lat: number) => number; bottom: (lat: number) => number; color: string; name: () => string }
export const AIR_LAYERS: AirLayer[] = [
  { id: 'troposphere', bottom: () => 0, top: (lat) => tropopauseKm(lat), color: '#4dabf7', name: () => L('Troposphere', 'Troposfera') },
  { id: 'stratosphere', bottom: (lat) => tropopauseKm(lat), top: () => 50, color: '#3b5bdb', name: () => L('Stratosphere', 'Estratosfera') },
  { id: 'mesosphere', bottom: () => 50, top: () => 85, color: '#3f2d8f', name: () => L('Mesosphere', 'Mesosfera') },
  { id: 'thermosphere', bottom: () => 85, top: () => 600, color: '#24164f', name: () => L('Thermosphere', 'Termosfera') },
  { id: 'exosphere', bottom: () => 600, top: () => 10000, color: '#0f0b24', name: () => L('Exosphere', 'Exosfera') },
];
export const layerAt = (km: number, lat: number) => AIR_LAYERS.find((l) => km < l.top(lat)) ?? AIR_LAYERS[AIR_LAYERS.length - 1];

/** How long a person stays able to act at a height without extra oxygen, in words (null below about 5 km). */
export function usefulTime(km: number): string | null {
  if (km < 5) return null;
  if (km < 6.5) return L('20 to 30 minutes', 'de 20 a 30 minutos');
  if (km < 8) return L('3 to 5 minutes', 'de 3 a 5 minutos');
  if (km < 9.5) return L('1 to 2 minutes', 'de 1 a 2 minutos');
  if (km < 11) return L('30 to 60 seconds', 'de 30 a 60 segundos');
  if (km < 13) return L('15 to 20 seconds', 'de 15 a 20 segundos');
  return L('about 12 seconds', 'unos 12 segundos');
}

/** What a person could do at a height, in a sentence. */
export function canLive(km: number): { level: 'ok' | 'hard' | 'no'; text: string } {
  if (km < 2.5) return { level: 'ok', text: L('Easy to breathe: most people live below here.', 'Se respira bien: la mayoría de la gente vive por debajo de aquí.') };
  if (km < 3.5) return { level: 'ok', text: L('High: altitude sickness is common the first days, and the body gets used to it. Cities like La Paz and Quito are about here.', 'Alto: el mal de altura es común los primeros días, y el cuerpo se acostumbra. Ciudades como La Paz y Quito están por aquí.') };
  if (km < 5.3) return { level: 'hard', text: L('Very high: people live here (the highest town, La Rinconada in Peru, is at about 5,100 m), with bodies adapted over generations.', 'Muy alto: hay gente que vive aquí (el pueblo más alto, La Rinconada en Perú, está a unos 5100 m), con cuerpos adaptados durante generaciones.') };
  if (km < 8) return { level: 'hard', text: L('Too high to live: the body slowly wears down. Climbers stay a few weeks.', 'Demasiado alto para vivir: el cuerpo se va desgastando. Los alpinistas pasan unas semanas.') };
  if (km < 18.9) return { level: 'no', text: L('The death zone and above: without bottled oxygen, hours at the most; higher up, a cabin with pressure is needed.', 'La zona de la muerte y más arriba: sin oxígeno embotellado, unas horas como mucho; más arriba hace falta una cabina presurizada.') };
  if (km < 100) return { level: 'no', text: L('Above the Armstrong limit: water boils at body heat, so only a pressure suit or a sealed cabin keeps you alive.', 'Por encima del límite de Armstrong: el agua hierve a la temperatura del cuerpo, así que solo un traje presurizado o una cabina sellada te mantienen con vida.') };
  return { level: 'no', text: L('Space: no air to breathe, and to stay up you must circle the Earth at about 28,000 km/h.', 'El espacio: no hay aire para respirar, y para no caer hay que dar vueltas a la Tierra a unos 28 000 km/h.') };
}

export const km = (v: number) => (v < 1 ? `${fmtNumber(Math.round(v * 1000))} m` : v < 100 ? `${fmtNumber(v, v < 10 ? 1 : 0)} km` : `${fmtNumber(Math.round(v))} km`);
export const heightText = (v: number) => (v < 10 ? `${fmtNumber(Math.round(v * 1000))} m` : km(v));
/** A pressure as a share of the air at sea level, in words. */
export function pressureText(km: number): string {
  const s = pressurePa(km) / 101325;
  if (s >= 0.1) return `${fmtNumber(s * 100, 0)} %`;
  if (s >= 0.001) return `${fmtNumber(s * 100, s >= 0.01 ? 1 : 2)} %`;
  // Very thin air: as one part in N.
  return L('one part in {0}', 'una parte en {0}', fmtNumber(Number((1 / s).toPrecision(2))));
}

/** Things at their heights in the air, for the column: people and machines on the left, life and sights on the right. */
export interface AirMark { id: string; km: number; side: 'left' | 'right'; e: string; name: () => string; text: () => string }
export const MARKS: AirMark[] = [
  // People.
  { id: 'rinconada', km: 5.1, side: 'left', e: '🏘️', name: () => L('Highest town', 'El pueblo más alto'), text: () => L('La Rinconada, Peru, about 5,100 m: some 50,000 people, gold miners, with half the oxygen of the sea shore.', 'La Rinconada, Perú, a unos 5100 m: unas 50 000 personas, mineros de oro, con la mitad del oxígeno de la costa.') },
  { id: 'everest', km: 8.849, side: 'left', e: '🏔️', name: () => L('Mount Everest', 'Monte Everest'), text: () => L('8,849 m: a third of the oxygen of the sea shore. Reinhold Messner and Peter Habeler first climbed it without bottled oxygen in 1978.', '8849 m: un tercio del oxígeno de la costa. Reinhold Messner y Peter Habeler la subieron por primera vez sin oxígeno embotellado en 1978.') },
  { id: 'death', km: 8, side: 'left', e: '☠️', name: () => L('The death zone', 'La zona de la muerte'), text: () => L('Above about 8,000 m the body uses more oxygen than it can take in: it dies slowly, even at rest.', 'Por encima de unos 8000 m el cuerpo gasta más oxígeno del que puede tomar: muere poco a poco, aun en reposo.') },
  { id: 'airliners', km: 11, side: 'left', e: '✈️', name: () => L('Airliners', 'Aviones de pasajeros'), text: () => L('Most jets cruise at 9 to 12 km, above most of the weather, where thin air means less drag. The cabin is pressurised like a mountain at about 2,400 m.', 'La mayoría de los aviones vuelan a 9–12 km, por encima de casi todo el clima, donde el aire fino frena menos. La cabina se presuriza como una montaña a unos 2400 m.') },
  { id: 'helicopter', km: 12.442, side: 'left', e: '🚁', name: () => L('Highest helicopter', 'El helicóptero más alto'), text: () => L('12,442 m: Jean Boulet in a Lama, France, 1972. On the way down the engine stopped and he landed without power.', '12 442 m: Jean Boulet en un Lama, Francia, 1972. Al bajar se apagó el motor y aterrizó sin potencia.') },
  { id: 'concorde', km: 18, side: 'left', e: '🛩️', name: () => L('Concorde', 'Concorde'), text: () => L('Concorde cruised at about 18 km at twice the speed of sound: its passengers could see the Earth curve and a darker sky.', 'El Concorde volaba a unos 18 km al doble de la velocidad del sonido: sus pasajeros veían curvarse la Tierra y un cielo más oscuro.') },
  { id: 'armstrong', km: 18.9, side: 'left', e: '🩸', name: () => L('Armstrong limit', 'Límite de Armstrong'), text: () => L('About 19 km: the air is so thin that water boils at 37 °C, the heat of the body. Without a pressure suit, the saliva and the tears boil.', 'Unos 19 km: el aire es tan fino que el agua hierve a 37 °C, la temperatura del cuerpo. Sin traje presurizado hierven la saliva y las lágrimas.') },
  { id: 'sr71', km: 25.9, side: 'left', e: '🛩️', name: () => L('SR-71 Blackbird', 'SR-71 Blackbird'), text: () => L('The fastest jet flew at about 26 km and 3,500 km/h; its pilots wore space suits.', 'El avión a reacción más rápido volaba a unos 26 km y 3500 km/h; sus pilotos usaban trajes espaciales.') },
  { id: 'weather-balloon', km: 33, side: 'left', e: '🎈', name: () => L('Weather balloons', 'Globos meteorológicos'), text: () => L('Twice a day about 900 stations launch them together; they swell as the air thins and burst at 30 to 35 km.', 'Dos veces al día unas 900 estaciones los lanzan a la vez; se hinchan al adelgazar el aire y revientan a 30–35 km.') },
  { id: 'eustace', km: 41.42, side: 'left', e: '🪂', name: () => L('Highest jump', 'El salto más alto'), text: () => L('41,419 m: Alan Eustace jumped from under a balloon in 2014 and fell faster than sound before opening his parachute.', '41 419 m: Alan Eustace saltó desde un globo en 2014 y cayó más rápido que el sonido antes de abrir su paracaídas.') },
  { id: 'balloon-record', km: 53.7, side: 'left', e: '🎈', name: () => L('Highest balloon', 'El globo más alto'), text: () => L('53.7 km: a thin Japanese research balloon, 2013, the highest any balloon has flown.', '53,7 km: un delgado globo de investigación japonés, 2013, lo más alto que ha volado un globo.') },
  { id: 'karman', km: 100, side: 'left', e: '🚀', name: () => L('Kármán line: space', 'Línea de Kármán: el espacio'), text: () => L('100 km: where space begins by the usual rule. A wing would have to fly as fast as an orbit to hold you up here.', '100 km: donde empieza el espacio según la regla habitual. Un ala tendría que volar tan rápido como una órbita para sostenerte aquí.') },
  { id: 'x15', km: 107.8, side: 'left', e: '🛩️', name: () => L('X-15 rocket plane', 'Avión cohete X-15'), text: () => L('107.8 km in 1963: Joe Walker flew a plane to space, dropped from a bomber and pushed by a rocket.', '107,8 km en 1963: Joe Walker voló un avión al espacio, soltado desde un bombardero e impulsado por un cohete.') },
  { id: 'iss', km: 420, side: 'left', e: '🛰️', name: () => L('Space Station', 'Estación Espacial'), text: () => L('About 420 km, at 28,000 km/h: once round the Earth every 92 minutes, 16 sunrises a day. It still meets a little air, and slowly sinks.', 'Unos 420 km, a 28 000 km/h: una vuelta a la Tierra cada 92 minutos, 16 amaneceres al día. Aún roza algo de aire y baja poco a poco.') },
  { id: 'hubble', km: 515, side: 'left', e: '🔭', name: () => L('Hubble telescope', 'Telescopio Hubble'), text: () => L('About 515 km, above the air that blurs the stars.', 'Unos 515 km, por encima del aire que emborrona las estrellas.') },
  { id: 'starlink', km: 550, side: 'left', e: '📡', name: () => L('Starlink', 'Starlink'), text: () => L('Thousands of internet satellites at about 550 km; just after sunset they cross the sky like a string of pearls.', 'Miles de satélites de internet a unos 550 km; justo después del atardecer cruzan el cielo como un collar de perlas.') },
  { id: 'gps', km: 20200, side: 'left', e: '🧭', name: () => L('GPS satellites', 'Satélites GPS'), text: () => L('31 satellites at 20,200 km, each round the Earth twice a day; a phone hears at least four of them to know where it is.', '31 satélites a 20 200 km, cada uno da dos vueltas a la Tierra al día; un teléfono escucha al menos cuatro para saber dónde está.') },
  { id: 'geo', km: 35786, side: 'left', e: '📺', name: () => L('Geostationary orbit', 'Órbita geoestacionaria'), text: () => L('35,786 km over the Equator a satellite goes round once a day, as the Earth turns: it hangs over one spot, so TV dishes point at it.', 'A 35 786 km sobre el ecuador un satélite da una vuelta al día, como la Tierra al girar: queda sobre un punto, así que las antenas de TV lo apuntan fijo.') },
  // Life and things to see.
  { id: 'spider', km: 6.7, side: 'right', e: '🕷️', name: () => L('Himalayan jumping spider', 'Araña saltadora del Himalaya'), text: () => L('Living at up to 6,700 m on Everest, the highest animal that lives there all year, eating insects blown up by the wind.', 'Vive hasta 6700 m en el Everest, el animal más alto que vive allí todo el año, comiendo insectos que sube el viento.') },
  { id: 'geese', km: 7.3, side: 'right', e: '🪿', name: () => L('Bar-headed geese', 'Ánsares indios'), text: () => L('They fly over the Himalaya; tracked at 7,290 m. Their blood holds oxygen better than ours.', 'Cruzan el Himalaya; seguidos a 7290 m. Su sangre retiene el oxígeno mejor que la nuestra.') },
  { id: 'clouds', km: 12, side: 'right', e: '⛈️', name: () => L('The tallest storm clouds', 'Las nubes de tormenta más altas'), text: () => L('Almost all the weather is below the tropopause; the tops of big thunderstorms flatten against it like an anvil.', 'Casi todo el clima ocurre debajo de la tropopausa; las cimas de las grandes tormentas se aplastan contra ella como un yunque.') },
  { id: 'vulture', km: 11.3, side: 'right', e: '🦅', name: () => L('Rüppell’s vulture', 'Buitre moteado'), text: () => L('The highest bird ever recorded: one hit an airliner at 11,300 m over Côte d’Ivoire in 1973.', 'El ave más alta registrada: una chocó con un avión a 11 300 m sobre Costa de Marfil en 1973.') },
  { id: 'ozone', km: 25, side: 'right', e: '🛡️', name: () => L('The ozone layer', 'La capa de ozono'), text: () => L('Most ozone is at 15 to 35 km. It stops most of the Sun’s ultraviolet light; squeezed to the pressure at the ground it would be only 3 mm thick.', 'La mayor parte del ozono está a 15–35 km. Detiene casi toda la luz ultravioleta del Sol; apretado a la presión del suelo tendría solo 3 mm de grosor.') },
  { id: 'nacreous', km: 22, side: 'right', e: '🌈', name: () => L('Mother-of-pearl clouds', 'Nubes nacaradas'), text: () => L('Rare rainbow-coloured clouds at 15 to 25 km, over the poles in winter, glowing after sunset. They help to make the ozone hole.', 'Raras nubes irisadas a 15–25 km, sobre los polos en invierno, que brillan tras la puesta del sol. Ayudan a formar el agujero de ozono.') },
  { id: 'bacteria', km: 41, side: 'right', e: '🦠', name: () => L('Bacteria in the stratosphere', 'Bacterias en la estratosfera'), text: () => L('Living bacteria were caught at 41 km by an Indian balloon in 2009: the highest life found. Spores and microbes ride the winds round the world.', 'Un globo indio atrapó bacterias vivas a 41 km en 2009: la vida más alta encontrada. Esporas y microbios viajan con los vientos alrededor del mundo.') },
  { id: 'sprites', km: 70, side: 'right', e: '⚡', name: () => L('Sprites', 'Duendes rojos'), text: () => L('Red flashes 50 to 90 km up, above big thunderstorms, lasting a few thousandths of a second. Pilots told of them for a century before a camera caught one in 1989.', 'Destellos rojos a 50–90 km, sobre grandes tormentas, que duran unas milésimas de segundo. Los pilotos hablaban de ellos un siglo antes de que una cámara captara uno en 1989.') },
  { id: 'meteors', km: 90, side: 'right', e: '☄️', name: () => L('Shooting stars', 'Estrellas fugaces'), text: () => L('Grains of dust from comets burn up at 70 to 120 km, at up to 70 km/s. Tonnes of this dust fall on the Earth every day.', 'Granos de polvo de cometas que arden a 70–120 km, a hasta 70 km/s. Cada día caen en la Tierra toneladas de este polvo.') },
  { id: 'noctilucent', km: 83, side: 'right', e: '🌌', name: () => L('Night-shining clouds', 'Nubes noctilucentes'), text: () => L('The highest clouds, ice on meteor dust at about 83 km. Seen in summer at 50° to 70° from the Equator, glowing blue after the sun has set.', 'Las nubes más altas, hielo sobre polvo de meteoros a unos 83 km. Se ven en verano entre 50° y 70° del ecuador, con un brillo azul tras la puesta del sol.') },
  { id: 'aurora', km: 200, side: 'right', e: '🟢', name: () => L('Aurora', 'Auroras'), text: () => L('Particles from the Sun make the air glow 100 to 300 km up: green from oxygen low down, red from oxygen higher, purple from nitrogen at the bottom edge.', 'Partículas del Sol hacen brillar el aire a 100–300 km: verde del oxígeno abajo, rojo del oxígeno más arriba, morado del nitrógeno en el borde inferior.') },
  { id: 'airglow', km: 95, side: 'right', e: '✨', name: () => L('Airglow', 'Luminiscencia nocturna'), text: () => L('The air itself glows faintly at night, mostly at 85 to 100 km: no night sky is ever fully dark. Astronauts see it as a thin green band.', 'El propio aire brilla débilmente de noche, sobre todo a 85–100 km: ningún cielo nocturno es del todo oscuro. Los astronautas lo ven como una fina banda verde.') },
];

/** The column's scale: the first kilometres get the most room, then the layers above, then the satellites far out. */
const STRETCH: [number, number][] = [[0, 0], [12, 0.2], [50, 0.4], [100, 0.52], [600, 0.7], [2000, 0.78], [36000, 1]];
export const MAX_KM = 36000;
export function yOfKm(v: number): number {
  for (let i = 1; i < STRETCH.length; i++) if (v <= STRETCH[i][0]) {
    const [a0, b0] = STRETCH[i - 1], [a1, b1] = STRETCH[i];
    // Above 600 km the room grows with the logarithm of the height.
    const t = a0 >= 600 ? Math.log(v / a0) / Math.log(a1 / a0) : (v - a0) / (a1 - a0);
    return b0 + (b1 - b0) * Math.max(0, t);
  }
  return 1;
}
export function kmOfY(y: number): number {
  for (let i = 1; i < STRETCH.length; i++) if (y <= STRETCH[i][1]) {
    const [a0, b0] = STRETCH[i - 1], [a1, b1] = STRETCH[i];
    const t = (y - b0) / (b1 - b0);
    return a0 >= 600 ? a0 * Math.pow(a1 / a0, t) : a0 + (a1 - a0) * t;
  }
  return MAX_KM;
}
