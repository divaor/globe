// Animals we tamed and bred on the map (v0.77.0; horses and pack animals v0.78.0; farm animals v0.79.0; pets v0.80.0).
// - Dog breeds, Horse breeds, the pack animals' breeds, Cattle, Sheep and goat, and Pig and poultry breeds, and the pets' (Cat
//   breeds, Rabbits and small pets, Pigeons and cage birds, Goldfish, koi and bred fish): every breed of an animal's breeds atlas
//   (data/breeds-atlas/<animal>.json, made by scripts/data/breeds-atlas/build-atlas.mjs) where it took shape, coloured by its group and sized by how well known
//   it is. At a past date (the Time machine) the breeds there were by then, the ones new at the time ringed; the lost
//   breeds are hollow, and gone after they died out. A tap opens its card: its picture, where, when and what for it was
//   bred, the breeds it came from and those made from it (tap to go), how it changed, and its Wikipedia article; the
//   lines to its forebears and offspring show on the map.
// - Where animals were tamed: every item of the Animals we tamed and bred stories (data/breeds/items.json) where it
//   happened: the sites where each animal was tamed, the breeders, clubs and shows; a tap opens its card and its story.
import { L } from '../../app/i18n';
import { loadJSON } from '../../data/store';
import { LC } from '../context';
import type { App } from '../../app/app';
import type { InfoRow, LayerDef, LayerHit, LayerInstance, LayerTapUi, LegendItem, RenderCtx } from '../types';
import { crowdOf, type Placed } from '../crowd';
import { begunBy, dateText, happeningAt, thenKey, thenPlace, thenYear } from '../../then/filters';
import { portrait } from '../../lives/born';
import { BIRD_GROUPS, BREED_STATUS, CAT_GROUPS, CATTLE_GROUPS, DOG_GROUPS, FARMYARD_GROUPS, FISH_GROUPS, HORSE_GROUPS, PACK_GROUPS, SHEEP_GROUPS, SMALLPET_GROUPS, breedName, breedPicture, breedWhen, breedYear, loadAtlas, pick2, type Atlas, type Breed, type BreedGroup } from '../breeds-data';
import { commons, summary, wikiHref, tx2, when, madeIn, sportWhen, NEW_RING, INVENTIONS_APART, inventionSize, type Cat, type SportItem } from './heritage';

let APP: App | null = null;
/** Each atlas's breeds (for the tamed map's cards), and a breed to select when a breeds map opens (by layer id). */
const atlasIds = new Map<string, Set<string>>();
const pendingBreed = new Map<string, string>();

// ---- Breeds of the world ------------------------------------------------------------------------------------------
const SHOW = (icon: string) => [
  { value: 'all', icon: '🐾', label: { en: 'All breeds', es: 'Todas las razas' } },
  { value: 'living', icon, label: { en: 'Breeds alive today', es: 'Razas que existen hoy' } },
  { value: 'saved', icon: '🛟', label: { en: 'Rare, and saved from dying out', es: 'Escasas, y salvadas de desaparecer' } },
  { value: 'lost', icon: '🪦', label: { en: 'Lost breeds', es: 'Razas desaparecidas' } },
];

/** A breeds layer of one animal (v0.77.0 the dogs; v0.78.0 the horses and the pack animals; v0.79.0 cattle, sheep
 *  and goats, pigs and poultry; v0.80.0 the pets: cats, rabbits and small pets, pigeons and cage birds, fish). */
function breedsLayer(animal: string, o: { id: string; icon: string; name: { en: string; es: string }; desc: { en: string; es: string }; keywords: string; groups: BreedGroup[]; title: (n: number, y: number | null) => string; from: number }): LayerDef {
  let atlas: Atlas | null = null;
  let byId = new Map<string, Breed>();
  let kids = new Map<string, Breed[]>();
  const groupOf = (b: Breed) => o.groups.find((g) => g.value === b.t) ?? o.groups[o.groups.length - 1];
  /** Alive at the Time machine's date: begun by then, and not yet died out. */
  const aliveThen = (b: Breed, y: number | null) => (y == null ? true : begunBy(b.y, y) && (b.l == null || b.l >= y));
  function shown(inst: LayerInstance): Breed[] {
    if (!atlas) return [];
    const g = String(inst.options.group ?? 'all'), show = String(inst.options.show ?? 'all'), y = thenYear();
    return atlas.breeds.filter((b) => (g === 'all' || b.t === g) && aliveThen(b, y)
      && (show === 'all' || (show === 'living' ? b.s !== 'lost' : show === 'lost' ? b.s === 'lost' : b.s === 'rare' || b.s === 'vulnerable' || b.s === 'revived')));
  }
  const fresh = (b: Breed) => happeningAt(b.y, null, thenYear());
  const there = (b: Breed) => thenPlace.at(b.at[0], b.at[1]);
  /** A dot's radius: bigger close in, and for the better known breeds. */
  const radius = (b: Breed, z: number) => Math.max(3, Math.min(8, 1.8 + z * 1.15)) * (0.8 + Math.min(1, b.wp / 70) * 0.55);
  const APART = 5;
  const dots = (rc: RenderCtx, inst: LayerInstance): Placed<Breed>[] =>
    crowdOf<Breed>(inst, APART).place(rc, () => shown(inst).filter((b) => there(b)), (b) => there(b)!, (b) => radius(b, rc.webZoom), (b) => 1 + b.wp / 10, `${inst.options.group ?? 'all'}|${inst.options.show ?? 'all'}|${thenKey()}`);

  /** The breed whose card is open: the lines to its forebears and offspring are drawn. */
  const selected = (inst: LayerInstance) => (inst.state.sel ? byId.get(inst.state.sel as string) ?? null : null);

  function card(b: Breed, ui: LayerTapUi, inst: LayerInstance) {
    inst.state.sel = b.id;
    LC.requestRender();
    const g = groupOf(b);
    const rows: InfoRow[] = [
      { label: L('Where', 'Dónde'), value: pick2(b.p), icon: '📍' },
      { label: L('Since', 'Desde'), value: breedWhen(b), icon: '📅' },
      { label: L('Bred for', 'Criada para'), value: pick2(b.f), icon: '🎯' },
    ];
    const parents = (b.pa ?? []).map((id) => byId.get(id)).filter((x): x is Breed => !!x);
    if (b.an) rows.push({ label: L('Came from', 'Viene de'), value: pick2(b.an), icon: '🧬' });
    else if (parents.length) rows.push({ label: L('Came from', 'Viene de'), value: parents.map(breedName).join(', '), icon: '🧬' });
    rows.push({ label: L('Today', 'Hoy'), value: b.s === 'lost' && b.l != null ? L('Lost: the last died about {0}', 'Desaparecida: los últimos murieron hacia {0}', breedYear(b.l)) : tx2(BREED_STATUS[b.s]), icon: b.s === 'lost' ? '🪦' : b.s === 'revived' ? '🛟' : b.s === 'common' ? '🐾' : '⚠️' });
    if (b.fci) rows.push({ label: 'FCI', value: L('Standard no. {0}', 'Estándar n.º {0}', b.fci), icon: '📜' });
    const notes = [pick2(b.tx), L('How it changed: {0}', 'Cómo cambió: {0}', pick2(b.ch))];
    for (const [y, en, es] of b.m ?? []) notes.push(`${breedYear(y)}: ${tx2({ en, es })}`);
    const links: { label: string; href?: string; onClick?: () => void }[] = [];
    const go = (x: Breed) => () => card(x, ui, inst);
    for (const p of parents) links.push({ label: `← ${breedName(p)}`, onClick: go(p) });
    for (const k of (kids.get(b.id) ?? []).slice(0, 8)) links.push({ label: `→ ${breedName(k)}`, onClick: go(k) });
    if (b.w[0] || b.w[1]) links.push({ label: 'Wikipedia', href: wikiHref({ en: b.w[0], es: b.w[1] }) });
    if (b.akc) links.push({ label: 'AKC', href: `https://www.akc.org/dog-breeds/${encodeURIComponent(b.akc)}/` });
    const fromWiki = () => (b.w[0] || b.w[1] ? summary({ en: b.w[0], es: b.w[1] }).then((x) => x?.thumb ?? null) : Promise.resolve(null));
    const pic = breedPicture(b);
    const image = pic ? Promise.resolve(pic) : b.q ? portrait(b.q, 480).then((u) => u ?? fromWiki()) : fromWiki();
    ui.card(g.icon, breedName(b), [`${g.icon} ${tx2(g.label)}`, tx2(o.name)].join(' · '), rows, links, notes, image);
  }

  const def: LayerDef = {
    id: o.id, category: 'fauna', icon: o.icon, kind: 'overlay', stackOrder: 4,
    name: o.name, desc: o.desc, keywords: o.keywords,
    credit: 'Breed clubs and kennel clubs (FCI, The Kennel Club, AKC) and the histories they cite; pictures from Wikidata and Wikimedia Commons',
    then: { what: { en: 'The breeds there were by then, with the ones new at the time ringed', es: 'Las razas que había hasta entonces, con anillo las que eran nuevas en ese momento' }, from: o.from },
    options: [
      { id: 'group', label: { en: 'Group', es: 'Grupo' }, type: 'select', default: 'all', choices: [
        { value: 'all', label: { en: 'All groups', es: 'Todos los grupos' }, icon: o.icon },
        ...o.groups.map(({ value, icon, label }) => ({ value, icon, label })),
      ] },
      { id: 'show', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: SHOW(o.icon) },
      { id: 'lines', label: { en: 'Lines to the breeds each came from', es: 'Líneas a las razas de las que viene cada una' }, type: 'toggle', default: false },
    ],
    async load() {
      if (atlas) return;
      atlas = await loadAtlas(animal);
      byId = new Map(atlas.breeds.map((b) => [b.id, b]));
      kids = new Map();
      for (const b of atlas.breeds) for (const p of b.pa ?? []) kids.set(p, [...(kids.get(p) ?? []), b]);
    },
    onOptionsChanged() { LC.requestRender(); },
    drawOverlay(rc, inst) {
      const pend = pendingBreed.get(o.id);
      if (pend && byId.has(pend)) { inst.state.sel = pend; pendingBreed.delete(o.id); }
      const { ctx } = rc;
      const list = dots(rc, inst);
      const crowd = crowdOf<Breed>(inst, APART);
      // The lines: to the breeds each came from (the option), and the open card's, brighter.
      const sel = selected(inst);
      const line = (a: Breed, b: Breed, colour: string, w: number) => {
        const pa = there(a), pb = there(b);
        if (!pa || !pb) return;
        ctx.beginPath(); rc.path({ type: 'LineString', coordinates: [pa, pb] } as never);
        ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.stroke();
      };
      if (inst.options.lines) {
        const on = new Set(list.map((d) => d.it));
        ctx.setLineDash([]);
        for (const b of on) for (const p of b.pa ?? []) { const q = byId.get(p); if (q && on.has(q)) line(q, b, rc.theme.dark ? 'rgba(232,238,247,0.28)' : 'rgba(28,34,46,0.25)', 1); }
      }
      if (sel) {
        for (const p of sel.pa ?? []) { const q = byId.get(p); if (q) line(q, sel, NEW_RING, 2.4); }
        for (const k of kids.get(sel.id) ?? []) line(sel, k, groupOf(k).color, 2);
      }
      crowd.leaders(rc, (b) => groupOf(b).color);
      for (const d of list) {
        const b = d.it, g = groupOf(b);
        if (fresh(b) || b === sel) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 3, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 2.5; ctx.setLineDash([]); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        if (b.s === 'lost') {
          ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.6)' : 'rgba(255,255,255,0.7)'; ctx.fill();
          ctx.setLineDash([2.5, 2]); ctx.strokeStyle = g.color; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
        } else {
          ctx.fillStyle = g.color; ctx.fill();
          ctx.strokeStyle = rc.theme.dark ? 'rgba(10,20,40,0.85)' : '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
        }
      }
    },
    labels(rc, inst) {
      if (rc.webZoom < 3.2) return;
      const crowd = crowdOf<Breed>(inst, APART);
      const sel = selected(inst);
      for (const d of dots(rc, inst)) {
        const b = d.it;
        crowd.name(rc, d, { text: breedName(b), sub: rc.webZoom >= 5 ? breedWhen(b) : undefined, priority: (b === sel ? 760 : fresh(b) ? 700 : 520) + Math.min(b.wp, 80), size: 10, weight: 650, color: rc.theme.label, halo: rc.theme.labelHalo, italic: b.s === 'lost' }, d.r + 7);
      }
    },
    legend(inst) {
      const list = shown(inst), y = thenYear();
      const items: LegendItem[] = [];
      const fresh_ = y == null ? 0 : list.filter(fresh).length;
      if (fresh_) items.push({ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', fresh_), shape: 'dot' });
      for (const g of o.groups) {
        const n = list.filter((b) => b.t === g.value).length;
        if (n) items.push({ color: g.color, label: `${tx2(g.label)} (${n})`, icon: g.icon, shape: 'dot' });
      }
      const lost = list.filter((b) => b.s === 'lost').length;
      if (lost) items.push({ color: '#9e9e9e', label: L('Hollow: lost breeds ({0})', 'Huecas: razas desaparecidas ({0})', lost), shape: 'dash' });
      return {
        kind: 'categories', items,
        title: o.title(list.length, y),
        note: L('Each where it took shape; the bigger, the better known. Tap one for its card: where it came from, what it was bred for and how it changed.', 'Cada una donde tomó forma; cuanto más grande, más conocida. Toca una para ver su ficha: de dónde viene, para qué se crió y cómo cambió.'),
      };
    },
    tap(_lon, _lat, inst, ui) {
      const b = crowdOf<Breed>(inst, APART).pick(ui);
      if (!b) { if (inst.state.sel) { inst.state.sel = null; LC.requestRender(); } return false; }
      card(b, ui, inst);
      return true;
    },
    searchHint: { en: 'breeds', es: 'razas' },
    async searchLoad() { await def.load!({} as never, {} as never); },
    search(match, inst) {
      const out: LayerHit[] = [];
      for (const b of atlas?.breeds ?? []) {
        const sc = Math.max(match(b.n[0]), match(b.n[1]), ...(b.k ? [...b.k[0], ...b.k[1]].map((n) => match(n) - 4) : [0]));
        if (sc <= 0) continue;
        const g = groupOf(b);
        out.push({ label: breedName(b), sub: [tx2(g.label), pick2(b.p), breedWhen(b)].join(' · '), icon: g.icon, lon: b.at[0], lat: b.at[1], score: sc + Math.min(5, b.wp / 15), wz: 8, dot: b,
          prepare: (i) => { if (!shown(i).includes(b)) { APP?.setOption(i.def.id, 'group', 'all'); APP?.setOption(i.def.id, 'show', 'all'); } },
          open: (ui) => card(b, ui, inst) });
      }
      return out.sort((a, b) => b.score - a.score).slice(0, 8);
    },
  };
  return def;
}

export const horseBreeds = breedsLayer('horse', {
  id: 'horse-breeds', icon: '🐎', groups: HORSE_GROUPS, from: -3500,
  name: { en: 'Horse breeds', es: 'Razas de caballos' },
  desc: { en: 'Where each horse and pony breed took shape, when and what for: Arabians, Thoroughbreds, warmbloods, Iberian horses, draught horses, ponies, gaited and ranch horses, and the wild and feral herds.', es: 'Dónde tomó forma cada raza de caballo y de poni, cuándo y para qué: árabes, pura sangre, caballos de deporte, caballos ibéricos, de tiro, ponis, caballos de paso y de rancho, y las manadas salvajes y cimarronas.' },
  keywords: 'horse horses pony ponies breed breeds stud book arabian thoroughbred warmblood draught draft shire percheron andalusian lipizzaner mustang quarter horse appaloosa criollo przewalski caballo caballos poni ponis yegua potro raza razas pura sangre arabe andaluz percheron mustang criollo',
  title: (n, y) => (y == null ? L('{0} horse breeds', '{0} razas de caballos', n) : L('{0} horse breeds by {1}', '{0} razas de caballos hasta {1}', n, dateText(y))),
});

export const packBreeds = breedsLayer('pack', {
  id: 'pack-breeds', icon: '🐪', groups: PACK_GROUPS, from: -3000,
  name: { en: 'Donkey, camel, llama and reindeer breeds', es: 'Razas de burros, camellos, llamas y renos' },
  desc: { en: 'Where the breeds of the pack animals took shape: donkeys and mules, one- and two-humped camels, llamas and alpacas, and the reindeer of the north.', es: 'Dónde tomaron forma las razas de los animales de carga: burros y mulas, camellos de una y dos jorobas, llamas y alpacas, y los renos del norte.' },
  keywords: 'donkey donkeys ass mule mules hinny camel camels dromedary bactrian llama llamas alpaca alpacas reindeer pack animal caravan burro burros asno mula mulas camello camellos dromedario bactriano llama alpaca reno renos animal de carga caravana',
  title: (n, y) => (y == null ? L('{0} breeds of pack animals', '{0} razas de animales de carga', n) : L('{0} breeds of pack animals by {1}', '{0} razas de animales de carga hasta {1}', n, dateText(y))),
});

export const cattleBreeds = breedsLayer('cattle', {
  id: 'cattle-breeds', icon: '🐄', groups: CATTLE_GROUPS, from: -8500,
  name: { en: 'Cattle breeds', es: 'Razas de ganado vacuno' },
  desc: { en: 'Where each breed of cattle took shape, when and what for: dairy and beef cattle, the plough oxen, the hill and island breeds, the fighting bulls, the criollo longhorns, the humped zebu, the African cattle, the yak and the water buffalo.', es: 'Dónde tomó forma cada raza de ganado vacuno, cuándo y para qué: vacas lecheras y de carne, bueyes de arado, razas de montaña y de islas, toros de lidia, el ganado criollo cuernilargo, el cebú con giba, el ganado africano, el yak y el búfalo de agua.' },
  keywords: 'cattle cow cows bull bulls ox oxen calf breed breeds herd book dairy beef holstein friesian jersey angus hereford charolais longhorn zebu brahman nelore yak buffalo water buffalo aurochs wagyu vaca vacas toro toros buey bueyes ternero raza razas ganado vacuno lechera carne cebu yak bufalo uro toro de lidia',
  title: (n, y) => (y == null ? L('{0} cattle breeds', '{0} razas de ganado vacuno', n) : L('{0} cattle breeds by {1}', '{0} razas de ganado vacuno hasta {1}', n, dateText(y))),
});

export const sheepBreeds = breedsLayer('sheep', {
  id: 'sheep-breeds', icon: '🐑', groups: SHEEP_GROUPS, from: -9000,
  name: { en: 'Sheep and goat breeds', es: 'Razas de ovejas y cabras' },
  desc: { en: 'Where each breed of sheep and goat took shape, when and what for: the Merinos and the longwools, meat, hill, island, fat-tailed, dairy and hair sheep, and the dairy, meat, mohair and cashmere goats.', es: 'Dónde tomó forma cada raza de oveja y de cabra, cuándo y para qué: los merinos y las ovejas de lana larga, ovejas de carne, de montaña, de islas, de cola gorda, lecheras y de pelo, y las cabras lecheras, de carne, de mohair y de cachemira.' },
  keywords: 'sheep ewe ram lamb wool fleece merino flock book breed breeds suffolk texel cheviot soay karakul awassi dorper goat goats kid nanny billy dairy goat saanen nubian boer angora mohair cashmere oveja ovejas carnero cordero lana vellon merino raza razas cabra cabras chivo cabrito lechera angora mohair cachemira',
  title: (n, y) => (y == null ? L('{0} sheep and goat breeds', '{0} razas de ovejas y cabras', n) : L('{0} sheep and goat breeds by {1}', '{0} razas de ovejas y cabras hasta {1}', n, dateText(y))),
});

export const farmyardBreeds = breedsLayer('farmyard', {
  id: 'farmyard-breeds', icon: '🐓', groups: FARMYARD_GROUPS, from: -8500,
  name: { en: 'Pig and poultry breeds', es: 'Razas de cerdos y aves de corral' },
  desc: { en: 'Where each breed of pig, chicken, duck, goose and turkey took shape, when and what for: pork, bacon and lard pigs, laying hens and table birds, game fowl and fancy bantams, and the ducks, geese, turkeys, guinea fowl and quail.', es: 'Dónde tomó forma cada raza de cerdo, gallina, pato, ganso y pavo, cuándo y para qué: cerdos de carne, de tocino y de manteca, gallinas ponedoras y pollos de carne, gallos de pelea y gallinas enanas de adorno, y los patos, gansos, pavos, gallinas de Guinea y codornices.' },
  keywords: 'pig pigs hog hogs boar sow piglet pork bacon lard breed breeds berkshire duroc large white landrace mangalica iberian meishan chicken chickens hen hens rooster cockerel poultry bantam leghorn silkie orpington duck ducks pekin runner goose geese turkey turkeys guinea fowl quail cerdo cerdos puerco chancho cochino jabali lechon cerdo iberico gallina gallinas gallo pollo aves de corral pato patos ganso gansos pavo pavos guajolote gallina de guinea codorniz raza razas',
  title: (n, y) => (y == null ? L('{0} pig and poultry breeds', '{0} razas de cerdos y aves de corral', n) : L('{0} pig and poultry breeds by {1}', '{0} razas de cerdos y aves de corral hasta {1}', n, dateText(y))),
});

export const catBreeds = breedsLayer('cat', {
  id: 'cat-breeds', icon: '🐈', groups: CAT_GROUPS, from: -7500,
  name: { en: 'Cat breeds', es: 'Razas de gatos' },
  desc: { en: 'Where each breed of cat took shape, when and how: the wildcats house cats come from, the natural breeds of a land, the longhairs and shorthairs of the cat shows, the Siamese and Oriental cats, the curly, hairless, folded and tailless mutations, and the wild hybrids.', es: 'Dónde tomó forma cada raza de gato, cuándo y cómo: los gatos monteses de los que vienen los domésticos, las razas naturales de una tierra, los gatos de pelo largo y de pelo corto de las exposiciones, los siameses y orientales, las mutaciones rizadas, sin pelo, de orejas plegadas y sin cola, y los híbridos con felinos salvajes.' },
  keywords: 'cat cats kitten kittens feline breed breeds cat fancy cat show persian siamese maine coon bengal sphynx ragdoll british shorthair norwegian forest abyssinian burmese scottish fold manx rex angora wildcat gato gatos gatito felino raza razas exposicion felina persa siames gato montes',
  title: (n, y) => (y == null ? L('{0} cat breeds', '{0} razas de gatos', n) : L('{0} cat breeds by {1}', '{0} razas de gatos hasta {1}', n, dateText(y))),
});

export const smallpetBreeds = breedsLayer('smallpet', {
  id: 'smallpet-breeds', icon: '🐇', groups: SMALLPET_GROUPS, from: -3000,
  name: { en: 'Rabbit and small-pet breeds', es: 'Razas de conejos y mascotas pequeñas' },
  desc: { en: 'Where each breed of rabbit, guinea pig and small pet took shape, when and what for: meat, fur and wool rabbits, fancy, dwarf and lop rabbits, the guinea pigs of the Andes, the hamsters, rats, mice, gerbils and chinchillas, and the ferrets.', es: 'Dónde tomó forma cada raza de conejo, cuy y mascota pequeña, cuándo y para qué: conejos de carne, de piel y de lana, conejos de exposición, enanos y belier, los cuyes de los Andes, los hámsteres, ratas, ratones, jerbos y chinchillas, y los hurones.' },
  keywords: 'rabbit rabbits bunny bunnies lop angora rex flemish giant netherland dwarf lionhead guinea pig guinea pigs cavy cavies cuy hamster hamsters rat rats mouse mice fancy rat fancy mouse gerbil gerbils chinchilla chinchillas ferret ferrets polecat mink silver fox breed breeds conejo conejos belier gigante de flandes cuy cuyes cobaya cobayo conejillo de indias hamster rata ratas raton ratones jerbo jerbos chinchilla huron hurones raza razas',
  title: (n, y) => (y == null ? L('{0} rabbit and small-pet breeds', '{0} razas de conejos y mascotas pequeñas', n) : L('{0} rabbit and small-pet breeds by {1}', '{0} razas de conejos y mascotas pequeñas hasta {1}', n, dateText(y))),
});

export const birdBreeds = breedsLayer('bird', {
  id: 'bird-breeds', icon: '🕊️', groups: BIRD_GROUPS, from: -3000,
  name: { en: 'Pigeon and cage-bird breeds', es: 'Razas de palomas y aves de jaula' },
  desc: { en: 'Where each breed of pigeon, canary and cage bird took shape, when and what for: homing and racing pigeons, tumblers and highflyers, pouters, fantails, owls and Jacobins, pigeons for the table, the canaries bred for song, colour and shape, and the budgerigars and finches.', es: 'Dónde tomó forma cada raza de paloma, canario y ave de jaula, cuándo y para qué: palomas mensajeras y de carreras, volteadoras y de alto vuelo, buchonas, colipavas, lechuzas y capuchinas, palomas de carne, los canarios criados por su canto, su color y su forma, y los periquitos y pinzones.' },
  keywords: 'pigeon pigeons dove doves homing pigeon racing pigeon carrier tumbler roller highflyer pouter cropper fantail jacobin owl frill pigeon fancy squab canary canaries budgerigar budgie budgies parakeet zebra finch bengalese finch society finch cockatiel lovebird cage bird breed breeds paloma palomas mensajera de carreras buchona colipava capuchina pichon canario canarios periquito periquitos perico diamante mandarin ninfa agaporni ave de jaula raza razas',
  title: (n, y) => (y == null ? L('{0} pigeon and cage-bird breeds', '{0} razas de palomas y aves de jaula', n) : L('{0} pigeon and cage-bird breeds by {1}', '{0} razas de palomas y aves de jaula hasta {1}', n, dateText(y))),
});

export const fishBreeds = breedsLayer('fish', {
  id: 'fish-breeds', icon: '🐟', groups: FISH_GROUPS, from: -1000,
  name: { en: 'Goldfish, koi and bred fish', es: 'Peces dorados, koi y peces de criadero' },
  desc: { en: 'Where each variety of goldfish, koi and bred fish took shape, when and how: the common and single-tailed goldfish, the fancy goldfish of China and Japan, the koi of Niigata, the carp and other fish farmed for food, and the fighting fish, guppies and other aquarium fish.', es: 'Dónde tomó forma cada variedad de pez dorado, koi y pez de criadero, cuándo y cómo: los peces dorados comunes y de cola simple, los de fantasía de China y Japón, los koi de Niigata, las carpas y otros peces criados para comer, y los peces luchadores, guppys y otros peces de acuario.' },
  keywords: 'fish goldfish koi nishikigoi carp mirror carp fancy goldfish oranda ranchu lionhead comet shubunkin telescope bubble eye celestial fantail veiltail kohaku sanke showa betta siamese fighting fish guppy guppies swordtail platy molly angelfish discus tilapia trout salmon fish farm aquarium pond pez peces pez dorado carpa koi carpa espejo pez luchador guppy pez de acuario acuario estanque piscifactoria trucha tilapia salmon variedad variedades',
  title: (n, y) => (y == null ? L('{0} goldfish, koi and bred fish', '{0} peces dorados, koi y peces de criadero', n) : L('{0} goldfish, koi and bred fish by {1}', '{0} peces dorados, koi y peces de criadero hasta {1}', n, dateText(y))),
});

export const dogBreeds = breedsLayer('dog', {
  id: 'dog-breeds', icon: '🐕', groups: DOG_GROUPS, from: -3200,
  name: { en: 'Dog breeds', es: 'Razas de perros' },
  desc: { en: 'Where each dog breed took shape, when and what for: herders, hounds, terriers, guardians, companions and the village dogs, and the breeds they came from.', es: 'Dónde tomó forma cada raza de perro, cuándo y para qué: pastores, sabuesos, terriers, guardianes, perros de compañía y perros de aldea, y las razas de las que vienen.' },
  keywords: 'dog dogs breed breeds puppy kennel club fci akc herding sheepdog collie shepherd hound terrier retriever spaniel pointer setter mastiff bulldog spitz husky sled poodle chihuahua greyhound dachshund perro perros raza razas cachorro pastor sabueso galgo lebrel mastin caniche',
  title: (n, y) => (y == null ? L('{0} dog breeds', '{0} razas de perros', n) : L('{0} dog breeds by {1}', '{0} razas de perros hasta {1}', n, dateText(y))),
});

// ---- Where animals were tamed (the stories' places) --------------------------------------------------------------
let tamedItems: SportItem[] = [];
let tamedCats = new Map<string, Cat>();
/** What an item is: a site, a breed, a person, a club or show, a book or study. */
const TAMED_KINDS: { value: string; icon: string; label: { en: string; es: string }; types: string[] }[] = [
  { value: 'site', icon: '🏺', label: { en: 'Sites and finds', es: 'Sitios y hallazgos' }, types: ['site', 'place', 'culture'] },
  { value: 'breed', icon: '🐾', label: { en: 'Breeds and animals', es: 'Razas y animales' }, types: ['breed', 'animal'] },
  { value: 'person', icon: '🧑', label: { en: 'Breeders and scientists', es: 'Criadores y científicos' }, types: ['person'] },
  { value: 'institution', icon: '🏆', label: { en: 'Clubs, shows and events', es: 'Clubes, exposiciones y sucesos' }, types: ['institution', 'event'] },
  { value: 'work', icon: '📜', label: { en: 'Books and studies', es: 'Libros y estudios' }, types: ['work', 'invention'] },
];
const tamedKindOf = (it: SportItem) => TAMED_KINDS.find((k) => k.types.includes(it.type ?? ''))?.value ?? 'site';
const tamedMade = new Map<SportItem, number>();
const tamedYear = (it: SportItem) => tamedMade.get(it) ?? tamedMade.set(it, madeIn(it)).get(it)!;
function shownTamed(inst: LayerInstance): SportItem[] {
  const animal = String(inst.options.animal ?? 'all'), kind = String(inst.options.kind ?? 'all'), y = thenYear();
  return tamedItems.filter((it) => (animal === 'all' || it.cat === animal) && (kind === 'all' || tamedKindOf(it) === kind) && begunBy(tamedYear(it), y));
}
const tamedNew = (it: SportItem) => happeningAt(tamedYear(it), null, thenYear());
const tamedThere = (it: SportItem) => thenPlace.at(it.at[0], it.at[1]);
const tamedDots = (rc: RenderCtx, inst: LayerInstance): Placed<SportItem>[] => {
  const r = inventionSize(rc.webZoom) * 0.5;
  return crowdOf<SportItem>(inst, INVENTIONS_APART).place(rc, () => shownTamed(inst).filter((it) => tamedThere(it)), (it) => tamedThere(it)!, () => r, (it) => (tamedNew(it) ? 2 * r : r), `${inst.options.animal ?? 'all'}|${inst.options.kind ?? 'all'}|${thenKey()}`);
};
/** The animals of scripts/data/breeds/_collection.json. */
const ANIMALS: [string, string, string, string][] = [
  ['dog', '🐕', 'Dogs', 'Perros'], ['horse', '🐎', 'Horses', 'Caballos'], ['donkey', '🫏', 'Donkeys and mules', 'Burros y mulas'], ['camel', '🐪', 'Camels', 'Camellos'],
  ['llama', '🦙', 'Llamas and alpacas', 'Llamas y alpacas'], ['cattle', '🐄', 'Cattle, zebu and yaks', 'Vacas, cebúes y yaks'], ['buffalo', '🐃', 'Water buffalo', 'Búfalos de agua'],
  ['sheep', '🐑', 'Sheep', 'Ovejas'], ['goat', '🐐', 'Goats', 'Cabras'], ['pig', '🐖', 'Pigs', 'Cerdos'], ['chicken', '🐓', 'Chickens', 'Gallinas'],
  ['duck', '🦆', 'Ducks and geese', 'Patos y gansos'], ['turkey', '🦃', 'Turkeys', 'Pavos'], ['reindeer', '🦌', 'Reindeer', 'Renos'], ['cat', '🐈', 'Cats', 'Gatos'],
  ['rabbit', '🐇', 'Rabbits', 'Conejos'], ['rodent', '🐹', 'Guinea pigs and other rodents', 'Cuyes y otros roedores'], ['bird', '🐦', 'Pigeons and cage birds', 'Palomas y aves de jaula'],
  ['fish', '🐟', 'Goldfish, koi and carp', 'Peces dorados, koi y carpas'], ['insect', '🐝', 'Bees and silkworms', 'Abejas y gusanos de seda'], ['other', '🐘', 'Other tamed animals', 'Otros animales amansados'],
];
export const tamedMap: LayerDef = {
  id: 'tamed', category: 'fauna', icon: '🐾', kind: 'overlay', stackOrder: 4,
  name: { en: 'Where animals were tamed', es: 'Dónde se domesticaron los animales' },
  desc: { en: 'Where each animal was first tamed, and the breeders, studs, clubs and shows that made its breeds, from the first dogs and horses to today.', es: 'Dónde se domesticó por primera vez cada animal, y los criadores, yeguadas, clubes y exposiciones que hicieron sus razas, de los primeros perros y caballos a hoy.' },
  keywords: 'domestication tamed taming animals breeding breeders dogs wolves horses cattle sheep goats pigs chickens cats kennel club dog show domesticacion domesticar animales cria criadores perros lobos caballos vacas ovejas cabras cerdos gallinas gatos exposicion canina',
  credit: 'The Animals we tamed and bred stories of Time travel (Wikipedia)',
  then: { what: { en: 'What had happened by then, with what was new at the time ringed', es: 'Lo que había pasado hasta entonces, con anillo lo que era nuevo en ese momento' }, from: -36000 },
  options: [
    { id: 'animal', label: { en: 'Animal', es: 'Animal' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'All animals', es: 'Todos los animales' }, icon: '🐾' },
      ...ANIMALS.map(([value, icon, en, es]) => ({ value, icon, label: { en, es } })),
    ] },
    { id: 'kind', label: { en: 'Show', es: 'Mostrar' }, type: 'select', default: 'all', choices: [
      { value: 'all', label: { en: 'Everything', es: 'Todo' }, icon: '🐾' },
      ...TAMED_KINDS.map(({ value, icon, label }) => ({ value, icon, label })),
    ] },
  ],
  async load() {
    if (tamedItems.length) return;
    const [items, index] = await Promise.all([
      loadJSON<{ items: SportItem[] }>('breeds/items.json'),
      loadJSON<{ categories?: Cat[] }>('breeds/index.json').catch(() => ({ categories: [] as Cat[] })),
    ]);
    for (const a of new Set(Object.values(BREED_MAPS).map(([, animal]) => animal))) void loadAtlas(a).then((x) => { atlasIds.set(a, new Set(x.breeds.map((b) => b.id))); }).catch(() => undefined);
    tamedItems = items.items;
    tamedMade.clear();
    tamedCats = new Map((index.categories ?? []).map((c) => [c.id, c]));
  },
  onOptionsChanged() { LC.requestRender(); },
  drawOverlay(rc, inst) {
    const { ctx } = rc;
    const size = inventionSize(rc.webZoom);
    ctx.font = `${size * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const colour = (it: SportItem) => tamedCats.get(it.cat)?.color ?? '#8d6e63';
    const dots = tamedDots(rc, inst);
    crowdOf<SportItem>(inst, INVENTIONS_APART).leaders(rc, colour);
    for (const d of dots) {
      if (tamedNew(d.it)) { ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5 + 3.5, 0, Math.PI * 2); ctx.strokeStyle = NEW_RING; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(d.x, d.y, size * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = rc.theme.dark ? 'rgba(10,20,40,0.72)' : 'rgba(255,255,255,0.85)'; ctx.fill();
      ctx.strokeStyle = colour(d.it); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = rc.theme.label; ctx.fillText(d.it.icon, d.x, d.y + 1);
    }
  },
  labels(rc, inst) {
    if (rc.webZoom < 3) return;
    const size = inventionSize(rc.webZoom);
    const crowd = crowdOf<SportItem>(inst, INVENTIONS_APART);
    for (const d of tamedDots(rc, inst)) {
      crowd.name(rc, d, { text: tx2(d.it.name), sub: when(d.it), priority: tamedNew(d.it) ? 700 : 600, size: 10.5, weight: 700, color: rc.theme.label, halo: rc.theme.labelHalo }, size * 0.8);
    }
  },
  legend(inst) {
    const shown = shownTamed(inst), n = shown.length, y = thenYear();
    const used = [...tamedCats.values()].filter((c) => shown.some((it) => it.cat === c.id));
    const fresh = y == null ? 0 : shown.filter(tamedNew).length;
    return {
      kind: 'categories', title: y == null ? L('{0} places in the story of tamed animals', '{0} lugares en la historia de los animales domésticos', n) : L('{0} places in the story of tamed animals by {1}', '{0} lugares en la historia de los animales domésticos hasta {1}', n, dateText(y)),
      items: [
        ...(fresh ? [{ color: NEW_RING, label: L('Ringed: new at the time ({0})', 'Con anillo: nuevos en ese momento ({0})', fresh), shape: 'dot' as const }] : []),
        ...used.map((c) => ({ color: c.color, label: tx2(c.name), icon: c.icon, shape: 'emoji' as const })),
      ],
      note: L('Where each animal was tamed, and where its breeders, clubs and shows were. Tap one for its card and its story.', 'Dónde se domesticó cada animal, y dónde estaban sus criadores, clubes y exposiciones. Toca uno para ver su ficha y su historia.'),
    };
  },
  tap(_lon, _lat, inst, ui) {
    const it = crowdOf<SportItem>(inst, INVENTIONS_APART).pick(ui);
    if (!it) return false;
    tamedCard(it, ui);
    return true;
  },
  searchHint: { en: 'domestication sites and breeders', es: 'sitios de domesticación y criadores' },
  async searchLoad() { await tamedMap.load!({} as never, {} as never); },
  search(match) {
    const out: LayerHit[] = [];
    for (const it of tamedItems) {
      const sc = Math.max(match(it.name.en), match(it.name.es));
      if (sc <= 0) continue;
      const cat = tamedCats.get(it.cat);
      out.push({ label: tx2(it.name), sub: [cat ? tx2(cat.name) : '', sportWhen(it), it.place ? tx2(it.place) : ''].filter(Boolean).join(' · '),
        icon: it.icon, lon: it.at[0], lat: it.at[1], score: sc, wz: 9, dot: it,
        prepare: (i) => { if (!shownTamed(i).includes(it)) { APP?.setOption(i.def.id, 'animal', 'all'); APP?.setOption(i.def.id, 'kind', 'all'); } },
        open: (ui) => tamedCard(it, ui) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  },
};

/** The breeds maps of the animals of the stories: their layer, their atlas and the map's name. */
const BREED_MAPS: Record<string, [string, string, { en: string; es: string }]> = {
  dog: ['dog-breeds', 'dog', dogBreeds.name], horse: ['horse-breeds', 'horse', horseBreeds.name],
  donkey: ['pack-breeds', 'pack', packBreeds.name], camel: ['pack-breeds', 'pack', packBreeds.name],
  llama: ['pack-breeds', 'pack', packBreeds.name], reindeer: ['pack-breeds', 'pack', packBreeds.name],
  cattle: ['cattle-breeds', 'cattle', cattleBreeds.name], buffalo: ['cattle-breeds', 'cattle', cattleBreeds.name],
  sheep: ['sheep-breeds', 'sheep', sheepBreeds.name], goat: ['sheep-breeds', 'sheep', sheepBreeds.name],
  pig: ['farmyard-breeds', 'farmyard', farmyardBreeds.name], chicken: ['farmyard-breeds', 'farmyard', farmyardBreeds.name],
  duck: ['farmyard-breeds', 'farmyard', farmyardBreeds.name], turkey: ['farmyard-breeds', 'farmyard', farmyardBreeds.name],
  cat: ['cat-breeds', 'cat', catBreeds.name], rabbit: ['smallpet-breeds', 'smallpet', smallpetBreeds.name],
  rodent: ['smallpet-breeds', 'smallpet', smallpetBreeds.name], bird: ['bird-breeds', 'bird', birdBreeds.name], fish: ['fish-breeds', 'fish', fishBreeds.name],
};

/** A tamed-animals item's card, which can open the story it comes from. */
function tamedCard(it: SportItem, ui: LayerTapUi) {
  const cat = tamedCats.get(it.cat);
  const k = tamedKindOf(it);
  const rows: InfoRow[] = [];
  if (cat) rows.push({ label: L('Animal', 'Animal'), value: tx2(cat.name), icon: cat.icon });
  if (it.life) rows.push({ label: L('Life', 'Vida'), value: `${when({ ...it, date: it.life[0] })}–${it.life[1] ? when({ ...it, date: it.life[1] }) : ''}`, icon: '📅' });
  else rows.push({ label: k === 'institution' && it.type === 'institution' ? L('Founded', 'Fundado') : L('When', 'Cuándo'), value: sportWhen(it), icon: '📅' });
  if (it.place) rows.push({ label: L('Where', 'Dónde'), value: tx2(it.place), icon: '📍' });
  if (it.by) rows.push({ label: L('By', 'De'), value: tx2(it.by), icon: '✍️' });
  const notes = [tx2(it.text), it.details ? tx2(it.details) : ''].filter(Boolean);
  const links: { label: string; href?: string; onClick?: () => void }[] = [];
  if (it.wiki) links.push({ label: 'Wikipedia', href: wikiHref(it.wiki) });
  links.push({ label: L('Open its story', 'Abrir su historia'), onClick: () => APP?.emit('open-story', 'breeds', it.story, it.step) });
  // A breed of a breeds atlas: its own filter, with its card.
  const map = BREED_MAPS[it.cat];
  if (it.type === 'breed' && it.id && map && atlasIds.get(map[1])?.has(it.id)) {
    const [layer, , label] = map, id = it.id;
    links.push({ label: L('On the {0} map', 'En el mapa de {0}', tx2(label)), onClick: () => { pendingBreed.set(layer, id); void APP?.activate(layer); LC.requestRender(); } });
  }
  const image = it.img ? Promise.resolve(commons(it.img)) : it.wiki ? summary(it.wiki).then((x) => x?.thumb ?? null) : undefined;
  ui.card(it.icon, tx2(it.name), [cat ? `${cat.icon} ${tx2(cat.name)}` : '', L('Animals we tamed and bred', 'Los animales que domesticamos y criamos')].filter(Boolean).join(' · '), rows, links, notes, image);
}

export default function register(app: App) {
  APP = app;
  app.register([dogBreeds, horseBreeds, packBreeds, cattleBreeds, sheepBreeds, farmyardBreeds, catBreeds, smallpetBreeds, birdBreeds, fishBreeds, tamedMap]);
}
