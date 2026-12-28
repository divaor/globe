// What a tap on one of those who live upstairs in Ostia tells (tenants.ts; Phase 6, docs/pompeii-3d-plan.md, where the sources
// are): who they are here, what they are at, and what is known of lives such as theirs. The people are invented; the laws,
// the poets and the finds are not.
import { L } from '../app/i18n';
import { statusName, statusText } from './folk-cards';
import type { Status } from './lives';
import type { Act } from './work';

interface About { name: string; status: Status; /** who they are, and what their day is about */ text: string; /** what is known */ found: string }

/** Someone by their name in tenants.ts. */
export function tenantAbout(id: string): About {
  switch (id) {
    // Under the roof of the House of Diana.
    case 'porter': return { name: L('The porter from under the roof', 'El cargador del último piso'), status: 'free',
      text: L('He carries sacks and jars at the river, for a day’s pay. Home is one room, up all the stairs. There are two beds for four people, so he and the girl sleep on the floor.', 'Lleva sacos y ánforas en el río, por un jornal. Su casa es un solo cuarto, en lo más alto de la escalera. Hay dos camas para cuatro personas, así que él y la niña duermen en el suelo.'),
      found: L('The floors below are already on fire, and whoever lives under the roof tiles, where the doves nest, knows nothing of it: so the poet Juvenal wrote in Rome some ninety years earlier.', 'Los pisos de abajo ya arden, y quien vive bajo las tejas, donde anidan las palomas, no se ha enterado: así lo escribió en Roma el poeta Juvenal unos noventa años antes.') };
    case 'mender': return { name: L('The mender, mother of the family', 'La zurcidora, madre de la familia'), status: 'free',
      text: L('She mends other people’s clothes at the window, while there is light. There is no kitchen up here: she cooks on a pan of embers, or buys the food hot.', 'Zurce la ropa de otros junto a la ventana, mientras hay luz. Aquí arriba no hay cocina: guisa en un brasero o compra la comida caliente.'),
      found: L('The poet Martial mocks a family put out in the street on 1 July, owing two years’ rent. They carry all they have: a bed with three legs, a table with two, a lamp, a cracked chamber pot.', 'El poeta Marcial se burla de una familia a la que echan a la calle un 1 de julio porque debe dos años de alquiler. Se lleva todo lo que tiene: una cama de tres patas, una mesa de dos, una lámpara, un orinal roto.') };
    case 'elder': return { name: L('The grandfather', 'El abuelo'), status: 'freed',
      text: L('Once enslaved, and a porter himself until his back gave out. The stairs are too much for him now. He minds the embers and the girl, and watches the street from above.', 'Fue esclavo, y también cargador, hasta que la espalda no le dio más. Ahora las escaleras son demasiado para él. Cuida las brasas y a la niña, y mira la calle desde arriba.'),
      found: L('If something thrown from a window did harm, those who lived there paid double the damage. If it killed a free person, they paid fifty gold pieces.', 'Si algo arrojado por una ventana causaba daños, quienes vivían allí pagaban el doble. Si mataba a una persona libre, pagaban cincuenta monedas de oro.') };
    case 'girl': return { name: L('The girl from under the roof', 'La niña del último piso'), status: 'free',
      text: L('She fetches the water: down to the street, to the fountain, and up all the stairs again with a full jug, several times a day. In between she plays with nuts.', 'Va por el agua: baja a la calle, llega a la fuente y sube otra vez toda la escalera con el cántaro lleno, varias veces al día. Entre viaje y viaje juega con nueces.'),
      found: L('Juvenal lists what a poor man named Cordus had in such a room: a bed too short for him, six little jugs, and an old chest of Greek books gnawed by mice.', 'Juvenal enumera lo que tenía en un cuarto así un pobre llamado Cordo: una cama demasiado corta, seis jarritas y un viejo baúl de libros griegos roídos por los ratones.') };
    // On the first floor of the House of Diana.
    case 'landlady': return { name: L('The woman who lets the rooms', 'La mujer que alquila los cuartos'), status: 'freed',
      text: L('She rents the whole floor from its owner and lets the rooms one by one, for more than they cost her. She was once enslaved herself; now an enslaved woman works for her.', 'Alquila el piso entero a su dueño y subarrienda los cuartos uno por uno, por más de lo que le cuestan. Ella misma fue esclava; ahora una mujer esclavizada trabaja para ella.'),
      found: L('Roman lawyers discuss just such a case: a man rented a whole house for thirty gold pieces and let its rooms for forty.', 'Los juristas romanos discuten un caso así: un hombre alquiló una casa entera por treinta monedas de oro y subarrendó los cuartos por cuarenta.') };
    case 'maid': return { name: L('The maid on the first floor', 'La criada del primer piso'), status: 'enslaved',
      text: L('She cooks, sweeps, washes and fetches water from before sunrise until after dark, for the woman who lets the rooms. She sleeps on a mat in a room at the back.', 'Cocina, barre, lava y trae agua desde antes del amanecer hasta que oscurece, para la mujer que alquila los cuartos. Duerme en una estera, en un cuarto del fondo.'),
      found: L('The walls of this floor still stand about a metre high. They show a corridor, a kitchen and small rooms with painted walls. Who lived here, nobody wrote down.', 'Los muros de este piso aún se conservan hasta cerca de un metro. Muestran un pasillo, una cocina y cuartos pequeños de paredes pintadas. Quién vivía aquí, nadie lo escribió.') };
    case 'clerk': return { name: L('A lodger who keeps accounts', 'Un inquilino que lleva cuentas'), status: 'freed',
      text: L('He writes down other people’s grain and money all day, and in the evening he goes on by lamplight. The room at the corner costs more, but it has two windows on the street.', 'Pasa el día anotando el grano y el dinero de otros, y por la noche sigue a la luz de la lámpara. El cuarto de la esquina cuesta más, pero tiene dos ventanas a la calle.'),
      found: L('If a new building next door took a tenant’s light away, he might give up the lease: so a Roman lawyer decided.', 'Si una construcción nueva al lado le quitaba la luz a un inquilino, este podía dejar el alquiler: así lo decidió un jurista romano.') };
    case 'midwife': return { name: L('The midwife', 'La partera'), status: 'freed',
      text: L('Births do not wait for daylight. Last night somebody came for her in the dark, and she sleeps until late in the morning.', 'Los partos no esperan a que sea de día. Anoche vinieron a buscarla a oscuras, y duerme hasta bien entrada la mañana.'),
      found: L('On a tomb between Ostia and Portus a relief shows a birth. Scribonia Attice, probably the midwife in it, built the tomb for herself and her husband, a surgeon.', 'En una tumba entre Ostia y Portus, un relieve muestra un parto. Escribonia Ática, probablemente la partera que se ve en él, construyó la tumba para ella y su marido, cirujano.') };
    // In the House of the Painted Vaults.
    case 'host': return { name: L('The innkeeper', 'El posadero'), status: 'freed',
      text: L('He was once enslaved; now he runs this house for travellers. He greets the guests at the door, does the accounts, and sits down with them at dinner.', 'Fue esclavo; ahora lleva esta casa para viajeros. Recibe a los huéspedes en la puerta, hace las cuentas y se sienta con ellos a cenar.'),
      found: L('By law innkeepers had to answer for what guests entrusted to them, as did the masters of ships and of stables.', 'Por ley, los posaderos respondían de lo que les confiaban los huéspedes, igual que los patrones de barco y los dueños de establos.') };
    case 'servant': return { name: L('The maid of the lodging house', 'La criada de la casa de huéspedes'), status: 'enslaved',
      text: L('She sweeps the rooms, carries the water upstairs and cooks for the guests. At night she lies down on a mat by the hearth.', 'Barre los cuartos, sube el agua y cocina para los huéspedes. De noche se acuesta en una estera junto al fogón.'),
      found: L('Upstairs the rooms open one by one off a corridor, and each could be locked. That is why many think that this house was a hotel, and not a cheap one.', 'Arriba, los cuartos dan uno por uno a un pasillo, y cada uno podía cerrarse con llave. Por eso muchos creen que esta casa era un hotel, y no de los baratos.') };
    case 'trader': return { name: L('A Greek trader', 'Un comerciante griego'), status: 'free',
      text: L('In Ostia until his goods are sold. Each morning he stops at the little altar on the stairs before he goes to the port.', 'Se queda en Ostia hasta vender su mercancía. Cada mañana se detiene ante el pequeño altar de la escalera antes de ir al puerto.'),
      found: L('In another house here with rooms for travellers, a Greek trader wrote on the wall and asked Hermes, the god of trade, for a good profit.', 'En otra casa de aquí con cuartos para viajeros, un comerciante griego escribió en la pared y pidió a Hermes, el dios del comercio, una buena ganancia.') };
    case 'sailor': return { name: L('A sailor between two voyages', 'Un marinero entre dos viajes'), status: 'free',
      text: L('His ship lies at the quay until it has a cargo. He shares the room with a shipmate, sleeps late and goes out in the evening.', 'Su barco espera carga en el muelle. Comparte el cuarto con un compañero de a bordo, se levanta tarde y sale de noche.'),
      found: L('Travellers drew ships on the walls of another house here that took in guests.', 'Unos viajeros dibujaron barcos en las paredes de otra casa de aquí que recibía huéspedes.') };
    case 'shipmate': return { name: L('A sailor between two voyages', 'Un marinero entre dos viajes'), status: 'freed',
      text: L('He was set free some years ago, and stayed with the ship. He is ahead at dice this morning, and will probably lose it all again tonight.', 'Lo liberaron hace unos años, y se quedó en el barco. Esta mañana va ganando a los dados; esta noche, probablemente, volverá a perderlo todo.'),
      found: L('Guests scratched all sorts of things into the walls downstairs: tally marks, wheels, a gladiator.', 'Los huéspedes grabaron de todo en las paredes de abajo: rayas de cuentas, ruedas, un gladiador.') };
    case 'passenger': return { name: L('A traveller waiting for the wind', 'Una viajera que espera el viento'), status: 'free',
      text: L('She has a place on a ship to Africa, to her daughter. It sails when the wind turns; until then she mends her travelling clothes and looks out of the window.', 'Tiene un lugar en un barco que va a África, adonde vive su hija. Zarpará cuando cambie el viento; mientras tanto, ella remienda la ropa del viaje y mira por la ventana.'),
      found: L('On the walls downstairs somebody wrote the date 20 June, somebody else a Greek alphabet, and a third “Vitalis has been here”.', 'En las paredes de abajo alguien escribió la fecha 20 de junio; otro, un alfabeto griego, y un tercero, «aquí estuvo Vital».') };
    default: throw new Error(`nobody here is called ${id}`);
  }
}

/** What they are at. */
export function tenantNow(id: string, act: Act, going: boolean): string {
  if (going) return act.burden === 'jug' ? L('On the way with a water jug', 'En camino con un cántaro de agua') : act.out ? L('On the way out', 'De salida') : L('On the way', 'En camino');
  switch (act.say) {
    case 'asleep': return L('Asleep', 'Durmiendo');
    case 'rest': return L('Resting', 'Descansando');
    case 'eat': return L('Eating', 'Comiendo');
    case 'cook': return L('Cooking', 'Cocinando');
    case 'sew': return L('Mending clothes', 'Zurciendo ropa');
    case 'sweep': return L('Sweeping', 'Barriendo');
    case 'window': return L('Looking out of the window', 'Mirando por la ventana');
    case 'write': return L('Writing', 'Escribiendo');
    case 'talk': return L('Talking', 'Conversando');
    case 'play': return id === 'girl' ? L('Playing with nuts', 'Jugando con nueces') : L('Playing dice', 'Jugando a los dados');
    case 'wash': return L('Washing up', 'Lavando los platos');
    case 'pray': return L('At the altar', 'Ante el altar');
    case 'guests': return L('Seeing to the guests', 'Atendiendo a los huéspedes');
    default: return L('Standing about', 'De pie, sin prisa');
  }
}

export function tenantCard(id: string, act: Act | undefined, going: boolean): { name: string; sub: string[]; text: string; today: string; note: string; known: boolean } {
  const a = tenantAbout(id);
  return {
    name: a.name, sub: [statusName(a.status), act ? tenantNow(id, act, going) : ''].filter(Boolean), text: [a.text, a.status === 'enslaved' ? statusText(a.status) : ''].filter(Boolean).join(' '), today: a.found, known: true,
    note: L('An invented person. The house is real; who lived in it, and where each of them slept, is not known.', 'Una persona inventada. La casa es real; quién vivía en ella y dónde dormía cada cual, no se sabe.'),
  };
}
