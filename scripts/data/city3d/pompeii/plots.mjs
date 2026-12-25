// The ground that was farmed inside Pompeii's walls (Phase 4, step 2), and what the 3D town says about it and about the fields
// outside, in the app's five languages. build-city.mjs clears the plots and builds their walls, couches and sheds; land.mjs
// plants them. Where they lie: OpenStreetMap's vineyards and gardens inside the ruins (© OpenStreetMap contributors, ODbL).
// What grew in them: J. Venner, "Rise and vine", Journal of Roman Archaeology 38 (2), 2025, 344-384 (CC BY 4.0,
// https://doi.org/10.1017/S1047759425100573); W. Jashemski, "Produce Gardens", in Gardens of the Roman Empire, 2017, 121-151.
// The fields: Columella (2.8: wheat is sown about the setting of the Pleiades, 24 October; 5.3: vines in rows), Pliny, Natural
// History (14.10: vines on poplars in Campania; 19.140: the cabbage of Pompeii).
import { hash } from '../geom.mjs';

const T = (en, es, pt, fr, de) => ({ en, es, pt, fr, de });

const DUG = T(
  'What grew here is known from the holes its roots left in the ash, which the excavators filled with plaster and counted. Where each plant stands is drawn by rule.',
  'Lo que crecía aquí se conoce por los huecos que dejaron las raíces en la ceniza, que los excavadores rellenaron de yeso y contaron. El lugar de cada planta está puesto según una regla.',
  'O que crescia aqui é conhecido pelos ocos que as raízes deixaram na cinza, que os escavadores encheram de gesso e contaram. O lugar de cada planta segue uma regra.',
  'On sait ce qui poussait ici par les creux que les racines ont laissés dans la cendre : les fouilleurs les ont remplis de plâtre et comptés. La place de chaque plante suit une règle.',
  'Was hier wuchs, ist aus den Hohlräumen der Wurzeln in der Asche bekannt, die die Ausgräber mit Gips füllten und zählten. Wo jede Pflanze steht, folgt einer Regel.');
const GUESSED = T(
  'Imagined: what grew on this plot is not known. Almost a tenth of the town was planted with food, by the count of the archaeologist Wilhelmina Jashemski.',
  'Imaginado: no se sabe qué crecía en esta parcela. Casi una décima parte de la ciudad estaba plantada de alimentos, según el cálculo de la arqueóloga Wilhelmina Jashemski.',
  'Imaginado: não se sabe o que crescia neste terreno. Quase um décimo da cidade estava plantado com alimentos, segundo a conta da arqueóloga Wilhelmina Jashemski.',
  'Imaginé : on ignore ce qui poussait sur cette parcelle. Près d’un dixième de la ville était planté de cultures vivrières, selon le calcul de l’archéologue Wilhelmina Jashemski.',
  'Erdacht: Was auf diesem Grundstück wuchs, ist nicht bekannt. Fast ein Zehntel der Stadt war mit Essbarem bepflanzt, wie die Archäologin Wilhelmina Jashemski errechnete.');
/** Under the cards of the open fields (src/city3d/viewer.ts). */
export const FIELD_NOTE = T(
  'Imagined: nobody knows what stood in this field. That vines, olives, fruit, grain and vegetables grew round the town is certain.',
  'Imaginado: nadie sabe qué había en este campo. Que alrededor de la ciudad crecían vides, olivos, frutales, cereal y hortalizas es seguro.',
  'Imaginado: ninguém sabe o que havia neste campo. Que em volta da cidade cresciam videiras, oliveiras, fruteiras, cereais e hortaliças é certo.',
  'Imaginé : personne ne sait ce qui poussait dans ce champ. Que la vigne, l’olivier, les fruits, le blé et les légumes poussaient autour de la ville est certain.',
  'Erdacht: Niemand weiß, was auf diesem Feld stand. Dass rund um die Stadt Wein, Oliven, Obst, Getreide und Gemüse wuchsen, ist sicher.');

const REPLANTED = T(
  'Vines grow here again. Since the 1990s the park has replanted plots like this one, and wine is made from them.',
  'Aquí vuelven a crecer vides. Desde los años noventa el parque ha replantado parcelas como esta, y de ellas se hace vino.',
  'Aqui voltam a crescer videiras. Desde os anos 1990 o parque replantou terrenos como este, e deles se faz vinho.',
  'La vigne y pousse de nouveau. Depuis les années 1990, le parc a replanté des parcelles comme celle-ci, et on en tire du vin.',
  'Hier wachsen wieder Reben. Seit den 1990er-Jahren hat der Park Grundstücke wie dieses neu bepflanzt, und aus den Trauben wird Wein gemacht.');

/** The plots. Where: `vines` (points in OpenStreetMap's vineyards, `grow` metres wider), `open` (points in its gardens, there
 * already; `clear`: with the houses imagined on them, of which more than that share lies there, gone), `ring` or `round` (so many metres round a landmark). `take`: the share of an imagined house that has to lie on
 * it for the house to go. `crop`: what land.mjs plants; `gap` and `step`: between the rows and along them (m). `wall`: whether
 * it is walled round, `gates`: near which points one goes in; `paths`, `couches` (a place to dine: the middle, the way it opens,
 * whether it is there today), `shed` (a wine press's house: its middle, its long side's direction, the way its door faces),
 * `jars`. Metres east and north; angles in degrees, anticlockwise from east. */
const A = 31, P = [470.4, 281.5]; // the vineyard by the amphitheatre: along Via dell'Abbondanza, its corner on Vicolo dell'Anfiteatro
const at = (s, t) => { const c = Math.cos((A * Math.PI) / 180), k = Math.sin((A * Math.PI) / 180); return [Math.round((P[0] + s * c + t * k) * 100) / 100, Math.round((P[1] + s * k - t * c) * 100) / 100]; };
export const PLOTS = [
  {
    id: 'II.5', crop: 'vines', gap: 1.18, step: 1.18, ang: A - 90, ring: [at(-6, 3), at(68, 3), at(68, 84), at(-6, 84)], take: 0.3, wall: true, gates: [at(34, 0), at(34, 84), at(0, 44)], trees: 0.03,
    // Two paths cross under arbours: one on the line of the amphitheatre's entrance, one to the press.
    paths: [{ line: [at(34, -4), at(34, 84)], half: 1.1, arbour: true }, { line: [at(-4, 44), at(60, 44)], half: 1.1, arbour: true }],
    couches: [{ at: at(24.5, 73), face: A, now: true }, { at: at(50, 49.5), face: A + 90, now: true }], shed: { at: at(60.5, 36), long: A - 90, face: A + 180, L: 11, W: 6.4 }, jars: [at(55.6, 40.2), at(55.6, 38.7), at(55.6, 37.2)],
    label: 520, spot: { dist: 90, stand: { at: at(34, 80), look: at(34, 40) } },
    name: T('The vineyard by the amphitheatre', 'El viñedo junto al anfiteatro', 'O vinhedo junto ao anfiteatro', 'Le vignoble près de l’amphithéâtre', 'Der Weinberg beim Amphitheater'),
    text: T(
      'Long taken for the cattle market. Between 1966 and 1970 Wilhelmina Jashemski found 2,014 vine roots here, each with its stake, four Roman feet (1.2 m) apart. Two paths cross in the middle under arbours, some 58 trees stood among the vines, and the wine was pressed on the spot. Two outdoor dining places probably served people going to the games.',
      'Se creyó mucho tiempo que era el mercado de ganado. Entre 1966 y 1970 Wilhelmina Jashemski encontró aquí 2014 raíces de vid, cada una con su estaca, a cuatro pies romanos (1,2 m) unas de otras. Dos caminos se cruzan en medio bajo emparrados, unos 58 árboles crecían entre las vides y el vino se prensaba allí mismo. Dos comedores al aire libre servían probablemente a quienes iban a los juegos.',
      'Por muito tempo se pensou que fosse o mercado de gado. Entre 1966 e 1970 Wilhelmina Jashemski encontrou aqui 2.014 raízes de videira, cada uma com sua estaca, a quatro pés romanos (1,2 m) umas das outras. Dois caminhos se cruzam no meio sob parreiras, umas 58 árvores cresciam entre as videiras e o vinho era prensado ali mesmo. Dois lugares de refeição ao ar livre serviam provavelmente quem ia aos jogos.',
      'On l’a longtemps pris pour le marché aux bestiaux. Entre 1966 et 1970, Wilhelmina Jashemski y a trouvé 2 014 racines de vigne, chacune avec son échalas, à quatre pieds romains (1,2 m) les unes des autres. Deux allées se croisent au milieu sous des tonnelles, quelque 58 arbres poussaient parmi les vignes, et le vin était pressé sur place. Deux salles à manger de plein air servaient sans doute aux gens venus pour les jeux.',
      'Lange hielt man ihn für den Viehmarkt. Zwischen 1966 und 1970 fand Wilhelmina Jashemski hier 2014 Rebwurzeln, jede mit ihrem Pfahl, vier römische Fuß (1,2 m) voneinander entfernt. In der Mitte kreuzen sich zwei Wege unter Lauben, etwa 58 Bäume standen zwischen den Reben, und der Wein wurde an Ort und Stelle gepresst. Zwei Speiseplätze im Freien dienten wohl den Besuchern der Spiele.'),
    today: REPLANTED,
    note: T(
      'The vines, their spacing, the two paths and the couches are from the excavation; where exactly the press and the couches stood is drawn roughly.',
      'Las vides, su separación, los dos caminos y los lechos vienen de la excavación; el lugar exacto de la prensa y de los lechos es aproximado.',
      'As videiras, o espaçamento, os dois caminhos e os leitos vêm da escavação; o lugar exato da prensa e dos leitos é aproximado.',
      'Les vignes, leur espacement, les deux allées et les lits viennent de la fouille ; l’emplacement exact du pressoir et des lits est approximatif.',
      'Die Reben, ihr Abstand, die beiden Wege und die Speisebänke stammen aus der Grabung; wo genau Presse und Bänke standen, ist nur ungefähr gezeichnet.'),
  },
  {
    id: 'I.15', crop: 'mixed', gap: 2.4, step: 1.5, vines: [[333, 40]], grow: 2, wall: true, gates: [[322, 6], [362, 33]], beds: [[326, 47], [341, 14]], jars: [[320.5, 41], [321.4, 39.6]],
    name: T('The garden of the Ship Europa', 'El huerto de la Nave Europa', 'A horta da Nave Europa', 'Le jardin du Navire Europa', 'Der Garten des Schiffs Europa'),
    text: T(
      'Behind the house named after a ship drawn on its wall, 1,850 m² on two terraces grew things to sell: some 240 trees, vines with beans between them, two plots of vegetables, and seedlings in pots. The fire left grapes, hazelnuts, almonds, broad beans and a piece of a date.',
      'Detrás de la casa que debe su nombre a un barco dibujado en la pared, 1850 m² en dos terrazas producían para vender: unos 240 árboles, vides con habas entre ellas, dos parcelas de hortalizas y plantones en macetas. El fuego dejó uvas, avellanas, almendras, habas y un trozo de dátil.',
      'Atrás da casa que deve o nome a um navio desenhado na parede, 1.850 m² em dois terraços produziam para vender: umas 240 árvores, videiras com favas no meio, dois canteiros de hortaliças e mudas em vasos. O fogo deixou uvas, avelãs, amêndoas, favas e um pedaço de tâmara.',
      'Derrière la maison qui doit son nom à un navire dessiné sur le mur, 1 850 m² sur deux terrasses produisaient pour la vente : quelque 240 arbres, des vignes avec des fèves entre elles, deux carrés de légumes et de jeunes plants en pots. Le feu a laissé du raisin, des noisettes, des amandes, des fèves et un morceau de datte.',
      'Hinter dem Haus, das nach einem an die Wand gezeichneten Schiff heißt, wuchs auf zwei Terrassen von zusammen 1.850 m² Ware zum Verkauf: rund 240 Bäume, Reben mit Bohnen dazwischen, zwei Gemüsebeete und Setzlinge in Töpfen. Das Feuer hinterließ Trauben, Haselnüsse, Mandeln, dicke Bohnen und ein Stück Dattel.'),
    today: REPLANTED, note: DUG,
  },
  {
    id: 'I.22', crop: 'orchard', gap: 3, step: 2.8, vines: [[347, -60]], grow: 2.5, wall: true, gates: [[369, -62]], couches: [{ at: [336, -57], face: -60, now: true, shade: true }],
    name: T('The large orchard', 'El gran huerto de frutales', 'O grande pomar', 'Le grand verger', 'Der große Obstgarten'),
    text: T(
      'Laid out as an orchard to sell from. In the half that was dug, about 150 trees stood in rows two to three metres apart, nine in ten of them small. Water ran in from a cistern. Three bigger trees, one an olive more than 30 years old, shaded a place to dine.',
      'Trazado como huerto para vender la fruta. En la mitad excavada, unos 150 árboles crecían en hileras a dos o tres metros, nueve de cada diez pequeños. El agua llegaba de una cisterna. Tres árboles mayores, uno de ellos un olivo de más de 30 años, daban sombra a un comedor.',
      'Traçado como pomar para vender a fruta. Na metade escavada, umas 150 árvores cresciam em filas a dois ou três metros, nove em cada dez pequenas. A água vinha de uma cisterna. Três árvores maiores, uma delas uma oliveira de mais de 30 anos, davam sombra a um lugar de refeição.',
      'Un verger tracé pour vendre ses fruits. Dans la moitié fouillée, environ 150 arbres poussaient en rangs à deux ou trois mètres, neuf sur dix petits. L’eau venait d’une citerne. Trois arbres plus grands, dont un olivier de plus de 30 ans, ombrageaient une salle à manger de plein air.',
      'Als Obstgarten für den Verkauf angelegt. In der ausgegrabenen Hälfte standen rund 150 Bäume in Reihen, zwei bis drei Meter auseinander, neun von zehn davon klein. Wasser kam aus einer Zisterne. Drei größere Bäume, darunter ein über 30 Jahre alter Ölbaum, beschatteten einen Speiseplatz.'),
    today: REPLANTED, note: DUG,
  },
  {
    id: 'I.21.6', crop: 'vines', gap: 1.5, step: 1.3, vines: [[389, -50]], grow: 2, wall: true, gates: [[362, -34]], couches: [{ at: [380.5, -27.5], face: -60, now: true, pergola: true }], beds: [[383, -66]],
    spot: { dist: 80, stand: { at: [371, -36], look: [392, -52] } },
    name: T('The Garden of the Fugitives', 'El Huerto de los Fugitivos', 'O Jardim dos Fugitivos', 'Le Jardin des Fugitifs', 'Der Garten der Flüchtenden'),
    text: T(
      'Houses had stood on this block. By AD 79 most of it was vines and vegetables, with couches for dining outdoors under an arbour. Thirteen people, grown-ups and children, died here on their way out of the town. They were found in 1961.',
      'En esta manzana había habido casas. En el 79 d. C. la mayor parte eran vides y hortalizas, con lechos para comer al aire libre bajo un emparrado. Trece personas, adultos y niños, murieron aquí cuando intentaban salir de la ciudad. Las encontraron en 1961.',
      'Neste quarteirão tinha havido casas. Em 79 d.C. a maior parte eram videiras e hortaliças, com leitos para comer ao ar livre sob uma latada. Treze pessoas, adultos e crianças, morreram aqui a caminho de sair da cidade. Foram encontradas em 1961.',
      'Des maisons s’étaient élevées sur cet îlot. En 79 apr. J.-C., il était surtout planté de vignes et de légumes, avec des lits pour dîner dehors sous une tonnelle. Treize personnes, adultes et enfants, sont mortes ici en quittant la ville. On les a retrouvées en 1961.',
      'In diesem Block hatten Häuser gestanden. Im Jahr 79 n. Chr. wuchsen hier vor allem Reben und Gemüse, mit Bänken zum Speisen im Freien unter einer Laube. Dreizehn Menschen, Erwachsene und Kinder, starben hier auf dem Weg aus der Stadt. Man fand sie 1961.'),
    today: T(
      'Vines grow here again. Plaster casts of the thirteen are kept at the back of the garden.',
      'Aquí vuelven a crecer vides. Al fondo del huerto se conservan los vaciados de yeso de los trece.',
      'Aqui voltam a crescer videiras. No fundo do jardim ficam os moldes de gesso dos treze.',
      'La vigne y pousse de nouveau. Les moulages en plâtre des treize sont conservés au fond du jardin.',
      'Hier wachsen wieder Reben. Die Gipsabgüsse der Dreizehn werden hinten im Garten aufbewahrt.'),
    note: DUG,
  },
  {
    id: 'I.20', crop: 'vines', gap: 1.8, step: 1.6, vines: [[416, -33]], grow: 2.5, wall: true, gates: [[437, -24], [396, -28]], couches: [{ at: [418.4, -21.4], face: -60, now: true, pergola: true }], jars: [[405, -30], [406.4, -29.2], [407.8, -28.4], [409.2, -27.6], [410.6, -26.8]], trees: 0.1,
    name: T('The gladiators’ inn: its vines', 'Las vides de la posada de los gladiadores', 'As videiras da estalagem dos gladiadores', 'Les vignes de l’auberge des gladiateurs', 'Die Reben am Gasthaus der Gladiatoren'),
    text: T(
      'Near the Nuceria Gate, an inn and the shop beside it grew their own grapes. In the shop’s garden 112 vines and 16 trees were counted, planted after the earthquake of AD 62; seven big jars stood half sunk in the ground. Guests lay at table among the vines.',
      'Cerca de la Puerta de Nuceria, una posada y la tienda de al lado cultivaban sus propias uvas. En el huerto de la tienda se contaron 112 vides y 16 árboles, plantados tras el terremoto del 62 d. C.; siete grandes tinajas estaban medio enterradas. Los clientes comían recostados entre las vides.',
      'Perto da Porta de Nucéria, uma estalagem e a loja ao lado cultivavam suas próprias uvas. No quintal da loja foram contadas 112 videiras e 16 árvores, plantadas depois do terremoto de 62 d.C.; sete grandes talhas estavam meio enterradas. Os clientes comiam reclinados entre as videiras.',
      'Près de la porte de Nucérie, une auberge et la boutique voisine cultivaient leur propre raisin. Dans le jardin de la boutique, on a compté 112 vignes et 16 arbres, plantés après le séisme de 62 apr. J.-C. ; sept grandes jarres étaient à demi enterrées. Les clients dînaient allongés parmi les vignes.',
      'Nahe dem Nuceria-Tor zogen ein Gasthaus und der Laden daneben ihre eigenen Trauben. Im Garten des Ladens zählte man 112 Reben und 16 Bäume, nach dem Erdbeben von 62 n. Chr. gepflanzt; sieben große Krüge steckten halb im Boden. Die Gäste lagen zwischen den Reben zu Tisch.'),
    today: REPLANTED, note: DUG,
  },
  {
    id: 'II.8.6', crop: 'flowers', gap: 1.9, step: 2.4, open: [[429, 21]], clear: 0.5, wall: true, gates: [[417, 6]], ang: -59, couches: [{ at: [439.6, 25.4], face: -150, now: true, pergola: true }], trees: 0.02,
    spot: { dist: 60, stand: { at: [420, 8], look: [441, 22] } },
    name: T('The Garden of Hercules', 'El Jardín de Hércules', 'O Jardim de Hércules', 'Le Jardin d’Hercule', 'Der Garten des Hercules'),
    text: T(
      'Four houses were pulled down to grow flowers here for wreaths and perfume. The beds lie between water channels. Rain from the roof was kept in big jars, and more water came through a hole in the wall. Little perfume bottles were found, and the root of an olive, whose oil is what perfume was made with.',
      'Se derribaron cuatro casas para cultivar aquí flores para coronas y perfume. Los bancales están entre canales de agua. La lluvia del tejado se guardaba en grandes tinajas, y entraba más agua por un agujero del muro. Aparecieron frasquitos de perfume y la raíz de un olivo, con cuyo aceite se hacía el perfume.',
      'Quatro casas foram derrubadas para cultivar aqui flores para coroas e perfume. Os canteiros ficam entre canais de água. A chuva do telhado era guardada em grandes talhas, e mais água entrava por um buraco no muro. Foram encontrados frasquinhos de perfume e a raiz de uma oliveira, com cujo azeite se fazia o perfume.',
      'On a abattu quatre maisons pour cultiver ici des fleurs, pour les couronnes et le parfum. Les planches s’étendent entre des rigoles. L’eau du toit était gardée dans de grandes jarres, et d’autre eau entrait par un trou du mur. On a trouvé de petits flacons à parfum et la racine d’un olivier, dont l’huile servait de base au parfum.',
      'Vier Häuser wurden abgerissen, um hier Blumen für Kränze und Parfüm zu ziehen. Die Beete liegen zwischen Wasserrinnen. Regen vom Dach sammelte man in großen Krügen, weiteres Wasser kam durch ein Loch in der Mauer. Gefunden wurden kleine Parfümflaschen und die Wurzel eines Ölbaums, mit dessen Öl man Parfüm machte.'),
    today: T(
      'A garden again, restored in 1988.',
      'Vuelve a ser un jardín, restaurado en 1988.',
      'É outra vez um jardim, restaurado em 1988.',
      'C’est de nouveau un jardin, restauré en 1988.',
      'Wieder ein Garten, 1988 wiederhergestellt.'),
    note: DUG,
  },
  {
    id: 'II.4', crop: 'orchard', gap: 5, step: 5, open: [[470, 212]], clear: 0.5, wall: true, gates: [[499, 220]],
    name: T('The orchard of Julia Felix', 'El huerto de Julia Félix', 'O pomar de Júlia Félix', 'Le verger de Julia Felix', 'Der Obstgarten der Julia Felix'),
    text: T(
      'Julia Felix owned the whole block. Behind the rooms, baths and shops she let out lay some 3,300 m² of garden, planted as an orchard, with an arbour along two of its walls.',
      'Julia Félix era dueña de toda la manzana. Detrás de las habitaciones, los baños y las tiendas que alquilaba había unos 3300 m² de huerto plantado de frutales, con un emparrado a lo largo de dos de sus muros.',
      'Júlia Félix era dona de todo o quarteirão. Atrás dos quartos, banhos e lojas que alugava havia uns 3300 m² de jardim, plantado como pomar, com uma latada ao longo de dois dos muros.',
      'Julia Felix possédait tout l’îlot. Derrière les chambres, les bains et les boutiques qu’elle louait s’étendaient quelque 3 300 m² de jardin plantés en verger, avec une tonnelle le long de deux murs.',
      'Julia Felix gehörte der ganze Block. Hinter den Zimmern, Bädern und Läden, die sie vermietete, lagen rund 3.300 m² Garten, als Obstgarten bepflanzt, mit einer Laube an zwei der Mauern.'),
    today: T('Grass and a few trees.', 'Hierba y algunos árboles.', 'Relva e algumas árvores.', 'De l’herbe et quelques arbres.', 'Gras und einige Bäume.'),
    note: DUG,
  },
  {
    id: 'square', crop: 'square', round: ['amphitheatre', 36], take: 0.3,
    name: T('The square by the amphitheatre', 'La plaza del anfiteatro', 'A praça do anfiteatro', 'La place de l’amphithéâtre', 'Der Platz am Amphitheater'),
    text: T(
      'Open ground round the amphitheatre, shaded by trees. A wall painting of the brawl of AD 59, between Pompeians and visitors from Nuceria, shows it with stalls and awnings under the trees.',
      'Terreno abierto alrededor del anfiteatro, a la sombra de los árboles. Una pintura mural de la pelea del 59 d. C. entre pompeyanos y visitantes de Nucéria lo muestra con puestos y toldos bajo los árboles.',
      'Terreno aberto em volta do anfiteatro, à sombra das árvores. Uma pintura mural da briga de 59 d.C. entre pompeianos e visitantes de Nucéria o mostra com bancas e toldos sob as árvores.',
      'Un terrain ouvert autour de l’amphithéâtre, ombragé d’arbres. Une peinture murale de la rixe de 59 apr. J.-C. entre Pompéiens et visiteurs de Nucérie le montre avec des étals et des auvents sous les arbres.',
      'Offenes Gelände rund um das Amphitheater, von Bäumen beschattet. Ein Wandbild der Schlägerei von 59 n. Chr. zwischen Pompejanern und Besuchern aus Nuceria zeigt es mit Ständen und Sonnensegeln unter den Bäumen.'),
    today: T('Still open ground under trees.', 'Sigue siendo terreno abierto bajo los árboles.', 'Continua a ser terreno aberto sob as árvores.', 'Toujours un terrain ouvert sous les arbres.', 'Noch immer offenes Gelände unter Bäumen.'),
    note: T(
      'The painting shows trees and stalls; how far the open ground reached is drawn by rule.',
      'La pintura muestra árboles y puestos; hasta dónde llegaba el terreno abierto está puesto según una regla.',
      'A pintura mostra árvores e bancas; até onde ia o terreno aberto segue uma regra.',
      'La peinture montre des arbres et des étals ; l’étendue du terrain ouvert suit une règle.',
      'Das Bild zeigt Bäume und Stände; wie weit das offene Gelände reichte, folgt einer Regel.'),
  },
];

/** What grows on the ground left in the middle of a big block (its middle): by chance, and nothing in particular on some. */
export function coreCrop(mp) {
  const [x, y] = mp[0][0][0], r = hash(Math.round(x), Math.round(y), 41);
  return r < 0.34 ? 'vines' : r < 0.58 ? 'orchard' : r < 0.84 ? 'vegetables' : null;
}
export const CORE_NOTE = GUESSED;

/** The kinds' own words: the plots inside the walls that have no card of their own, and the fields outside. */
export const KINDS = {
  vines: {
    name: T('Vineyard in the town', 'Viñedo en la ciudad', 'Vinhedo na cidade', 'Vigne dans la ville', 'Weingarten in der Stadt'),
    text: T(
      'Grapes grew inside the walls too, behind houses and inns: a row of vines, each on its stake, wherever there was ground to spare.',
      'También dentro de las murallas crecían uvas, detrás de casas y posadas: una hilera de vides, cada una en su estaca, donde sobraba terreno.',
      'Também dentro das muralhas cresciam uvas, atrás de casas e estalagens: uma fila de videiras, cada uma na sua estaca, onde sobrava terreno.',
      'Le raisin poussait aussi dans les murs, derrière les maisons et les auberges : un rang de vignes, chacune sur son échalas, partout où il restait du terrain.',
      'Auch innerhalb der Mauern wuchsen Trauben, hinter Häusern und Gasthäusern: eine Reihe Reben, jede an ihrem Pfahl, wo immer Platz war.'),
    today: T('Part of the ruins, or still buried.', 'Parte de las ruinas, o todavía bajo tierra.', 'Parte das ruínas, ou ainda enterrado.', 'Dans les ruines, ou encore enfoui.', 'Teil der Ruinen oder noch verschüttet.'),
  },
  orchard: {
    name: T('Orchard in the town', 'Huerto de frutales en la ciudad', 'Pomar na cidade', 'Verger dans la ville', 'Obstgarten in der Stadt'),
    text: T(
      'Fruit for the market. Pompeians knew apples, pears, plums, figs, quinces, peaches, cherries, almonds, walnuts and chestnuts; in October pomegranates were ripe.',
      'Fruta para el mercado. Los pompeyanos conocían manzanas, peras, ciruelas, higos, membrillos, melocotones, cerezas, almendras, nueces y castañas; en octubre maduraban las granadas.',
      'Fruta para o mercado. Os pompeianos conheciam maçãs, peras, ameixas, figos, marmelos, pêssegos, cerejas, amêndoas, nozes e castanhas; em outubro amadureciam as romãs.',
      'Des fruits pour le marché. Les Pompéiens connaissaient pommes, poires, prunes, figues, coings, pêches, cerises, amandes, noix et châtaignes ; en octobre, les grenades étaient mûres.',
      'Obst für den Markt. Die Pompejaner kannten Äpfel, Birnen, Pflaumen, Feigen, Quitten, Pfirsiche, Kirschen, Mandeln, Walnüsse und Kastanien; im Oktober waren die Granatäpfel reif.'),
    today: T('Part of the ruins, or still buried.', 'Parte de las ruinas, o todavía bajo tierra.', 'Parte das ruínas, ou ainda enterrado.', 'Dans les ruines, ou encore enfoui.', 'Teil der Ruinen oder noch verschüttet.'),
  },
  vegetables: {
    name: T('Kitchen garden in the town', 'Huerta en la ciudad', 'Horta na cidade', 'Potager dans la ville', 'Gemüsegarten in der Stadt'),
    text: T(
      'Beds of vegetables, with channels between them that were paths and carried water. Several gardens like this were found in the town.',
      'Bancales de hortalizas, separados por canales que servían de camino y llevaban el agua. En la ciudad se encontraron varias huertas así.',
      'Canteiros de hortaliças, separados por canais que serviam de caminho e levavam a água. Na cidade foram encontradas várias hortas assim.',
      'Des planches de légumes, séparées par des rigoles qui servaient d’allées et amenaient l’eau. On a trouvé plusieurs potagers de ce genre dans la ville.',
      'Gemüsebeete, dazwischen Rinnen, die Weg und Wasserlauf zugleich waren. Mehrere solcher Gärten wurden in der Stadt gefunden.'),
    today: T('Part of the ruins, or still buried.', 'Parte de las ruinas, o todavía bajo tierra.', 'Parte das ruínas, ou ainda enterrado.', 'Dans les ruines, ou encore enfoui.', 'Teil der Ruinen oder noch verschüttet.'),
  },
  flowers: { name: T('Flower garden', 'Jardín de flores', 'Jardim de flores', 'Jardin de fleurs', 'Blumengarten') },
  mixed: { name: T('Market garden', 'Huerto comercial', 'Horta comercial', 'Jardin maraîcher', 'Marktgarten') },
  square: { name: T('Square', 'Plaza', 'Praça', 'Place', 'Platz') },
  // ---- outside the walls
  'field-vines': {
    name: T('Vineyard', 'Viñedo', 'Vinhedo', 'Vignoble', 'Weinberg'),
    text: T(
      'The slopes of Vesuvius were famous for their wine. The vines stand in rows, each tied to a stake, with room for a plough between them; elsewhere in Campania they climbed poplars. By mid October most of the grapes are in, and the leaves turn.',
      'Las laderas del Vesubio eran famosas por su vino. Las vides están en hileras, cada una atada a su estaca, con sitio para el arado entre ellas; en otras partes de Campania trepaban por álamos. A mediados de octubre casi toda la uva está ya recogida y las hojas amarillean.',
      'As encostas do Vesúvio eram famosas pelo vinho. As videiras estão em filas, cada uma atada à sua estaca, com espaço para o arado; noutras partes da Campânia subiam pelos choupos. Em meados de outubro quase toda a uva já foi colhida e as folhas mudam de cor.',
      'Les pentes du Vésuve étaient réputées pour leur vin. Les vignes sont en rangs, chacune liée à son échalas, avec la place d’une charrue entre elles ; ailleurs en Campanie, elles grimpaient aux peupliers. À la mi-octobre, la vendange est presque finie et les feuilles jaunissent.',
      'Die Hänge des Vesuvs waren für ihren Wein berühmt. Die Reben stehen in Reihen, jede an einen Pfahl gebunden, dazwischen Platz für einen Pflug; anderswo in Kampanien kletterten sie an Pappeln hoch. Mitte Oktober ist die Lese fast vorbei, und das Laub färbt sich.'),
  },
  'field-stubble': {
    name: T('Grain field', 'Campo de cereal', 'Campo de cereal', 'Champ de céréales', 'Getreidefeld'),
    text: T(
      'Stubble: the wheat, emmer and barley were cut in June and July. The straw stands in ricks, for fodder and bedding. Animals graze here until the plough comes.',
      'Rastrojo: el trigo, la escanda y la cebada se segaron en junio y julio. La paja está en almiares, para forraje y camas de animales. Aquí pasta el ganado hasta que llegue el arado.',
      'Restolho: o trigo, a espelta e a cevada foram ceifados em junho e julho. A palha está em medas, para forragem e cama dos animais. O gado pasta aqui até chegar o arado.',
      'Du chaume : le blé, l’amidonnier et l’orge ont été moissonnés en juin et juillet. La paille est en meules, pour le fourrage et la litière. Les bêtes y paissent jusqu’au passage de la charrue.',
      'Stoppeln: Weizen, Emmer und Gerste wurden im Juni und Juli geschnitten. Das Stroh steht in Schobern, als Futter und Streu. Bis der Pflug kommt, weidet hier Vieh.'),
  },
  'field-ploughed': {
    name: T('Ploughed field', 'Campo arado', 'Campo arado', 'Champ labouré', 'Gepflügtes Feld'),
    text: T(
      'Turned over by oxen for the winter grain. Columella, who farmed near Rome at the time, sows wheat when the Pleiades set, about 24 October, so the seed goes in within days.',
      'Labrado con bueyes para el cereal de invierno. Columela, que cultivaba cerca de Roma en esa época, siembra el trigo cuando se ponen las Pléyades, hacia el 24 de octubre: faltan pocos días para la siembra.',
      'Lavrado com bois para o cereal de inverno. Columela, que cultivava perto de Roma nessa época, semeia o trigo quando as Plêiades se põem, por volta de 24 de outubro: faltam poucos dias para a semeadura.',
      'Retourné par les bœufs pour le blé d’hiver. Columelle, qui cultivait alors près de Rome, sème le blé au coucher des Pléiades, vers le 24 octobre : on sèmera dans quelques jours.',
      'Von Ochsen für das Wintergetreide umgebrochen. Columella, der damals bei Rom Land bewirtschaftete, sät Weizen, wenn die Plejaden untergehen, um den 24. Oktober: In wenigen Tagen kommt die Saat in den Boden.'),
  },
  'field-pasture': {
    name: T('Pasture', 'Pasto', 'Pasto', 'Pâturage', 'Weide'),
    text: T(
      'Grass for sheep, goats, mules and oxen, with trees left standing for shade. The dung went on the fields and gardens.',
      'Hierba para ovejas, cabras, mulas y bueyes, con árboles para dar sombra. El estiércol iba a los campos y las huertas.',
      'Capim para ovelhas, cabras, mulas e bois, com árvores para dar sombra. O esterco ia para os campos e as hortas.',
      'De l’herbe pour les moutons, les chèvres, les mules et les bœufs, avec des arbres pour l’ombre. Le fumier allait aux champs et aux jardins.',
      'Gras für Schafe, Ziegen, Maultiere und Ochsen, mit Bäumen als Schattenspendern. Der Mist kam auf Felder und Gärten.'),
  },
  'field-olives': {
    name: T('Olive grove', 'Olivar', 'Olival', 'Oliveraie', 'Olivenhain'),
    text: T(
      'Oil lit the lamps, cooked the food, cleaned the skin and carried perfume. The olives are still on the trees: picking starts in November.',
      'El aceite alimentaba las lámparas, servía para cocinar, para limpiar la piel y como base de perfumes. Las aceitunas siguen en los árboles: la recogida empieza en noviembre.',
      'O azeite alimentava as lâmpadas, servia para cozinhar, limpar a pele e como base de perfumes. As azeitonas ainda estão nas árvores: a colheita começa em novembro.',
      'L’huile servait à s’éclairer, à cuisiner, à se nettoyer la peau et à faire des parfums. Les olives sont encore sur les arbres : la cueillette commence en novembre.',
      'Öl brannte in den Lampen, diente zum Kochen, zur Hautpflege und als Grundlage für Parfüm. Die Oliven hängen noch: Die Ernte beginnt im November.'),
  },
  'field-orchard': {
    name: T('Orchard', 'Huerto de frutales', 'Pomar', 'Verger', 'Obstgarten'),
    text: T(
      'Apples, pears, figs, pomegranates and nuts, ripe or just picked. In a villa at Oplontis, 5 km away, more than a tonne of pomegranates lay spread on mats when Vesuvius erupted.',
      'Manzanas, peras, higos, granadas y frutos secos, maduros o recién cosechados. En una villa de Oplontis, a 5 km, había más de una tonelada de granadas extendidas sobre esteras cuando el Vesubio entró en erupción.',
      'Maçãs, peras, figos, romãs e nozes, maduros ou acabados de colher. Numa vila de Oplontis, a 5 km, mais de uma tonelada de romãs estava estendida em esteiras quando o Vesúvio entrou em erupção.',
      'Pommes, poires, figues, grenades et noix, mûres ou tout juste cueillies. Dans une villa d’Oplontis, à 5 km, plus d’une tonne de grenades était étalée sur des nattes quand le Vésuve entra en éruption.',
      'Äpfel, Birnen, Feigen, Granatäpfel und Nüsse, reif oder eben gepflückt. In einer Villa in Oplontis, 5 km entfernt, lag beim Ausbruch des Vesuvs mehr als eine Tonne Granatäpfel auf Matten ausgebreitet.'),
  },
  'field-vegetables': {
    name: T('Market garden', 'Huerta', 'Horta', 'Jardin maraîcher', 'Gemüsegarten'),
    text: T(
      'Cabbages, onions and salad for the town, in beds with paths and water channels between them. Pompeii gave its name to a cabbage: Pliny calls it tall and wonderfully tender.',
      'Coles, cebollas y ensaladas para la ciudad, en bancales separados por caminos y canales. Pompeya dio nombre a una col: Plinio la describe alta y maravillosamente tierna.',
      'Couves, cebolas e saladas para a cidade, em canteiros separados por caminhos e canais. Pompeia deu nome a uma couve: Plínio a descreve como alta e maravilhosamente tenra.',
      'Des choux, des oignons et des salades pour la ville, en planches séparées par des allées et des rigoles. Pompéi a donné son nom à un chou : Pline le dit haut et merveilleusement tendre.',
      'Kohl, Zwiebeln und Salat für die Stadt, in Beeten mit Wegen und Wasserrinnen dazwischen. Eine Kohlsorte war nach Pompeji benannt: Plinius nennt sie hoch und wunderbar zart.'),
  },
};
/** What the fields outside the walls are today, under every card of one. */
export const FIELD_TODAY = T(
  'Under some 5 metres of ash and later soil. Fields, greenhouses and the houses of modern Pompei stand there now.',
  'Bajo unos 5 metros de ceniza y suelo posterior. Hoy hay allí campos, invernaderos y las casas de la Pompei moderna.',
  'Sob uns 5 metros de cinza e solo posterior. Hoje há ali campos, estufas e as casas da Pompei moderna.',
  'Sous environ 5 mètres de cendres et de terre plus récente. Des champs, des serres et les maisons de la Pompei moderne s’y trouvent aujourd’hui.',
  'Unter etwa 5 Metern Asche und jüngerem Boden. Heute liegen dort Felder, Gewächshäuser und die Häuser des modernen Pompei.');
for (const k of Object.keys(KINDS)) if (k.startsWith('field-')) KINDS[k].today = FIELD_TODAY;
