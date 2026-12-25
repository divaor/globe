// What the cards of the fields outside Pompeii say on the dates of the farming year that are not in October (src/city3d/seasons.ts;
// Phase 4, step 4): `field-<crop>-<date>`, else the crop's own card (plots.mjs). In villas.json, with what else stands out there.
// The work and its times: Columella, On Agriculture 11.2 (the calendar), 2.4 (ploughing), 2.11 (hoeing and weeding), 4.24-28
// (vines), 5.10-11 (grafting); Varro, On Agriculture 1.44 (land rested every other year), 1.50-52 (reaping and threshing).
import { FIELD_TODAY, KINDS as FIELDS } from './plots.mjs';

const T = (en, es, pt, fr, de) => ({ en, es, pt, fr, de });
const name = (k) => FIELDS[`field-${k}`].name;
const RESTING = T('Resting field', 'Campo en barbecho', 'Campo em pousio', 'Champ en jachère', 'Brachfeld');

const FALLOW = T(
  'Grain took turns with a year of rest. This field had its harvest last summer and will be sown again in the autumn. Until the plough comes, sheep graze it and leave their dung.',
  'El cereal se alternaba con un año de descanso. Este campo dio su cosecha el verano pasado y volverá a sembrarse en otoño. Hasta que llegue el arado, las ovejas pastan aquí y dejan su estiércol.',
  'O cereal alternava com um ano de descanso. Este campo deu sua colheita no verão passado e voltará a ser semeado no outono. Até chegar o arado, as ovelhas pastam aqui e deixam seu esterco.',
  'Les céréales alternaient avec une année de repos. Ce champ a été moissonné l’été dernier et sera ressemé à l’automne. En attendant la charrue, les moutons y paissent et y laissent leur fumier.',
  'Auf ein Jahr mit Getreide folgte ein Jahr Ruhe. Dieses Feld wurde im letzten Sommer abgeerntet und wird im Herbst wieder bestellt. Bis der Pflug kommt, weiden hier Schafe und lassen ihren Mist zurück.');
const OLIVES = T(
  'Oil lit the lamps, cooked the food, cleaned the skin and carried perfume. These olives will be picked from late October to midwinter.',
  'El aceite alimentaba las lámparas, servía para cocinar, para limpiar la piel y como base de perfumes. Estas aceitunas se recogerán de finales de octubre a mediados del invierno.',
  'O azeite alimentava as lâmpadas, servia para cozinhar, limpar a pele e como base de perfumes. Estas azeitonas serão colhidas do fim de outubro a meados do inverno.',
  'L’huile servait à s’éclairer, à cuisiner, à se nettoyer la peau et à faire des parfums. Ces olives seront cueillies de la fin octobre au milieu de l’hiver.',
  'Öl brannte in den Lampen, diente zum Kochen, zur Hautpflege und als Grundlage für Parfüm. Diese Oliven werden von Ende Oktober bis mitten in den Winter gepflückt.');

export const KINDS = {
  'field-vines-january': { name: name('vines'), text: T(
    'The vines are bare, and pruned back to a few buds. In the first hours it is too cold for that work. Meanwhile stakes are sharpened, and willow is cut to tie the vines with.',
    'Las vides están desnudas y se podan hasta dejar unas pocas yemas. A primera hora hace demasiado frío para eso; mientras tanto se afilan estacas y se cortan mimbres para atar las vides.',
    'As videiras estão nuas e são podadas até ficarem poucas gemas. Bem cedo está frio demais para isso; enquanto isso, afiam-se estacas e cortam-se vimes para amarrar as videiras.',
    'Les vignes sont nues, et taillées à quelques yeux. Aux premières heures, il fait trop froid pour cela ; on affûte alors les échalas et l’on coupe l’osier qui servira à lier la vigne.',
    'Die Reben sind kahl und werden bis auf wenige Knospen zurückgeschnitten. In den ersten Stunden ist es dafür zu kalt; dann spitzt man Pfähle und schneidet Weidenruten zum Anbinden.') },
  'field-vines-april': { name: name('vines'), text: T(
    'The new shoots are a hand long. Those that are not wanted are broken off with a finger, so that the rest grow strong, and the earth between the rows is dug over.',
    'Los brotes nuevos miden un palmo. Los que sobran se quitan con un dedo, para que los demás crezcan fuertes, y se cava la tierra entre las hileras.',
    'Os brotos novos têm um palmo. Os que não servem são tirados com um dedo, para que os outros cresçam fortes, e a terra entre as filas é cavada.',
    'Les jeunes pousses ont la longueur d’une main. On casse du doigt celles qui sont de trop, pour que les autres se renforcent, et l’on bêche la terre entre les rangs.',
    'Die neuen Triebe sind eine Hand lang. Was zu viel ist, wird mit dem Finger abgebrochen, damit der Rest kräftig wächst, und die Erde zwischen den Reihen wird umgegraben.') },
  'field-vines-july': { name: name('vines'), text: T(
    'In full leaf, the grapes still green and hard. In this heat the earth is dug only early in the morning and late in the day.',
    'En plena hoja, con la uva todavía verde y dura. Con este calor, la tierra se cava solo a primera hora de la mañana y al final del día.',
    'Em plena folha, com as uvas ainda verdes e duras. Com este calor, a terra só é cavada de manhã cedo e no fim do dia.',
    'En pleine feuille, le raisin encore vert et dur. Par cette chaleur, on ne bêche la terre que tôt le matin et tard dans la journée.',
    'In vollem Laub, die Trauben noch grün und hart. Bei dieser Hitze wird die Erde nur früh am Morgen und spät am Tag gehackt.') },
  'field-vines-september': { name: name('vines'), text: T(
    'The grape harvest. Vesuvius was famous for its wine, and in these weeks every farm took on extra hands. The jars have been cleaned and lined with fresh pitch to receive it.',
    'La vendimia. El Vesubio era famoso por su vino, y en estas semanas todas las granjas contrataban más gente. Las tinajas ya están limpias y untadas de pez nueva para recibirlo.',
    'A vindima. O Vesúvio era famoso pelo vinho, e nestas semanas todas as fazendas contratavam mais gente. As talhas já foram limpas e untadas com piche novo para recebê-lo.',
    'Les vendanges. Le Vésuve était réputé pour son vin et, ces semaines-là, chaque ferme embauchait. Les jarres ont été nettoyées et enduites de poix fraîche pour le recevoir.',
    'Die Weinlese. Der Vesuv war für seinen Wein berühmt, und in diesen Wochen stellte jeder Hof zusätzliche Leute ein. Die Krüge sind gereinigt und frisch mit Pech ausgestrichen.') },
  'field-wheat-january': { name: name('stubble'), text: T(
    'Wheat, emmer and barley, sown in the autumn. They are hoed now, to keep the ground loose round the young plants.',
    'Trigo, escanda y cebada, sembrados en otoño. Ahora se cavan, para mantener suelta la tierra alrededor de las plantas jóvenes.',
    'Trigo, espelta e cevada, semeados no outono. Agora são capinados com a enxada, para manter solta a terra em volta das plantas novas.',
    'Du blé, de l’amidonnier et de l’orge, semés à l’automne. On les bine maintenant, pour garder la terre meuble autour des jeunes plants.',
    'Weizen, Emmer und Gerste, im Herbst gesät. Jetzt wird gehackt, damit der Boden um die jungen Pflanzen locker bleibt.') },
  'field-wheat-april': { name: name('stubble'), text: T(
    'Green and knee-high. The weeds are pulled out by hand before the wheat comes into flower.',
    'Verde y hasta la rodilla. Las malas hierbas se arrancan a mano antes de que el trigo florezca.',
    'Verde e na altura do joelho. As ervas daninhas são arrancadas à mão antes de o trigo florir.',
    'Vert et à hauteur de genou. On arrache les mauvaises herbes à la main avant la floraison du blé.',
    'Grün und kniehoch. Das Unkraut wird von Hand gejätet, bevor der Weizen blüht.') },
  'field-wheat-july': { name: name('stubble'), text: T(
    'Ripe wheat, taller than today’s kinds. Along the coast the last of it is cut by the end of this month. The barley was in before it, in June.',
    'Trigo maduro, más alto que el de hoy. En la costa, lo último se siega a finales de este mes. La cebada se recogió antes, en junio.',
    'Trigo maduro, mais alto do que o de hoje. No litoral, o último é ceifado até o fim deste mês. A cevada foi colhida antes, em junho.',
    'Du blé mûr, plus haut que celui d’aujourd’hui. Sur la côte, on coupe les derniers épis d’ici la fin du mois. L’orge est rentrée depuis juin.',
    'Reifer Weizen, höher als die heutigen Sorten. An der Küste wird der letzte bis Ende dieses Monats geschnitten. Die Gerste kam schon im Juni herein.') },
  'field-stubble-july': { name: name('stubble'), text: T(
    'Already cut. The sheaves stand and dry. Then they go to the threshing floor, where oxen or donkeys tread out the grain, or drag a sledge over it.',
    'Ya segado. Las gavillas se secan de pie. Luego van a la era, donde bueyes o burros trillan el grano con las patas o arrastrando un trillo.',
    'Já ceifado. Os feixes secam de pé. Depois vão para a eira, onde bois ou burros debulham o grão com as patas ou arrastando um trilho.',
    'Déjà moissonné. Les gerbes sèchent debout. Elles iront ensuite à l’aire, où des bœufs ou des ânes foulent le grain, ou y traînent un traîneau.',
    'Schon geschnitten. Die Garben stehen zum Trocknen. Dann kommen sie auf die Tenne, wo Ochsen oder Esel das Korn austreten oder einen Dreschschlitten darüberziehen.') },
  'field-fallow-january': { name: RESTING, text: FALLOW }, 'field-fallow-april': { name: RESTING, text: FALLOW },
  'field-ploughed-april': { name: name('ploughed'), text: T(
    'Broken up for the first time this year, now that the wet ground of the plain has dried. It will be ploughed again in summer, and once more before the sowing in autumn.',
    'Roturado por primera vez este año, ahora que se ha secado la tierra húmeda del llano. Volverá a ararse en verano, y otra vez antes de la siembra de otoño.',
    'Lavrado pela primeira vez este ano, agora que secou a terra úmida da planície. Voltará a ser lavrado no verão, e outra vez antes da semeadura do outono.',
    'Ouvert pour la première fois de l’année, maintenant que la terre humide de la plaine a séché. On le labourera de nouveau en été, puis une fois encore avant les semailles d’automne.',
    'Zum ersten Mal in diesem Jahr umgebrochen, jetzt, da der nasse Boden der Ebene getrocknet ist. Im Sommer wird wieder gepflügt und vor der Aussaat im Herbst noch einmal.') },
  'field-ploughed-july': { name: name('ploughed'), text: T(
    'Ploughed for the second time this year, against the weeds. It rests until the wheat is sown, from late October on.',
    'Arado por segunda vez este año, contra las malas hierbas. Descansa hasta la siembra del trigo, desde finales de octubre.',
    'Lavrado pela segunda vez este ano, contra as ervas daninhas. Descansa até a semeadura do trigo, a partir do fim de outubro.',
    'Labouré pour la deuxième fois de l’année, contre les mauvaises herbes. Il se repose jusqu’aux semailles du blé, à partir de la fin octobre.',
    'Zum zweiten Mal in diesem Jahr gepflügt, gegen das Unkraut. Er ruht, bis ab Ende Oktober der Weizen gesät wird.') },
  'field-ploughed-september': { name: name('ploughed'), text: T(
    'Ploughed since the spring, and nearly ready for the winter grain. Columella, who farmed near Rome at the time, sows his wheat from about 24 October.',
    'Arado desde la primavera, y casi listo para el cereal de invierno. Columela, que cultivaba cerca de Roma en esa época, siembra su trigo desde alrededor del 24 de octubre.',
    'Lavrado desde a primavera, e quase pronto para o cereal de inverno. Columela, que cultivava perto de Roma nessa época, semeia o trigo a partir de cerca de 24 de outubro.',
    'Labouré depuis le printemps, et presque prêt pour le blé d’hiver. Columelle, qui cultivait alors près de Rome, sème son blé à partir du 24 octobre environ.',
    'Seit dem Frühjahr gepflügt und fast bereit für das Wintergetreide. Columella, der damals bei Rom Land bewirtschaftete, sät seinen Weizen ab etwa dem 24. Oktober.') },
  'field-olives-january': { name: name('olives'), text: T(
    'Oil lit the lamps, cooked the food, cleaned the skin and carried perfume. The last olives are being picked. The first, still green in the autumn, gave the finest oil.',
    'El aceite alimentaba las lámparas, servía para cocinar, para limpiar la piel y como base de perfumes. Se recogen las últimas aceitunas. Las primeras, aún verdes en otoño, daban el mejor aceite.',
    'O azeite alimentava as lâmpadas, servia para cozinhar, limpar a pele e como base de perfumes. São colhidas as últimas azeitonas. As primeiras, ainda verdes no outono, davam o melhor azeite.',
    'L’huile servait à s’éclairer, à cuisiner, à se nettoyer la peau et à faire des parfums. On cueille les dernières olives. Les premières, encore vertes à l’automne, donnaient l’huile la plus fine.',
    'Öl brannte in den Lampen, diente zum Kochen, zur Hautpflege und als Grundlage für Parfüm. Die letzten Oliven werden gepflückt. Die ersten, im Herbst noch grün, gaben das feinste Öl.') },
  'field-olives-april': { name: name('olives'), text: OLIVES }, 'field-olives-july': { name: name('olives'), text: OLIVES }, 'field-olives-september': { name: name('olives'), text: OLIVES },
  'field-orchard-january': { name: name('orchard'), text: T(
    'Apples, pears, figs and pomegranates, bare for the winter. Now they are pruned, and cherries, almonds and peaches are grafted.',
    'Manzanos, perales, higueras y granados, desnudos en invierno. Ahora se podan, y se injertan cerezos, almendros y melocotoneros.',
    'Macieiras, pereiras, figueiras e romãzeiras, nuas no inverno. Agora são podadas, e cerejeiras, amendoeiras e pessegueiros são enxertados.',
    'Pommiers, poiriers, figuiers et grenadiers, nus pour l’hiver. On les taille maintenant, et l’on greffe cerisiers, amandiers et pêchers.',
    'Äpfel, Birnen, Feigen und Granatäpfel, kahl im Winter. Jetzt werden sie geschnitten, und Kirschen, Mandeln und Pfirsiche werden veredelt.') },
  'field-orchard-april': { name: name('orchard'), text: T(
    'In flower and new leaf. This is the month to graft: a twig of a good tree set into the bark or the wood of another.',
    'En flor y con hoja nueva. Es el mes de injertar: una ramita de un buen árbol puesta en la corteza o la madera de otro.',
    'Em flor e com folha nova. É o mês de enxertar: um raminho de uma boa árvore metido na casca ou na madeira de outra.',
    'En fleur et en feuilles nouvelles. C’est le mois des greffes : un rameau d’un bon arbre glissé dans l’écorce ou le bois d’un autre.',
    'In Blüte und jungem Laub. Es ist der Monat zum Veredeln: ein Reis von einem guten Baum, in Rinde oder Holz eines anderen gesetzt.') },
  'field-orchard-july': { name: name('orchard'), text: T(
    'The early figs and pears are ripe. Apples and pomegranates need the rest of the summer.',
    'Las brevas y las primeras peras están maduras. Las manzanas y las granadas necesitan lo que queda de verano.',
    'Os figos temporãos e as primeiras peras estão maduros. As maçãs e as romãs precisam do resto do verão.',
    'Les figues et les poires précoces sont mûres. Pommes et grenades ont besoin du reste de l’été.',
    'Die frühen Feigen und Birnen sind reif. Äpfel und Granatäpfel brauchen noch den Rest des Sommers.') },
};
for (const k of Object.keys(KINDS)) KINDS[k].today = FIELD_TODAY;
