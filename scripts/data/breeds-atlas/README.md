# Breeds of the world

Where each breed of a tamed animal began, when and why it was bred, which animals it came from and how it changed:
the map filters of **Animals we tamed and bred** (Time travel). v0.77.0 has the dogs (`dogs/`); v0.78.0 the horses and
ponies (`horses/`, `"animal": "horse"`) and the pack animals (`pack/`, `"animal": "pack"`: donkeys, mules, camels,
llamas, alpacas and reindeer); farm animals and pets follow.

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
