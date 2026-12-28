// What is told on the guided tours of Pompeii (Ostia's is in ostia-tour-texts.ts) (tour-stops.ts; Phase 5, docs/pompeii-3d-plan.md, where the sources are). Where
// scholars disagree it says so, and where the town shows something that nobody has found it says that too. The eruption is told
// in words only, at the last stop of the first tour.
import { L } from '../app/i18n';
import { ostiaStopText } from './ostia-tour-texts';

export interface StopText { title: string; text: string }

export function stopText(tour: string, stop: string): StopText {
  switch (`${tour}/${stop}`) {
    // ---- A walk through the town
    case 'town/air': return {
      title: L('A morning in October, AD 79', 'Una mañana de octubre del año 79'),
      text: L('Some 11,000 people live within these walls, by the usual estimate. The town is nearly seven hundred years old, and has been a Roman colony for a hundred and sixty. Seventeen years ago an earthquake damaged much of it, and some buildings are still being mended. The green mountain behind it is Vesuvius.',
        'Dentro de estas murallas viven unas 11 000 personas, según el cálculo habitual. La ciudad tiene casi setecientos años, y es colonia romana desde hace ciento sesenta. Hace diecisiete años, un terremoto dañó buena parte de ella, y algunos edificios siguen en obras. La montaña verde del fondo es el Vesubio.'),
    };
    case 'town/street': return {
      title: L('Crossing the street', 'Cruzar la calle'),
      text: L('Stepping stones, so that people can cross with dry feet: rain and the water that spills from the fountains run off down the streets. The gaps let the wheels of the carts through, which have worn ruts into the lava paving. 316 of these stones have been counted in the town.',
        'Piedras para cruzar sin mojarse los pies: por las calles bajan la lluvia y el agua que rebosa de las fuentes. Los huecos dejan pasar las ruedas de los carros, que han abierto surcos en el pavimento de lava. En la ciudad se han contado 316 de estas piedras.'),
    };
    case 'town/forum': return {
      title: L('The forum', 'El foro'),
      text: L('Carts are kept out: at one entrance, three upright stones bar the way. Around the square are temples, a market, the law court and the offices of the town’s magistrates. The Temple of Jupiter, at the far end, has been out of use since the earthquake. Stonecutters worked in it.',
        'Los carros no pueden entrar: en uno de los accesos, tres piedras de pie cierran el paso. Alrededor de la plaza están los templos, un mercado, el tribunal y las oficinas de los magistrados. El templo de Júpiter, al fondo, no se usa desde el terremoto. En él trabajaban los canteros.'),
    };
    case 'town/basilica': return {
      title: L('The basilica', 'La basílica'),
      text: L('A hall two hundred years old, for justice and for business. Those who waited here scratched on its walls. One left his name and the date, 3 October 78 BC. Another wrote that he was amazed the wall had not fallen down under so much scribbling.',
        'Una sala de doscientos años de antigüedad, para la justicia y los negocios. Quienes esperaban aquí rayaban las paredes. Uno dejó su nombre y la fecha, 3 de octubre del 78 a. C. Otro escribió que le asombraba que la pared no se hubiera caído bajo tantos garabatos.'),
    };
    case 'town/faun': return {
      title: L('The House of the Faun', 'La Casa del Fauno'),
      text: L('One house, as big as a whole block: about 3,000 square metres. In the pavement before its door is a greeting, HAVE. A little bronze faun danced here in the hall, and further in lay a picture of Alexander the Great in battle, made of more than a million tiny stones. Both are now in the museum in Naples.',
        'Una sola casa que ocupa una manzana entera: unos 3 000 metros cuadrados. En la acera, ante la puerta, hay un saludo: HAVE. Un pequeño fauno de bronce bailaba aquí, en el atrio, y más adentro había una imagen de Alejandro Magno en plena batalla, hecha con más de un millón de piedrecitas. Los dos están hoy en el museo de Nápoles.'),
    };
    case 'town/baths': return {
      title: L('The Stabian Baths', 'Las termas Estabianas'),
      text: L('Among the oldest public baths known, begun in the 2nd century BC. People exercised and swam in this court, then went on through warm rooms to hot ones, where hot air ran under the floor and inside the walls. The women had rooms of their own, smaller, with a separate entrance.',
        'Unas de las termas públicas más antiguas que se conocen, empezadas en el siglo II a. C. En este patio se hacía ejercicio y se nadaba; luego se pasaba por salas templadas a otras calientes, donde el aire caliente corría bajo el suelo y por dentro de las paredes. Las mujeres tenían sus propias salas, más pequeñas, con otra entrada.'),
    };
    case 'town/theatre': return {
      title: L('The Large Theatre', 'El teatro Grande'),
      text: L('About 5,000 people fit on these steps, built into the slope of the hill. Two rich men of the same family, the Holconii, paid to rebuild it in the time of Augustus. On hot days an awning was drawn over the seats. The small theatre beside it had a roof.',
        'En estas gradas, apoyadas en la ladera, caben unas 5 000 personas. Dos hombres ricos de una misma familia, los Holconios, pagaron su reforma en tiempos de Augusto. Los días de calor se extendía un toldo sobre los asientos. El teatro pequeño, al lado, tenía tejado.'),
    };
    case 'town/arena': return {
      title: L('The amphitheatre', 'El anfiteatro'),
      text: L('The oldest one known in stone, built about 70 BC for up to 20,000 people. In AD 59, at a show of gladiators, Pompeians and visitors from Nuceria began with insults, went on to stones and then drew swords. People died. The Senate in Rome banned such shows here for ten years.',
        'El más antiguo que se conoce en piedra, construido hacia el 70 a. C. para unas 20 000 personas. En el año 59, en un espectáculo de gladiadores, pompeyanos y visitantes de Nuceria empezaron con insultos, siguieron con piedras y acabaron sacando las espadas. Hubo muertos. El Senado de Roma prohibió aquí esos espectáculos durante diez años.'),
    };
    case 'town/end': return {
      title: L('What happened', 'Lo que pasó'),
      text: L('Early one afternoon, in October or perhaps in August, a cloud shaped like a pine tree rose from Vesuvius. Pumice fell on the town for some eighteen hours. It lay almost three metres deep, and roofs gave way. The next morning clouds of burning ash came down the mountain and covered what was left. Most people had probably fled by then; more than a thousand had not. Digging began in 1748. Almost a third of the town is still under the ground.',
        'Una tarde, a primera hora, en octubre o quizá en agosto, se alzó sobre el Vesubio una nube con forma de pino. Durante unas dieciocho horas cayó piedra pómez sobre la ciudad. Alcanzó casi tres metros de altura, y los tejados cedieron. A la mañana siguiente, nubes de ceniza ardiente bajaron de la montaña y cubrieron lo que quedaba. Lo más probable es que la mayoría hubiera huido ya; más de mil personas, no. Se empezó a excavar en 1748. Casi un tercio de la ciudad sigue bajo tierra.'),
    };
    // ---- Water, bread and wine
    case 'table/tower': return {
      title: L('Where the water came in', 'Por donde entraba el agua'),
      text: L('The aqueduct came in here, at the highest point of the town. Inside this building the water was parted into three. The pipes left low down in the front, and led it to the fountains, the baths and some private houses. The earthquake had broken much of that. In AD 79 a new system was still being built, and the tower probably stood idle. Our fountains run all the same.',
        'El acueducto entraba por aquí, por el punto más alto de la ciudad. Dentro de este edificio el agua se repartía en tres. Las tuberías salían por la parte baja de la fachada y la llevaban a las fuentes, las termas y algunas casas particulares. El terremoto había roto buena parte de todo eso. En el 79 todavía se construía una red nueva, y la torre seguramente no funcionaba. Nuestras fuentes corren de todos modos.'),
    };
    case 'table/fountain': return {
      title: L('The fountain on the corner', 'La fuente de la esquina'),
      text: L('About forty fountains like this one stand in the streets, and most homes lie less than 80 metres from one. Whoever has no water at home comes here with a jug, several times a day. Often it is a woman, a child, or someone enslaved. The stone rims are worn hollow where people leaned on them.',
        'En las calles hay unas cuarenta fuentes como esta, y la mayoría de las casas están a menos de 80 metros de una. Quien no tiene agua en casa viene con un cántaro, varias veces al día. Muchas veces es una mujer, un niño o una persona esclavizada. Los bordes de piedra están gastados donde se apoyaba la gente.'),
    };
    case 'table/mill': return {
      title: L('The mill and the oven', 'El molino y el horno'),
      text: L('Pompeii has more than thirty bakeries, and many of them grind their own flour. The millstones are of lava, and donkeys or enslaved people push them round for hours. In one bakery the oven was still closed when it was dug out. Inside were 81 round loaves, turned to charcoal.',
        'Pompeya tiene más de treinta panaderías, y muchas muelen su propia harina. Las muelas son de lava, y las hacen girar durante horas los burros o las personas esclavizadas. En una panadería, el horno seguía cerrado cuando se excavó. Dentro había 81 panes redondos, convertidos en carbón.'),
    };
    case 'table/market': return {
      title: L('The market', 'El mercado'),
      text: L('Food is sold round this court beside the forum. Many fish scales were found under the round roof in the middle, where fish was probably cleaned. If you think you have been cheated, a stone table on the other side of the forum has hollows of set sizes: the town’s measures for grain, oil and wine.',
        'Alrededor de este patio, junto al foro, se venden alimentos. Bajo el tejado redondo del centro aparecieron muchas escamas: allí seguramente se limpiaba el pescado. Si crees que te han engañado, al otro lado del foro hay una mesa de piedra con huecos de tamaño fijo: las medidas de la ciudad para el grano, el aceite y el vino.'),
    };
    case 'table/bar': return {
      title: L('Something hot to eat', 'Algo caliente para comer'),
      text: L('Bars like this sell wine and hot food over a counter with jars set into it. The counts go from 80 to 150 in the town: many people have no kitchen at home. In one, dug out in 2020, there were traces of duck, pig, goat, fish and snails. In another, some three kilos of coins still lay in a jar.',
        'Tabernas como esta venden vino y comida caliente en un mostrador con tinajas encajadas. Según quién cuente, había entre 80 y 150 en la ciudad: mucha gente no tiene cocina en casa. En una, excavada en 2020, quedaban restos de pato, cerdo, cabra, pescado y caracoles. En otra, unos tres kilos de monedas seguían en una tinaja.'),
    };
    case 'table/vines': return {
      title: L('Vines inside the walls', 'Viñas dentro de las murallas'),
      text: L('It is 25 September now: time to pick the grapes. This plot by the amphitheatre was long taken for the cattle market. Then the archaeologist Wilhelmina Jashemski looked for the hollows that roots had left in the ground, and counted 2,014 vines, each with its stake. Guests could drink the wine here, on couches in the open.',
        'Ahora es 25 de septiembre: hora de recoger la uva. Durante mucho tiempo se creyó que este terreno, junto al anfiteatro, era el mercado de ganado. Luego la arqueóloga Wilhelmina Jashemski buscó los huecos que las raíces habían dejado en la tierra, y contó 2 014 vides, cada una con su estaca. El vino se podía beber aquí mismo, en lechos al aire libre.'),
    };
    case 'table/cellar': return {
      title: L('A year of wine in the ground', 'El vino de un año, bajo tierra'),
      text: L('A small farm at Boscoreale, north of the town. Its eighteen jars are sunk to the neck in the earth, which keeps the wine cool: about 10,000 litres in all. Pliny the Elder wrote that Pompeii’s wine was at its best after ten years, and that it gave a headache until noon of the next day.',
        'Una pequeña granja en Boscoreale, al norte de la ciudad. Sus dieciocho tinajas están enterradas hasta el cuello, y la tierra mantiene fresco el vino: unos 10 000 litros en total. Plinio el Viejo escribió que el vino de Pompeya estaba en su mejor momento a los diez años, y que daba dolor de cabeza hasta el mediodía siguiente.'),
    };
    case 'table/port': return {
      title: L('Away by sea', 'Rumbo al mar'),
      text: L('Wine, oil and fish sauce left Pompeii by ship. The name of the wine of Vesuvius has been read on jars as far away as Carthage. Nobody has found the harbour yet. In 2024 a team of researchers proposed that it lay in a lagoon just below the walls. The quay, the storehouses and the ships you see are imagined.',
        'El vino, el aceite y la salsa de pescado salían de Pompeya en barco. El nombre del vino del Vesubio se ha leído en ánforas halladas hasta en Cartago. Nadie ha encontrado aún el puerto. En 2024, un equipo de investigadores propuso que estaba en una laguna, justo al pie de las murallas. El muelle, los almacenes y los barcos que ves son imaginados.'),
    };
    // ---- Out of the Herculaneum Gate
    case 'road/gate': return {
      title: L('The Herculaneum Gate', 'La puerta de Herculano'),
      text: L('The road to Herculaneum and Naples leaves the town here. Pompeii fought Rome and lost, in 89 BC. This gate was built after that, in quieter times, more to be seen than to defend. Carts went through the middle, people on foot through the narrow ways at the sides. How it looked at the top is imagined.',
        'Por aquí sale de la ciudad el camino a Herculano y a Nápoles. Pompeya luchó contra Roma y perdió, en el 89 a. C. Esta puerta se construyó después, en tiempos más tranquilos, más para lucir que para defender. Los carros pasaban por el medio, y la gente a pie por los pasos estrechos de los lados. Cómo era por arriba es imaginado.'),
    };
    case 'road/tombs': return {
      title: L('Tombs along the road', 'Tumbas junto al camino'),
      text: L('Nobody could be buried inside a town. So families built along the roads that led out of it, where everyone who passed would see their names. It was not a quiet place: shops, inns and villas stand among the tombs.',
        'Dentro de una ciudad no se podía enterrar a nadie. Por eso las familias construían junto a los caminos de salida, donde todo el que pasaba vería sus nombres. No era un lugar tranquilo: entre las tumbas hay tiendas, posadas y villas.'),
    };
    case 'road/naevoleia': return {
      title: L('Naevoleia Tyche', 'Nevoleya Tyche'),
      text: L('She had been enslaved, was freed, and grew rich. In her own lifetime she had this built for herself, for Gaius Munatius Faustus and for the people they had freed in their turn. On one side is carved the double seat of honour the town gave him; on another, a ship taking in its sail. It may stand for trade, or for the end of life’s journey.',
        'Fue esclava, la liberaron y se hizo rica. En vida mandó construir esto para ella, para Cayo Munacio Fausto y para las personas que ellos habían liberado a su vez. En un lado está tallado el asiento doble de honor que la ciudad le concedió a él; en otro, un barco que recoge la vela. Puede hablar del comercio, o del final del viaje de la vida.'),
    };
    case 'road/diomedes': return {
      title: L('The Villa of Diomedes', 'La villa de Diomedes'),
      text: L('From the street this looks like one house among others. Behind it the ground drops away, and the rooms look out over a walled garden, with a pool and an arbour to dine under. It was one of the first buildings dug out, from 1771. The name comes from a tomb across the road: nobody knows who lived here.',
        'Desde el camino parece una casa más. Detrás, el terreno baja, y las habitaciones dan a un jardín cerrado, con un estanque y una pérgola para cenar. Fue uno de los primeros edificios que se excavaron, desde 1771. El nombre viene de una tumba al otro lado del camino: nadie sabe quién vivía aquí.'),
    };
    case 'road/terrace': return {
      title: L('The Villa of the Mysteries', 'La villa de los Misterios'),
      text: L('Some sixty rooms on a terrace that looked out to sea, much nearer then than it is now. It was a house for rich people, and a farm as well: at the back men trod the grapes, and hauled down the beam of the wine press. It was found in 1909.',
        'Unas sesenta habitaciones en una terraza que miraba al mar, que entonces estaba mucho más cerca que hoy. Era una casa de gente rica, y también una granja: en la parte de atrás se pisaba la uva y se tiraba de la viga de la prensa. Se descubrió en 1909.'),
    };
    case 'road/room': return {
      title: L('The painted room', 'La sala pintada'),
      text: L('Figures almost as tall as people go round the walls: a boy reads aloud, a woman starts back, the god Bacchus leans on a companion. Most scholars see a woman being received into his secret rites; others see a bride getting ready. In 2025 a second room of this kind was announced, in a house inside the town. The figures here are our own drawing, not a copy.',
        'Figuras casi del tamaño de una persona recorren las paredes: un niño lee en voz alta, una mujer retrocede, el dios Baco se apoya en su compañera. La mayoría de los estudiosos ve a una mujer que entra en sus ritos secretos; otros, a una novia que se prepara. En 2025 se anunció una segunda sala de este tipo, en una casa de la ciudad. Las figuras de aquí son un dibujo nuestro, no una copia.'),
    };
    case 'road/mountain': return {
      title: L('Under Vesuvius', 'Bajo el Vesubio'),
      text: L('Vines and farms climb the slopes: old eruptions made this soil rich. The geographer Strabo saw the burnt rocks at the top, and guessed that the mountain had once had fire in it, which had gone out. Nobody alive could remember an eruption.',
        'Las viñas y las granjas suben por las laderas: antiguas erupciones hicieron fértil esta tierra. El geógrafo Estrabón vio las rocas quemadas de la cima y dedujo que la montaña había tenido fuego en otro tiempo, y que se había apagado. Nadie con vida recordaba una erupción.'),
    };
    case 'road/shore': return {
      title: L('Where the sea was', 'Donde estaba el mar'),
      text: L('On the left is AD 79, on the right today. The beach lay some 600 metres from the Marina Gate. Ash from the eruption, and mud the rivers brought down after it, pushed the sea away: it is now almost two kilometres further west. Drag the line across to see the old lagoon under today’s fields.',
        'A la izquierda, el año 79; a la derecha, hoy. La playa estaba a unos 600 metros de la puerta Marina. La ceniza de la erupción, y el barro que después trajeron los ríos, alejaron el mar: hoy está casi dos kilómetros más al oeste. Arrastra la línea para ver la antigua laguna bajo los campos de hoy.'),
    };
    default: return tour === 'port' ? ostiaStopText(stop) : { title: '', text: '' };
  }
}
