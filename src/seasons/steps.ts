// How the seasons work (v0.81.0): the walk through why, a step at a time. Each step sets the day (an equinox, a
// solstice, the nearest day to the Sun, a month), the tilt, what the globe is coloured by and where the Sun is drawn,
// flies the globe (out to the whole Earth, or in to a place) and picks a place for the card.
import type { Show, SunMode } from './model';

export interface Step {
  id: string;
  title: { en: string; es: string };
  text: { en: string; es: string };
  /** The day: one of the year's marks, or a month and day. */
  day: 'march' | 'june' | 'september' | 'december' | 'perihelion' | 'today' | [number, number];
  tilt?: number;
  show: Show;
  sun: SunMode;
  /** Where the globe goes: zoom 0 for the whole Earth. */
  fly: { lon: number; lat: number; zoom: number };
  place?: { lon: number; lat: number; en: string; es: string };
}

export const STEPS: Step[] = [
  {
    id: 'tilt', day: 'today', show: 'seasons', sun: 'side', fly: { lon: 10, lat: 12, zoom: 0 },
    title: { en: 'A tilted Earth', es: 'Una Tierra inclinada' },
    text: {
      en: 'The Earth’s axis leans 23.4° from upright against its path round the Sun, and it keeps pointing the same way in space all year, towards the Pole Star. So for half the year the north leans towards the Sun, and for the other half the south does. That is all it takes to make the seasons.',
      es: 'El eje de la Tierra está inclinado 23,4° respecto de su camino alrededor del sol, y apunta siempre hacia el mismo lado del espacio durante todo el año, hacia la estrella Polar. Así, durante medio año el norte se inclina hacia el sol, y durante el otro medio lo hace el sur. Eso basta para que haya estaciones.',
    },
  },
  {
    id: 'june', day: 'june', show: 'seasons', sun: 'side', fly: { lon: 10, lat: 22, zoom: 0 },
    title: { en: 'June: the north leans in', es: 'Junio: el norte se inclina hacia el sol' },
    text: {
      en: 'Around 21 June the north leans towards the Sun. The Sun stands overhead on the Tropic of Cancer, and the north gets long days and a high noon Sun: summer. Beyond the Arctic Circle the Sun does not set at all. The south gets short days and a low Sun: winter.',
      es: 'Hacia el 21 de junio el norte se inclina hacia el sol. El sol queda en el cénit sobre el trópico de Cáncer, y el norte tiene días largos y un sol alto al mediodía: es verano. Más allá del círculo polar ártico el sol no se pone. El sur tiene días cortos y un sol bajo: es invierno.',
    },
  },
  {
    id: 'december', day: 'december', show: 'seasons', sun: 'side', fly: { lon: 10, lat: -22, zoom: 0 },
    title: { en: 'December: the south’s turn', es: 'Diciembre: le toca al sur' },
    text: {
      en: 'Half a year later the Earth is on the other side of the Sun, still leaning the same way, so now the south leans in. It is summer in Sydney, Buenos Aires and Cape Town, and winter in Europe, North America and most of Asia. At the North Pole it is night all day.',
      es: 'Medio año después la Tierra está del otro lado del sol, inclinada hacia el mismo lado, así que ahora es el sur el que se inclina hacia el sol. Es verano en Sídney, Buenos Aires y Ciudad del Cabo, e invierno en Europa, América del Norte y casi toda Asia. En el polo norte es de noche todo el día.',
    },
  },
  {
    id: 'equinox', day: 'march', show: 'seasons', sun: 'side', fly: { lon: 10, lat: 0, zoom: 0 },
    title: { en: 'The equinoxes: day and night alike', es: 'Los equinoccios: día y noche iguales' },
    text: {
      en: 'Around 20 March and 22 or 23 September neither half leans towards the Sun. It stands overhead at the equator, the line between day and night runs from pole to pole, and day and night last about 12 hours everywhere. Spring begins in one half of the world and autumn in the other.',
      es: 'Hacia el 20 de marzo y el 22 o 23 de septiembre ninguna mitad se inclina hacia el sol. El sol queda en el cénit sobre el ecuador, la línea entre el día y la noche va de polo a polo, y el día y la noche duran unas 12 horas en todas partes. En una mitad del mundo empieza la primavera y en la otra, el otoño.',
    },
  },
  {
    id: 'distance', day: 'perihelion', show: 'sun', sun: 'side', fly: { lon: 10, lat: 0, zoom: 0 },
    title: { en: 'It isn’t the distance', es: 'No es la distancia' },
    text: {
      en: 'The Earth’s orbit is almost a circle. We are nearest the Sun in early January, about 147 million km away, during the north’s winter, and farthest in early July, about 152 million km away. That changes the sunshine by about 7%, far less than the tilt does.',
      es: 'La órbita de la Tierra es casi un círculo. Estamos más cerca del sol a principios de enero, a unos 147 millones de km, en pleno invierno del norte, y más lejos a principios de julio, a unos 152 millones de km. Eso cambia la luz del sol en un 7 % más o menos, mucho menos que la inclinación.',
    },
  },
  {
    id: 'tropics', day: [6, 21], show: 'temp', sun: 'side', fly: { lon: 103.8, lat: 1.35, zoom: 3.2 },
    place: { lon: 103.82, lat: 1.35, en: 'Singapore', es: 'Singapur' },
    title: { en: 'Why the tropics barely change', es: 'Por qué los trópicos casi no cambian' },
    text: {
      en: 'Near the equator the noon Sun is high all year and the day always lasts about 12 hours: in Singapore, from 12 h 3 min to 12 h 12 min. So the sunshine hardly changes, and neither does the warmth, which stays within about 2 °C. The seasons here are wet and dry, brought by the rains, not warm and cold.',
      es: 'Cerca del ecuador el sol del mediodía está alto todo el año y el día dura siempre unas 12 horas: en Singapur, entre 12 h 3 min y 12 h 12 min. Así, la luz del sol casi no cambia, y el calor tampoco: varía unos 2 °C. Aquí las estaciones son de lluvias y de secas, no de calor y de frío.',
    },
  },
  {
    id: 'inland', day: [1, 15], show: 'temp', sun: 'side', fly: { lon: 129.7, lat: 62.0, zoom: 2.2 },
    place: { lon: 129.73, lat: 62.03, en: 'Yakutsk', es: 'Yakutsk' },
    title: { en: 'Far from the sea, bigger swings', es: 'Lejos del mar, cambios más grandes' },
    text: {
      en: 'The tilt sets how much sunshine a place gets; land and sea decide how much it feels it. Water warms up and cools down slowly, so coasts and islands have mild seasons. In the middle of Siberia, Yakutsk goes from about −39 °C in January to about +19 °C in July, one of the biggest swings of any city on Earth.',
      es: 'La inclinación decide cuánto sol recibe un lugar; la tierra y el mar, cuánto se nota. El agua se calienta y se enfría despacio, así que las costas y las islas tienen estaciones suaves. En el centro de Siberia, Yakutsk pasa de unos −39 °C en enero a unos +19 °C en julio, uno de los mayores cambios de cualquier ciudad del mundo.',
    },
  },
  {
    id: 'poles', day: 'december', show: 'seasons', sun: 'side', fly: { lon: 15.6, lat: 72, zoom: 1.6 },
    place: { lon: 15.63, lat: 78.22, en: 'Longyearbyen, Svalbard', es: 'Longyearbyen, Svalbard' },
    title: { en: 'Near the poles: months of day, months of night', es: 'Cerca de los polos: meses de día y meses de noche' },
    text: {
      en: 'Beyond the polar circles the Sun stays up for weeks in summer and below the horizon for weeks in winter. In Longyearbyen, on Svalbard, it does not rise from late October to mid-February, and does not set from about 20 April to 23 August. At the poles themselves the year is one long day and one long night.',
      es: 'Más allá de los círculos polares el sol no se pone durante semanas en verano y no sale durante semanas en invierno. En Longyearbyen, en Svalbard, no sale desde fines de octubre hasta mediados de febrero, y no se pone desde el 20 de abril hasta el 23 de agosto, más o menos. En los polos mismos, el año es un largo día y una larga noche.',
    },
  },
  {
    id: 'notilt', day: [6, 21], tilt: 0, show: 'sun', sun: 'side', fly: { lon: 10, lat: 15, zoom: 0 },
    title: { en: 'Without the tilt, no seasons', es: 'Sin inclinación, no hay estaciones' },
    text: {
      en: 'With the tilt at 0°, the Sun stays over the equator all year: every day is like an equinox, every place has 12 hours of day, and the seasons disappear. Try other tilts with the slider. Uranus, tipped over at 98°, has the most extreme seasons among the planets, each about 21 years long.',
      es: 'Con la inclinación en 0°, el sol se queda sobre el ecuador todo el año: cada día es como un equinoccio, todos los lugares tienen 12 horas de día y las estaciones desaparecen. Prueba otras inclinaciones con el control. Urano, volcado a 98°, tiene las estaciones más extremas de los planetas, de unos 21 años cada una.',
    },
  },
];
