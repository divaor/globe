// What a tap on someone, an animal or a cart tells in Ostia about AD 200 (Phase 6, step 4, docs/pompeii-3d-plan.md, where the
// sources are): as folk-cards.ts and beast-cards.ts for Pompeii, with what has been found here. What is the same in both towns is
// left to those: null, or null for that half.
import { L } from '../app/i18n';
import type { BeastCard } from './beast-cards';
import type { Role } from './roles';

/** [what their day is about, what has been found]. */
export function ostiaAbout(r: Role): [string | null, string | null] {
  switch (r) {
    case 'keeper': return [L('Here from the boards coming down to their going up. Most shops were a single room open to the street, often with a wooden stair to a small one above, where the keeper lived.', 'Está aquí desde que se quitan las tablas hasta que se ponen. Casi todas las tiendas eran un solo cuarto abierto a la calle, a menudo con una escalera de madera a otro más pequeño, arriba, donde vivía quien la llevaba.'),
      L('A marble relief from the Via della Foce shows such a shop: a woman hands her goods over the counter, beside cages with poultry and hares. Two monkeys sit on top.', 'Un relieve de mármol de la Via della Foce muestra una tienda así: una mujer entrega la mercancía por encima del mostrador, junto a jaulas con aves y liebres. Encima hay dos monos sentados.')];
    case 'baker': return [null, L('In several bakeries here the mills of dark lava and the places for the kneading machines are still there.', 'En varias panaderías de aquí siguen los molinos de lava oscura y los lugares de las máquinas de amasar.')];
    case 'bread': return [L('Few flats had an oven. Bread was ready before sunrise, and somebody was sent for it.', 'Pocas viviendas tenían horno. El pan estaba listo antes del amanecer, y mandaban a alguien por él.'),
      L('The bakeries found here are large, with several mills each. Most were set up in former shops.', 'Las panaderías halladas aquí son grandes, con varios molinos cada una. La mayoría se instaló en antiguas tiendas.')];
    case 'worker': return [L('Building, hauling, making things. In the second century much of the town was built anew, in brick and several storeys high.', 'Construye, carga, fabrica. En el siglo II se rehízo buena parte de la ciudad, en ladrillo y con varios pisos.'),
      L('The guild of builders had its seat by the forum: a court, and a row of dining rooms with couches of brick.', 'El gremio de los constructores tenía su sede junto al foro: un patio y una fila de comedores con lechos de ladrillo.')];
    case 'carrier': return [L('Carries wine, grain and wood from the river to the shops and warehouses.', 'Lleva vino, grano y leña del río a las tiendas y los almacenes.'),
      L('Small clay figures of such porters have been found, with a sack on the shoulder.', 'Se han hallado pequeñas figuras de barro de estos cargadores, con un saco al hombro.')];
    case 'caller': return [null, L('A few families held the town’s offices for generations. At least eight men called Publius Lucilius Gamala are known, over some two centuries.', 'Unas pocas familias ocuparon los cargos de la ciudad durante generaciones. Se conocen al menos ocho hombres llamados Publio Lucilio Gamala, a lo largo de unos dos siglos.')];
    case 'townsman': return [null, L('Pieces of a chronicle carved in marble were found here. For each year it names the consuls, great events in Rome and those who governed Ostia.', 'Aquí se hallaron trozos de una crónica tallada en mármol. De cada año nombra a los cónsules, los grandes sucesos de Roma y a quienes gobernaban Ostia.')];
    case 'old': return [null, L('Along the roads out of town stand the tombs of its families. Many of those who built them had once been enslaved.', 'Junto a los caminos que salen de la ciudad están las tumbas de sus familias. Muchos de quienes las construyeron habían sido esclavos.')];
    case 'water': return [L('Several times a day, and up all the stairs: few flats had water of their own.', 'Varias veces al día, y escaleras arriba: pocas viviendas tenían agua propia.'),
      L('In the part of the town dug so far, lead pipes led to 46 street basins and fountains, and to 171 buildings besides the baths.', 'En la parte excavada de la ciudad, las tuberías de plomo llegaban a 46 pilas y fuentes de la calle y a 171 edificios, sin contar las termas.')];
    case 'woman': return [L('Women here kept shops, owned houses and had trades of their own.', 'Aquí las mujeres llevaban tiendas, tenían casas y ejercían sus propios oficios.'),
      L('On a tomb between Ostia and Portus a relief shows a birth. Scribonia Attice, probably the midwife in it, built the tomb for herself and her husband, a surgeon.', 'En una tumba entre Ostia y Portus, un relieve muestra un parto. Escribonia Ática, probablemente la partera que se ve en él, construyó la tumba para ella y su marido, cirujano.')];
    case 'matron': return [null, L('Junia Libertas left the use of her gardens, buildings and shops here to those she had set free, and to their descendants. The inscription was found across from the theatre.', 'Junia Libertas dejó el uso de sus jardines, edificios y tiendas de aquí a quienes había liberado, y a sus descendientes. La inscripción se halló enfrente del teatro.')];
    case 'drinker': return [null, L('In a room that had once been a bar, wine jars are painted on the wall. One is marked “Falernian”, a famous wine.', 'En un cuarto que había sido una taberna hay ánforas de vino pintadas en la pared. Una lleva escrito «falerno», un vino famoso.')];
    case 'teacher': return [null, L('A small marble relief from Ostia shows a man speaking from a platform, and two others writing at tables. A lecture, a court, an auction: it is still debated.', 'Un pequeño relieve de mármol de Ostia muestra a un hombre que habla desde una tarima y a otros dos que escriben en unas mesas. Una lección, un juicio, una subasta: aún se discute.')];
    case 'pupil': return [null, L('No school has been recognised in Ostia. Classes needed no building of their own.', 'En Ostia no se ha reconocido ninguna escuela. Las clases no necesitaban un edificio propio.')];
    case 'player': return [null, L('A child’s marble coffin found here in 1825, now in the British Museum, shows boys playing with nuts.', 'Un sarcófago infantil de mármol hallado aquí en 1825, hoy en el Museo Británico, muestra a niños jugando con nueces.')];
    case 'miller': return [null, L('The marble that held the urns of Publius Nonius Zethus and his family shows a donkey turning a mill.', 'El mármol que guardaba las urnas de Publio Nonio Zeto y su familia muestra un burro que mueve un molino.')];
    case 'leader': return [null, L('A mosaic in the Baths of the Coachmen gives four mules their names. One is Pudes, “modest”, another Podagrosus, “gouty”.', 'Un mosaico de las Termas de los Cocheros da el nombre de cuatro mulas. Una es Pudes, «modesta»; otra, Podagrosus, «gotosa».')];
    case 'driver': return [null, L('By the Porta Romana are the Baths of the Coachmen, with a mosaic of carts, mules and their drivers. They probably belonged to the coachmen’s guild.', 'Junto a la Porta Romana están las Termas de los Cocheros, con un mosaico de carros, mulas y conductores. Probablemente eran del gremio de los cocheros.')];
    case 'docker': return [null, L('A painting from a tomb here, now in the Vatican, shows a river boat being loaded: two porters bring sacks of grain up the plank.', 'Una pintura de una tumba de aquí, hoy en el Vaticano, muestra cómo se carga un barco de río: dos cargadores suben sacos de grano por la pasarela.')];
    case 'clerk': return [L('Notes down every jar and sack that comes past, on a tablet covered with wax.', 'Anota cada ánfora y cada saco que pasa, en una tablilla cubierta de cera.'),
      L('In the hall of the grain measurers a mosaic, laid some decades later, shows the grain being measured and the sacks counted.', 'En la sala de los medidores de grano, un mosaico de unas décadas después muestra cómo se mide el grano y se cuentan los sacos.')];
    case 'boatman': return [L('Takes people and small loads across the river, and ropes and goods to and from the ships.', 'Cruza el río con gente y pequeñas cargas, y lleva cabos y mercancías a los barcos y de vuelta.'),
      L('The boatmen had guilds. Two long lists of members are known, carved in marble and begun in 152 and 192.', 'Los barqueros tenían gremios. Se conocen dos largas listas de miembros, talladas en mármol y empezadas en 152 y 192.')];
    case 'merchant': return [L('Cargoes, prices, the next ship: there is always something to settle.', 'Cargas, precios, el próximo barco: siempre hay algo que arreglar.'),
      L('Some sixty offices stand round the Square of the Guilds, many with a mosaic before the door that names a trade or a port. What was done in them is not known for certain.', 'Unas sesenta oficinas rodean la Plaza de las Corporaciones, muchas con un mosaico ante la puerta que nombra un oficio o un puerto. No se sabe con certeza qué se hacía en ellas.')];
    case 'bather': return [L('First some exercise, with oil on the skin, then the warm rooms and the cold bath. People bathed naked; here they are shown dressed, before or after.', 'Primero algo de ejercicio, con aceite en la piel; después, las salas calientes y el baño frío. La gente se bañaba desnuda; aquí aparece vestida, antes o después.'),
      L('Clothes left in the baths were often stolen. In Rome it was the commander of the firemen who judged attendants accused of it, a jurist of this time writes.', 'La ropa que se dejaba en las termas se robaba a menudo. En Roma, era el jefe de los bomberos quien juzgaba a los encargados acusados de ello, escribe un jurista de esta época.')];
    case 'fireman': return [L('One of a detachment from Rome, here for four months at a time. By day they drilled and rested; by night they went through the streets and looked for fire.', 'Es de un destacamento de Roma, que venía por cuatro meses. De día hacían ejercicios y descansaban; de noche recorrían las calles en busca de incendios.'),
      L('Their barracks are behind the Baths of Neptune: rooms round a court, with a shrine where they honoured the emperors.', 'Su cuartel está detrás de las Termas de Neptuno: cuartos en torno a un patio, con un santuario donde honraban a los emperadores.')];
    default: return [null, null];
  }
}

export function ostiaBeast(of: BeastCard): { text?: string; today?: string; note?: string } {
  switch (of) {
    case 'cart': return { text: L('Carts brought goods in from the country and took others from the river to the shops, here behind a pair of mules.', 'Los carros traían mercancías del campo y llevaban otras del río a las tiendas, aquí tirados por un par de mulas.'),
      today: L('A mosaic in the Baths of the Coachmen shows carts, mules and their drivers.', 'Un mosaico de las Termas de los Cocheros muestra carros, mulas y conductores.'),
      note: L('How it was built is reconstructed, after Roman pictures and finds from other places.', 'Su forma está reconstruida, a partir de imágenes romanas y de hallazgos de otros lugares.') };
    case 'pack': return { today: L('A mosaic in the Baths of the Coachmen gives four mules their names. One is Pudes, “modest”, another Podagrosus, “gouty”.', 'Un mosaico de las Termas de los Cocheros da el nombre de cuatro mulas. Una es Pudes, «modesta»; otra, Podagrosus, «gotosa».') };
    case 'mill': return { text: L('A blindfolded donkey and a man, enslaved, push the upper stone round; the grain runs down between the two stones and comes out below as flour.', 'Un burro con los ojos vendados y un hombre esclavizado hacen girar la piedra de arriba; el grano baja entre las dos piedras y sale por debajo hecho harina.'),
      today: L('Stones like these still stand in several bakeries here.', 'En varias panaderías de aquí siguen en pie piedras como estas.') };
    case 'dog': case 'guard': return { text: L('Dogs were part of the town: strays, guards, hunting dogs.', 'Los perros eran parte de la ciudad: callejeros, guardianes, de caza.'),
      today: L('Reliefs from tombs here show dogs, one of them with a hunter and his horse.', 'Unos relieves de tumbas de aquí muestran perros, uno de ellos con un cazador y su caballo.') };
    default: return {};
  }
}
