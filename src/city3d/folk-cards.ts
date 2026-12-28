// What a tap on someone in AD 79's streets tells (Phase 3, step 4, docs/pompeii-3d-plan.md, where the sources are): what their
// day is about, whether they are enslaved, freed or free (roles.ts), what they are doing, and what has been found of people
// like them. The people are invented; the finds are not.
import { L } from '../app/i18n';
import type { Soul, Stay } from './day';
import type { Status } from './lives';
import { ostiaAbout } from './ostia-cards';
import type { Role } from './roles';

export function statusName(s: Status): string {
  return s === 'enslaved' ? L('Enslaved', 'En esclavitud') : s === 'freed' ? L('Once enslaved, now free', 'Antes en esclavitud, ahora libre') : L('Born free', 'Libre de nacimiento');
}
export function statusText(s: Status): string {
  return s === 'enslaved' ? L('By law this person is someone’s property, to be sold, lent or set free.', 'Según la ley, esta persona es propiedad de alguien, que puede venderla, prestarla o liberarla.')
    : s === 'freed' ? L('The town’s offices stay closed to the freed, but not to their children born free.', 'Los cargos de la ciudad siguen vedados a los libertos, pero no a sus hijos nacidos libres.') : '';
}

export function roleName(r: Role, s?: Soul): string {
  switch (r) {
    case 'keeper': return s?.shop === 'bar' ? L('Keeping a bar', 'A cargo de una taberna') : s?.shop === 'bakery' ? L('Selling bread', 'Vendiendo pan') : s?.shop === 'fullery' ? L('At a fullery', 'En una lavandería') : L('Keeping a shop', 'A cargo de una tienda');
    case 'baker': return L('A baker’s man', 'Un mozo de panadería');
    case 'bread': return L('Out for bread', 'Por el pan');
    case 'worker': return L('A workman', 'Un trabajador');
    case 'carrier': return L('A porter', 'Un cargador');
    case 'caller': return L('A man in a toga', 'Un hombre con toga');
    case 'townsman': return L('A man of the town', 'Un hombre de la ciudad');
    case 'old': return L('An old man', 'Un anciano');
    case 'water': return L('Fetching water', 'Por agua');
    case 'woman': return L('A woman of the town', 'Una mujer de la ciudad');
    case 'matron': return L('A married woman', 'Una mujer casada');
    case 'drinker': return L('Out for a drink', 'De copas');
    case 'teacher': return L('A teacher', 'Un maestro');
    case 'pupil': return L('A pupil', 'Un alumno');
    case 'errand': return L('On an errand', 'Haciendo un recado');
    case 'player': return L('A child at play', 'Jugando');
    case 'names': return L('The one who knows the names', 'El que sabe los nombres');
    case 'friend': return L('With the candidate', 'Con el candidato');
    case 'dealer': return L('A grain dealer', 'Un comerciante de grano');
    case 'doorman': return L('The doorkeeper', 'El portero');
    case 'miller': return L('The man at the mill', 'El hombre del molino');
    case 'leader': return L('Leading a pack animal', 'Con un animal de carga');
    case 'driver': return L('A carter', 'Un carretero');
    // Outside the walls (work.ts).
    case 'docker': return L('A docker', 'Un estibador');
    case 'clerk': return L('Counting the cargo', 'Contando la carga');
    case 'sailor': return L('Off a ship', 'De un barco');
    case 'boatman': return L('A boatman', 'Un barquero');
    case 'netmender': return L('Mending nets', 'Remendando redes');
    case 'traveller': return L('On the road', 'De camino');
    case 'mourner': return L('Visiting a tomb', 'De visita a una tumba');
    case 'pruner': return L('Pruning', 'Podando');
    case 'digger': return L('Breaking up the earth', 'Cavando la tierra');
    case 'weeder': return L('Weeding the wheat', 'Escardando el trigo');
    case 'reaper': return L('Reaping', 'Segando');
    case 'binder': return L('Binding sheaves', 'Atando gavillas');
    case 'vintager': return L('Picking grapes', 'Vendimiando');
    case 'grapes': return L('Carrying the grapes', 'Llevando la uva');
    case 'treader': return L('Treading grapes', 'Pisando la uva');
    case 'plucker': return L('Picking fruit', 'Recogiendo fruta');
    case 'olives': return L('Picking olives', 'Recogiendo aceitunas');
    case 'ploughman': return L('Ploughing', 'Arando');
    case 'shepherd': return L('A shepherd', 'Un pastor');
    case 'gardener': return L('In the vegetable garden', 'En la huerta');
    case 'steward': return L('The farm’s steward', 'El capataz de la granja');
    case 'farmhand': return L('At work on the farm', 'Trabajando en la granja');
    // In Ostia (ostia-work.ts).
    case 'merchant': return L('A merchant', 'Un comerciante');
    case 'bather': return L('At the baths', 'En las termas');
    case 'fireman': return L('A fireman', 'Un bombero');
    // (Those upstairs have cards of their own: tenant-cards.ts.)
    case 'tenant': case 'life': return '';
  }
}

/** [what their day is about, what has been found]. */
function about(r: Role): [string, string] {
  switch (r) {
    case 'keeper': return [L('Here from the boards coming down to their going up. Many shops belonged to the big house behind them and were run by its enslaved or freed people.', 'Está aquí desde que se quitan las tablas hasta que se ponen. Muchas tiendas eran de la casa grande de detrás, y las llevaban sus esclavos o libertos.'),
      L('The wax tablets of the banker Caecilius Iucundus name well over a hundred people who did business here. Some had once been enslaved, and some still were.', 'Las tablillas de cera del banquero Cecilio Jocundo nombran a más de cien personas que hacían negocios aquí. Algunas habían sido esclavas, y otras lo eran todavía.')];
    case 'baker': return [L('Up since the middle of the night to grind, knead and bake.', 'En pie desde medianoche para moler, amasar y hornear.'),
      L('A loaf found at Herculaneum still bears its stamp: “Of Celer, slave of Quintus Granius Verus”.', 'Un pan hallado en Herculano aún lleva su sello: «De Celer, esclavo de Quinto Granio Vero».')];
    case 'bread': return [L('Bakers had bread ready before sunrise, and somebody in each house was sent for it.', 'Las panaderías tenían pan antes del amanecer, y en cada casa mandaban a alguien por él.'),
      L('In one bakery 81 loaves were still in the oven when the town was buried.', 'En una panadería, 81 panes seguían en el horno cuando la ciudad quedó sepultada.')];
    case 'worker': return [L('Building, hauling, making things. The earthquake some years before had left plenty to mend.', 'Construye, carga, fabrica. El terremoto de unos años antes había dejado mucho que reparar.'),
      L('Repairs were found half done all over the town, with heaps of lime and tools beside them.', 'Por toda la ciudad se hallaron obras a medio hacer, con montones de cal y herramientas al lado.')];
    case 'carrier': return [L('Carries wine, grain and wood from the gates to the shops.', 'Lleva vino, grano y leña desde las puertas hasta las tiendas.'),
      L('One of the painted election notices is from the sack carriers.', 'Uno de los avisos electorales pintados es de los cargadores de sacos.')];
    case 'caller': return [L('Only citizens might wear the toga. It was heavy and hot, and kept for occasions such as calling on one’s patron at dawn.', 'Solo los ciudadanos podían llevar toga. Pesaba y daba calor, y se reservaba para ocasiones como la visita al patrono al amanecer.'),
      L('Stone benches still stand beside the doors of some big houses; callers may have waited there.', 'Junto a las puertas de algunas casas grandes quedan bancos de piedra; quizá allí esperaban las visitas.')];
    case 'townsman': return [L('Out on his own affairs: a notice to read, a friend to meet, something to buy.', 'Ocupado en sus asuntos: un aviso que leer, un amigo que ver, algo que comprar.'),
      L('People here wrote on the walls: thousands of greetings, prices, jokes and insults have been read.', 'Aquí la gente escribía en las paredes: se han leído miles de saludos, precios, chistes e insultos.')];
    case 'old': return [L('Few people lived to such an age.', 'Poca gente llegaba a esta edad.'),
      L('The skeletons found here show that some did grow old.', 'Los esqueletos hallados aquí muestran que algunos llegaban a viejos.')];
    case 'water': return [L('Several times a day, for a household without water of its own. In the big houses it was probably above all the enslaved who were sent.', 'Varias veces al día, para una casa sin agua propia. En las casas grandes probablemente mandaban sobre todo a los esclavizados.'),
      L('The stone of the fountains is worn hollow where people leaned on it to fill their jugs.', 'La piedra de las fuentes está gastada donde la gente se apoyaba para llenar los cántaros.')];
    case 'woman': return [L('Women here ran bars, wove for a living and lent money. They backed candidates by name, though they could not vote.', 'Aquí las mujeres llevaban tabernas, tejían para ganarse la vida y prestaban dinero. Apoyaban a candidatos con su nombre, aunque no podían votar.'),
      L('Painted beside one bar are the names of women who probably worked there, asking for votes: Aegle, Maria, Zmyrina.', 'Junto a una taberna están pintados los nombres de mujeres que probablemente trabajaban allí, pidiendo el voto: Aegle, María, Esmirina.')];
    case 'matron': return [L('The long dress over her tunic is the stola, which showed a married citizen.', 'El vestido largo sobre la túnica es la estola, que distinguía a la ciudadana casada.'),
      L('Eumachia, a priestess, paid for one of the largest buildings on the forum. The fullers set up her statue there.', 'Eumaquia, una sacerdotisa, pagó uno de los mayores edificios del foro. Los bataneros pusieron allí su estatua.')];
    case 'drinker': return [L('Warm wine, dice and talk after the day’s work.', 'Vino caliente, dados y charla después del trabajo.'),
      L('Scenes painted in one bar show two men quarrelling over dice; the landlord tells them to fight outside.', 'Unas escenas pintadas en una taberna muestran a dos hombres que riñen por los dados; el tabernero les dice que se peleen fuera.')];
    case 'teacher': return [L('Reading, writing and sums in the open air, for small fees. Many teachers had been enslaved, or still were.', 'Lectura, escritura y cuentas al aire libre, por poco dinero. Muchos maestros habían sido esclavos, o lo eran todavía.'),
      L('A painting from the house of Julia Felix shows such a class, and a boy being beaten.', 'Una pintura de la casa de Julia Félix muestra una clase así, y a un niño al que azotan.')];
    case 'pupil': return [L('Class starts at sunrise and goes on till near noon.', 'La clase empieza al salir el sol y dura casi hasta el mediodía.'),
      L('Alphabets scratched into the walls have been found all over the town.', 'Por toda la ciudad se han hallado abecedarios arañados en las paredes.')];
    case 'errand': return [L('Sent with a message, or for oil for the lamp. Work began early for most children.', 'Con un mensaje, o por aceite para la lámpara. Para la mayoría de los niños el trabajo empezaba pronto.'),
      L('Whoever was born to an enslaved mother was enslaved from birth; there was a word for it, verna.', 'Quien nacía de una madre esclavizada era esclavo desde que nacía; había una palabra para ello, verna.')];
    case 'player': return [L('Until somebody calls.', 'Hasta que alguien llame.'),
      L('Children’s drawings in charcoal, of gladiators and animals, were found low on a wall here.', 'En la parte baja de una pared se hallaron dibujos infantiles al carbón, de gladiadores y animales.')];
    case 'names': return [L('He whispers the name of everyone they meet, so that the candidate can greet them as a friend.', 'Le susurra el nombre de cada persona que encuentran, para que el candidato la salude como a un amigo.'),
      L('The Romans had a word for this work: nomenclator.', 'Los romanos tenían una palabra para este trabajo: nomenclator.')];
    case 'friend': return [L('The more people went about with a candidate, the more he seemed to matter.', 'Cuanta más gente acompañaba a un candidato, más importante parecía.'),
      L('Some 2,500 painted election notices have been found in the town.', 'En la ciudad se han hallado unos 2500 avisos electorales pintados.')];
    case 'dealer': return [L('Grain came by sea and from the farms around, and was sold and measured by the forum.', 'El grano llegaba por mar y de las granjas de los alrededores, y se vendía y se medía junto al foro.'),
      L('The stone table with the town’s official measures stood in a niche by the forum. It is now in the museum in Naples.', 'La mesa de piedra con las medidas oficiales de la ciudad estaba en un nicho junto al foro. Hoy está en el museo de Nápoles.')];
    case 'doorman': return [L('He watches the street door: who comes in, who waits, who is sent away.', 'Vigila la puerta de la calle: quién entra, quién espera, a quién se despide.'),
      L('Some big houses have a small room beside the street door, which was probably his.', 'Algunas casas grandes tienen un cuartito junto a la puerta de la calle, que probablemente era el suyo.')];
    case 'miller': return [L('He pushes the mill round with the donkey, for hours, and sees to the grain and the flour.', 'Empuja el molino con el burro, durante horas, y se ocupa del grano y de la harina.'),
      L('In a bakery dug in 2023 the only way out from the mills led through the owner’s house, and the few windows were barred: the people who worked there were not free to go.', 'En una panadería excavada en 2023, la única salida desde los molinos pasaba por la casa del dueño, y las pocas ventanas tenían rejas: quienes trabajaban allí no podían irse.')];
    case 'leader': return [L('Brings wine, grain or bread on the animal’s back, also where no cart gets through.', 'Trae vino, grano o pan a lomos del animal, también por donde no pasa un carro.'), L('One of the painted election notices is from the mule drivers.', 'Uno de los avisos electorales pintados es de los muleros.')];
    case 'driver': return [L('In from the country with a pair of mules, and out again when the cart is empty.', 'Viene del campo con un par de mulas y vuelve cuando el carro está vacío.'), L('One of the painted election notices is from the mule drivers.', 'Uno de los avisos electorales pintados es de los muleros.')];
    case 'docker': return [L('Carries jars and sacks between ship and quay, one at a time, over the plank.', 'Lleva ánforas y sacos entre el barco y el muelle, de uno en uno, por la pasarela.'),
      L('Two election notices painted in Pompeii are from the sack carriers. How the work was done is shown on harbour reliefs from Portus, near Rome, over a century later.', 'Dos avisos electorales pintados en Pompeya son de los cargadores de sacos. Cómo se hacía el trabajo se ve en unos relieves portuarios de Portus, cerca de Roma, más de un siglo posteriores.')];
    case 'clerk': return [L('Notes down every jar and sack that crosses the plank, on a tablet covered with wax.', 'Anota cada ánfora y cada saco que cruza la pasarela, en una tablilla cubierta de cera.'),
      L('On a relief from Portus porters file past three men who seem to be writing the cargo down.', 'En un relieve de Portus, los cargadores desfilan ante tres hombres que parecen anotar la carga.')];
    case 'sailor': return [L('Crews waited in port for a cargo, or for the wind.', 'Las tripulaciones esperaban en el puerto una carga, o el viento.'),
      L('A Roman handbook gives 27 May to 14 September as the safe time to sail, and has the sea closed from 11 November to 10 March.', 'Un manual romano da como época segura para navegar del 27 de mayo al 14 de septiembre, y el mar cerrado del 11 de noviembre al 10 de marzo.')];
    case 'boatman': return [L('Rows people, ropes and small loads between the ships and the quay.', 'Lleva a remo personas, cabos y pequeñas cargas entre los barcos y el muelle.'),
      L('A boat some 9 m long was found on the ancient beach of Herculaneum.', 'En la antigua playa de Herculano se halló una barca de unos 9 m de largo.')];
    case 'netmender': return [L('Nets were hung on poles to dry, and mended on the beach.', 'Las redes se colgaban de unos postes para secarlas y se remendaban en la playa.'),
      L('Fish hooks, net weights and needles for mending nets were found in the towns round Vesuvius.', 'En las ciudades del entorno del Vesubio se hallaron anzuelos, pesas de red y agujas para remendarlas.')];
    case 'traveller': return [L('Into town with something to sell, or on the way home again.', 'Va a la ciudad con algo que vender, o ya de vuelta a casa.'),
      L('A list scratched on a wall in Pompeii gives the market days of the towns around. Pompeii’s own was Saturday.', 'Una lista grabada en una pared de Pompeya da los días de mercado de las ciudades vecinas. El de Pompeya era el sábado.')];
    case 'mourner': return [L('Families came to their dead with flowers, food and wine.', 'Las familias visitaban a sus muertos con flores, comida y vino.'),
      L('Some of the tombs have a pipe that leads down to the urn, for the wine poured out for the dead.', 'Algunas tumbas tienen un tubo que baja hasta la urna, para el vino que se vertía por los muertos.')];
    case 'pruner': return [L('Cuts back the wood of last year. In the early morning it is too cold for that: the work starts when the Sun is well up.', 'Corta la madera del año pasado. A primera hora hace demasiado frío: el trabajo empieza con el Sol ya alto.'),
      L('Pruning knives were found on the farms round Vesuvius.', 'En las granjas del entorno del Vesubio se hallaron podaderas.')];
    case 'digger': return [L('Turns the earth over with a hoe, to loosen it and to keep the weeds down.', 'Remueve la tierra con una azada, para soltarla y quitar las malas hierbas.'),
      L('Iron hoes of several shapes were found on the farms round Vesuvius.', 'En las granjas del entorno del Vesubio se hallaron azadas de hierro de varias formas.')];
    case 'weeder': return [L('Pulls the weeds out of the green wheat by hand.', 'Arranca a mano las malas hierbas del trigo verde.'),
      L('Columella has the corn hoed in winter, and weeded before it flowers.', 'Columela manda cavar el cereal en invierno y escardarlo antes de que florezca.')];
    case 'reaper': return [L('Holds the stalks in the left hand and cuts them half way up with the right. One person cuts about a quarter of a hectare a day.', 'Sujeta los tallos con la mano izquierda y los corta a media altura con la derecha. Una persona siega alrededor de un cuarto de hectárea al día.'),
      L('Varro, a century earlier, describes three ways of reaping. This one was the custom round Rome.', 'Varrón, un siglo antes, describe tres maneras de segar. Esta era la costumbre en torno a Roma.')];
    case 'binder': return [L('Behind the reapers the stalks are bound into sheaves and set up to dry.', 'Detrás de los segadores, los tallos se atan en gavillas y se dejan secar de pie.'),
      L('Then animals trod out the grain on a round floor. One of these was found at the farm of Villa Regina.', 'Después los animales trillaban el grano en una era redonda. En la granja de Villa Regina se halló una.')];
    case 'vintager': return [L('For the grape harvest farms took on extra hands: free people, paid for the job.', 'Para la vendimia, las granjas contrataban más manos: gente libre, pagada por ese trabajo.'),
      L('Columella wants the bunches cut with small knives, not torn off by hand.', 'Columela quiere que los racimos se corten con cuchillos pequeños y no se arranquen a mano.')];
    case 'grapes': return [L('Takes the full baskets to where the grapes are trodden.', 'Lleva las cestas llenas a donde se pisa la uva.'),
      L('At the farm of Villa Regina the juice went into eighteen jars sunk into the ground of the yard.', 'En la granja de Villa Regina, el mosto iba a dieciocho tinajas hundidas en el suelo del patio.')];
    case 'treader': return [L('First the grapes are trodden. What is left then goes under the press.', 'Primero se pisa la uva. Lo que queda va después a la prensa.'),
      L('Roman reliefs and mosaics show men treading grapes side by side in a trough.', 'Relieves y mosaicos romanos muestran a hombres pisando la uva codo con codo en una pila.')];
    case 'plucker': return [L('Fruit was sold fresh in town, or dried for the winter.', 'La fruta se vendía fresca en la ciudad, o se secaba para el invierno.'),
      L('Figs, walnuts, almonds and dates, turned to charcoal, were found in the town.', 'En la ciudad se hallaron higos, nueces, almendras y dátiles carbonizados.')];
    case 'olives': return [L('The last olives of the season. Those picked by hand are better than those beaten off the tree, says Varro.', 'Las últimas aceitunas de la temporada. Las recogidas a mano son mejores que las que se varean, dice Varrón.'),
      L('A glass bottle in the museum in Naples still holds olive oil from the time of the eruption.', 'Una botella de vidrio del museo de Nápoles conserva todavía aceite de oliva de la época de la erupción.')];
    case 'ploughman': return [L('Columella’s rules for him: never stop in the middle of a furrow, use the voice more than the whip, and let the oxen rest at the turn.', 'Las reglas de Columela para él: no parar nunca a mitad de surco, usar más la voz que el látigo y dejar descansar a los bueyes en la vuelta.'),
      L('In Campania, where the soil is light, donkeys pulled the plough too, writes Varro.', 'En Campania, donde la tierra es ligera, también tiraban del arado los burros, escribe Varrón.')];
    case 'shepherd': return [L('Sheep gave wool, milk and cheese, and dung for the fields.', 'Las ovejas daban lana, leche y queso, y estiércol para los campos.'),
      L('In the great earthquake before the eruption a flock of 600 sheep died in the country round Pompeii, writes Seneca.', 'En el gran terremoto anterior a la erupción murió un rebaño de 600 ovejas en la comarca de Pompeya, escribe Séneca.')];
    case 'gardener': return [L('Digs, plants and waters the beds, all year round.', 'Cava, planta y riega los bancales, todo el año.'),
      L('Columella names the gardens of Stabiae and Vesuvius, and those in the marsh by Pompeii’s salt works.', 'Columela nombra las huertas de Estabia y del Vesubio, y las del pantano junto a las salinas de Pompeya.')];
    case 'steward': return [L('Runs the farm for an owner who lives in town: shares out the work and keeps the accounts.', 'Lleva la granja para un dueño que vive en la ciudad: reparte el trabajo y hace las cuentas.'),
      L('In the Villa of the Mysteries a seal was found with the name of Lucius Istacidius Zosimus, a freedman who may have run it.', 'En la Villa de los Misterios se halló un sello con el nombre de Lucio Istacidio Zósimo, un liberto que quizá la administraba.')];
    case 'farmhand': return [L('There is always something to do: sweep the yard, draw water, see to the jars.', 'Siempre hay algo que hacer: barrer el patio, sacar agua, cuidar las tinajas.'),
      L('In 2021 a room of 16 m² was found in a villa north of Pompeii, with three beds, a chest and stored jars: probably where enslaved people slept.', 'En 2021 se halló en una villa al norte de Pompeya un cuarto de 16 m² con tres camas, un arcón y ánforas guardadas: probablemente dormían allí personas esclavizadas.')];
    case 'merchant': case 'bather': case 'fireman': case 'tenant': case 'life': return ['', ''];
  }
}

/** What someone is doing, in a few words. */
export function nowLine(st: Stay, walking: boolean): string {
  if (walking) return st.with === 'jug' ? L('On the way with a water jug', 'En camino con un cántaro de agua') : st.with === 'bread' ? L('On the way home with the bread', 'De camino a casa con el pan') : st.do === 'in' ? L('On the way indoors', 'De camino a casa') : L('On the way', 'En camino');
  switch (st.do) {
    case 'in': return L('Indoors', 'Dentro');
    case 'counter': return L('At work', 'Trabajando');
    case 'look': return L('Looking at what there is', 'Mirando lo que hay');
    case 'talk': return L('Talking', 'Conversando');
    case 'listen': return L('Listening', 'Escuchando');
    case 'nuts': return L('Playing with nuts', 'Jugando con nueces');
    case 'ball': return L('Playing ball', 'Jugando a la pelota');
    case 'tag': return L('Playing tag', 'Jugando a perseguirse');
    case 'sweep': return L('Sweeping', 'Barriendo');
    case 'tread': return L('Treading cloth', 'Pisar la tela');
    default: return st.rim ? L('Filling a jug', 'Llenando un cántaro') : L('Standing about', 'De pie, sin prisa');
  }
}

/** The card of someone in the street; `ostia`: with what has been found there. */
export function folkCard(role: Role, status: Status, soul?: Soul, now = '', ostia = false): { name: string; sub: string[]; text: string; today: string; note: string } {
  const all = about(role), own = ostia ? ostiaAbout(role) : [null, null], [text, found] = [own[0] ?? all[0], own[1] ?? all[1]];
  return {
    name: roleName(role, soul), sub: [statusName(status), now].filter(Boolean), text: [text, statusText(status)].filter(Boolean).join(' '), today: found,
    note: L('An invented person. Looks did not tell the enslaved from the free: the Senate once thought of giving slaves a dress of their own, Seneca writes, until it saw the danger that they might start counting the free.', 'Una persona inventada. El aspecto no distinguía a los esclavos de los libres: el Senado pensó una vez en darles un traje propio, cuenta Séneca, hasta que vio el peligro de que se pusieran a contar a los libres.'),
  };
}
