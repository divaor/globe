// What the 3D Pompeii says about the country outside its walls (Phase 4), in the app's five languages: the cards of the harbour,
// the river and the shore, their names on the map, and the places to go to. build-port.mjs writes it all into port.json.
// Sources: Aiello and others 2024 (Land 13(8), 1198) for the coast, the lagoon and where the sites stood; Strabo, Geography
// 5.4.8, for the port and the river; pompeii.pictures and the excavation reports it gathers for Moregine and the Bottaro finds.
import { AREAS } from '../../../../src/city3d/site.ts';

const T = (en, es, pt, fr, de) => ({ en, es, pt, fr, de });
const ringOf = (l) => { const r = l.map(([x, z]) => [Math.round(x), Math.round(-z)]); return [...r, r[0]]; };
/** A band along a line (x, z), `half` metres to each side. */
const band = (l, half) => {
  const side = (s) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / d) * half * s, p[1] + ((b[0] - a[0]) / d) * half * s]; });
  return ringOf([...side(1), ...side(-1).reverse()]);
};
const boxOf = (x, y, L, W, ang) => { const c = Math.cos(ang), s = Math.sin(ang), P = (a, b) => [Math.round(x + a * c - b * s), Math.round(y + a * s + b * c)]; return [P(-L / 2, -W / 2), P(L / 2, -W / 2), P(L / 2, W / 2), P(-L / 2, W / 2), P(-L / 2, -W / 2)]; };

const TRACED = T(
  'Its place is from a map of the coast in AD 79 made by geologists in 2024 (Aiello and others, CC BY 4.0).',
  'Su lugar viene de un mapa de la costa en el 79 d. C. hecho por geólogos en 2024 (Aiello y otros, CC BY 4.0).',
  'O seu lugar vem de um mapa da costa em 79 d.C. feito por geólogos em 2024 (Aiello e outros, CC BY 4.0).',
  'Son emplacement vient d’une carte de la côte en 79 apr. J.-C. établie par des géologues en 2024 (Aiello et autres, CC BY 4.0).',
  'Die Lage stammt aus einer Karte der Küste im Jahr 79 n. Chr., die Geologen 2024 erstellt haben (Aiello u. a., CC BY 4.0).');
const PLACED = T(
  'Its place is from a map geologists made in 2024 (Aiello and others, CC BY 4.0); how it looked is reconstructed from other buildings of the time.',
  'Su lugar viene de un mapa hecho por geólogos en 2024 (Aiello y otros, CC BY 4.0); su aspecto está reconstruido a partir de otros edificios de la época.',
  'O seu lugar vem de um mapa feito por geólogos em 2024 (Aiello e outros, CC BY 4.0); a sua aparência é reconstruída a partir de outros edifícios da época.',
  'Son emplacement vient d’une carte établie par des géologues en 2024 (Aiello et autres, CC BY 4.0) ; son aspect est reconstitué d’après d’autres bâtiments de l’époque.',
  'Die Lage stammt aus einer Karte, die Geologen 2024 erstellt haben (Aiello u. a., CC BY 4.0); das Aussehen ist nach anderen Bauten der Zeit rekonstruiert.');
const INVENTED = T(
  'Imagined: nobody has found the harbour’s quays, storehouses or ships. They are drawn like those of other Roman harbours.',
  'Imaginado: nadie ha encontrado los muelles, los almacenes ni los barcos del puerto. Están dibujados como los de otros puertos romanos.',
  'Imaginado: ninguém encontrou os cais, os armazéns nem os navios do porto. Estão desenhados como os de outros portos romanos.',
  'Imaginé : personne n’a retrouvé les quais, les entrepôts ni les navires du port. Ils sont dessinés d’après d’autres ports romains.',
  'Erdacht: Kais, Speicher und Schiffe des Hafens hat niemand gefunden. Sie sind nach anderen römischen Häfen gezeichnet.');

const HARBOUR = T('The harbour', 'El puerto', 'O porto', 'Le port', 'Der Hafen');
const NEPTUNE = T('Temple of Neptune', 'Templo de Neptuno', 'Templo de Netuno', 'Temple de Neptune', 'Neptuntempel');
const SARNO = T('The river Sarno', 'El río Sarno', 'O rio Sarno', 'Le fleuve Sarno', 'Der Fluss Sarno');
const HAMLET = T('The hamlet by the sea', 'La aldea junto al mar', 'A aldeia junto ao mar', 'Le hameau au bord de la mer', 'Der Weiler am Meer');
const MARSH = T('Marsh', 'Marisma', 'Pântano', 'Marais', 'Sumpf');

const marsh = {
  kind: 'marsh', name: MARSH, note: TRACED,
  text: T(
    'Low, wet ground by the river, under reeds. People cut them for baskets, mats and roofs, and to tie and prop their vines.',
    'Tierras bajas y húmedas junto al río, cubiertas de cañas. La gente las cortaba para cestas, esteras y techos, y para atar y sostener las vides.',
    'Terras baixas e úmidas junto ao rio, cobertas de juncos. As pessoas cortavam-nos para cestos, esteiras e telhados, e para atar e escorar as videiras.',
    'Des terres basses et humides près du fleuve, couvertes de roseaux. On les coupait pour faire des paniers, des nattes et des toits, et pour lier et soutenir la vigne.',
    'Tiefes, nasses Land am Fluss, von Schilf bedeckt. Man schnitt es für Körbe, Matten und Dächer und um die Reben zu binden und zu stützen.'),
  today: T(
    'Drained long ago: fields, greenhouses and houses, some 5 metres higher than the ground of AD 79.',
    'Desecada hace mucho: campos, invernaderos y casas, unos 5 metros por encima del suelo del 79 d. C.',
    'Drenado há muito tempo: campos, estufas e casas, uns 5 metros acima do solo de 79 d.C.',
    'Asséché depuis longtemps : des champs, des serres et des maisons, environ 5 mètres au-dessus du sol de 79 apr. J.-C.',
    'Längst trockengelegt: Felder, Gewächshäuser und Häuser, etwa 5 Meter über dem Boden von 79 n. Chr.'),
};
const villa = {
  kind: 'villa', name: T('Villa by the lagoon', 'Villa junto a la laguna', 'Vila junto à laguna', 'Villa au bord de la lagune', 'Villa an der Lagune'), note: PLACED,
  text: T(
    'Two villas stood beside the lagoon, one at each end. Little of them has been dug. Rooms round a court with a colonnade were the usual plan.',
    'Dos villas se alzaban junto a la laguna, una en cada extremo. Se ha excavado poco de ellas. Lo habitual eran las habitaciones en torno a un patio con columnas.',
    'Duas vilas ficavam junto à laguna, uma em cada extremo. Pouco delas foi escavado. O habitual eram salas em volta de um pátio com colunas.',
    'Deux villas se dressaient au bord de la lagune, une à chaque bout. On n’en a dégagé que peu de chose. Des pièces autour d’une cour à colonnade : tel était le plan habituel.',
    'Zwei Villen standen an der Lagune, an jedem Ende eine. Wenig davon ist ausgegraben. Räume um einen Hof mit Säulen waren der übliche Grundriss.'),
  today: T(
    'Found in trenches dug for building works, and covered again.',
    'Encontradas en zanjas abiertas para unas obras, y vueltas a cubrir.',
    'Encontradas em valas abertas para obras, e novamente cobertas.',
    'Découvertes dans des tranchées de chantier, puis recouvertes.',
    'In Baugruben entdeckt und wieder zugeschüttet.'),
};

/** The kinds' own words, where a card has none. */
export const KINDS = {
  harbour: { name: HARBOUR, text: HARBOUR, today: HARBOUR }, marsh: { name: MARSH, text: marsh.text, today: marsh.today }, villa: { name: villa.name, text: villa.text, today: villa.today },
};

/** Every card: what it is called, what it says, and the ground it is for (the smallest that holds a point counts). */
export const PLACES = (_site, ships) => [
  {
    id: 'port', kind: 'harbour', name: HARBOUR, note: INVENTED, at: [-30, -520], poly: [ringOf(AREAS.lagoon), [[-302, -447], [-130, -447], [-130, -489], [180, -489], [184, -420], [-302, -392], [-302, -447]]],
    text: T(
      'Strabo, who wrote in the time of Augustus, calls Pompeii the port of Nola, Nuceria and Acerrae: goods went up and down the Sarno. Wine, oil and the town’s fish sauce left by ship; grain and fine pottery came in. Where the harbour was is still an open question. In 2024 geologists, after drilling 83 boreholes, proposed this lagoon: sheltered by dunes, open to the sea, and just below the town.',
      'Estrabón, que escribió en tiempos de Augusto, llama a Pompeya el puerto de Nola, Nuceria y Acerra: las mercancías subían y bajaban por el Sarno. Por barco salían vino, aceite y la salsa de pescado de la ciudad; llegaban grano y cerámica fina. Dónde estaba el puerto sigue siendo una pregunta abierta. En 2024 unos geólogos, tras hacer 83 sondeos, propusieron esta laguna: resguardada por dunas, abierta al mar y justo debajo de la ciudad.',
      'Estrabão, que escreveu no tempo de Augusto, chama a Pompeia o porto de Nola, Nucéria e Acerra: as mercadorias subiam e desciam o Sarno. De navio saíam vinho, azeite e o molho de peixe da cidade; chegavam cereais e cerâmica fina. Onde ficava o porto ainda é uma questão em aberto. Em 2024, geólogos que fizeram 83 sondagens propuseram esta laguna: abrigada por dunas, aberta ao mar e logo abaixo da cidade.',
      'Strabon, qui écrivait au temps d’Auguste, appelle Pompéi le port de Nola, de Nucérie et d’Acerrae : les marchandises montaient et descendaient le Sarno. Le vin, l’huile et la sauce de poisson de la ville partaient par bateau ; le grain et la vaisselle fine arrivaient. L’emplacement du port reste une question ouverte. En 2024, après 83 forages, des géologues ont proposé cette lagune : abritée par des dunes, ouverte sur la mer et juste au pied de la ville.',
      'Strabon, der zur Zeit des Augustus schrieb, nennt Pompeji den Hafen von Nola, Nuceria und Acerrae: Auf dem Sarno wurden Waren hinauf- und hinabgebracht. Wein, Öl und die Fischsauce der Stadt gingen per Schiff hinaus, Getreide und feines Geschirr kamen herein. Wo der Hafen lag, ist bis heute offen. 2024 schlugen Geologen nach 83 Bohrungen diese Lagune vor: von Dünen geschützt, zum Meer hin offen und gleich unterhalb der Stadt.'),
    today: T(
      'Streets, fields and the railway, on some 5 metres of ash and later soil. The shore is now almost 2 km further west.',
      'Calles, campos y el ferrocarril, sobre unos 5 metros de ceniza y suelo posterior. La costa está hoy casi 2 km más al oeste.',
      'Ruas, campos e a ferrovia, sobre uns 5 metros de cinza e solo posterior. A costa fica hoje quase 2 km mais a oeste.',
      'Des rues, des champs et la voie ferrée, sur environ 5 mètres de cendres et de terre plus récente. Le rivage est aujourd’hui presque 2 km plus à l’ouest.',
      'Straßen, Felder und die Eisenbahn, auf etwa 5 Metern Asche und jüngerem Boden. Die Küste liegt heute fast 2 km weiter westlich.'),
  },
  ...ships.map(([x, y, a, L], i) => ({
    id: `ship${i}`, kind: 'harbour', name: T('Merchant ship', 'Barco mercante', 'Navio mercante', 'Navire marchand', 'Handelsschiff'), note: INVENTED, at: [Math.round(x), Math.round(y)], poly: [boxOf(x, y, L * 1.16, L * 0.4, a)],
    text: T(
      'A round-bellied cargo ship with one big square sail and two steering oars, as reliefs and wrecks show them; a goose’s head often finished the stern. One this size carried some 1,000 amphorae. Few ships sailed the open sea between November and March, so in October the last ones hurried home.',
      'Un carguero de panza redonda, con una gran vela cuadrada y dos remos de timón, como lo muestran relieves y pecios; a menudo la popa terminaba en una cabeza de ganso. Uno de este tamaño llevaba unas 1000 ánforas. Pocos barcos salían a mar abierto entre noviembre y marzo, así que en octubre los últimos volvían a toda prisa.',
      'Um cargueiro bojudo, com uma grande vela quadrada e dois remos de leme, como mostram relevos e naufrágios; a popa muitas vezes terminava numa cabeça de ganso. Um deste tamanho levava umas 1000 ânforas. Poucos navios se faziam ao mar aberto entre novembro e março, por isso em outubro os últimos voltavam depressa.',
      'Un cargo au ventre rond, avec une grande voile carrée et deux rames de gouvernail, comme le montrent les reliefs et les épaves ; la poupe se terminait souvent par une tête d’oie. Un navire de cette taille portait environ 1 000 amphores. Peu de bateaux prenaient le large entre novembre et mars : en octobre, les derniers se hâtaient de rentrer.',
      'Ein bauchiger Frachter mit einem großen Rahsegel und zwei Steuerrudern, wie Reliefs und Wracks sie zeigen; am Heck saß oft ein Gänsekopf. Eines dieser Größe trug rund 1000 Amphoren. Zwischen November und März fuhren nur wenige Schiffe aufs offene Meer, also eilten im Oktober die letzten nach Hause.'),
    today: T(
      'No ship of Pompeii has been found. At Herculaneum a boat 9 metres long lay upturned on the beach.',
      'No se ha encontrado ningún barco de Pompeya. En Herculano apareció en la playa, volcada, una barca de 9 metros.',
      'Nenhum navio de Pompeia foi encontrado. Em Herculano, um barco de 9 metros estava virado na praia.',
      'Aucun navire de Pompéi n’a été retrouvé. À Herculanum, une barque de 9 mètres gisait retournée sur la plage.',
      'Kein Schiff aus Pompeji wurde gefunden. In Herculaneum lag ein 9 Meter langes Boot kieloben am Strand.'),
  })),
  {
    id: 'moregine', kind: 'villa', name: T('The dining rooms at Moregine', 'Los comedores de Moregine', 'As salas de jantar de Moregine', 'Les salles à manger de Moregine', 'Die Speisesäle von Moregine'), at: [386, -776], poly: [boxOf(386, -776, 47, 37, 0.33)],
    note: T(
      'The court and some of the dining rooms were dug; the rest of the plan and the roofs are reconstructed.',
      'Se excavaron el patio y algunos comedores; el resto de la planta y los tejados están reconstruidos.',
      'O pátio e algumas salas de jantar foram escavados; o resto da planta e os telhados são reconstruídos.',
      'La cour et certaines des salles ont été fouillées ; le reste du plan et les toits sont reconstitués.',
      'Der Hof und einige der Säle wurden ausgegraben; der übrige Grundriss und die Dächer sind rekonstruiert.'),
    text: T(
      'Beside the river, some 600 metres south of the town: at least seven dining rooms round a garden court, being redecorated in red with Apollo and the Muses. In a basket lay the accounts of the Sulpicii, bankers of Puteoli, on wax tablets. It may have been an inn for traders, or a guild’s house. In a building near by died a woman whose gold bracelet reads “the master to his slave”.',
      'Junto al río, a unos 600 metros al sur de la ciudad: al menos siete comedores en torno a un patio ajardinado, que se estaban redecorando en rojo con Apolo y las Musas. En una cesta estaban las cuentas de los Sulpicios, banqueros de Puteoli, en tablillas de cera. Quizá fue una posada de comerciantes o la sede de un gremio. En un edificio cercano murió una mujer cuyo brazalete de oro dice «el amo a su esclava».',
      'Junto ao rio, a uns 600 metros ao sul da cidade: pelo menos sete salas de jantar em volta de um pátio ajardinado, que estavam a ser redecoradas em vermelho com Apolo e as Musas. Num cesto estavam as contas dos Sulpícios, banqueiros de Putéolos, em tabuinhas de cera. Talvez fosse uma hospedaria de comerciantes ou a sede de uma corporação. Num edifício próximo morreu uma mulher cujo bracelete de ouro diz “o senhor à sua escrava”.',
      'Au bord du fleuve, à quelque 600 mètres au sud de la ville : au moins sept salles à manger autour d’une cour-jardin, que l’on redécorait en rouge avec Apollon et les Muses. Dans un panier se trouvaient les comptes des Sulpicii, banquiers de Pouzzoles, sur des tablettes de cire. C’était peut-être une auberge de marchands ou le siège d’une corporation. Dans un bâtiment voisin est morte une femme dont le bracelet d’or porte « le maître à son esclave ».',
      'Am Fluss, etwa 600 Meter südlich der Stadt: mindestens sieben Speisesäle um einen Gartenhof, die man gerade in Rot mit Apollon und den Musen neu ausmalte. In einem Korb lagen die Abrechnungen der Sulpicier, Bankiers aus Puteoli, auf Wachstafeln. Vielleicht war es ein Gasthof für Händler oder das Haus eines Vereins. In einem Bau nebenan starb eine Frau, auf deren Goldarmreif steht: „der Herr seiner Sklavin“.'),
    today: T(
      'Found in 1959 while a motorway was built, and dug again in 1999 and 2000. Most of it lies under the road, in ground full of water.',
      'Se encontró en 1959 al construir una autopista y se volvió a excavar en 1999 y 2000. La mayor parte está bajo la carretera, en un suelo lleno de agua.',
      'Encontrado em 1959 durante a construção de uma autoestrada e escavado de novo em 1999 e 2000. A maior parte está sob a estrada, em solo cheio de água.',
      'Découvert en 1959 lors de la construction d’une autoroute, et fouillé de nouveau en 1999 et 2000. L’essentiel se trouve sous la route, dans un sol gorgé d’eau.',
      '1959 beim Bau einer Autobahn entdeckt und 1999 und 2000 erneut ausgegraben. Das meiste liegt unter der Straße, in wassergetränktem Boden.'),
  },
  {
    id: 'neptune', kind: 'temple', name: NEPTUNE, note: PLACED, at: [-869, -741], poly: [boxOf(-869, -741, 34, 24, Math.atan2(-0.35, -1))],
    text: T(
      'A sanctuary by the beach, on the way in to the lagoon, where sailors could thank the god of the sea. A marble plaque to Neptune was found near by in 1877, and pits full of offerings a century later. Nobody knows what the building looked like.',
      'Un santuario junto a la playa, a la entrada de la laguna, donde los marineros podían dar gracias al dios del mar. Cerca se halló en 1877 una placa de mármol dedicada a Neptuno y, un siglo después, fosas llenas de ofrendas. Nadie sabe cómo era el edificio.',
      'Um santuário junto à praia, à entrada da laguna, onde os marinheiros podiam agradecer ao deus do mar. Ali perto foi encontrada em 1877 uma placa de mármore dedicada a Netuno e, um século depois, fossas cheias de oferendas. Ninguém sabe como era o edifício.',
      'Un sanctuaire près de la plage, à l’entrée de la lagune, où les marins pouvaient remercier le dieu de la mer. On a trouvé tout près, en 1877, une plaque de marbre dédiée à Neptune et, un siècle plus tard, des fosses pleines d’offrandes. Nul ne sait à quoi ressemblait le bâtiment.',
      'Ein Heiligtum am Strand, an der Einfahrt zur Lagune, wo Seeleute dem Meeresgott danken konnten. 1877 fand man in der Nähe eine Marmortafel für Neptun und hundert Jahre später Gruben voller Weihgaben. Wie der Bau aussah, weiß niemand.'),
    today: T('Nothing to see: the place lies under the modern town, at Bottaro.', 'No hay nada que ver: el lugar está bajo la ciudad moderna, en Bottaro.', 'Nada para ver: o lugar fica sob a cidade moderna, em Bottaro.', 'Rien à voir : l’endroit se trouve sous la ville moderne, à Bottaro.', 'Nichts zu sehen: Die Stelle liegt unter der heutigen Stadt, in Bottaro.'),
  },
  {
    id: 'pagus', kind: 'villa', name: HAMLET, note: PLACED, at: [-449, -1227], poly: [[[-535, -1105], [-478, -1095], [-352, -1335], [-400, -1360], [-535, -1105]]],
    text: T(
      'Archaeologists call it the Pagus Maritimus, the seaside district: a settlement on the dunes south of the way in to the lagoon. It is shown as a fishing village, with boats drawn up on the sand and nets hung to dry. The bay’s small fish went into garum, the salty sauce Pompeii was known for.',
      'Los arqueólogos lo llaman Pagus Maritimus, el barrio marítimo: un poblado en las dunas, al sur de la entrada a la laguna. Se muestra como una aldea de pescadores, con barcas varadas en la arena y redes puestas a secar. Con los peces pequeños de la bahía se hacía el garum, la salsa salada que daba fama a Pompeya.',
      'Os arqueólogos chamam-lhe Pagus Maritimus, o bairro marítimo: um povoado nas dunas, ao sul da entrada da laguna. É mostrado como uma aldeia de pescadores, com barcos puxados para a areia e redes a secar. Com os peixes pequenos da baía fazia-se o garum, o molho salgado que dava fama a Pompeia.',
      'Les archéologues l’appellent Pagus Maritimus, le quartier maritime : un hameau sur les dunes, au sud de l’entrée de la lagune. Il est représenté comme un village de pêcheurs, avec des barques tirées sur le sable et des filets mis à sécher. Les petits poissons de la baie donnaient le garum, la sauce salée qui faisait la renommée de Pompéi.',
      'Archäologen nennen ihn Pagus Maritimus, den Bezirk am Meer: eine Siedlung auf den Dünen südlich der Einfahrt zur Lagune. Er ist als Fischerdorf gezeigt, mit Booten auf dem Sand und Netzen zum Trocknen. Aus den kleinen Fischen der Bucht wurde Garum, die salzige Sauce, für die Pompeji bekannt war.'),
    today: T('Under modern streets and fields.', 'Bajo calles y campos modernos.', 'Sob ruas e campos modernos.', 'Sous des rues et des champs modernes.', 'Unter heutigen Straßen und Feldern.'),
  },
  {
    id: 'sarno', kind: 'harbour', name: SARNO, note: TRACED, at: [180, -960], poly: [band(AREAS.sarno, 18)],
    text: T(
      'It wound across the plain in one deep channel and met the sea south of the town. Strabo says it carried goods both ways, to and from the towns inland. Its bends here follow the oldest exact maps, of 1860: geologists think it had hardly moved.',
      'Cruzaba la llanura haciendo curvas, en un solo cauce profundo, y salía al mar al sur de la ciudad. Estrabón dice que llevaba mercancías en ambos sentidos, desde y hacia las ciudades del interior. Sus curvas siguen aquí los mapas exactos más antiguos, de 1860: los geólogos creen que apenas se había movido.',
      'Serpenteava pela planície num só canal profundo e chegava ao mar ao sul da cidade. Estrabão diz que levava mercadorias nos dois sentidos, de e para as cidades do interior. As suas curvas seguem aqui os mapas exatos mais antigos, de 1860: os geólogos acham que ele mal se tinha movido.',
      'Il serpentait à travers la plaine dans un seul lit profond et rejoignait la mer au sud de la ville. Strabon dit qu’il portait les marchandises dans les deux sens, vers les villes de l’intérieur et depuis elles. Ses méandres suivent ici les plus anciennes cartes exactes, de 1860 : les géologues pensent qu’il avait à peine bougé.',
      'Er wand sich in einem einzigen tiefen Bett durch die Ebene und mündete südlich der Stadt ins Meer. Strabon schreibt, er habe Waren in beide Richtungen getragen, zu den Städten im Landesinneren und zurück. Seine Biegungen folgen hier den ältesten genauen Karten von 1860: Geologen meinen, er habe sich kaum verlagert.'),
    today: T(
      'It was dug straight in the 19th century and runs further south, long one of the most polluted rivers in Europe.',
      'En el siglo XIX se enderezó su cauce y hoy corre más al sur; durante mucho tiempo ha sido uno de los ríos más contaminados de Europa.',
      'O seu leito foi retificado no século XIX e hoje corre mais ao sul; há muito é um dos rios mais poluídos da Europa.',
      'Son lit a été redressé au XIXe siècle et passe plus au sud ; c’est depuis longtemps l’un des cours d’eau les plus pollués d’Europe.',
      'Im 19. Jahrhundert wurde er begradigt und fließt nun weiter südlich; seit Langem ist er einer der schmutzigsten Flüsse Europas.'),
  },
  {
    id: 'shore', kind: 'harbour', name: T('The shore in AD 79', 'La costa en el 79 d. C.', 'A costa em 79 d.C.', 'Le rivage en 79 apr. J.-C.', 'Die Küste im Jahr 79 n. Chr.'), note: TRACED, at: [-1000, -400], poly: [band(AREAS.shore, 60)],
    text: T(
      'A beach of dark volcanic sand, with dunes behind it: only some 600 metres from the Marina Gate, down a straight road. Pumice and ash from the eruption, and mud the rivers brought down after it, pushed the sea away.',
      'Una playa de arena volcánica oscura, con dunas detrás: a solo unos 600 metros de la Puerta Marina, bajando por un camino recto. La piedra pómez y la ceniza de la erupción, y el lodo que trajeron después los ríos, alejaron el mar.',
      'Uma praia de areia vulcânica escura, com dunas atrás: a apenas uns 600 metros da Porta Marina, por uma estrada reta. A pedra-pomes e a cinza da erupção, e a lama trazida depois pelos rios, afastaram o mar.',
      'Une plage de sable volcanique sombre, bordée de dunes : à quelque 600 mètres seulement de la porte Marine, au bout d’une route droite. Les ponces et les cendres de l’éruption, puis la boue apportée par les cours d’eau, ont repoussé la mer.',
      'Ein Strand aus dunklem Vulkansand mit Dünen dahinter: nur etwa 600 Meter vom Marinetor entfernt, am Ende einer geraden Straße. Bims und Asche des Ausbruchs und der Schlamm, den die Flüsse danach brachten, schoben das Meer zurück.'),
    today: T('The sea is almost 2 km further west; streets and factories cover the old beach.', 'El mar está casi 2 km más al oeste; calles y fábricas cubren la antigua playa.', 'O mar está quase 2 km mais a oeste; ruas e fábricas cobrem a antiga praia.', 'La mer est presque 2 km plus à l’ouest ; des rues et des usines recouvrent l’ancienne plage.', 'Das Meer liegt fast 2 km weiter westlich; Straßen und Fabriken bedecken den alten Strand.'),
  },
  ...AREAS.marshes.map((m, i) => ({ id: `marsh${i}`, ...marsh, at: ringOf(m)[0], poly: [ringOf(m)] })),
  { id: 'villaA', ...villa, at: [283, -494], poly: [boxOf(283, -494, 34, 32, 0.05)] },
  { id: 'villaB', ...villa, at: [-496, -447], poly: [boxOf(-496, -447, 34, 28, 0.1)] },
];

/** Names on the map: at a plan point, `h` over the crossroads' street, seen from `far` metres. */
export const LABELS = (ground) => [
  { text: HARBOUR, at: [-40, -500], up: 24, far: 2600 }, { text: SARNO, at: [120, -1090], up: 12, far: 2600 }, { text: NEPTUNE, at: [-869, -741], up: 16, far: 1500 },
  { text: HAMLET, at: [-449, -1227], up: 12, far: 1500 }, { text: T('Moregine', 'Moregine', 'Moregine', 'Moregine', 'Moregine'), at: [386, -776], up: 14, far: 1500 },
].map(({ up, ...l }) => ({ ...l, h: Math.round((Math.max(ground(...l.at), -14) + up) * 10) / 10 }));

/** The places in the Go to list: how far off the camera stops, and where a walker stands and looks. */
export const SPOTS = () => [
  { id: 'port', name: HARBOUR, at: [-30, -500], dist: 330, stand: { at: [-118, -480], look: [40, -500] } },
  { id: 'neptune', name: T('The shore and the Temple of Neptune', 'La costa y el Templo de Neptuno', 'A costa e o Templo de Netuno', 'Le rivage et le temple de Neptune', 'Die Küste und der Neptuntempel'), at: [-880, -740], dist: 260, stand: { at: [-905, -712], look: [-869, -741] } },
  { id: 'moregine', name: T('The river and Moregine', 'El río y Moregine', 'O rio e Moregine', 'Le fleuve et Moregine', 'Der Fluss und Moregine'), at: [386, -800], dist: 240, stand: { at: [394, -799], look: [386, -776] } },
  // (On the way left across a vineyard to turn the plough on, looking up between two rows at the mountain: src/city3d/fields.ts.)
  { id: 'vineyards', name: T('The vineyards under Vesuvius', 'Los viñedos al pie del Vesubio', 'Os vinhedos ao pé do Vesúvio', 'Les vignobles au pied du Vésuve', 'Die Weinberge am Vesuv'), at: [350, 700], dist: 260, stand: { at: [372, 667], look: [303.6, 855] } },
];
