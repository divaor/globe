# Breeds of the world

Where each breed of a tamed animal began, when and why it was bred, which animals it came from and how it changed:
the map filters of **Animals we tamed and bred** (Time travel). v0.77.0 has the dogs (`dogs/`); v0.78.0 the horses and
ponies (`horses/`, `"animal": "horse"`) and the pack animals (`pack/`, `"animal": "pack"`: donkeys, mules, camels,
llamas, alpacas and reindeer); v0.79.0 the farm animals: cattle (`cattle/`, with the zebu, the yak and the water buffalo),
sheep and goats (`sheep/`, `"animal": "sheep"`) and pigs and poultry (`farmyard/`, `"animal": "farmyard"`: pigs,
chickens, ducks, geese, turkeys, guinea fowl and quail); v0.80.0 the pets: cats (`cats/`, `"animal": "cat"`), rabbits and
small pets (`smallpets/`, `"animal": "smallpet"`: rabbits, guinea pigs, hamsters, rats, mice, gerbils, chinchillas and
ferrets), pigeons and cage birds (`birds/`, `"animal": "bird"`: pigeons, canaries, budgerigars and finches) and fish
(`fish/`, `"animal": "fish"`: goldfish, koi, carp and aquarium fish). A fish or a cage bird has varieties more than
breeds; the atlas calls them breeds all the same.

One folder per animal (`dogs/`), one file per region of the world in it (`dogs/british-isles.json`...), checked and
joined into `public/data/breeds-atlas/<animal>.json` by `build-atlas.mjs` (`--check` in CI).

```sh
node scripts/data/breeds-atlas/build-atlas.mjs            # check and write public/data/breeds-atlas/
node scripts/data/breeds-atlas/build-atlas.mjs --check    # CI: the sources are valid and the output is up to date
```

## A file

```jsonc
{
  "animal": "dog",
  "region": { "en": "Britain and Ireland", "es": "Gran Bretaña e Irlanda" },
  "breeds": [
    {
      "id": "border-collie",                  // lowercase, hyphens; the same id wherever the breed is named
      "qid": "Q38708",                        // its Wikidata item
      "img": "Border Collie 600.jpg",         // optional: its picture, a Wikimedia Commons file (Wikidata's P18); else
                                              // the card asks Wikidata for one live
      "name": { "en": "Border Collie", "es": "Border collie" },
      "aka": { "en": ["Scotch Sheep Dog"], "es": [] },          // optional: other names (searched)
      "type": "herding",                      // its group (see below)
      "at": [-2.79, 55.55],                   // [lon, lat]: where the breed took shape (a town, an estate, a valley)
      "place": { "en": "The Scottish Borders, Scotland", "es": "Los Borders escoceses, Escocia" },
      "country": "GBR",                       // where that place is today (ISO A3, as public/data/base/countries-meta.json)
      "from": 1873,                           // the year it took shape or was first recorded as a breed; BC negative
      "when": { "en": "1870s–1910s", "es": "Década de 1870 a 1910" },   // optional: a span, or "Ancient", if the year alone misleads
      "bredFor": { "en": "Herding sheep on the hills", "es": "Arrear ovejas en las colinas" },
      "parents": ["old-hemp"],                // optional: ids of breeds of the atlas it came from
      "ancestry": { "en": "Local farm collies of the Borders", "es": "Collies de granja de los Borders" },  // optional: what it came from, in words
      "text": { "en": "...", "es": "..." },   // its history: who bred it, where, when and how (2-4 sentences)
      "changed": { "en": "...", "es": "..." },// how it changed: looks, size, coat, health, the job it does now (1-3 sentences)
      "moments": [                            // optional: dated turns of its story, oldest first (up to 6)
        { "year": 1873, "en": "First sheepdog trial, at Bala in Wales", "es": "Primera prueba de perros pastores, en Bala, Gales" }
      ],
      "status": "common",                     // common | rare | vulnerable | lost | revived
      "lost": 1890,                           // only for status "lost": about when the last ones died
      "fci": 297,                             // optional: its FCI standard number
      "akc": "border-collie",                 // optional: its American Kennel Club id (P13890 on Wikidata)
      "wp": 62,                               // how many Wikipedias have an article on it (from Wikidata): its fame
      "wiki": { "en": "Border Collie", "es": "Border collie" }   // Wikipedia titles; "" where there is no article
    }
  ]
}
```

## Groups (`type`)

The FCI's ten groups, with the dachshunds among the scent hounds and room for the dogs no kennel club lists:

| `type` | Group | FCI |
|---|---|---|
| `herding` | Sheepdogs and cattle dogs (collies, shepherds, heelers, corgis) | 1 |
| `guardian` | Mastiffs, flock guardians and mountain dogs (molossers, bulldogs, the Swiss mountain dogs) | 2 (sections 2–3) |
| `pinscher` | Pinschers and schnauzers | 2 (section 1) |
| `terrier` | Terriers | 3 |
| `spitz` | Spitz, sled dogs and primitive types (huskies, laikas, Japanese breeds, basenjis) | 5 |
| `scenthound` | Scent hounds and dachshunds (foxhounds, bloodhounds, bassets, coonhounds) | 4, 6 |
| `pointer` | Pointers and setters | 7 |
| `retriever` | Retrievers, spaniels and water dogs | 8 |
| `companion` | Companion and toy dogs (bred to be with people), and today's crossbreeds such as the Labradoodle | 9 |
| `sighthound` | Sighthounds (greyhounds, salukis, borzois) | 10 |
| `landrace` | Village dogs and landraces no kennel club shaped (Indian pariah dog, Africanis, Kurī) | — |

### Horses and ponies (`horses/`)

| `type` | Group |
|---|---|
| `oriental` | Arabians and desert horses, the "hot bloods" (Arabian, Barb, Akhal-Teke, Turkoman, Kathiawari, Marwari) |
| `racing` | Thoroughbreds and racehorses (Thoroughbred, Anglo-Arab, Standardbred and the trotters, Orlov Trotter) |
| `warmblood` | Warmbloods and sport horses (Hanoverian, Holsteiner, Trakehner, KWPN, Selle Français, Irish Sport Horse) |
| `baroque` | Iberian and baroque horses (Andalusian, Lusitano, Lipizzaner, Kladruber, Friesian, Frederiksborg) |
| `draught` | Draught horses (Shire, Clydesdale, Percheron, Belgian, Suffolk Punch, Ardennais, Noriker) |
| `pony` | Ponies (Shetland, Welsh, Connemara, Exmoor, Haflinger, Fjord, Falabella) |
| `gaited` | Gaited and saddle horses (Tennessee Walking Horse, Saddlebred, Paso Fino, Peruvian Paso, Mangalarga Marchador) |
| `stock` | Ranch and stock horses (Quarter Horse, Appaloosa, Paint, Criollo, Australian Stock Horse, Camargue) |
| `native` | Steppe and native horses no stud book shaped for long (Mongolian, Kazakh, Yakut, Hucul, Konik, Tibetan) |
| `feral` | Wild and feral horses (Przewalski's horse, Mustang, Brumby, Namib Desert horse, Sable Island horse, Tarpan) |

### Pack animals (`pack/`)

| `type` | Group |
|---|---|
| `donkey` | Donkeys (Poitou, Andalusian, Catalan, Zamorano-Leonés, American Mammoth Jack, Miniature Mediterranean) |
| `hybrid` | Mules and other crosses (the mule, the hinny, the Poitevin mule, the cama) |
| `dromedary` | Dromedaries, the one-humped camels (Majaheem, Anafi, Bishari, Mehari, Bikaneri) |
| `bactrian` | Bactrian camels, the two-humped (Kalmyk, Mongolian, Kazakh Bactrian) |
| `llama` | Llamas (Ccara, Chaku) |
| `alpaca` | Alpacas (Huacaya, Suri) |
| `reindeer` | Reindeer (Nenets, Evenk, Chukotka, Even, the Sámi herds) |

### Cattle (`cattle/`)

Taurine cattle by their main use, then the humped and the other cattle:

| `type` | Group |
|---|---|
| `dairy` | Dairy cattle (Holstein Friesian, Jersey, Guernsey, Brown Swiss, Ayrshire, Montbéliarde) |
| `beef` | Beef cattle (Aberdeen Angus, Hereford, Charolais, Limousin, Belgian Blue, Wagyu) |
| `dual` | Dual-purpose and draught cattle: milk, meat and the plough (Shorthorn, Simmental, Normande, Chianina, Podolica) |
| `heritage` | Hill, island and heritage cattle (Highland, Galloway, Dexter, Kerry, White Park, Chillingham) |
| `fighting` | Fighting, sport and festival cattle (the Spanish fighting bull, the Camargue bull, the Hérens) |
| `criollo` | Criollo cattle of the Americas and their longhorns (Texas Longhorn, Criollo, Romosinuano, Florida Cracker) |
| `zebu` | Zebu, the humped cattle of India and their crosses (Gir, Sahiwal, Ongole, Nelore, Brahman) |
| `sanga` | African cattle: sanga and the other native breeds (Ankole, Boran, N'Dama, Nguni, Afrikaner, Kuri) |
| `yak` | Yaks and their crosses (the Tibetan, Mongolian and Tianzhu White yaks, the dzo) |
| `buffalo` | Water buffalo (Murrah, Nili-Ravi, the Mediterranean Italian buffalo, the swamp buffalo, the carabao) |
| `wild` | Tamed wild cattle and the aurochs brought back (the aurochs, Heck cattle, Tauros, the gayal, Bali cattle) |

### Sheep and goats (`sheep/`)

| `type` | Group |
|---|---|
| `finewool` | Fine-wool sheep: the Merinos (Spanish, Saxon, Rambouillet, Australian Merino, Booroola) |
| `longwool` | Longwool and lustre sheep (Leicester Longwool, Lincoln, Wensleydale, Romney, Cotswold, Border Leicester) |
| `meat` | Meat and Down sheep (Suffolk, Texel, Southdown, Hampshire Down, Dorset, Charollais, Île-de-France) |
| `hill` | Hill and mountain sheep (Scottish Blackface, Herdwick, Swaledale, Welsh Mountain, Cheviot, Churra) |
| `primitive` | Northern short-tailed and primitive sheep (Soay, North Ronaldsay, Icelandic, Shetland, Hebridean, Manx Loaghtan) |
| `fattail` | Fat-tailed and fat-rumped sheep (Awassi, Karakul, Tuj, Edilbaev, Damara, Somali) |
| `dairysheep` | Dairy sheep (East Friesian, Lacaune, Assaf, Manchega, Sarda, Chios) |
| `hair` | Hair sheep, which shed instead of being shorn (Dorper, Katahdin, Barbados Blackbelly, Pelibuey, Red Maasai) |
| `dairygoat` | Dairy goats (Saanen, Toggenburg, Alpine, Anglo-Nubian, Damascus, LaMancha, Murciano-Granadina) |
| `meatgoat` | Meat goats and village goats (Boer, Kiko, Black Bengal, Kalahari Red, the Spanish goat, the West African Dwarf) |
| `fibregoat` | Fibre goats: mohair and cashmere (Angora, Changthangi, the Inner Mongolian and the Zalaa Jinst White cashmere goats) |

### Pigs and poultry (`farmyard/`)

| `type` | Group |
|---|---|
| `pig` | Pigs for pork and bacon, the breeds of today's farms (Large White, Landrace, Duroc, Pietrain, Hampshire, Berkshire) |
| `heritagepig` | Lard, forest and heritage pigs (Mangalica, Iberian, Meishan, Gloucestershire Old Spots, Kunekune, Cinta Senese) |
| `layer` | Laying hens (Leghorn, Minorca, Ancona, Hamburg, Araucana, the hybrids of today's farms) |
| `table` | Table and dual-purpose chickens (Cornish, Plymouth Rock, Rhode Island Red, Orpington, Sussex, Brahma, Bresse) |
| `gamefowl` | Game fowl and long-crowers (Aseel, Shamo, Malay, Old English Game, Onagadori, Denizli) |
| `fancy` | Ornamental chickens and bantams (Silkie, Polish, Sebright, Frizzle, Ayam Cemani, Phoenix) |
| `duck` | Ducks (Pekin, Indian Runner, Khaki Campbell, Rouen, Aylesbury, Muscovy, Call duck) |
| `goose` | Geese (Toulouse, Embden, Chinese, African, Pilgrim, Sebastopol) |
| `turkey` | Turkeys (Broad Breasted White, Bronze, Narragansett, Bourbon Red, Norfolk Black) |
| `otherbird` | Guinea fowl and quail (the helmeted guinea fowl's farm breeds, the Japanese quail) |

### Cats (`cats/`)

| `type` | Group |
|---|---|
| `wild` | Wildcats and the first house cats (the African wildcat, the Cyprus burial, the cats of Egypt, the leopard cat of ancient China) |
| `natural` | Natural breeds of a land, shaped by place more than by breeders (Turkish Van, Turkish Angora, Korat, Sokoke, Aegean, Kurilian Bobtail, Dragon Li) |
| `longhair` | Longhaired cats (Persian, Maine Coon, Norwegian Forest Cat, Siberian, Ragdoll, Birman) |
| `shorthair` | Shorthaired cats (British Shorthair, American Shorthair, Chartreux, Russian Blue, Abyssinian, Exotic Shorthair) |
| `oriental` | Siamese and Oriental cats (Siamese, Burmese, Balinese, Oriental Shorthair, Tonkinese, Havana Brown) |
| `mutation` | Curly, hairless, folded, short-legged and tailless cats, each from one mutation (Devon and Cornish Rex, Sphynx, Scottish Fold, Munchkin, Manx, Japanese Bobtail) |
| `hybrid` | Wild hybrids and spotted cats (Bengal, Savannah, Chausie, Toyger, Ocicat, Pixie-bob) |

### Rabbits and small pets (`smallpets/`)

| `type` | Group |
|---|---|
| `rabbit` | Meat, fur and wool rabbits (New Zealand White, Californian, Flemish Giant, Champagne d'Argent, Rex, Angora) |
| `fancyrabbit` | Fancy and dwarf rabbits (Dutch, English Spot, Himalayan, Belgian Hare, Netherland Dwarf, Polish, Lionhead) |
| `lop` | Lop rabbits (English Lop, French Lop, Holland Lop, Mini Lop, Meissner Lop) |
| `cavy` | Guinea pigs (the cuy of the Andes, the Peruvian, Abyssinian, Teddy, Texel and Skinny guinea pigs) |
| `rodent` | Hamsters, rats, mice, gerbils and chinchillas (the Syrian hamster, the fancy rat, the Japanese fancy mouse, the Mongolian gerbil) |
| `ferret` | Ferrets, and the foxes and mink of the fur farms (the ferret, Belyaev's tame foxes, the ranch mink) |

### Pigeons and cage birds (`birds/`)

| `type` | Group |
|---|---|
| `homer` | Homing, racing and carrier pigeons (Racing Homer, English Carrier, Dragoon, Antwerp, Show Racer, Scandaroon) |
| `tumbler` | Tumblers, rollers and highflyers (Birmingham Roller, Oriental Roller, Parlor Roller, Tippler, Danzig Highflyer, Donek) |
| `pouter` | Pouters and croppers (English Pouter, Norwich Cropper, Brünner Pouter, Pigmy Pouter, Gaditano Pouter) |
| `fancypigeon` | Fancy pigeons: fantails, owls, frills, Jacobins, trumpeters, nuns and the others (Jacobin, Fantail, Old German Owl, Frillback, Modena, Lahore) |
| `utility` | Utility pigeons, bred for the table (King, Carneau, Strasser, Runt, Mondain, Hungarian Giant) |
| `canary` | Canaries: song, colour and type canaries (Harz Roller, Waterslager, Timbrado, the Red Factor, Border, Gloster, Norwich, Lizard) |
| `cagebird` | Budgerigars, finches and other cage birds (the budgerigar and the English budgie, the zebra finch, the Bengalese finch, the cockatiel, the lovebirds) |

### Fish (`fish/`)

| `type` | Group |
|---|---|
| `goldfish` | Common and single-tailed goldfish (the common goldfish, comet, shubunkin, wakin, jikin) |
| `fancygoldfish` | Fancy goldfish (fantail, oranda, ranchu, lionhead, telescope, bubble eye, celestial eye, pearlscale) |
| `koi` | Koi, the coloured carp of Niigata (Kōhaku, Taishō Sanke, Shōwa, Asagi, Shūsui, Ogon, Tanchō, Butterfly koi) |
| `food` | Carp and other farmed fish (the common carp of the Danube, the mirror carp, the Chinese carps, the GIFT tilapia, farmed salmon and trout) |
| `aquarium` | Fighting fish, guppies and other aquarium fish (the Siamese fighting fish, fancy guppies, swordtails, angelfish, discus, the GloFish) |

## Writing the entries

- **Where.** The place it took shape: the town, estate, valley or kennel, not just the country, and as precise as the
  sources allow (the Labrador Retriever: dogs from Newfoundland, made a breed on estates in southern England and the
  Scottish Borders; put it where the breed was made, and say where its forebears came from in `ancestry`). An
  ancient type goes where its oldest evidence is. `country` is where that point is today, and the checker makes sure
  the point is inside it.
- **When.** The year the sources give for the breed taking shape: the first record, the first breed club or standard,
  or the breeder's first litter. Say which in the text. For old types, the date of the oldest evidence and "about".
- **Be accurate about legends.** Many breed histories claim great age ("the dogs of the pharaohs") that DNA studies
  do not support: the Pharaoh Hound and Ibizan Hound are modern Mediterranean breeds, not dogs of ancient Egypt; most
  breeds took shape in the 1800s. Say what is legend and what is record.
- **How it changed.** Every entry says how the breed changed since it began: bigger or smaller, a shorter muzzle, a
  longer coat, a new colour, the job it lost (the Bulldog from bull-baiting to companion), the health problems that
  came with the show ring (flat faces, sloping backs), and breeds saved from near extinction after the wars.
- **Fair and plain.** British English and Latin American Spanish, in plain words for anyone. Spanish numbers have a
  space for thousands (10 000) and dates "a. C.". Breed names as the FCI or the breed's country writes them, and in
  Spanish as Spanish speakers say them (Pastor alemán, Labrador retriever, Galgo español).
- **Texts:** `text` at most about 420 characters, `changed` at most about 300, `bredFor` a short phrase.
