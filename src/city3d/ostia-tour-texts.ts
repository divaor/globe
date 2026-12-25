// What is told at the stops of Ostia's tour (ostia-tour.ts; Phase 6, step 5, docs/pompeii-3d-plan.md, where the sources are).
// Like the cards, it says what is known, what is likely and what is our own choice.
import { L } from '../app/i18n';
import type { StopText } from './tour-texts';

export function ostiaStopText(stop: string): StopText {
  switch (stop) {
    case 'air': return {
      title: L('Rome’s port, about AD 200', 'El puerto de Roma, hacia el año 200'),
      text: L('Rome had perhaps a million people, and much of what they ate came by sea. Here, where the Tiber met the sea, it changed ships. The town takes its name from the river’s mouth, ostium in Latin. How many people lived here is disputed: estimates run from about 22,000 to 60,000. We picked the year and the day ourselves: 5 July 200.',
        'Roma tenía quizá un millón de habitantes, y mucho de lo que comían llegaba por mar. Aquí, donde el Tíber se unía al mar, cambiaba de barco. La ciudad debe su nombre a la boca del río, ostium en latín. Se debate cuánta gente vivía aquí: los cálculos van de unas 22.000 a 60.000 personas. El año y el día los elegimos nosotros: el 5 de julio de 200.'),
    };
    case 'quay': return {
      title: L('The quay on the Tiber', 'El muelle del Tíber'),
      text: L('Porters carry jars and sacks down planks to the shore. The biggest ships used the emperors’ harbours at Portus, three kilometres north; many smaller ones came up the river to the town. From here boats went on to Rome, pulled by men or oxen along the bank: some 32 kilometres, about three days. The ancient quays are lost; these are drawn from carvings and paintings.',
        'Los cargadores bajan ánforas y sacos por las pasarelas. Los barcos más grandes usaban los puertos de los emperadores en Portus, tres kilómetros al norte; muchos más pequeños subían por el río hasta la ciudad. Desde aquí, las barcas seguían a Roma, tiradas desde la orilla por hombres o bueyes: unos 32 kilómetros, unos tres días. Los muelles antiguos se perdieron; estos siguen relieves y pinturas.'),
    };
    case 'grain': return {
      title: L('The Great Warehouse', 'El Gran Almacén'),
      text: L('Rows of store rooms round a yard, probably for grain. By one estimate they held some 6,000 tonnes. Around AD 200 the floors were raised on low walls, so that air could pass underneath: damp grain rots, and mice were kept out too. Loaves for Rome began in rooms like these.',
        'Hileras de depósitos alrededor de un patio, probablemente para grano. Según un cálculo, cabían unas 6.000 toneladas. Hacia el año 200 se levantaron los suelos sobre muros bajos para que pasara el aire por debajo: el grano húmedo se pudre, y así tampoco entraban los ratones. El pan de Roma empezaba en salas como estas.'),
    };
    case 'mill': return {
      title: L('Bread by the hundred', 'Pan a centenares'),
      text: L('Pompeii’s bakeries were small. This one, named after the god Silvanus, had at least ten mills, five machines for kneading and two great ovens. Donkeys or mules turned the stones, and people did the rest, many of them enslaved. It burned down in the last decades of the 200s, and the broken millstones still lie there.',
        'Las panaderías de Pompeya eran pequeñas. Esta, que lleva el nombre del dios Silvano, tenía al menos diez molinos, cinco máquinas de amasar y dos grandes hornos. Burros o mulas movían las piedras, y el resto lo hacían personas, muchas de ellas esclavizadas. Se quemó a finales del siglo III, y las piedras de molino rotas siguen allí.'),
    };
    case 'flats': return {
      title: L('Living on top of each other', 'Vivir unos encima de otros'),
      text: L('Most people here rented a room or a flat. The walls of the House of Diana are up to a metre thick, so several floors must have stood on them; we show four, which is a guess. The tenants shared the water tank in the yard and one large latrine. Rome was full of such blocks, but few can be walked into like this.',
        'Aquí la mayoría alquilaba un cuarto o un departamento. Los muros de la Casa de Diana tienen hasta un metro de grosor, así que debían de sostener varios pisos; mostramos cuatro, lo que es una suposición. Los inquilinos compartían el depósito de agua del patio y una gran letrina. Roma estaba llena de bloques así, pero en pocos se puede entrar como en este.'),
    };
    case 'forum': return {
      title: L('The forum and the Capitolium', 'El foro y el Capitolio'),
      text: L('Everybody passes here: officials, lenders, boatmen with a grievance. The great temple at the end was for Jupiter, Juno and Minerva, the gods of Rome itself. Its brick walls were once faced with marble, and still stand almost to their full height. For centuries they were one of the few parts of Ostia to be seen above the ground.',
        'Por aquí pasa todo el mundo: funcionarios, prestamistas, barqueros con alguna queja. El gran templo del fondo era de Júpiter, Juno y Minerva, los dioses de la propia Roma. Sus muros de ladrillo estuvieron revestidos de mármol, y siguen en pie casi hasta arriba. Durante siglos fueron una de las pocas partes de Ostia que asomaban del suelo.'),
    };
    case 'baths': return {
      title: L('The cold room of the Forum Baths', 'La sala fría de las termas del foro'),
      text: L('Cold pools under a high vault, held up by marble columns. The hot rooms lie next door, round the corner: huge glazed windows turned them to the afternoon sun, which saved wood. A commander of the emperor’s guard, Gavius Maximus, paid for it all. Bathing was cheap, and a place to meet more than a place to wash.',
        'Piscinas frías bajo una bóveda alta, sostenida por columnas de mármol. Las salas calientes están al lado, a la vuelta: con enormes ventanas de vidrio, se abrían al sol de la tarde, lo que ahorraba leña. Todo lo pagó Gavius Maximus, comandante de la guardia del emperador. Bañarse era barato, y servía más para verse con la gente que para lavarse.'),
    };
    case 'guilds': return {
      title: L('The Square of the Guilds', 'La Plaza de las Corporaciones'),
      text: L('Some sixty offices stand round this square, with a mosaic before many of the doors: ships, a lighthouse, an elephant. Their words name shippers and traders from Carthage, Sabratha, Sardinia and Sullecthum, nearly all of them round the sea south and west of here. What went on inside is not certain. It may have been like a street of company signs.',
        'Unas sesenta oficinas rodean esta plaza, muchas con un mosaico ante la puerta: barcos, un faro, un elefante. Las inscripciones nombran a navieros y comerciantes de Cartago, Sabratha, Cerdeña o Sullecthum, casi todos de las costas al sur y al oeste de aquí. No se sabe con certeza qué se hacía dentro. Quizá fuera como una calle de letreros de empresas.'),
    };
    case 'theatre': return {
      title: L('The theatre', 'El teatro'),
      text: L('Agrippa, the friend of the emperor Augustus, gave the town its first theatre, for some 3,000 people. This larger one, for about 4,000, was opened in 196 by the emperor Septimius Severus and his son. Behind the stage lies the Square of the Guilds. The theatre was rebuilt in the last century, and plays are put on in it again in summer.',
        'Agripa, amigo del emperador Augusto, le dio a la ciudad su primer teatro, para unas 3.000 personas. Este, más grande, para unas 4.000, lo inauguraron en 196 el emperador Septimio Severo y su hijo. Detrás del escenario está la Plaza de las Corporaciones. El teatro se reconstruyó el siglo pasado, y en verano vuelve a haber funciones.'),
    };
    case 'mithras': return {
      title: L('A shrine for the few', 'Un santuario para pocos'),
      text: L('Mithras, a god with a Persian name, was worshipped in small dark rooms such as this. There were at least seventeen in Ostia. Some thirty men fitted on the benches: free, freed and enslaved side by side, but no women. Seven arches lead across the floor, and planets and signs of the zodiac are laid out in mosaic. What they meant was a secret, and mostly still is.',
        'A Mitra, un dios de nombre persa, se le rendía culto en salas pequeñas y oscuras como esta. En Ostia había al menos diecisiete. En los bancos cabían unos treinta hombres: libres, libertos y esclavizados, juntos, pero ninguna mujer. Siete arcos cruzan el suelo, y en el mosaico hay planetas y signos del zodiaco. Lo que significaban era un secreto, y en buena parte lo sigue siendo.'),
    };
    case 'lamps': return {
      title: L('After dark: the bar on the Via di Diana', 'De noche: la taberna de la Via di Diana'),
      text: L('Oil lamps light the marble counter; the painting inside shows what was on offer. If a man with a hook or an axe comes by, he is one of the firemen on their round. Rome sent a detachment here for four months at a time. They kept watch for fires, thieves and people who had run away from their owners.',
        'Unas lámparas de aceite iluminan el mostrador de mármol; la pintura de dentro muestra lo que se ofrecía. Si pasa un hombre con un gancho o un hacha, es uno de los bomberos en su ronda. Roma enviaba aquí un destacamento cuatro meses cada vez. Vigilaban los incendios, a los ladrones y a quienes se habían escapado de sus dueños.'),
    };
    case 'today': return {
      title: L('Where did the sea go?', '¿Adónde se fue el mar?'),
      text: L('On the left is AD 200, on the right today. The Tiber went on bringing sand and mud, and the sea now lies three kilometres away. Trade had moved to Portus, and the town slowly emptied. In 1557 a flood cut the old bend off from the river. For centuries Ostia’s marble was carted off, some of it to the cathedrals of Pisa and Orvieto. Most of what you see today was dug out in a hurry between 1938 and 1942, for a world fair in Rome that never took place. About two thirds of the town still lie under the ground.',
        'A la izquierda, el año 200; a la derecha, hoy. El Tíber siguió trayendo arena y barro, y el mar está ahora a tres kilómetros. El comercio se había ido a Portus, y la ciudad se vació poco a poco. En 1557, una inundación separó del río la vieja curva. Durante siglos se llevaron el mármol de Ostia, parte de él a las catedrales de Pisa y Orvieto. Casi todo lo que hoy se ve se desenterró a toda prisa entre 1938 y 1942, para una exposición universal en Roma que nunca se celebró. Unos dos tercios de la ciudad siguen bajo tierra.'),
    };
  }
  return { title: '', text: '' };
}
