// Writes docs/addon.schema.json: the add-on format (src/addons/format.ts) as a JSON Schema (draft 2020-12), for
// editors and for models that check their output against a schema. The app's own checker (validate.ts, and
// scripts/addons/check.mjs) checks more: references between parts, files in the zip, enough items for a question.
// Usage: node scripts/addons/schema.mjs [--check]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LANGS = ['en', 'es', 'pt', 'fr', 'de'];
const WORLDS = ['earth', 'sun', 'mercury', 'venus', 'moon', 'mars', 'ceres', 'vesta', 'jupiter', 'io', 'europa', 'ganymede', 'callisto', 'saturn', 'titan', 'enceladus', 'uranus', 'neptune', 'triton', 'pluto', 'charon'];
const ref = (n) => ({ $ref: `#/$defs/${n}` });
const arr = (items, o = {}) => ({ type: 'array', items, ...o });
const obj = (properties, required = [], o = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...o });
const str = (o = {}) => ({ type: 'string', ...o });
const num = (o = {}) => ({ type: 'number', ...o });
const int = (o = {}) => ({ type: 'integer', ...o });
const d = (description, s) => ({ description, ...s });

const view = {
  world: ref('World'), at: ref('LonLat'), zoom: num({ minimum: 0.5, maximum: 400 }), place: ref('Id'),
  map: { enum: ['photo', 'elev'] },
  filters: d('The app’s filter ids (docs/ADDONS-IDS.md#filters) and this pack’s filter ids.', arr(str())),
  highlight: d('Countries shaded (Earth).', arr(ref('Country'))), color: ref('Color'),
  pins: arr({ oneOf: [ref('Id'), obj({ at: ref('LonLat'), label: ref('Text'), icon: str() }, ['at'])] }),
  route: arr({ oneOf: [ref('Id'), ref('LonLat')] }, { minItems: 2 }),
  bare: { type: 'boolean' },
  solar: obj({ date: ref('Date'), scale: { enum: ['inner', 'planets', 'outer'] }, speed: num({ minimum: 0 }) }),
  space: obj({ body: ref('World'), follow: { enum: ['mercury', 'venus', 'earth', 'mars', 'vesta', 'ceres', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] }, lock: { enum: ['free', 'orbit', 'planet', 'sun', 'ride'] }, speed: { enum: ['hour', 'day', 'week', 'month', 'year', 'decade'] }, zoom: num({ minimum: 0.01, maximum: 40 }) }),
  sky: obj({ target: str(), star: str(), place: ref('LonLat'), time: str({ format: 'date-time' }), fov: num({ minimum: 1, maximum: 180 }), frame: { enum: ['horizon', 'celestial'] }, ra: num({ minimum: 0, maximum: 360 }), dec: num({ minimum: -90, maximum: 90 }), focus: str(), bare: { type: 'boolean' } }),
  galaxy: str(),
  story: obj({ id: ref('Id'), step: int({ minimum: 1 }) }, ['id']),
};
const qbase = { q: ref('Text'), img: ref('Media'), audio: ref('Media'), view: ref('View'), after: ref('View'), note: ref('Text'), item: ref('Id') };
const generate = obj({
  from: ref('ItemQuery'),
  ask: { anyOf: [{ enum: ['name', 'by', 'cat', 'era', 'country', 'year', 'where', 'order'] }, str({ pattern: '^fact:.+' })] },
  show: { enum: ['audio', 'img', 'name', 'text', 'quote'] }, prompt: ref('Text'), count: int({ minimum: 1, maximum: 100 }), km: num({ minimum: 1 }), label: ref('Text'),
}, ['ask']);
const area = { oneOf: [ref('Country'), ref('AreaShape'), arr({ oneOf: [ref('Country'), ref('AreaShape')] }, { minItems: 1 })] };
const cond = { oneOf: [
  obj({ quiz: str(), score: int({ minimum: 0 }), perfect: { type: 'boolean' }, times: int({ minimum: 1 }) }, ['quiz']),
  obj({ quizzes: { oneOf: [{ const: 'all' }, arr(ref('Id'))] }, score: int({ minimum: 0 }) }, ['quizzes']),
  obj({ tour: str(), times: int({ minimum: 1 }) }, ['tour']), obj({ tours: { oneOf: [{ const: 'all' }, arr(ref('Id'))] } }, ['tours']),
  obj({ story: str() }, ['story']), obj({ stories: { oneOf: [{ const: 'all' }, arr(ref('Id'))] } }, ['stories']),
  obj({ fill: ref('Id'), stars: int({ minimum: 1, maximum: 3 }) }, ['fill']),
  obj({ deck: ref('Id'), mastered: { oneOf: [int({ minimum: 1 }), { const: 'all' }] } }, ['deck']),
  obj({ daily: int({ minimum: 1 }) }, ['daily']), obj({ streak: int({ minimum: 1 }) }, ['streak']),
  obj({ worlds: { oneOf: [arr(ref('World')), int({ minimum: 1 })] } }, ['worlds']),
  obj({ seen: str(), count: { oneOf: [int({ minimum: 1 }), { const: 'all' }] } }, ['seen']),
  obj({ plays: int({ minimum: 1 }) }, ['plays']),
  obj({ all: arr(ref('Condition'), { minItems: 1 }) }, ['all']), obj({ any: arr(ref('Condition'), { minItems: 1 }) }, ['any']),
  obj({ achievements: { oneOf: [{ const: 'all' }, arr(ref('Id'))] } }, ['achievements']),
] };

const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://raw.githubusercontent.com/divaor/globe/main/docs/addon.schema.json',
  title: 'Mundora add-on',
  description: 'A content pack for Mundora (format 1). The guide: docs/ADDONS.md. Ids: docs/ADDONS-IDS.md. The app’s checker also checks references, files and question pools: node scripts/addons/check.mjs.',
  type: 'object',
  required: ['mundora', 'id', 'version', 'name'],
  additionalProperties: false,
  properties: {
    $schema: str(),
    mundora: d('The format version.', { const: 1 }),
    id: d('2–40 lower-case letters, digits and dashes; unique.', str({ pattern: '^[a-z0-9][a-z0-9-]{1,39}$' })),
    version: str({ pattern: '^\\d+(\\.\\d+){0,3}([-+][0-9A-Za-z.-]+)?$' }),
    name: ref('Text'), description: ref('Text'), author: str(), homepage: ref('Https'), license: str(), icon: str(), color: ref('Color'),
    languages: arr({ enum: LANGS }, { minItems: 1 }), update: ref('Https'),
    media: { type: 'object', additionalProperties: ref('Media') },
    categories: arr(ref('Category')), eras: arr(ref('Era')), places: arr(ref('Place')), items: arr(ref('Item')),
    quizzes: arr(ref('Quiz')), fills: arr(ref('Fill')), decks: arr(ref('Deck')), tours: arr(ref('Tour')), stories: arr(ref('Story')),
    filters: arr(ref('Filter')), dailies: arr(ref('Daily')), achievements: arr(ref('Achievement')),
  },
  $defs: {
    Id: str({ pattern: '^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' }),
    Text: d('One string for every language, or {"en": …, "es": …, "pt": …, "fr": …, "de": …}.', { oneOf: [str({ minLength: 1 }), { type: 'object', propertyNames: { enum: LANGS }, additionalProperties: str({ minLength: 1 }), minProperties: 1 }] }),
    LonLat: d('[longitude, latitude] in degrees, east and north positive.', { type: 'array', prefixItems: [num({ minimum: -180, maximum: 180 }), num({ minimum: -90, maximum: 90 })], minItems: 2, maxItems: 2 }),
    World: { enum: WORLDS },
    Country: d('ISO 3166-1 alpha-3, capitals (docs/ADDONS-IDS.md#countries).', str({ pattern: '^[A-Z]{3}$' })),
    Date: d('"YYYY", "YYYY-MM" or "YYYY-MM-DD"; "-500" is 500 BC.', str({ pattern: '^-?\\d{1,6}(-\\d{2}(-\\d{2})?)?$' })),
    Color: str({ pattern: '^#[0-9a-fA-F]{6}$' }),
    Https: str({ pattern: '^https://' }),
    Media: d('"media/x.mp3" (a zip file), "@name" (the media table), "https://…", "commons:File name.ext", "data:…", or {"src": …, "by", "license", "page", "start", "end", "title", "alt"}.',
      { oneOf: [str({ minLength: 1 }), obj({ src: str({ minLength: 1 }), by: str(), license: str(), page: str(), start: num({ minimum: 0 }), end: num({ minimum: 0 }), alt: ref('Text'), title: ref('Text') }, ['src'])] }),
    Category: obj({ id: ref('Id'), name: ref('Text'), icon: str(), color: ref('Color') }, ['id', 'name']),
    Era: obj({ id: ref('Id'), name: ref('Text'), start: num(), end: num(), icon: str(), color: ref('Color'), text: ref('Text') }, ['id', 'name', 'start', 'end']),
    Place: obj({ id: ref('Id'), name: ref('Text'), at: ref('LonLat'), world: ref('World'), zoom: num({ minimum: 0.5, maximum: 400 }), icon: str(), text: ref('Text'), img: ref('Media') }, ['id', 'name', 'at']),
    Item: obj({
      id: ref('Id'), name: ref('Text'), cat: ref('Id'), tags: arr(str()), icon: str(), at: ref('LonLat'), place: ref('Id'), world: ref('World'), country: ref('Country'),
      date: ref('Date'), end: ref('Date'), era: ref('Id'), by: str(), text: ref('Text'), details: ref('Text'), quote: ref('Text'), img: ref('Media'), audio: ref('Media'),
      link: ref('Https'), wiki: ref('Text'), facts: { type: 'object', additionalProperties: { type: ['string', 'number'] } }, aka: arr(str()),
    }, ['id', 'name']),
    ItemQuery: obj({ cat: { oneOf: [ref('Id'), arr(ref('Id'))] }, tags: arr(str()), era: { oneOf: [ref('Id'), arr(ref('Id'))] }, ids: arr(ref('Id')), has: arr({ enum: ['audio', 'img', 'at', 'date', 'by', 'era', 'country', 'text', 'quote'] }) }),
    Generate: generate,
    View: obj(view),
    Question: { oneOf: [
      obj({ type: { const: 'choice' }, ...qbase, answer: ref('Text'), wrong: arr(ref('Text'), { minItems: 1, maxItems: 5 }) }, ['q', 'answer', 'wrong']),
      obj({ type: { const: 'truefalse' }, ...qbase, answer: { type: 'boolean' } }, ['type', 'q', 'answer']),
      obj({ type: { const: 'tap' }, ...qbase, at: ref('LonLat'), place: ref('Id'), world: ref('World'), km: num({ minimum: 1 }), country: ref('Country') }, ['type', 'q']),
      obj({ type: { const: 'year' }, ...qbase, year: int(), options: arr(int(), { minItems: 2, maxItems: 6 }) }, ['type', 'q', 'year']),
      obj({ type: { const: 'order' }, ...qbase, things: arr(obj({ text: ref('Text'), value: num(), img: ref('Media') }, ['text', 'value']), { minItems: 3, maxItems: 6 }), low: ref('Text'), high: ref('Text') }, ['type', 'q', 'things']),
      d('Listen and pick (v0.59.0): 2 to 4 sounds named A, B, C, D until the answer.', obj({ type: { const: 'listen' }, ...qbase, answer: ref('SoundChoice'), wrong: arr(ref('SoundChoice'), { minItems: 1, maxItems: 3 }) }, ['type', 'q', 'answer', 'wrong'])),
      d('Clue by clue (v0.101.0): 2 to 10 clues shown one at a time; the reader answers whenever they know. Clues with a place get numbered pins joined by a line.', obj({ type: { const: 'clues' }, ...qbase, clues: arr(ref('Clue'), { minItems: 2, maxItems: 10 }), answer: ref('Text'), wrong: arr(ref('Text'), { minItems: 1, maxItems: 5 }), route: { type: 'boolean' }, world: ref('World') }, ['type', 'q', 'clues', 'answer', 'wrong'])),
    ] },
    Clue: d('A clue: words, a picture, a sound and/or a place; `label` names the place after the answer.', obj({ text: ref('Text'), at: ref('LonLat'), place: ref('Id'), label: ref('Text'), img: ref('Media'), audio: ref('Media') })),
    SoundChoice: obj({ text: ref('Text'), audio: ref('Media') }, ['text', 'audio']),
    Quiz: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), music: d('Background music while it is played (v0.59.0).', { oneOf: [ref('Media'), arr(ref('Media'))] }), volume: num({ minimum: 0, maximum: 1 }), group: d('A heading it is listed under (v0.59.0).', ref('Text')), count: int({ minimum: 1, maximum: 100 }), order: { enum: ['shuffle', 'given'] }, questions: arr(ref('Question')), generate: arr(ref('Generate')), world: ref('World') }, ['id', 'name']),
    Fill: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), music: d('Background music while it is played (v0.59.0).', { oneOf: [ref('Media'), arr(ref('Media'))] }), volume: num({ minimum: 0, maximum: 1 }), group: d('A heading it is listed under (v0.59.0).', ref('Text')), prompt: ref('Text'),
      targets: arr(obj({ country: ref('Country'), name: ref('Text'), item: ref('Id'), img: ref('Media'), audio: ref('Media'), clues: arr(ref('Text'), { minItems: 1, maxItems: 6 }), note: ref('Text') }, ['country']), { minItems: 1 }) }, ['id', 'name', 'targets']),
    Deck: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), music: d('Background music while it is played (v0.59.0).', { oneOf: [ref('Media'), arr(ref('Media'))] }), volume: num({ minimum: 0, maximum: 1 }), group: d('A heading it is listed under (v0.59.0).', ref('Text')),
      cards: arr(obj({ id: ref('Id'), q: ref('Text'), img: ref('Media'), audio: ref('Media'), answer: ref('Text'), wrong: arr(ref('Text'), { minItems: 1, maxItems: 5 }), aka: arr(str()), country: ref('Country'), note: ref('Text') }, ['id', 'q', 'answer'])),
      generate: obj({ from: ref('ItemQuery'), show: { enum: ['audio', 'img', 'name', 'text', 'quote'] }, ask: { enum: ['name', 'by', 'country', 'era'] }, prompt: ref('Text') }, ['ask']) }, ['id', 'name']),
    Stop: obj({ ...view, title: ref('Text'), text: ref('Text'), icon: str(), img: ref('Media'), caption: ref('Text'), sound: ref('Media'),
      music: { oneOf: [{ type: 'null' }, ref('Media'), arr(ref('Media'))] }, seconds: num({ minimum: 2, maximum: 600 }), item: ref('Id') }, ['title', 'text']),
    Tour: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), group: d('A heading it is listed under (v0.59.0).', ref('Text')), music: { oneOf: [ref('Media'), arr(ref('Media'))] }, volume: num({ minimum: 0, maximum: 1 }), quiz: d('A quiz of this pack offered at the last stop (v0.59.0).', ref('Id')), stops: arr(ref('Stop'), { minItems: 1, maxItems: 200 }) }, ['id', 'name', 'stops']),
    AreaShape: obj({ countries: arr(ref('Country')), geojson: { oneOf: [str(), { type: 'object' }] }, circle: obj({ at: ref('LonLat'), km: num({ minimum: 1 }) }, ['at', 'km']), poly: arr(ref('LonLat'), { minItems: 3 }) }),
    Area: area,
    Story: obj({ id: ref('Id'), name: ref('Text'), summary: ref('Text'), icon: str(), group: d('A heading it is listed under (v0.59.0).', ref('Text')), trail: d('Keep the moves of earlier steps on the map, a journey’s route so far (v0.100.0).', { type: 'boolean' }), start: ref('Date'), end: ref('Date'),
      sides: arr(obj({ id: ref('Id'), name: ref('Text'), color: ref('Color') }, ['id', 'name', 'color'])), at: ref('LonLat'), zoom: num(), world: ref('World'),
      steps: arr(obj({
        date: ref('Date'), title: ref('Text'), text: ref('Text'), details: ref('Text'), at: ref('LonLat'), zoom: num(), place: ref('Id'), world: ref('World'),
        areas: { type: 'object', additionalProperties: { oneOf: [{ type: 'null' }, ref('Area')] } },
        moves: arr(obj({ side: ref('Id'), color: ref('Color'), path: arr({ oneOf: [ref('Id'), ref('LonLat')] }, { minItems: 2 }), by: { enum: ['land', 'sea', 'air', 'space'] }, label: ref('Text'), icon: str() }, ['path'])),
        events: arr(obj({ at: ref('LonLat'), place: ref('Id'), date: ref('Date'), title: ref('Text'), text: ref('Text'), icon: str(), img: ref('Media'), audio: ref('Media') }, ['title'])),
        show: arr(ref('Id')), img: ref('Media'), audio: ref('Media'),
      }, ['date', 'title', 'text']), { minItems: 1, maxItems: 300 }) }, ['id', 'name', 'start', 'end', 'steps']),
    Filter: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), type: { enum: ['points', 'countries', 'areas', 'lines'] }, world: ref('World'),
      points: arr(obj({ id: ref('Id'), name: ref('Text'), at: ref('LonLat'), place: ref('Id'), cat: ref('Id'), icon: str(), text: ref('Text'), date: ref('Date'), img: ref('Media'), audio: ref('Media'), link: ref('Https'), item: ref('Id') })),
      items: ref('ItemQuery'), values: { type: 'object', propertyNames: { pattern: '^[A-Z]{3}$' }, additionalProperties: { type: ['number', 'string'] } },
      unit: ref('Text'), colors: arr(ref('Color'), { minItems: 2, maxItems: 7 }), scale: { enum: ['linear', 'log', 'quantile'] },
      geojson: { oneOf: [str(), { type: 'object' }] }, colorBy: str(), nameBy: str(), categories: arr(ref('Category')), credit: ref('Text') }, ['id', 'name', 'type']),
    Daily: obj({ id: ref('Id'), name: ref('Text'), desc: ref('Text'), icon: str(), music: d('Background music while it is played (v0.59.0).', { oneOf: [ref('Media'), arr(ref('Media'))] }), volume: num({ minimum: 0, maximum: 1 }), group: d('A heading it is listed under (v0.59.0).', ref('Text')), count: int({ minimum: 1, maximum: 20 }), quizzes: arr(ref('Id')), generate: arr(ref('Generate')) }, ['id', 'name']),
    Condition: cond,
    Achievement: obj({ id: ref('Id'), name: ref('Text'), icon: str({ minLength: 1 }), how: ref('Text'), when: ref('Condition'), tiers: arr(int({ minimum: 1 }), { minItems: 2, maxItems: 5 }), secret: { type: 'boolean' } }, ['id', 'name', 'icon', 'how', 'when']),
  },
};

const text = `${JSON.stringify(schema, null, 1)}\n`;
const file = path.join(ROOT, 'docs/addon.schema.json');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('docs/addon.schema.json is out of date: run node scripts/addons/schema.mjs'); process.exit(1); }
  console.log('docs/addon.schema.json is up to date');
} else { fs.writeFileSync(file, text); console.log(`wrote docs/addon.schema.json (${text.length} bytes)`); }
