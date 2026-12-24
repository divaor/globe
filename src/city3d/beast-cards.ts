// What a tap on an animal or a cart of AD 79 tells (Phase 3, step 3, docs/pompeii-3d-plan.md, where the sources are).
import { L } from '../app/i18n';

export type BeastCard = 'cart' | 'tavern' | 'pack' | 'mill' | 'dog' | 'guard' | 'ox' | 'sheep';

export function beastCard(of: BeastCard): { name: string; text: string; today: string; note: string } {
  switch (of) {
    case 'cart': return {
      name: L('A cart', 'Un carro'),
      text: L('Carts brought goods in from the country, here behind a pair of mules. Their iron tyres cut ruts into the paving, and the wheels passed on both sides of the stepping stones.', 'Los carros traían mercancías del campo, aquí tirados por un par de mulas. Sus llantas de hierro abrieron rodadas en el pavimento, y las ruedas pasaban a ambos lados de las piedras del paso.'),
      today: L('The ruts are still there, most of them 1.2 to 1.5 m apart.', 'Las rodadas siguen ahí, casi todas separadas entre 1,2 y 1,5 m.'),
      note: L('How it was built is reconstructed: of the cart in the House of Menander only iron parts and a few pieces of the wood survived.', 'Su forma está reconstruida: del carro de la Casa de Menandro solo quedaron las piezas de hierro y algunos trozos de madera.'),
    };
    case 'tavern': return {
      name: L('The wine cart', 'El carro del vino'),
      text: L('A painting in this tavern showed a cart bringing wine, its mules resting unyoked. Here it stands by the door.', 'Una pintura de esta taberna mostraba un carro que traía vino, con las mulas descansando desuncidas. Aquí está, junto a la puerta.'),
      today: L('The painting can no longer be made out; drawings from the 1820s show what it was.', 'La pintura ya no se distingue; unos dibujos de la década de 1820 muestran cómo era.'),
      note: '',
    };
    case 'pack': return {
      name: L('A pack animal', 'Un animal de carga'),
      text: L('Donkeys and mules carried wine, grain and bread, also through the lanes too narrow for a cart.', 'Burros y mulas llevaban vino, grano y pan, también por los callejones demasiado estrechos para un carro.'),
      today: L('Five such animals were found in the stable of the bakery of the Chaste Lovers. Whether they carried its bread or turned its mills is still debated.', 'En el establo de la panadería de los Amantes Castos se hallaron cinco animales así. Aún se discute si llevaban el pan o movían los molinos.'),
      note: '',
    };
    case 'mill': return {
      name: L('A flour mill', 'Un molino de harina'),
      text: L('A blindfolded donkey and a man, enslaved, push the upper stone round; the grain runs down between the two stones and comes out below as flour. There was hardly room to walk: in one bakery 60 to 85 cm between mill and wall.', 'Un burro con los ojos vendados y un hombre esclavizado hacen girar la piedra de arriba; el grano baja entre las dos piedras y sale por debajo hecho harina. Apenas había sitio para andar: en una panadería, entre 60 y 85 cm del molino a la pared.'),
      today: L('Many of the stones still stand in the bakeries. In one, dug in 2023, the ring the animals walked is cut into the basalt floor.', 'Muchas de las piedras siguen en pie en las panaderías. En una, excavada en 2023, el círculo que recorrían los animales está tallado en el suelo de basalto.'),
      note: L('The wooden frame is reconstructed; only the stones survived.', 'El armazón de madera está reconstruido; solo se conservaron las piedras.'),
    };
    case 'dog': return {
      name: L('A dog', 'Un perro'),
      text: L('Dogs were part of the town. The House of the Tragic Poet has one in mosaic at its entrance, with the words CAVE CANEM, “beware of the dog”.', 'Los perros eran parte de la ciudad. La Casa del Poeta Trágico tiene uno en mosaico a la entrada, con las palabras CAVE CANEM, «cuidado con el perro».'),
      today: L('Strays lived among the ruins until a few years ago; the last of them, Argo, died in January 2024.', 'Hasta hace pocos años vivían perros callejeros entre las ruinas; el último, Argo, murió en enero de 2024.'),
      note: '',
    };
    case 'ox': return {
      name: L('Oxen', 'Bueyes'),
      text: L('They worked in pairs that knew each other, under one yoke. Columella has Campania’s as mostly small and white, and good for the work and the soil there.', 'Trabajaban en parejas que se conocían, bajo un mismo yugo. Según Columela, los de Campania eran casi todos pequeños y blancos, y buenos para el trabajo y la tierra de allí.'),
      today: L('Large grey-white oxen are still bred in Italy, but few of them plough.', 'En Italia todavía se crían grandes bueyes de color blanco grisáceo, pero pocos aran.'),
      note: L('The plough is an ard, which scores the ground and does not turn it over. Its shape follows Roman pictures and models.', 'El arado es de tipo simple: abre la tierra sin voltearla. Su forma sigue imágenes y modelos romanos.'),
    };
    case 'sheep': return {
      name: L('Sheep', 'Ovejas'),
      text: L('Small ones, white, brown and black. Wool was often woven in its own colours, undyed.', 'Pequeñas, blancas, pardas y negras. La lana se tejía a menudo en sus propios colores, sin teñir.'),
      today: L('In the great earthquake before the eruption a flock of 600 sheep died in the country round Pompeii, writes Seneca.', 'En el gran terremoto anterior a la erupción murió un rebaño de 600 ovejas en la comarca de Pompeya, escribe Séneca.'),
      note: '',
    };
    case 'guard': return {
      name: L('A guard dog', 'Un perro guardián'),
      text: L('Chained inside the door of a big house, to watch who came in.', 'Encadenado tras la puerta de una casa grande, para vigilar quién entraba.'),
      today: L('In 1874 one was found in the House of Vesonius Primus. It had died at the entrance, on its chain; the plaster cast shows its collar with two bronze rings.', 'En 1874 se halló uno en la Casa de Vesonio Primo. Había muerto a la entrada, encadenado; el vaciado de yeso muestra su collar con dos anillas de bronce.'),
      note: '',
    };
  }
}
