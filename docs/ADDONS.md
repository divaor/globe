# Mundora add-ons: the complete guide

An **add-on** is a content pack that adds to Mundora:
- quizzes, daily challenges and guided tours;
- stories for Time travel;
- Fill the map sets and Master the world decks;
- map filters, on the Earth or on other worlds;
- achievements.

Anyone can make one, by hand or with an AI assistant, and share it as one file or one link. Everything an add-on adds is marked **Custom** in the app, so a reader always knows what is not Mundora's own.

This guide is for people and for AI models. Every field is explained, with its type, its default and an example.
- Ids you need (worlds, countries, stars, filters…) are listed in **[ADDONS-IDS.md](ADDONS-IDS.md)**.
- The same format as a JSON Schema is **[addon.schema.json](addon.schema.json)**.
- The checker is `node scripts/addons/check.mjs`; the app runs the same checks.

**Contents**
1. [Quick start](#1-quick-start)
2. [For AI assistants: how to write a pack](#2-for-ai-assistants-how-to-write-a-pack)
3. [The file: JSON or zip](#3-the-file-json-or-zip)
4. [Basics: ids, texts, points, worlds, dates, colours, media](#4-basics)
5. [The pack's head](#5-the-packs-head)
6. [Building blocks: categories, eras, places, items](#6-building-blocks-categories-eras-places-items)
7. [Views: where the screen goes (Earth, worlds, solar system, sky, galaxy)](#7-views)
8. [Quizzes](#8-quizzes)
9. [Questions made from items](#9-questions-made-from-items-generate)
10. [Daily challenges](#10-daily-challenges)
11. [Guided tours (with music and sounds)](#11-guided-tours)
12. [Stories (Time travel)](#12-stories-time-travel)
13. [Fill the map](#13-fill-the-map)
14. [Master the world decks](#14-master-the-world-decks)
15. [Filters (on the Earth and other worlds)](#15-filters)
16. [Achievements](#16-achievements)
17. [Space: planets, moons, the Sun, the sky](#17-space-planets-moons-the-sun-the-sky)
18. [Sounds and music](#18-sounds-and-music)
19. [Sharing, links and updates](#19-sharing-links-and-updates)
20. [Checking a pack](#20-checking-a-pack)
21. [Limits](#21-limits)
22. [Planning a big pack (example: a history of classical music)](#22-planning-a-big-pack)
23. [More ideas](#23-more-ideas)

---

## 1. Quick start

The smallest pack that does something, a quiz of two questions:

```json
{
  "mundora": 1,
  "id": "my-first-pack",
  "version": "1.0.0",
  "name": { "en": "My first pack", "es": "Mi primer paquete" },
  "quizzes": [
    {
      "id": "capitals",
      "name": "Two capitals",
      "questions": [
        { "q": "What is the capital of Austria?", "answer": "Vienna", "wrong": ["Salzburg", "Graz", "Linz"] },
        { "type": "tap", "q": "Tap Vienna on the map.", "at": [16.37, 48.21], "km": 100 }
      ]
    }
  ]
}
```

**To install it:**
1. Save it as `my-first-pack.json`.
2. In Mundora, open **Settings → Add-ons** (also under You in the menu) and tap **Install from a file**.
3. The app shows what the pack adds and any problems. Tap **Install**.

The quiz is now in **Learn → Quiz**, under **Custom**.

**Where everything shows up:**

| A pack's… | Shows in | Marked |
|---|---|---|
| `quizzes` | Learn → Quiz, top section "Custom" | Custom |
| `dailies` | Learn → Quiz (top) and **Today** (a line each) | Custom |
| `tours` | Learn → Guided tours, top section "Custom" | Custom |
| `stories` | Explore → Time travel, collection "Custom stories" | Custom |
| `fills` | Play → Fill the map, section "Custom" | Custom |
| `decks` | Play → Master the world, the deck list | Custom |
| `filters` (Earth) | Map → Filters, group "Add-ons" | Custom |
| `filters` (another world) | that world's bar, "Custom filters" | Custom |
| `achievements` | Learn → Your progress, under the pack's name | Custom |
| `items`, `places` | the search box, and Today's "On this day in your add-ons" | Custom |
| everything | Settings → Add-ons → the pack's page (**Open**) | Custom |

The pack's page lists everything it adds with a button for each, its achievements, its credits, and **Share**, **Save the file**, **Check for updates**, **Forget my progress** and **Remove**. A switch turns a pack off without removing it.

---

## 2. For AI assistants: how to write a pack

When asked to "make a Mundora add-on about X":

1. **Write one JSON object** in the format below. Output `addon.json`. If you have media files, also give a folder layout to zip: `addon.json` at the top, files under `media/`.
2. **Use only the fields in this guide.** Unknown fields are ignored, but a misspelt field (`"anwser"`) means the real one is missing.
3. **Look ids up; don't guess them.** Worlds, country codes (ISO alpha-3, `"AUT"` not `"AT"`), constellations, stars and filter ids are listed in [ADDONS-IDS.md](ADDONS-IDS.md).
4. **Points are `[longitude, latitude]`**, longitude first: `[16.37, 48.21]` is Vienna. Swapping them is the most common mistake; the checker catches most of it (latitude must be −90…90).
5. **Every id is unique in its list.** Use lower-case words with dashes: `"mozart"`, `"magic-flute"`.
6. **References must exist.**
   - `item`, `by`, `place`, `cat`, `era`, side ids, quiz ids in dailies and achievement targets all point to things defined in the same pack.
   - Define `categories`, `eras`, `places` and `items` first, then refer to them.
7. **Texts in every language you claim.** If `"languages": ["en", "es"]`, give `{"en": …, "es": …}` for every text. One string is fine for names that are the same everywhere ("Mozart").
8. **Facts must be right.**
   - Dates, places and attributions are shown as facts.
   - When unsure, leave the field out rather than invent it.
   - Never invent a Commons file name: a wrong name means a silent, broken sound or picture.
9. **Media must be free to share.**
   - Use files you made, or files with a free licence (public domain, CC0, CC BY, CC BY-SA), and give `by` and `license`.
   - Wikimedia Commons is the safest source: give `"commons:<exact file name>"`.
10. **Check it.** Run `node scripts/addons/check.mjs addon.json` (or the .zip) and fix every ERROR. Warnings are allowed but worth reading.
11. **Prefer many small, well-made pieces.** Several quizzes of 10 questions are better than one of 200. Short tours (6–12 stops) are better than long ones.

A model without a shell can still check its work against the [schema](addon.schema.json) and the [checklist](#20-checking-a-pack).

---

## 3. The file: JSON or zip

- **One JSON file** (`.json`): the whole pack. Pictures and sounds come from the web (`https://…`, `commons:…`) or inline `data:` addresses (small ones only).
- **A zip** (`.zip`): `addon.json` at the top (or inside one folder that holds everything), and its files beside it, under any folders.
  - Refer to them by path: `"media/aria.mp3"`, `"img/vienna.jpg"`, `"maps/empire.geojson"`.
  - Paths are letters, digits and `- _ . /`, case-sensitive, with no spaces.
  - Use Deflate (normal zip) or Store compression.

```
classical-music.zip
├── addon.json
└── media/
    ├── aria.mp3
    ├── mozart.jpg
    └── vienna-1800.geojson
```

**File types that work everywhere:**
- sounds: `.mp3` (best), `.m4a`, `.wav`; `.ogg` and `.opus` don't play on iPhones (Commons sounds are played as MP3 copies automatically);
- pictures: `.jpg`, `.png`, `.webp`, `.svg`, `.gif`;
- shapes: `.geojson` or `.json`.

---

## 4. Basics

### Ids
`"id"`: letters, digits, `-`, `_`, `.`, up to 80 characters, starting with a letter or digit, unique within its list.
- The pack's own `id` is stricter: 2–40 lower-case letters, digits and dashes (`"classical-music"`).
- A pack with the same id as an installed one replaces it (an update).

### Texts
A **Text** is either:
- one string, the same in every language: `"Mozart"`;
- an object by language: `{"en": "The Baroque", "es": "El Barroco", "pt": "O Barroco", "fr": "Le baroque", "de": "Der Barock"}`.

The app speaks `en`, `es`, `pt`, `fr` and `de`. A reader whose language is missing sees English, or else the first language given. Spanish is read by people in Latin America and Spain: write neutral Spanish.

Texts are plain text: no HTML, no Markdown. Keep them short.

| text | about |
|---|---|
| names | up to ~40 characters |
| questions | one sentence |
| tour stops and story steps | 2–5 sentences |
| `details` | a paragraph |

### Points and worlds
A **point** is `[longitude, latitude]` in degrees, east and north positive: `[16.37, 48.21]`.
- On other worlds the same: east-positive longitude from −180 to 180, planetocentric latitude.
- `"world"` names the world (default `"earth"`). The 21 worlds are listed in [ADDONS-IDS.md](ADDONS-IDS.md#worlds).

### Zoom
`zoom` says how close the camera comes, from 0.5 to 400. It is a scale (twice the zoom is twice as close), and what it shows depends on the screen:

| zoom | shows on a phone (on a laptop) |
|---|---|
| 1 | the whole globe |
| 4 | a continent, about 3,900 km across (6,200) |
| 16 | a country, about 970 km (1,550) |
| 40 | a region, about 390 km (620) |
| 100 | a metropolitan area, about 155 km (250) |
| 400 | a city, about 40 km (60): the closest |

Up to v0.99 the most was 40; since v0.100.0 it is 400. On other worlds, 1 is the whole world and about 30 a landing site.

### Countries
ISO 3166-1 alpha-3 in capitals: `"AUT"`, `"DEU"`, `"MEX"`. See [ADDONS-IDS.md](ADDONS-IDS.md#countries).

### Dates
`"YYYY"`, `"YYYY-MM"` or `"YYYY-MM-DD"`. A minus sign means BC: `"-500"` is 500 BC. No "c.", no ranges: use `date` and `end` for a span.

### Colours
`"#rrggbb"` (`"#c2255c"`).

### Media (pictures and sounds)
A **media reference** is a string or an object.

| String | Means |
|---|---|
| `"media/aria.mp3"` | a file in the pack's zip |
| `"@aria"` | an entry of the pack's `media` table (give its credit once, use it many times) |
| `"https://…/file.mp3"` | a file on the web (its site must let other sites load it: Wikimedia, GitHub, most file hosts do) |
| `"commons:Mozart Lacrimosa.ogg"` | a file on Wikimedia Commons by its exact name (with its extension); sounds play from Commons' MP3 copy |
| `"data:audio/mpeg;base64,…"` | the file itself (small files only) |

The object form adds the credit and, for sounds, the part to play:

```json
{ "src": "commons:Goldberg Variations 01 Aria.ogg", "by": "Kimiko Ishizaka", "license": "CC0", "start": 0, "end": 30, "title": "Aria", "page": "https://commons.wikimedia.org/wiki/File:Goldberg_Variations_01_Aria.ogg" }
```

| field | type | meaning |
|---|---|---|
| `src` | string | one of the string forms above; `"@name"` reuses a named media with this object's own `start`, `end`, `title` (its credit comes along) |
| `by` | string | who made it (performer, photographer) |
| `license` | string | "Public domain", "CC0", "CC BY 4.0", "CC BY-SA 3.0"… |
| `page` | string | a page about it |
| `start`, `end` | seconds | the part of a sound to play (`end` 0 or missing: to the end) |
| `title` | Text | a sound's name in the player |
| `alt` | Text | a picture's description for screen readers |

Credits are listed on the pack's page.

**What can't be translated:** `facts` keys ("Symphonies"), GeoJSON property names and values, and ids. Write a fact that needs translating into `text`, and give a filter's areas `categories` with translated names (its `colorBy` property holds their ids).

**Licensing rule:** share only what you made or what has a free licence, and always give `by` and `license` for others' work. "Found on Google" is not a licence.

---

## 5. The pack's head

| field | required | type | meaning |
|---|---|---|---|
| `mundora` | **yes** | number | the format version: `1` |
| `id` | **yes** | string | 2–40 lower-case letters, digits, dashes; unique |
| `version` | **yes** | string | `"1.0.0"`; raise it for each release so readers are offered the update |
| `name` | **yes** | Text | the pack's name |
| `description` | | Text | what it is, 1–3 sentences |
| `author` | | string | who made it |
| `homepage` | | https address | a page about it |
| `license` | | string | the licence of the pack's own texts ("CC BY 4.0") |
| `icon` | | emoji | `"🎻"` |
| `color` | | `#rrggbb` | its colour (shaded countries, pins, routes) |
| `languages` | | list | the languages its texts are in: `["en", "es"]` (default `["en"]`); the voice reads tours in one of them |
| `update` | | https address | where its latest version is (the .json or .zip), for **Check for updates** and share links |
| `media` | | object | named media: `{"aria": {"src": …, "by": …, "license": …}}`, used as `"@aria"` |
| `categories`, `eras`, `places`, `items` | | lists | building blocks (§6) |
| `quizzes`, `dailies`, `tours`, `stories`, `fills`, `decks`, `filters`, `achievements` | | lists | the content (§8–16) |

---

## 6. Building blocks: categories, eras, places, items

### categories
Groups for items, points and stories, with the legend's colours.

```json
"categories": [
  { "id": "composer", "name": { "en": "Composer", "es": "Compositor" }, "icon": "🎼", "color": "#e64980" },
  { "id": "work", "name": { "en": "Work", "es": "Obra" }, "icon": "🎵", "color": "#7048e8" },
  { "id": "venue", "name": { "en": "Concert hall", "es": "Sala de conciertos" }, "icon": "🏛️", "color": "#1c7ed6" }
]
```

### eras
Named periods. An item falls in an era by its date, unless it names one with `"era"`.

```json
"eras": [
  { "id": "baroque", "name": { "en": "Baroque", "es": "Barroco" }, "start": 1600, "end": 1750, "color": "#d9480f", "icon": "🎻", "text": { "en": "…", "es": "…" } },
  { "id": "classical", "name": { "en": "Classical", "es": "Clasicismo" }, "start": 1750, "end": 1820 }
]
```

`start` is included and `end` is not: 1750 is Classical here. Eras feed "Which era?" questions, decks and stories.

### places
Named spots, used by id in views, pins, routes, moves and questions.

| field | type | meaning |
|---|---|---|
| `id` | id | |
| `name` | Text | |
| `at` | point | `[lon, lat]` |
| `world` | world id | default `earth` |
| `zoom` | number | how close a view of it comes |
| `icon`, `text`, `img` | | shown on its pin and in search |

```json
"places": [
  { "id": "vienna", "name": { "en": "Vienna", "es": "Viena" }, "at": [16.3725, 48.2083], "zoom": 200 },
  { "id": "olympus-mons", "name": "Olympus Mons", "at": [-133.8, 18.65], "world": "mars", "zoom": 5 }
]
```

### items
The pack's catalogue: people, works, buildings, events, anything.
- Quizzes, decks and filters can be **made from items** (§9).
- Stories pin them; search finds them.
- Today shows those born or made on its day.

| field | type | meaning |
|---|---|---|
| `id` | id | |
| `name` | Text | |
| `cat` | category id | its category |
| `tags` | list of words | free tags to choose items by (`"opera"`, `"piano"`) |
| `icon` | emoji | |
| `at` / `place` | point / place id | where it is or happened (with `place`, the item is on the place's world; no need for `world`) |
| `world` | world id | default `earth` |
| `country` | alpha-3 | its country (for "Which country?" and decks) |
| `date`, `end` | dates | when; a person's birth and death; a work's first and last year |
| `era` | era id | when its date does not say it (or to say it differently) |
| `by` | item id or name | who made it: `"by": "mozart"` links to that item (its name is shown) |
| `text` | Text | 1–3 sentences: what it is |
| `details` | Text | more |
| `quote` | Text | a line from it, shown in its own words |
| `img`, `audio` | media | its picture, its sound (a clip of the work, a bird's call) |
| `link` | https address | a page to read more |
| `wiki` | Text | its Wikipedia article's title in each language: `{"en": "The Magic Flute", "es": "La flauta mágica"}` |
| `facts` | object | `{"Symphonies": 41, "Born in": "Salzburg"}`, shown on its card; numbers can be asked ("Which has more symphonies?") |
| `aka` | list of strings | other names accepted when typed: `["Mozart"]` |

```json
"items": [
  { "id": "mozart", "name": "Wolfgang Amadeus Mozart", "cat": "composer", "date": "1756-01-27", "end": "1791-12-05",
    "at": [13.0433, 47.8], "country": "AUT", "aka": ["Mozart"], "img": "commons:Croce-Mozart-Detail.jpg",
    "text": { "en": "Born in Salzburg, he wrote more than 600 works…", "es": "Nacido en Salzburgo, escribió más de 600 obras…" },
    "facts": { "Operas": 22 }, "wiki": { "en": "Wolfgang Amadeus Mozart", "es": "Wolfgang Amadeus Mozart" } },
  { "id": "magic-flute", "name": { "en": "The Magic Flute", "es": "La flauta mágica" }, "cat": "work", "by": "mozart",
    "date": "1791-09-30", "place": "vienna", "tags": ["opera"],
    "audio": { "src": "commons:Mozart - Die Zauberflöte - Der Hölle Rache.ogg", "end": 25, "license": "Public domain" } }
]
```

The Commons file names above show the shape. Always check that the exact file exists.

### Item queries
Several features choose items with a **query**. Every condition given must hold.

| field | meaning |
|---|---|
| `cat` | a category id or a list |
| `tags` | items having all these tags |
| `era` | an era id or a list (by `era`, or by date) |
| `ids` | these items |
| `has` | items that have all these fields: `audio`, `img`, `at` (or `place`), `date`, `by`, `era`, `country`, `text`, `quote` |

`{"cat": "work", "has": ["audio"]}` means every work with a sound.

---

## 7. Views

A **view** says what the screen shows. A tour stop is a view, a question can show one (`view`, and `after` the answer), and a story step has its camera. One view shows exactly one of these:

| to show | give | example |
|---|---|---|
| a place on the **Earth** | `at` + `zoom`, or `place` | `{"at": [16.37, 48.21], "zoom": 200}` |
| a place on **another world** | `world` + `at` + `zoom` | `{"world": "mars", "at": [-133.8, 18.65], "zoom": 5}` |
| the **solar system from above** on a date | `solar` | `{"solar": {"date": "1977-09-05", "scale": "outer", "speed": 365}}` |
| the **solar system in 3D** around a world | `space` | `{"space": {"follow": "jupiter", "speed": "week"}}` |
| the **night sky** | `sky` | `{"sky": {"star": "Sirius"}}` |
| **our galaxy** | `galaxy` | `{"galaxy": "M31"}` |
| a **step of the pack's story** | `story` | `{"story": {"id": "baroque", "step": 3}}` |

Each field:

| field | type | meaning |
|---|---|---|
| `world` | world id | the world (default `earth`) |
| `at`, `zoom` | point, number | where the camera looks, how close |
| `place` | place id | gives `at`, `zoom` and `world` |
| `map` | `"photo"` / `"elev"` | other worlds: the photo map, or heights in colour (the Moon, Mars) |
| `filters` | list of ids | Earth: the app's filters ([ids](ADDONS-IDS.md#filters)) and/or this pack's filter ids, shown at this view; on another world, this pack's filters of that world |
| `highlight` | list of alpha-3 | Earth: countries shaded in `color` |
| `color` | `#rrggbb` | for `highlight`, pins and route (default the pack's `color`) |
| `pins` | list | place ids, or `{"at": [lon, lat], "label": Text, "icon": "🎻"}` |
| `route` | list | a line through points and place ids, along the shortest way (great circle) |
| `bare` | boolean | other worlds: no names or landing sites (for quizzes) |
| `solar` | object | `date` (`"YYYY-MM-DD"`, default today), `scale` (`"inner"`, `"planets"`, `"outer"`), `speed` (days per second; it plays) |
| `space` | object | see below |
| `sky` | object | see below |
| `galaxy` | string | `nearby`, `neighbourhood`, `galaxy`, `local`, or an [id](ADDONS-IDS.md#galaxy) |
| `story` | object | `{"id": "<story id of this pack>", "step": 1}` (steps count from 1) |

**`space`: the solar system in 3D, around a world:**

| field | values | meaning |
|---|---|---|
| `follow` | `mercury` … `pluto` (also `earth`, `ceres`, `vesta`) | the camera on the Sun, following this planet |
| `body` | world id | the world to ride along with (default the view's `world`) |
| `lock` | `ride` (default), `orbit`, `planet`, `sun`, `free` | `ride`: behind the world as it moves, what it goes round ahead; `orbit`: above its orbit; `planet`: a moon by its planet; `sun`: from the Sun's side |
| `speed` | `hour`, `day`, `week`, `month`, `year`, `decade` | how fast time runs (per second); missing: paused |
| `zoom` | number | how far out (smaller is farther) |

Time in 3D starts from now. With `follow`, the camera is on the Sun (it counts as visiting the Sun). When the next view is not a `space` one, the camera is freed and time goes back to now.

**`sky`: the night sky:**

| field | meaning |
|---|---|
| `target` | a constellation (`"Ori"`), a Hipparcos number (`"32349"`), a deep-sky object (`"M42"`) or a body (`"moon"`, `"mars"`); see [ids](ADDONS-IDS.md#constellations) |
| `star` | a star by name: `"Sirius"`, `"Betelgeuse"` ([named stars](ADDONS-IDS.md#named-stars)) |
| `place` | `[lon, lat]`: the sky from there (looking up, with a horizon) |
| `time` | `"1610-01-07T22:00:00Z"`: that moment (default now) |
| `fov` | degrees of sky in view (1–180) |
| `frame` | `"horizon"` (from `place`) or `"celestial"` (the whole sky, north up) |
| `ra`, `dec` | a direction in degrees, instead of a target |
| `focus` | a constellation drawn alone |
| `bare` | no names (quizzes) |

A view's `filters` **replace** the filters on the map while the tour or quiz runs (the reader's own come back when it ends); a view without `filters` leaves them as they are.

Moving between views is animated: the camera flies on the Earth and on each world. Going from one world to another, or to the sky, switches the view.

---

## 8. Quizzes

```json
"quizzes": [
  {
    "id": "basics", "name": { "en": "Classical basics", "es": "Clásica básica" }, "icon": "🎼",
    "desc": { "en": "Ten questions on the great names", "es": "Diez preguntas sobre los grandes nombres" },
    "count": 10,
    "questions": [ … ],
    "generate": [ … ]
  }
]
```

| field | type | meaning |
|---|---|---|
| `id`, `name` | | |
| `desc`, `icon` | | |
| `count` | 1–100 | questions in a round (default 10; fewer if there are fewer) |
| `order` | `"shuffle"` (default) / `"given"` | a new mix each round, or the questions in their order |
| `questions` | list | written by hand (below) |
| `generate` | list | made from items each round (§9) |
| `world` | world id | the world its tap questions are on, when they don't say |
| `music` | media or list | background music while it plays (v0.59.0): one sound (looped) or a list played in turn; it fades out while a question's own sound plays, and comes back after |
| `volume` | 0–1 | the music's loudness (default 0.4) |
| `group` | Text | a heading it is listed under among the pack's quizzes (v0.59.0): `"Listening"`, `"Eras"` |

A round:
1. Generators with a `count` give that many questions.
2. The hand-written questions and the other generators take turns for the rest, up to `count`.
3. Unless `order` is `"given"`, the round is shuffled.

Each round draws anew, so a quiz with 40 questions and `count: 10` is different every time.

### Every question has

| field | type | meaning |
|---|---|---|
| `q` | Text | the question |
| `img`, `audio` | media | a picture and/or a sound with it (the sound plays when the question shows) |
| `view` | view | what the screen shows while asking (another world, the sky, a place) |
| `after` | view | what it shows after the answer |
| `note` | Text | a line after the answer: why, a fact |
| `item` | item id | its card opens from "More about it" after the answer |

### Question types

**choice** (the default): pick the right answer among 2–6.
```json
{ "q": "Who wrote The Four Seasons?", "answer": "Antonio Vivaldi", "wrong": ["Johann Sebastian Bach", "Arcangelo Corelli", "Georg Philipp Telemann"], "note": "Published in Amsterdam in 1725." }
```
`wrong` holds 1 to 5 wrong answers. Make them plausible: same kind, same era.

**truefalse**
```json
{ "type": "truefalse", "q": "Beethoven was born in Bonn.", "answer": true }
```

**year**: which year, among four (or the `options` given).
```json
{ "type": "year", "q": "When did The Magic Flute open?", "year": 1791 }
```
Without `options`, the app picks three plausible other years.

**tap**: tap the place on the map, on the question's world.
```json
{ "type": "tap", "q": "Where was Chopin born?", "at": [20.33, 52.27], "km": 150 }
{ "type": "tap", "q": "Tap the country where Sibelius was born.", "country": "FIN" }
{ "type": "tap", "q": "Where did Apollo 11 land?", "world": "moon", "at": [23.47, 0.67], "km": 100 }
```
- It is right within `km` of `at` (or of `place`), or anywhere inside `country` (Earth only).
- Default `km`: 500 on the Earth, the same share of the world elsewhere (266 km on Mars, 136 km on the Moon).
- The map's names are hidden until the answer. Other worlds show no names or landing sites.
- After the answer, a line shows how far the tap was.
- Without a `view`, a tap question on the Earth starts where the camera is (after a question on Triton, facing wherever it was). Give it a `view` (a wide `at` and `zoom`) to start from a fair place. On another world, it starts from a random side.

**order**: put 3–6 things in order of their `value`, lowest first.
```json
{ "type": "order", "q": "Who was born first?", "low": "Earliest", "high": "Latest",
  "things": [ { "text": "Bach", "value": 1685 }, { "text": "Mozart", "value": 1756 }, { "text": "Chopin", "value": 1810 } ] }
```
Values must all differ. A thing may have an `img` (a small picture on its button).

**listen** (v0.59.0): two to four sounds side by side, each with its own player, named A, B, C, D until the answer; then their words show. For questions that compare music: "Which of these is Baroque?", "Which one is by Haydn?", "Which is in a minor key?".
```json
{ "type": "listen", "q": "Which of these was written in the Baroque era?",
  "answer": { "text": "Vivaldi: Spring", "audio": { "src": "@spring", "end": 30 } },
  "wrong": [ { "text": "Brahms: Symphony No. 4", "audio": { "src": "@brahms4", "end": 30 } },
             { "text": "Debussy: Clair de lune", "audio": { "src": "@clair", "end": 30 } } ] }
```
`answer` and each of the 1–3 `wrong` are `{ "text": Text, "audio": media }`.

**clues** (v0.101.0): clue by clue. 2–10 clues show one at a time, in their order; the reader answers whenever they know, or taps "Another clue". For "Guess the film by its journey", "Which traveller is this?", "Whose life is this?".
```json
{ "type": "clues", "q": "Which film makes this journey?",
  "clues": [ { "text": "1916: a lieutenant leaves his map room", "at": [31.2357, 30.0444], "label": "Cairo" },
             { "text": "The guns point the wrong way, to the sea", "at": [35.0063, 29.5321], "label": "Aqaba" },
             { "text": "1918: a council falls apart in the city hall", "place": "damascus" } ],
  "answer": "Lawrence of Arabia", "wrong": ["Casablanca", "The English Patient", "Theeb"] }
```
- A clue needs at least one of `text`, `at` or `place`, `img`, `audio`.
- Clues with a place get numbered pins, joined by a line in their order (`"route": false`: pins only), and the camera keeps them in sight. The pins' names (`label`, or the place's name) show only after the answer; then the whole journey shows, unless the question has an `after`.
- `world` puts them on another world. The map keeps its own names (countries, cities): don't count on a place staying secret.
- It counts as one point however many clues were seen; the answer and the result say how many it took ("With 2 of 5 clues").
- Put the hardest clue first, and don't name the answer in a clue.

### "Guess the music", "Which constellation is this?", "Which world is this?"
These are choice questions with a sound or a view:
```json
{ "q": "What are you hearing?", "audio": { "src": "commons:….ogg", "start": 10, "end": 35, "license": "Public domain" },
  "answer": "Für Elise", "wrong": ["Moonlight Sonata", "Clair de lune", "Gymnopédie No. 1"] }
{ "q": "Which constellation is this?", "view": { "sky": { "target": "Cyg", "focus": "Cyg", "bare": true } },
  "answer": "Cygnus", "wrong": ["Lyra", "Aquila", "Cassiopeia"], "after": { "sky": { "target": "Cyg" } } }
{ "q": "Which world is this?", "view": { "world": "europa", "at": [0, 0], "zoom": 1, "bare": true },
  "answer": "Europa", "wrong": ["Ganymede", "Callisto", "Io"] }
```
The sound's name stays hidden until the answer: the player says "Listen".

---

## 9. Questions made from items (`generate`)

With items in place, quizzes, dailies and decks can make questions themselves, new ones every round.

```json
"generate": [
  { "ask": "name", "from": { "cat": "work", "has": ["audio"] }, "show": "audio" },
  { "ask": "by",   "from": { "cat": "work" }, "count": 3 },
  { "ask": "era",  "from": { "cat": "work", "has": ["audio"] }, "show": "audio" },
  { "ask": "where", "from": { "cat": "composer" }, "km": 300, "count": 2 },
  { "ask": "order", "from": { "cat": "composer" }, "count": 1 },
  { "ask": "fact:Symphonies", "from": { "cat": "composer" }, "label": { "en": "symphonies", "es": "sinfonías" }, "count": 1 }
]
```

| field | meaning |
|---|---|
| `ask` | what the player answers (table below) |
| `from` | an item query; default every item |
| `show` | what the question shows: `audio`, `img`, `name`, `text` or `quote`; default the best the item has (sound, then picture, then quote) |
| `prompt` | your own question; `{name}` is the item's name, `{by}` its maker, `{fact}` the fact's label |
| `count` | how many in a round (default: a share of the round) |
| `km` | `where`: how near counts |
| `label` | `fact:`: the fact's name in the question |

| `ask` | the question (default words) | choices | needs items with |
|---|---|---|---|
| `name` | "What are you hearing?" / "What is this?" / "Which one is it?" | other items' names (same category first) | 2+ (4+ for four choices) |
| `by` | "Who made "{name}"?" / "Who made what you are hearing?" | other makers | `by` |
| `cat` | "What kind is "{name}"?" | other categories | `cat` |
| `era` | "Which era is "{name}" from?" / "…what you are hearing from?" | other eras | `era` or a date in an era |
| `country` | "Which country is "{name}" from?" | other items' countries | `country` |
| `year` | "When is "{name}" from?" | four years | `date` |
| `where` | "Where is "{name}"? Tap it on the map." | a tap, on its world | `at` or `place` |
| `order` | "Put them in order of time, earliest first." | four items to order | `date` (4+) |
| `fact:<key>` | "Which has more {fact}?" | two items | that fact as a number |

Wrong choices come from the **other items of the same query** (`from`), not from all the pack's categories or eras: a question on music offers other pieces' eras, never a mission's. Give at least 4 different answers among those items for 4 choices; the checker says when there are too few.

---

## 10. Daily challenges

The same questions for everyone on a day, new each day. Each is a line in **Today** and at the top of the Quiz panel, with its result and a share line once played. Achievements can count days and streaks.

```json
"dailies": [
  { "id": "daily", "name": { "en": "Classical daily", "es": "Clásica del día" }, "icon": "🗓️", "count": 5,
    "quizzes": ["basics", "listen"],
    "generate": [ { "ask": "name", "from": { "has": ["audio"] }, "show": "audio", "count": 2 } ] }
]
```

| field | meaning |
|---|---|
| `name`, `desc`, `icon` | its line in Today and in the Quiz panel |
| `count` | questions a day (default 5, at most 20) |
| `quizzes` | the quizzes it draws from (default all the pack's) |
| `generate` | more questions made from items (§9) |
| `music`, `volume` | background music while it plays (v0.59.0), as for quizzes |

A day's questions are drawn by a seed made of the pack's id, the daily's id and the date. The reader's progress of each day is kept: one try a day.

---

## 11. Guided tours

A tour flies from stop to stop, on the Earth, other worlds, the solar system, the sky and the galaxy. It has words read aloud (the reader's choice), the pack's music, and sounds.

```json
"tours": [
  {
    "id": "vienna", "name": { "en": "Musical Vienna", "es": "La Viena musical" }, "icon": "🎻",
    "desc": { "en": "Where Mozart, Beethoven and Schubert lived and played", "es": "…" },
    "music": [ "@eine-kleine", "@moonlight" ], "volume": 0.4,
    "stops": [
      { "title": "Vienna, 1781", "text": { "en": "Mozart arrives…", "es": "Mozart llega…" }, "place": "vienna",
        "pins": ["burgtheater", "stephansdom"], "img": "media/vienna-1780.jpg", "caption": "Vienna in 1780", "item": "mozart" },
      { "title": "The premiere", "text": "…", "at": [16.369, 48.208], "zoom": 300, "sound": { "src": "@magic-flute-aria", "end": 20 } },
      { "title": "Bonn to Vienna", "text": "…", "route": ["bonn", "vienna"], "at": [11, 49.5], "zoom": 5, "highlight": ["DEU", "AUT"] },
      { "title": "Music in space", "text": "…", "space": { "follow": "jupiter", "speed": "month" }, "music": "@jupiter-holst" },
      { "title": "The end", "text": "…", "sky": { "target": "Lyr" }, "music": null }
    ]
  }
]
```

**The tour:**

| field | meaning |
|---|---|
| `music` | the soundtrack: one sound (loops) or a list (played in turn, round again) |
| `volume` | the music's loudness, 0–1 (default 0.5); it goes quieter while the voice reads or a stop's sound plays |
| `stops` | 1–200 stops |
| `group` | a heading it is listed under among the pack's tours (v0.59.0): `"Lessons: forms"` |
| `quiz` | a quiz id of this pack: its last stop offers "Test yourself" (v0.59.0) |

**A stop** is a view (§7) plus:

| field | meaning |
|---|---|
| `title`, `text` | its words (read aloud when the reader turns the voice on) |
| `icon` | before the title |
| `img`, `caption` | a picture in the card (credit added from the media) |
| `sound` | a sound played once at the stop |
| `music` | the soundtrack from here on (`null`: silence) |
| `seconds` | how long before the next stop when playing (default 9, or the reading time + a pause) |
| `item` | an item whose card "More about it" opens |

The tour plays by itself from its first stop (the reader can pause it, step through, fold the card, turn the voice and the music on or off). The last stop counts it as followed (for achievements). Readers can turn the music off; it stays off for every pack's tours (and quizzes, sets and decks) until turned on again.

---

## 12. Stories (Time travel)

A story is Time travel's animated map:
- steps through time, each with its words;
- areas of each side growing and shrinking;
- movements drawn as they go;
- markers of events, and pins of items with cards.

It is the best way to tell a history: the spread of opera, a composer's travels, a voyage, a space mission.

```json
"stories": [
  {
    "id": "opera", "name": { "en": "The spread of opera", "es": "La expansión de la ópera" }, "icon": "🎭",
    "summary": { "en": "From Florence to the world", "es": "De Florencia al mundo" },
    "start": "1600", "end": "1900",
    "sides": [
      { "id": "italian", "name": { "en": "Italian opera", "es": "Ópera italiana" }, "color": "#e03131" },
      { "id": "german",  "name": { "en": "German opera",  "es": "Ópera alemana" },  "color": "#1971c2" }
    ],
    "steps": [
      { "date": "1600", "title": "Florence", "text": "…", "place": "florence",
        "areas": { "italian": { "circle": { "at": [11.25, 43.77], "km": 120 } } },
        "show": ["euridice"] },
      { "date": "1637", "title": "The first public opera house", "text": "…", "at": [12.33, 45.44], "zoom": 6,
        "areas": { "italian": ["ITA"] },
        "events": [ { "place": "venice", "title": "Teatro San Cassiano opens", "date": "1637", "icon": "🎭" } ] },
      { "date": "1791", "title": "Vienna", "text": "…", "place": "vienna",
        "areas": { "italian": ["ITA", "AUT"], "german": [{ "countries": ["DEU", "AUT"] }] },
        "moves": [ { "side": "german", "path": ["salzburg", "vienna"], "by": "land", "label": "Mozart moves to Vienna" } ],
        "show": ["magic-flute"], "audio": "@queen-of-the-night" }
    ]
  }
]
```

**The story:**

| field | meaning |
|---|---|
| `start`, `end` | its span (dates; the list shows them, so the `summary` need not) |
| `sides` | the sides, each with `id`, `name` and `color` (required) |
| `at`, `zoom`, `world` | the first camera (default the first step's) |
| `steps` | 1–300 steps, in date order |
| `group` | a heading it is listed under in Custom stories (v0.59.0): `"Biographies"` |
| `trail` | `true`: the moves of earlier steps stay on the map, so a journey's route builds up step by step (v0.100.0); without it, each move fades at the next step |

**A step:**

| field | meaning |
|---|---|
| `date` | its date (the time bar) |
| `title`, `text`, `details` | its words |
| `at`/`zoom`, `place`, `world` | the camera (on another world for a step there) |
| `areas` | each side's area at this step; a side not given keeps its last area; `null` ends it |
| `moves` | lines drawn as the step plays: `side` (its colour) or `color`, `path` (2+ points or places), `by` (`land`, `sea` dashed, `air`, `space`), `label`, `icon` |
| `events` | markers with a card: `at` or `place`, `title`, `text`, `date`, `icon`, `img`, `audio` |
| `show` | item ids shown as pins with their cards (items need `at` or `place`) |
| `img` | a picture for the step |
| `audio` | a sound for the step, played with music on (the ♪ button), like the app's own stories |

**Areas** are drawn on the Earth only:

| area | means |
|---|---|
| `"AUT"` | a country (alpha-3) |
| `["AUT", "HUN"]` | several, joined |
| `{"countries": ["AUT", "HUN"]}` | the same |
| `{"circle": {"at": [16.37, 48.21], "km": 200}}` | a circle |
| `{"poly": [[lon, lat], [lon, lat], [lon, lat], …]}` | a polygon by its corners |
| `{"geojson": {…}}` or `{"geojson": "media/empire.geojson"}` | any GeoJSON Polygon/MultiPolygon (geometry, Feature or FeatureCollection) |
| a list mixing them | all of them joined |

Today's countries are a good stand-in for old realms in broad strokes. For historical borders, draw GeoJSON (or polygons).

### How a story plays

**Cameras**
- A step's `at` or `place` moves the camera there. Without `zoom`, it uses the place's zoom, else 4 on the Earth (about Europe), else 2.5 on other worlds.
- A step with only `zoom` zooms where the camera is. A step with no camera keeps the map still; one that changes world without a camera shows the whole world.
- The story's own `at`/`zoom` (default zoom 2) is used when the first step has none.
- The app zooms out up to four times so a step's markers fit on screen.

**A step's world:** its `world`, else its `place`'s world, else the story's `world`, else the Earth. Steps on another world show no areas (they come back on the next Earth step).

**Areas**
- Countries are joined into one shape with no inner borders.
- Polygons and GeoJSON may wind either way and may have holes. GeoJSON may also be a file of the zip, an `@name` of the media table, or an https address.
- Circles go up to 9,900 km; no shape may cover more than half the globe.
- Each side's name is written on its area when there is room. A tap on an area names the side and the step.
- Faint borders of the step's year are drawn under the areas, as in Mundora's own stories.

**Moves**
- Place ids that don't exist are dropped (at least two points must remain).
- Colour: the move's `color`, else its side's, else the pack's.
- `land`: solid, with an arrow; `sea`: dashed; `air`: solid; `space`: dotted. `icon` replaces the arrowhead; `label` shows halfway once it is drawn.
- A move shows during its step and fades at the next, unless the story has `trail: true` (v0.100.0): then the route so far stays drawn, and the camera keeps it in view.

**Events and items**
- Events are markers in an "Events" group (default icon 📜). Their date defaults to the step's. They stay as small dots in later steps.
- `show` items are markers in their category's colour, with cards showing:
  - name, category, dates, place or country, facts, text;
  - "Who" (the maker), details, quote, the sound with its credit;
  - "Read more about it" (`link`) and Wikipedia (`wiki`).
- Pictures come from the pack; an item with no `img` but with `wiki` shows Wikipedia's picture.

**Words, pictures, sound**
- The bar shows three lines of `text` and "more"; `details` is in the Details panel.
- `summary` is in the list and in the first step's Details, which also says the add-on and its author; the pack's `homepage` is given as its source.
- A step's `img` is a thumbnail in the bar and large in Details.
- With music on (♪), a step plays its `audio`, else the first shown item's or event's sound.
- Playing by itself, a step lasts 5–13 seconds by its length, or as long as the voice reads.

**Progress and links**
- Reaching the last step counts the story as read (not when a tour shows the step). Each step on another world counts that world as visited.
- Share gives a link `#addon-story=<pack id>.<story id>&step=<n>`. It opens on a device with the pack. With `&addon=<address>` too, it offers to install the pack first.

**Steps on other worlds:** the step's pins, events and moves are drawn on its world (areas are Earth only).

**Not supported:** times of day in dates. Reading aloud in Portuguese, French or German reads the English text, as in Mundora's own stories.

---

## 13. Fill the map

Countries to find one by one; each found one is coloured on the map, with 3, 2 or 1 stars by tries.

```json
"fills": [
  {
    "id": "homelands", "name": { "en": "Composers' homelands", "es": "La tierra de los compositores" }, "icon": "🎼",
    "prompt": { "en": "Where was {name} born?", "es": "¿Dónde nació {name}?" },
    "targets": [
      { "country": "POL", "item": "chopin", "clues": [ { "en": "A land of mazurkas and polonaises", "es": "…" }, "Its capital is Warsaw" ] },
      { "country": "CZE", "name": "Antonín Dvořák", "audio": "@new-world", "note": "Born near Prague in 1841." },
      { "country": "NOR", "name": "Edvard Grieg", "img": "commons:Edvard Grieg (1888) by Elliot and Fry.jpg" }
    ]
  }
]
```

**The set:**

| field | meaning |
|---|---|
| `name`, `desc`, `icon` | its line in Fill the map |
| `prompt` | the question, with `{name}` (default: "Where is {name}?" in the reader's language) |
| `targets` | 1–1000 |
| `music`, `volume` | background music while the set is played (v0.59.0); it waits while a target's sound plays |
| `group` | a heading it is listed under among the pack's sets (v0.59.0) |

**A target:**

| field | meaning |
|---|---|
| `country` | the country to tap (alpha-3) |
| `name` or `item` | what is asked (`item` gives its name, picture and sound) |
| `img`, `audio` | a picture or sound with the question |
| `clues` | 1–6 clues, hardest first, one shown after each miss |
| `note` | after the answer |

How a set plays:
- Each target is one question. Several targets can share a country: the country keeps its best stars.
- Targets come in a random order. A set left half-way goes on where it was; once done, it offers to try again the ones shown, or to play it all again.
- Three tries per target (3, 2, then 1 star; 0 when it is shown).
  - The first two `clues` show after the first two misses; all of them show with the answer.
  - With no clue left, the app's own hints follow (a neighbouring country, then a circle).
- With `item`, the target takes the item's name, picture and sound unless it gives its own; `note` falls back to the item's `text`.
- A sound plays as its target is asked (since v0.100.0; before, only from its play button). Credits (`by`, `license`) show after the answer.
- Several targets can share a country: a tap on a country already filled counts as a miss when it is not the answer, as any other (since v0.100.0; before, it said the country was filled already).
- A target whose country the map does not know is left out.

---

## 14. Master the world decks

Cards learnt for good with spaced repetition:
- first picked among four;
- then typed;
- on the map when the card has a `country`.

A card is mastered when it is right on three different days. Each deck appears in Master the world with its own progress.

```json
"decks": [
  { "id": "works", "name": { "en": "Who wrote it?", "es": "¿Quién la escribió?" }, "icon": "🎵",
    "generate": { "from": { "cat": "work" }, "show": "name", "ask": "by" } },
  { "id": "terms", "name": { "en": "Musical terms", "es": "Términos musicales" }, "icon": "📖",
    "cards": [
      { "id": "allegro", "q": "Allegro", "answer": { "en": "Fast and lively", "es": "Rápido y alegre" } },
      { "id": "adagio", "q": "Adagio", "answer": { "en": "Slow", "es": "Lento" } },
      { "id": "forte", "q": "Forte", "answer": { "en": "Loud", "es": "Fuerte" } },
      { "id": "piano", "q": "Piano", "answer": { "en": "Soft", "es": "Suave" }, "note": "The instrument's name comes from it: the pianoforte plays soft and loud." }
    ] }
]
```

A deck has `id`, `name`, and optionally `desc` and `icon` (its line in Master the world), then `cards` and/or `generate`. Since v0.59.0 it can also have `music` and `volume` (background music while it is studied; it waits while a card's sound plays) and `group` (a heading among the pack's decks).

**A card:**

| field | meaning |
|---|---|
| `id` | unique in the deck |
| `q` | the question side |
| `img`, `audio` | a picture or sound with it |
| `answer` | the answer side |
| `wrong` | wrong answers to pick from (default: other cards' answers; give at least 4 different answers in the deck) |
| `aka` | other spellings accepted when typed |
| `country` | once known, the card is answered by tapping this country |
| `note` | shown after the answer |

How a deck plays:
- **Steps:**
  1. Pick among four.
  2. After one right day: tap on the map (only cards with `country`, or `ask: "country"`; others are picked again).
  3. After two right days: typed (when the reader has typing on).
- **Typing** accepts every language of the answer and `aka` (generated decks: the item's, or its maker's, `aka`), with or without a part in brackets, ignoring accents, capitals and small typos.
- **Mastered** means right on three different days, so a `{"deck": …, "mastered": …}` achievement takes three days at least.
- **Wrong choices:**
  - Without `wrong`, they are other cards' answers, drawn at random, so keep one kind of answer per deck: places with places, people with people.
  - With `wrong`, three are drawn from it each time.
  - Cards with the same answer share it, and no answer shows twice.
- A card's sound plays as it shows (when Master's sounds are on). The lock screen shows the deck's name, not the answer.
- Pack decks do not count toward Master's daily goal and its streak (those are the app's own), and they are not in Today's "to review".
- A deck with no card it can ask is hidden.

**`generate` (cards from items):**

| field | values |
|---|---|
| `from` | an item query |
| `show` | `audio`, `img`, `name`, `text`, `quote` |
| `ask` | `name`, `by`, `country`, `era` |
| `prompt` | optional; `{name}` and `{by}` |

- `show` defaults to the best the item has: sound, then picture, then quote, then name (for `ask: "name"`: sound, picture, quote, then text). With `show` given, items without it are left out.
- Items without what is asked (no `by`, an unknown country, no era) are left out.
- After the answer, a line gives the item's name, maker and year, and its `text`.
- `ask: "country"`: the wrong choices are other cards' countries, topped up with neighbouring countries.

---

## 15. Filters

A filter shows something on the map, with its legend, and a card for what is tapped. Earth filters are in **Map → Filters → Add-ons**; filters on another world are in that world's bar.

| `type` | shows | needs |
|---|---|---|
| `points` | pins with cards, coloured by category | `points` and/or `items` |
| `countries` | each country coloured by its value | `values` (Earth only) |
| `areas` | GeoJSON polygons, coloured by a property | `geojson` |
| `lines` | GeoJSON lines, coloured by a property | `geojson` |

```json
"filters": [
  { "id": "birthplaces", "type": "points", "name": { "en": "Where composers were born", "es": "Dónde nacieron los compositores" }, "icon": "🎼",
    "items": { "cat": "composer" } },
  { "id": "halls", "type": "points", "name": "Great concert halls", "icon": "🏛️",
    "points": [ { "name": "Musikverein", "at": [16.3725, 48.2005], "cat": "venue", "date": "1870", "text": "…", "img": "commons:…jpg" } ] },
  { "id": "operas", "type": "countries", "name": "Operas premiered", "unit": "operas", "colors": ["#fff3bf", "#e8590c"], "scale": "linear",
    "values": { "ITA": 120, "AUT": 45, "DEU": 60, "FRA": 70 } },
  { "id": "schools", "type": "countries", "name": "National schools",
    "categories": [ { "id": "russian", "name": "The Five", "color": "#c92a2a" }, { "id": "czech", "name": "Czech school", "color": "#1864ab" } ],
    "values": { "RUS": "russian", "CZE": "czech" } },
  { "id": "valleys", "type": "areas", "name": "Wine valleys of Europe", "geojson": "media/valleys.geojson", "colorBy": "kind", "nameBy": "name" },
  { "id": "mars-rovers", "type": "points", "world": "mars", "name": "Rovers on Mars", "icon": "🤖",
    "points": [ { "name": "Curiosity", "at": [137.4, -4.6], "date": "2012-08-06", "text": "…" } ] }
]
```

| field | meaning |
|---|---|
| `name`, `desc`, `icon` | its card in the filters panel (and legend) |
| `world` | the world it is on (default `earth`) |
| `points` | each with `name`, `at`/`place`, and optionally `id`, `cat`, `icon`, `text`, `date`, `img`, `audio`, `link`, `item` (that item's card) |
| `items` | an item query: its items with a place become points |
| `values` | `countries`: alpha-3 → a number, or a category id (all numbers or all categories) |
| `unit` | numbers: their unit, in the legend |
| `colors` | numbers: 2–7 colours, low to high |
| `scale` | numbers: `linear`, `log` (wide ranges) or `quantile` (even groups) |
| `categories` | its own categories (default the pack's) |
| `geojson` | `areas`/`lines`: a FeatureCollection, inline or a pack file |
| `colorBy` | `areas`/`lines`: the feature property that colours them (a category id, or a number) |
| `nameBy` | `areas`/`lines`: the property that names them |
| `credit` | where the data comes from |

A tour stop or question view switches filters on with `"filters": ["birthplaces"]`. Opening a point's card counts for `seen` achievements.

**Where filters show.** With no `world` (or `"earth"`), a filter is in Map → Filters, under **Add-ons**, marked Custom (its legend and active row too). With another `world`, it is a switch in that world's bar (**Custom filters**). `points`, `areas` and `lines` can be on any world; `countries` is Earth only. A filter switched on stays on (saved on the device), and comes back when its pack loads.

**points**
- A point needs `at`, `place`, or `item` (it takes the item's place).
- `items` picks items (all its conditions must hold) on the filter's world; an item pinned already by a point's `item` is not shown twice.
- Icon: the point's, else the item's, else its category's, else the filter's, else 📍.
- Colour: its category's. A category with no colour takes one from the app's palette. With no category, the pack's `color`.
- Crowded pins spread apart from about city zoom.
- Names show where they fit: always for up to 25 pins, from country zoom for up to 150, close up beyond.
- Above 250 pins they are plain dots when zoomed out.
- The card shows:
  - picture, category, date (an item's `date`–`end`), place, era, maker, country;
  - facts, text, details, quote, a sound player;
  - "Learn more" (`link`), Wikipedia (`wiki`), credits and the filter's `credit`.
- The search finds pins by their names in every language and by `aka`.

**countries**
- Numbers are coloured from `colors` (low to high). Without `colors`, a ramp of the pack's `color` is used, else yellow to blue.
- `scale` defaults to `log` when the values span a factor of more than 60 (populations), else `linear`. Colours span the 2nd to the 98th percentile.
- Short units (3 letters or fewer) show on the map's value labels; the value shows on the country's card; `credit` shows in the legend as its source.

**areas and lines**
- `geojson` is inline, a file of the zip, or an https address that lets other sites load it. A FeatureCollection is best (a Feature or a geometry also work). Polygons may wind either way.
- `colorBy`: numbers (also numbers written as text) make a gradient; other text is a category id (an unknown one gets a palette colour and its text as its name). Without `colorBy`, the pack's colour.
- Areas are filled at 70% with a stronger outline. Lines get a contrasting halo.
- A tap inside an area opens its card (not the country's): titled by `nameBy`, else the feature's `name` or `title`, with up to 14 of its plain properties.
- Keep GeoJSON simplified (a few MB at most): it is drawn every frame.

---

## 16. Achievements

Badges earned by doing things with the pack. They are listed in Your progress under the pack's name, with a toast when earned. They are kept on the device even if the pack is removed.

```json
"achievements": [
  { "id": "first-notes", "name": { "en": "First notes", "es": "Primeras notas" }, "icon": "🎵",
    "how": { "en": "Finish any quiz", "es": "Termina cualquier concurso" }, "when": { "quiz": "any" } },
  { "id": "golden-ears", "name": "Golden ears", "icon": "🎧", "how": "Get every question right in Guess the music",
    "when": { "quiz": "listen", "perfect": true } },
  { "id": "regular", "name": "Concert regular", "icon": "🎟️", "how": "Play the daily challenge", "when": { "daily": 1 }, "tiers": [3, 10, 30] },
  { "id": "grand-tour", "name": "Grand tour", "icon": "🧳", "how": "Follow every tour to its end", "when": { "tours": "all" } },
  { "id": "music-of-spheres", "name": "Music of the spheres", "icon": "🪐", "how": "Visit Jupiter, Saturn and Neptune in this pack",
    "when": { "worlds": ["jupiter", "saturn", "neptune"] } },
  { "id": "maestro", "name": "Maestro", "icon": "👑", "how": "Earn every other achievement", "when": { "achievements": "all" }, "secret": true }
]
```

| field | meaning |
|---|---|
| `name`, `icon` | |
| `how` | how to earn it, as shown before it is earned |
| `when` | the condition (below) |
| `tiers` | 2–5 growing goals for a counting condition: one achievement each, shown "I", "II", "III" |
| `secret` | hidden ("?") until earned |

**Conditions:**

| condition | met when |
|---|---|
| `{"quiz": "<id>"}` / `{"quiz": "any"}` | a round of that quiz (any quiz) is finished |
| `+ "score": 8` | …with at least 8 right |
| `+ "perfect": true` | …with every answer right |
| `+ "times": 5` | …five such rounds (counts; tiers) |
| `{"quizzes": "all", "score": 7}` | every quiz (or a list) finished once with at least 7 right |
| `{"tour": "<id>"}` / `{"tour": "any", "times": 3}` | followed to the last stop |
| `{"tours": "all"}` | every tour (or a list) |
| `{"story": "<id>"}` / `{"stories": "all"}` | read to the last step |
| `{"fill": "<id>"}` | every country of the set found (`"stars": 3`: all with three stars) |
| `{"deck": "<id>", "mastered": 20}` | 20 cards of the deck mastered (`"all"`: the whole deck) |
| `{"daily": 7}` | days of the pack's dailies played (counts) |
| `{"streak": 5}` | days in a row (counts) |
| `{"worlds": ["moon", "mars"]}` / `{"worlds": 5}` | these worlds (or this many) visited in the pack's tour stops, story steps, quiz questions and views: a view on a world, a tap question on it, and the body of a `space` view (the Sun, when following from it). The Earth, the sky and the galaxy don't count. |
| `{"seen": "<points filter id>", "count": 10}` / `"count": "all"` | cards of a points filter opened (`"items"`: item cards) |
| `{"plays": 20}` | quizzes, tours, stories and dailies of the pack finished (counts) |
| `{"all": [ … ]}` / `{"any": [ … ]}` | several conditions |
| `{"achievements": "all"}` / a list | the pack's other achievements |

Counting conditions take tiers: `{"when": {"plays": 1}, "tiers": [5, 25, 100]}` gives "I" at 5, "II" at 25 and "III" at 100.

---

## 17. Space: planets, moons, the Sun, the sky

Add-ons can go beyond the Earth.

**Worlds.** 21 worlds have maps: the Sun, every planet, the Moon, Ceres, Vesta, the large moons, Pluto and Charon. Ids, sizes and default tap distances are in [ADDONS-IDS.md](ADDONS-IDS.md#worlds).
- Use `world` in places, items, views, tap questions, filters and story steps.
- Coordinates are each world's own, east-positive: Olympus Mons is `[-133.8, 18.65]` on Mars, Tranquility Base `[23.47, 0.67]` on the Moon.
- The app's [landing sites](ADDONS-IDS.md#landing-sites) give exact points.
- The Moon and Mars also have heights (`"map": "elev"`) and a 3D view in the app.

**Moving between worlds.**
- A tour can go Earth → Moon → Mars → Jupiter → the sky: each stop sets its `world` (or `solar`, `space`, `sky`, `galaxy`).
- The camera flies within each world. Between worlds it switches, then flies to the stop.
- `space` shows the worlds moving around the Sun in 3D: follow Jupiter from the Sun (`{"space": {"follow": "jupiter"}}`), ride along with Titan (`{"space": {"body": "titan", "lock": "ride", "speed": "day"}}`) or with the Moon round the Earth.
- `solar` shows the planets from above on any date from 3000 BC to AD 3000, playing at a speed.

**The sky.** `sky` views look at constellations, stars, deep-sky objects, the Moon and planets:
- from anywhere on the Earth, at any time (`place`, `time`);
- or the whole sky (`frame: "celestial"`).

Quizzes can show the sky with `bare: true` (no names) and `focus` (one constellation drawn).

**Space games:**
- tap questions on another world ("Where did Curiosity land?");
- choice questions showing a world with `bare: true` ("Which moon is this?");
- the sky with `focus` ("Which constellation?");
- `order` questions on dates of missions;
- points filters of landing sites on Mars with `seen` achievements;
- `worlds` achievements for visiting worlds.

```json
{ "type": "tap", "q": { "en": "Tap where Perseverance landed.", "es": "Toca dónde aterrizó Perseverance." }, "world": "mars", "at": [77.45, 18.44], "km": 150,
  "after": { "world": "mars", "at": [77.45, 18.44], "zoom": 8 } }
```

---

## 18. Sounds and music

| where | field | plays |
|---|---|---|
| a tour | `music` | the soundtrack, looped (a list: in turn); `volume` 0–1 |
| a tour stop | `music` | changes the soundtrack from this stop (`null`: silence) |
| a tour stop | `sound` | once, at the stop (the music quieter meanwhile) |
| a question | `audio` | when the question shows ("guess the music") |
| an item | `audio` | on its card; also used by generated questions (`show: "audio"`) |
| a story step | `audio` | with music on (the story's ♪), like the app's stories |
| a story event, a filter point | `audio` | on its card |
| a Fill the map target, a deck card | `audio` | with the question |
| a quiz, a daily, a Fill the map set, a deck | `music` | background music while it plays (v0.59.0), looped or in turn; it waits while the question's, target's or card's own sound plays; the same switch as the tours' music turns it off |
| a listen question | each choice's `audio` | its own player, A, B, C, D (v0.59.0) |

**Tips:**
- Use `start` and `end` to play the best 15–30 seconds of a long recording.
- MP3 plays everywhere. Commons files (`commons:`) play as MP3 copies.
- Recordings on Commons are often public domain (old recordings) or free (Musopen, CC0, CC BY-SA): give `by` and `license`.
- A composition being old does not make a **recording** of it free. Check the recording's licence.
- Keep a zip's audio small: 128 kbps MP3 is plenty, and 30 seconds is about 0.5 MB.

---

## 19. Sharing, links and updates

**As a file:**
- The pack's page in the app has **Share** (sends the file, or the link if it came from one) and **Save the file**.
- Anyone installs it with **Install from a file**.

**As a link:**
1. Put the `.json` or `.zip` on a site that lets other sites download it. For example:
   - a GitHub repository's raw address: `https://raw.githubusercontent.com/<user>/<repo>/main/addon.zip`;
   - GitHub Pages;
   - any host that sends `Access-Control-Allow-Origin: *`.
2. Share:
   ```
   https://divaor.github.io/globe/#addon=https%3A%2F%2Fraw.githubusercontent.com%2F<user>%2F<repo>%2Fmain%2Faddon.zip
   ```
   (the pack's address after `#addon=`, URL-encoded).

Opening the link, in the website or the apps, shows the pack and asks before installing. **Install from a link** in Settings → Add-ons takes the address too.

**Updates:**
1. Set `"update"` to the pack's address.
2. Raise `"version"` with each release.
3. **Check for updates** on the pack's page offers the new version. Progress and achievements are kept: they belong to the pack's id.

**Privacy.** Installing reads only the file. Pictures and sounds from web addresses are loaded by the reader's device from those sites. The install screen lists those sites.

---

## 20. Checking a pack

```
node scripts/addons/check.mjs addon.json
node scripts/addons/check.mjs classical-music.zip
node scripts/addons/check.mjs my-pack-folder/
```

It prints:
- what the pack has;
- each **ERROR** with its place (`quizzes[2].questions[5].wrong: Needs 1 to 5 texts`);
- warnings;
- whether it would install.

The app shows the same before installing. A pack with errors does not install. With `--json` it prints the result as JSON (for scripts and models).

**Checklist before sharing:**
- [ ] `mundora`, `id`, `version`, `name` set; `version` raised for an update.
- [ ] Every point is `[longitude, latitude]`; places are where they should be (open them in the app).
- [ ] Country codes are alpha-3 from the [list](ADDONS-IDS.md#countries).
- [ ] Every reference exists (the checker finds missing ones).
- [ ] Texts in every language of `languages`.
- [ ] Every sound and picture loads (open the pack's quizzes and tours once), and each has its `by` and `license`.
- [ ] Facts checked: dates, places, who made what.
- [ ] Questions have one clearly right answer, and plausible wrong ones.
- [ ] The checker says OK.

---

## 21. Limits

| what | at most |
|---|---|
| a .json pack | 40 MB |
| a .zip pack | 400 MB; 80 MB per file |
| items | 20 000 |
| places | 5 000 |
| each list (quizzes, tours, filters…) | 500 |
| questions in a quiz | 3 000 |
| stops in a tour | 200 |
| steps in a story | 300 |
| points in a filter | 20 000 |
| cards in a deck | 3 000 |
| targets in a fill | 1 000 |

Phones keep everything installed; prefer packs under 50 MB. A points filter of 20 000 pins still draws smoothly; keep GeoJSON simplified (a few MB).

---

## 22. Planning a big pack

**Example: a history of classical music.** Build it in layers: each layer feeds the next.

1. **Categories:**
   - composer, work, performer, venue (opera houses, concert halls), instrument, city;
   - also form (symphony, opera, sonata, concerto, mass).
2. **Eras** (with colours):
   - Medieval (to 1400), Renaissance (1400–1600), Baroque (1600–1750), Classical (1750–1820);
   - Romantic (1820–1910), Modern (1910–1975), Contemporary.
3. **Places:**
   - musical cities (Vienna, Leipzig, Venice, Paris, Salzburg, Bonn, Prague, St Petersburg…);
   - venues (Musikverein, La Scala, Teatro La Fenice, Bayreuth Festspielhaus, Royal Albert Hall…).
4. **Items:**
   - **composers:** `date` = birth, `end` = death, `at` = birthplace, `country`, `img`, `text`, `facts`, `aka`;
   - **works:** `by` = composer, `date` = premiere or publication, `place` = premiere venue, `tags` (form), `audio` = a 20–30 s clip with its credit, `quote` for a sung line;
   - **instruments:** `date` = invention, `at` = origin, `audio` = its sound;
   - **performers and venues.**
5. **Quizzes:**
   - "Guess the music" (`generate ask:name show:audio`);
   - "Who composed it?" (`ask:by show:audio`);
   - "Which era?" (`ask:era show:audio`);
   - "Where was he or she born?" (`ask:where`);
   - "Who came first?" (`ask:order`);
   - "Which country?" (`ask:country`);
   - "Name the instrument" (instrument items with `audio`);
   - a hand-written quiz per era (10–20 good questions each);
   - "True or false: myths of music";
   - "Opera houses of the world" (tap questions).
6. **Daily challenge:** 5 questions a day from every quiz, two of them sounds.
7. **Tours, with music:**
   - "Musical Vienna", "Bach's Leipzig", "Mozart's travels" (stops along his journeys, with `route`), "Paris of Debussy and Ravel", "Opera houses of the world";
   - "Music of the spheres": Holst's planets with `space` and `world` stops, and the planet's piece as the stop's `music`.
8. **Stories (Time travel):**
   - "A thousand years of music": one step per generation, areas of the main musical centres, moves of composers' journeys, pins of works with clips;
   - "The spread of opera";
   - "The orchestra grows" (events at premieres);
   - "Composers in exile, 1933–1945".
9. **Fill the map:** "Composers' homelands" (a target per composer, clues from their works), "Where operas premiered", "National schools".
10. **Master decks:** "Who wrote it?" (from works), "Musical terms" (hand-written), "Which era?" (from works), "Composer portraits" (`show: img`, `ask: name`).
11. **Filters:**
    - birthplaces (points from composer items);
    - opera houses and concert halls (points);
    - premieres by country (countries);
    - music festivals (points with dates).
12. **Achievements:**
    - first quiz, golden ears (perfect "Guess the music");
    - each era's quiz with 8+;
    - every tour, every story;
    - all homelands with 3 stars;
    - 30 dailies (tiers 7/30/100), 7-day streak;
    - 100 works mastered;
    - "Music of the spheres" (visit the planets of Holst's suite);
    - a secret "Maestro" for all.

Work order for a model:
1. Write categories, eras and places.
2. Write items in batches (composers first, then works), checking dates and places.
3. Add quizzes using `generate` on those items, plus hand-written ones.
4. Then tours, stories, fills, decks, filters, dailies and achievements.
5. Run the checker after each step.

Split the work across several sessions if needed, by era or by kind. Merge by concatenating lists, keeping ids unique.

---

## 23. More ideas

Packs that fit Mundora well (any subject with places, times, sounds and pictures):

- **Music:** jazz (New Orleans → Chicago → New York stories), world music instruments (sounds), national anthems (Fill the map with audio), music festivals.
- **Art:** a painter's life (tour with each work's picture, at its museum), art movements (eras), "Which museum is it in?".
- **Literature:** novels' journeys (Around the World in 80 Days as a story with moves), writers' homes, first lines (`quote`).
- **Science:** the history of astronomy (sky views at the dates of discoveries, `sky.time`), missions to the planets (`space`, landing sites, `worlds` achievements), the periodic table's discoverers.
- **Space games:** "Name the crater" on the Moon (tap), "Which moon is this?" (bare worlds), constellation quizzes for each season (sky `time`), "Follow the planets" tours (`space.follow`, `speed`).
- **History:** empires (stories with GeoJSON areas), explorers' voyages (moves by sea), revolutions (events), a city through time.
- **Nature:** birds by song (`audio` with `ask: name`), national parks (points), migrations (story moves).
- **Food:** dishes' origins (Fill the map), spice routes (story), wine regions (areas).
- **Sport:** stadiums (points), champions by country (countries), the history of a cup (story).
- **Languages:** "Which language is this?" (sound clips of speakers), where it is spoken (countries filter), greetings (decks).
- **Travel:** a trip you made (a tour with your photos and sounds), a city's secrets (points), a road trip (route stops).
- **Teaching:** a class's quiz set and daily challenge, with achievements as goals; share one link with the class.
- **Family:** where the family came from (a story with moves), places of family events (points with photos).
