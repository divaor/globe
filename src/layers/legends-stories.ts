// Which big story (Time travel, Myths and legends, v0.104.0) tells a story of the map (v0.103.0), and where: the story, its
// step counted from 0, and the step's item. scripts/test/legends.mjs checks that each of them exists.
const T: Record<string, [string, number, string][]> = {
  'the-great-flood': [['mesopotamian-flood', 0, 'atrahasis-tablets'], ['yu-and-the-flood', 2, 'bin-gong-xu'], ['manu-and-the-fish', 3, 'manu-flood-brahmana'], ['noahs-ark', 4, 'genesis-flood'],
    ['deucalions-flood', 5, 'deucalion-opus'], ['five-suns', 7, 'sun-stone-four-suns'], ['bochica', 8, 'bochica-tequendama'], ['trentren-and-caicai', 8, 'trentren-caicai'], ['drowned-coasts', 14, 'ngurunderi-pages']],
  'how-the-world-began': [['marduk-and-tiamat', 1, 'enuma-elish'], ['garden-of-eden', 4, 'genesis-dust-and-breath'], ['pangu', 5, 'pangu-egg'], ['nuwa-mends-the-sky', 5, 'nuwa-yellow-earth'],
    ['yggdrasil', 7, 'voluspa-codex-regius'], ['people-of-maize', 8, 'popol-vuh-maize'], ['sky-woman', 9, 'sky-woman-wendat'], ['oduduwa-at-ife', 11, 'ife-cock-and-earth'], ['nommo-of-the-dogon', 11, 'ogotemmeli-griaule'],
    ['rangi-and-papa', 12, 'te-kore-rotorua']],
  'the-land-of-the-dead': [['inanna-in-the-underworld', 0, 'inanna-seven-gates'], ['osiris-and-isis', 1, 'papyrus-of-ani'], ['odysseus', 2, 'nekyia'], ['persephone', 2, 'vergina-persephone'], ['aeneas', 4, 'lake-avernus'],
    ['izanagi-and-izanami', 6, 'yomotsu-hirasaka'], ['hero-twins', 11, 'xibalba'], ['orpheus-and-eurydice', 13, 'orpheus-relief']],
  'lands-that-never-were': [['atlantis', 1, 'atlantis-plato'], ['prester-john', 3, 'prester-john-letter'], ['founding-of-tenochtitlan', 5, 'aztlan-codex-boturini'], ['el-dorado', 6, 'lake-guatavita'], ['ys', 9, 'ys'],
    ['lyonesse', 9, 'lyonesse'], ['kitezh', 9, 'kitezh'], ['queen-of-sheba', 10, 'ophir-sherd'], ['kumari-kandam', 11, 'kumari-kandam'], ['city-of-the-caesars', 12, 'city-of-the-caesars'], ['shambhala', 13, 'shambhala-guide']],
  'here-be-dragons': [['rainbow-serpent', 0, 'rainbow-serpent-arnhem'], ['baal-and-mot', 2, 'litan-leviathan'], ['golden-fleece', 4, 'douris-jason-cup'], ['quetzalcoatl', 5, 'teotihuacan-feathered-serpent'], ['nagas', 6, 'mucalinda'],
    ['preah-thong-and-neang-neak', 6, 'angkor-naga-bridge'], ['siegfried', 7, 'ramsund-carving'], ['beowulf', 7, 'beowulf-dragon'], ['wawel-dragon', 9, 'wawel-dragon-bones'], ['chinese-dragon', 10, 'chen-rong-nine-dragons'],
    ['red-dragon-of-wales', 15, 'welsh-dragon-flag']],
  'tricksters': [['loki', 2, 'lokasenna'], ['nasreddin', 4, 'nasreddin-tomb'], ['monkey-king', 6, 'journey-to-the-west-1592'], ['raven-steals-the-light', 9, 'raven-box-of-daylight'], ['anansi', 10, 'anansi'],
    ['maui-fishes-up-the-land', 11, 'te-rangikaheke'], ['hare-of-the-savanna', 12, 'leuk-the-hare'], ['coyote-and-the-monster', 13, 'phinney-nez-perce-texts'], ['saci', 15, 'saci-day']],
  'when-legends-remember': [['trojan-war', 0, 'troy-hisarlik'], ['sodom-and-gomorrah', 1, 'lots-cave'], ['typhon-under-etna', 3, 'typhon-under-etna'], ['bridge-of-the-gods', 4, 'bonneville-landslide'], ['namazu', 5, 'namazu-e'],
    ['thunderbird-and-whale', 6, 'thunderbird-and-whale'], ['llao-and-skell', 7, 'giiwas-crater-lake'], ['lake-bosumtwi', 8, 'lake-bosumtwi'], ['fire-from-the-sky-at-kaali', 8, 'kaali-crater'], ['roi-mata', 9, 'roi-mata-grave'],
    ['lakes-that-kill', 10, 'kom-lake-story'], ['pele', 12, 'kilauea-pele'], ['budj-bim', 14, 'budj-bim']],
  'king-arthur': [['king-arthur', 0, 'mount-badon'], ['merlin-and-stonehenge', 4, 'merlin']],
  'vampires-and-dracula': [['vampires', 5, 'petar-blagojevic'], ['dracula', 11, 'bram-stoker'], ['jiangshi', 12, 'mr-vampire'], ['pishtaco', 14, 'pishtaco']],
  'from-sea-serpents-to-bigfoot': [['kraken', 3, 'pontoppidan-kraken'], ['yeti', 9, 'khumjung-scalp'], ['loch-ness-monster', 10, 'nessie-1933'], ['mokele-mbembe', 11, 'mokele-mbembe'], ['sasquatch', 12, 'sasqets'],
    ['jersey-devil', 13, 'jersey-devil'], ['mothman', 13, 'mothman'], ['chupacabra', 14, 'chupacabra']],
};

export const LEGEND_STORIES = new Map(Object.entries(T).flatMap(([story, list]) => list.map(([legend, step, item]) => [legend, { story, step, item }] as const)));
