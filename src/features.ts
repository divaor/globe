// Everything but the globe (v0.47.0): built behind the globe once it shows (main.ts), from its own chunk.
import type { App } from './app/app';
import type { Shell } from './ui/shell';
import { playlistFromLink, MINE_ID } from './ui/playlists';
import { MyData } from './mydata/mydata';
import { myDataPanel } from './mydata/panel';
import { Upload, Puzzle } from 'lucide';
import { t, tx, fmtNumber, lower, nm } from './app/i18n';
import { L } from './play/host';
import { gameDaily, dayKey } from './learn/progress';
import { fillState } from './fill/store';
import { onmapState } from './onmap/store';
import { Today } from './today/today';
import { Reminders } from './today/reminders';
import { settingsExtras } from './ui/settings';
import { ALL_DECKS } from './master/srs';
import { TimeTravel } from './modes';
import { TimeMachine } from './then/machine';
import { STORY_KINDS, storyHashKey } from './modes/stories';
import { Tools } from './tools/tools';
import { Learn, dailyNumber } from './learn/learn';
import { registerScriptFonts } from './app/scriptFonts';
import { PersonalMaps } from './personal/personal';
import { Compare } from './compare/compare';
import { TerrainUI } from './ui/terrain';
import { Terrain3D } from './ui/terrain3d';
import { Cities3D } from './city3d/cities';
import { Space } from './space/space';
import { Orrery } from './space/orrery';
import { Sky } from './sky/sky';
import { Galaxy } from './sky/galaxy';
import { Elements } from './sky/elements';
import { Tonight } from './sky/tonight';
import { Seasons } from './seasons/panel';
import { Around } from './space/around';
import { SpaceTour, tourSettingsPanel } from './space/tour';
import { customsHook, worldHook } from './modes/stories';
import { MapGames } from './play/menu';
import { Master } from './master/master';
import { FillMap } from './fill/fill';
import { PutOnMap } from './onmap/onmap';
import type { BorderHop } from './play/hop';
import { TravelGuide } from './guide/guide';
import { ArtGuide } from './artguide/artguide';
import { Lives } from './lives/lives';
import { Wild } from './wild/finder';
import { Plants } from './green/finder';
import { mapSay } from './ui/mapsay';
import { loadRegions } from './engine/regions';
import { mapView } from './engine/style';
import { outside, inatLoad, clientName } from './data/outside';
import { InsideEarth } from './earth/inside';
import { DeepSea } from './ocean/deep';
import { SkyAbove } from './air/sky';
import { RocksBelow } from './geology/rocks';
import { Religions } from './religions/panel';
import { Tongues } from './tongues/panel';
import { Customs } from './customs/panel';
import { Legacies } from './legacy/legacy';
import { shouldWelcome, showWelcome } from './ui/welcome';
import { backGesture } from './ui/backnav';
import { Addons } from './addons/addons';
import { AddonsPanel } from './addons/panel';
import { addonProgress } from './addons/badges';
import { attachLearn } from './addons/learn';
import { progressExtras } from './learn/progress';


declare global { interface Window { atlas?: { app: App; shell: Shell; time: TimeTravel; then: TimeMachine; tools: Tools; learn: Learn; personal: PersonalMaps; compare: Compare; terrain: TerrainUI; terrain3d: Terrain3D; city3d: Cities3D; space: Space; orrery: Orrery; sky: Sky; tonight: Tonight; seasons: Seasons; around: Around; galaxy: Galaxy; elements: Elements; myData: MyData; addons: Addons; hop: BorderHop; play: MapGames; guide: TravelGuide; art: ArtGuide; lives: Lives; wild: Wild; plants: Plants; inside: InsideEarth; deep: DeepSea; air: SkyAbove; rocks: RocksBelow; religions: Religions; legacy: Legacies; master: Master; fill: FillMap; onmap: PutOnMap; today: Today; reminders: Reminders; i18n: { L: typeof L; t: typeof t; tx: typeof tx; nm: typeof nm } } } }

type Native = typeof import('./native/boot') | null;

export async function startFeatures(app: App, shell: Shell, shared: URLSearchParams, native: Native) {
  // Optional filter packs load in parallel; each registers more filters when ready (a saved filter of theirs is
  // switched on as it arrives).
  const packs = import.meta.glob('./layers/packs/*.ts');
  const time = new TimeTravel(app, shell);
  const tools = new Tools(app, shell);
  const learn = new Learn(app, shell, time);
  const personal = new PersonalMaps(app, shell);
  const compare = new Compare(app, shell, time);
  const terrain = new TerrainUI(app, shell);
  const terrain3d = new Terrain3D(app, shell, terrain);
  // Cities of the past in 3D (v0.82.0): Pompeii's crossroads in AD 79 and today; three.js loads only when opened.
  const city3d = new Cities3D(app, shell);
  learn.cityTours = () => city3d.tours();
  city3d.toured = (name) => learn.toured(name);
  city3d.quiz = (city) => learn.startTownQuiz(city);
  learn.seeCity = (city, place) => void city3d.open(city, '', place);
  const space = new Space(app, shell, time);
  const orrery = new Orrery(app, shell, space);
  const sky = new Sky(app, shell, space);
  const galaxy = new Galaxy(app, shell, space, sky);
  const elements = new Elements(app, shell, space, sky);
  // Tonight's sky (v0.49.0): the Moon now, the planets and what to see tonight from any place.
  const tonight = new Tonight(app, shell, space);
  tonight.skyView = sky;
  // How the seasons work (v0.81.0): the tilted Earth beside the Sun, the seasons everywhere on any day, and why.
  const seasons = new Seasons(app, shell);
  learn.sky = sky;
  learn.elements = elements;
  learn.space = space;
  learn.orrery = orrery;
  // Map games (v0.24.0): a game and a quiz or tour never share the map.
  const play = new MapGames(app, shell);
  // Around the globe (v0.49.0): the Sun and the Moon beside the Earth, moons around their planets, a moon's planet
  // behind it, Saturn's rings; each one tapped takes you there. Not during a game, a quiz or tour, or ambient mode.
  const around = new Around(app, shell, space);
  // Planets and moons (v0.52.0): the screensaver's tour of the worlds, which keeps the solar system around the globe on.
  const tour = new SpaceTour(app, space, around);
  shell.ambient.tour = tour;
  shell.ambient.tourPanel = (start) => tourSettingsPanel(app, start);
  around.enabled = () => !play.host.current && !learn.busy && (!app.ambient.on || tour.running) && !tonight.isOpen && !seasons.isOpen;
  // The Time machine (v0.65.0): one date for the whole Earth, under the filters that are on; a game, a quiz or tour,
  // or the screensaver show today's map (but Guess the date's hidden date, and the Through time playlist's dates, v0.67.0).
  const then = new TimeMachine(app, shell, time);
  then.blocked = () => !!play.host.current || (learn.busy && !learn.dated) || (app.ambient.on && !shell.ambient.dated);
  // Religions through history (v0.88.0): the world by religion at the Time machine's date, with a slider of its own.
  const religions = new Religions(app, shell, then, (id) => void time.stories.beliefs.open(id).catch(() => {}));
  // Languages through time (v0.108.0): what people spoke at the Time machine's date, with a slider of its own.
  const tongues = new Tongues(app, shell, then);
  then.quiet = () => app.ambient.on || religions.isOpen || tongues.isOpen || learn.dated;
  // Customs of the world (v0.95.0): what is usual, frowned upon or against the law, country by country.
  const customs = new Customs(app, shell);
  // An asteroid passing close (v0.61.0): Tonight's sky closes and the space view shows the flyby round the Earth.
  tonight.onFlyby = (a) => around.flyby(a);
  // From the space view round the Earth (v0.62.0): all the asteroids passing close, in Tonight's sky.
  around.onNeoList = () => void tonight.open(undefined, { k: 'neo' });
  const hop = play.hop;
  play.host.beforeStart = () => learn.closeAll();
  play.host.exitMode = async () => { await time.modes.find((m) => m.id === app.mode)?.exit(); };
  learn.beforeStart = () => void play.host.close();
  // The back button (the apps): a map game, then a quiz or tour, closes before the country's card.
  shell.asking.push(() => learn.asking);
  shell.onBack(() => { if (!learn.busy) return false; void learn.closeAll(); return true; }, () => learn.busy);
  shell.onBack(() => { if (!play.host.current) return false; void play.host.close(); return true; }, () => !!play.host.current);
  // Master the world (v0.34.0): on the games' card and map; Learn's Quiz panel links to it and back.
  const master = new Master(app, shell, play.host);
  master.openQuiz = () => learn.openQuizMenu();
  learn.master = master;
  // Fill the map (v0.35.0): on the same card and map; its region of the day is in the Map games panel too.
  const fill = new FillMap(app, shell, play.host, master);
  fill.openMaster = () => void master.openPanel();
  play.extraToday.push(async () => ((await fill.ready()) ? fill.dailyCard() : null));
  const onmap = new PutOnMap(app, shell, play.host);
  play.extraToday.push(async () => ((await fill.states.ready()) ? fill.states.dailyCard() : null));
  play.extraToday.push(async () => ((await onmap.ready()) ? onmap.dailyCard() : null));
  // Both are games too, in the Map games panel's list (v0.37.0), with their own panels; and Fill the map's Where is it
  // from? (v0.86.0), which opens its panel at those maps.
  play.extraGames.push(
    { id: 'fill', icon: 'fill', title: () => L('Fill the map', 'Llena el mapa'), desc: () => L('Colour in the world, country by country', 'Colorea el mundo, país por país'), open: () => void fill.openPanel() },
    { id: 'where', icon: 'where', title: () => L('Where is it from?', '¿De dónde es?'), desc: () => L('Breeds, paintings, books, dishes and more: tap the country each one comes from', 'Razas, pinturas, libros, platos y más: toca el país de donde viene cada uno'), open: () => void fill.openWhere() },
    { id: 'onmap', icon: 'onmap', title: () => L('Put it on the map', 'Ponlo en el mapa'), desc: () => L('Six places of a country to put on the map, Wordle style', 'Seis lugares de un país para poner en el mapa, al estilo Wordle'), open: () => void onmap.openPanel() },
  );
  // Today (v0.37.0): every daily in one place, from the bottom bar; each game adds itself.
  const today = new Today(shell);
  today.openProgress = () => learn.openProgress();
  today.add({
    id: 'daily', order: 10, section: 'main', done: () => learn.todayDaily().done, share: () => learn.todayDaily().line,
    card: () => { const d = learn.todayDaily(); return today.line('daily', 'daily', d.title, d.desc, d.done, d.open); },
  });
  today.add({
    id: 'master', order: 20, section: 'main',
    done: () => { const g = master.todayGoal(); return g.n >= g.goal; },
    card: () => {
      const g = master.todayGoal();
      return today.line('master', 'master', L('Master the world', 'Domina el mundo'),
        `${L('Today’s goal: {0} of {1} answers', 'Meta de hoy: {0} de {1} respuestas', g.n, g.goal)}${g.due ? ` · ${L('{0} to review', '{0} por repasar', g.due)}` : ''}`, g.n >= g.goal, () => void master.openPanel());
    },
    share: () => { const g = master.todayGoal(); return g.n >= g.goal ? `🎯 ${L('Master the world', 'Domina el mundo')}: ${g.goal}/${g.goal}` : null; },
  });
  today.add({
    id: 'fill', order: 30, section: 'main', done: () => !!fillState().dailies[dayKey()],
    card: async () => ((await fill.ready()) ? fill.dailyCard() : null),
    share: () => { const d = fillState().dailies[dayKey()]; return d ? `🖍️ ${L('Region of the day', 'Región del día')}: ★ ${d.s}/${d.n}` : null; },
  });
  // Fill the states' country of the day (v0.38.0).
  today.add({
    id: 'states', order: 35, section: 'main', done: () => !!fillState().stateDailies[dayKey()],
    card: async () => ((await fill.states.ready()) ? fill.states.dailyCard() : null),
    share: () => { const d = fillState().stateDailies[dayKey()]; return d ? `🗺️ ${L('Country of the day', 'País del día')}: ★ ${d.s}/${d.n}` : null; },
  });
  today.add({
    id: 'onmap', order: 40, section: 'main', done: () => !!onmapState().dailies[dayKey()],
    card: async () => ((await onmap.ready()) ? onmap.dailyCard() : null),
    share: () => { const d = onmapState().dailies[dayKey()]; return d ? `📍 ${L('Put it on the map', 'Ponlo en el mapa')}: ${d.solved ? d.tries : 'X'}/5` : null; },
  });
  play.todayGames().forEach((g0, i) => {
    const game = () => play.todayGames().find((x) => x.id === g0.id)!;
    today.add({
      id: `game-${g0.id}`, order: 100 + i, section: 'games', done: () => !!gameDaily(g0.id),
      card: () => { const g = game(); return today.tile(`game-${g.id}`, g.icon, g.name, g.result ? fmtNumber(g.result.score) : null, g.open); },
      share: () => { const g = game(); return g.result ? `${g.icon} ${fmtNumber(g.result.score)}${'★'.repeat(g.result.stars)}` : null; },
    });
  });
  today.addRead({
    id: 'onthisday', order: 10,
    card: () => today.line('onthisday', 'onthisday', L('On this day', 'Tal día como hoy'), L('What happened on this day: events, births and deaths', 'Lo que pasó un día como hoy: hechos, nacimientos y muertes'), false, () => void learn.openOnThisDay()),
  });
  // Reminders (v0.37.1): a 🔔 switch in each daily game, one gentle notification a day (or a calendar reminder).
  const reminders = new Reminders(shell);
  today.remindLine = () => reminders.todayLine();
  settingsExtras.push({ title: () => L('Reminders', 'Recordatorios'), body: () => reminders.settings() });
  reminders.add({
    id: 'daily', order: 10, icon: '🗓️', name: () => L('Daily challenge', 'Reto del día'),
    label: () => L('Remind me of the Daily challenge', 'Recuérdame el Reto del día'), done: () => learn.todayDaily().done,
    words: (day) => ({ t: `🗓️ ${L('Daily challenge', 'Reto del día')} #${dailyNumber(day)}`, b: L('Eight questions, the same for everyone today', 'Ocho preguntas, las mismas para todos hoy') }),
  });
  ALL_DECKS.forEach((deck, k) => reminders.add({
    id: `master:${deck}`, order: 20 + k, icon: master.deckIcon(deck), name: () => master.deckName(deck),
    label: () => L('Remind me to practise {0}', 'Recuérdame practicar {0}', lower(master.deckName(deck))),
    done: () => master.deckToday(deck), words: (day) => master.deckWords(deck, day),
  }));
  reminders.add({
    id: 'fill', order: 30, icon: '🖍️', name: () => L('Region of the day', 'Región del día'),
    label: () => L('Remind me of the region of the day', 'Recuérdame la región del día'), done: () => !!fillState().dailies[dayKey()], prepare: () => fill.ready(),
    words: (day) => ({ t: `🖍️ ${L('Fill the map: the region of the day', 'Llena el mapa: la región del día')}`, b: fill.dayWhat(day) ?? L('A new region to fill in today', 'Una nueva región para colorear hoy') }),
  });
  reminders.add({
    id: 'states', order: 35, icon: '🗺️', name: () => L('Country of the day', 'País del día'),
    label: () => L('Remind me of the country of the day', 'Recuérdame el país del día'), done: () => !!fillState().stateDailies[dayKey()], prepare: () => fill.states.ready(),
    words: (day) => ({ t: `🗺️ ${L('Fill the states: the country of the day', 'Llena los estados: el país del día')}`, b: fill.states.dayWhat(day) }),
  });
  reminders.add({
    id: 'onmap', order: 40, icon: '📍', name: () => L('Put it on the map', 'Ponlo en el mapa'),
    label: () => L('Remind me of Put it on the map’s puzzle', 'Recuérdame el reto de Ponlo en el mapa'), done: () => !!onmapState().dailies[dayKey()], prepare: () => onmap.ready(),
    words: (day) => { const w = onmap.dayScope(day); return { t: `📍 ${L('Put it on the map: today', 'Ponlo en el mapa: hoy')}`, b: w ? L('Six places in {0} to put on the map', 'Seis lugares de {0} para poner en el mapa', w) : L('Six places to put on the map', 'Seis lugares para poner en el mapa') }; },
  });
  reminders.add({
    id: 'games', order: 50, icon: '🎮', name: () => L('Map games', 'Juegos en el mapa'),
    label: () => L('Remind me of the map games’ puzzles', 'Recuérdame los retos de los juegos en el mapa'), done: () => play.todayGames().some((g) => !!g.result),
    words: () => { const gs = play.todayGames(); const some = gs.slice(0, 3).map((g) => g.name).join(', '); return { t: `🎮 ${L('Map games', 'Juegos en el mapa')}`, b: L('{0} puzzles today: {1}…', '{0} retos hoy: {1}…', gs.length, some) }; },
  });
  // The travel guide (v0.26.0).
  const guide = new TravelGuide(app, shell, time, learn);
  // Art and architecture (v0.27.0): its trails, and the guide's Art and Buildings tabs.
  const art = new ArtGuide(app, shell, guide);
  guide.art = art;
  guide.customs = customs;
  customs.quiz = (kind) => learn.startCustomsQuiz(kind);
  tongues.quiz = () => learn.startWordQuiz();
  customsHook.open = (page) => void customs.open(page);
  // Lives on the map (v0.28.0): its list of lives, two lives side by side, and its links to the guides.
  const lives = new Lives(app, shell, time.stories.lives, guide, art);
  guide.lives = lives;
  // Wild world (v0.30.0): More → Nature, the animal finder and What lives here?.
  const wild = new Wild(app, shell);
  guide.wild = wild;
  // Green planet (v0.31.0): More → Nature → Plants, the plant finder and What grows here?.
  const plants = new Plants(app, shell, wild);
  guide.plants = plants;
  // Inside the Earth (v0.32.0): More → Inside the Earth, the globe cut open, dig down from here, seismic waves.
  const inside = new InsideEarth(app, shell);
  const deep = new DeepSea(app, shell);
  const air = new SkyAbove(app, shell);
  // The rocks below (v0.72.0): peel the Earth's skin, rocks, fossils and minerals.
  const rocks = new RocksBelow(app, shell);
  learn.inside = inside;
  // A point and its other side (v0.70.0): its card digs down there.
  tools.dig = (lon, lat) => void inside.digAt(lon, lat);
  shell.ambient.cut = inside;
  // Legacies of the past (v0.44.0): what past civilizations gave us, where it went, who uses it today.
  const legacy = new Legacies(app, shell);
  legacy.leaveMode = async () => { if (app.mode) await time.modes.find((m) => m.id === app.mode)?.exit(); };
  legacy.startQuiz = () => learn.startLegacyQuiz();
  // Deep time (v0.45.0): in Explore, and today's date on the cosmic calendar in Today.
  time.deep.menu();
  today.addRead({
    id: 'deeptime', order: 25,
    card: () => today.line('deeptime', 'deeptime', L('Today in deep time', 'Hoy en el tiempo profundo'), time.deep.dayLine(dayKey()) ?? L('All of time since the Big Bang in one year: where today falls', 'Todo el tiempo desde el Big Bang en un año: dónde cae hoy'), false, () => void time.deep.openDay(dayKey())),
  });
  today.addRead({
    id: 'tonight', order: 15,
    card: () => today.line('tonight', 'tonight', L('Tonight’s sky', 'El cielo de esta noche'), tonight.dayLine(), false, () => void tonight.open()),
  });
  today.addRead({
    id: 'legacy', order: 20,
    card: () => today.line('legacy', 'legacy', L('Legacy of the day', 'Legado del día'), legacy.dayLine(dayKey()) ?? L('Something from the past that we still use today', 'Algo del pasado que todavía usamos hoy'), false, () => void legacy.openOfTheDay(dayKey())),
  });
  // A story step on another world shows that world under the story.
  worldHook.show = (id) => { space.surface.quiet = !!id; void space.surface.set(id); };
  // Your own data: tables kept on this device become filters; the panel reads new ones.
  const myData = new MyData(app);
  const openMyData = () => shell.openPanel('mydata', t('cat.mine'), myDataPanel(app, myData, (msg) => { shell.sheet.close(); shell.toast(msg, 2600); }));
  app.on('mydata', openMyData);
  shell.addMenu({ id: 'mydata', icon: Upload, label: () => t('cat.mine'), order: 40, group: 'map', onClick: openMyData });
  void myData.init();
  // Add-ons (v0.58.0): content packs made by other people (or the reader), kept on this device; whatever they add is
  // marked Custom. Settings → Add-ons installs, turns on and off, shares and removes them; #addon=<link> installs one.
  const addons = new Addons(app);
  const addonsPanel = new AddonsPanel(addons, shell);
  addons.onEarned = (live, got) => shell.toast(`${L('New achievement', 'Nuevo logro')}: ${got.map((x) => `${x.a.icon} ${addons.text(x.a.name)}${x.tier ? ` ${['I', 'II', 'III', 'IV', 'V'][x.tier - 1]}` : ''}`).join(' · ')} (${addons.name(live)})`, 4500);
  settingsExtras.push({ title: () => L('Add-ons', 'Complementos'), body: () => addonsPanel.settings() });
  shell.addMenu({ id: 'addons', icon: Puzzle, label: () => L('Add-ons', 'Complementos'), order: 25, group: 'me', onClick: () => addonsPanel.open() });
  progressExtras.push(() => addonProgress(addons));
  // Each feature shows the packs' content (marked Custom):
  // - stories in Time travel (a Custom collection)
  void import('./addons/stories').then((m) => m.addonStories(app, shell, time, addons, shared), (e) => console.warn('add-on stories', e));
  // - Fill the map sets and Master the world decks
  fill.usePacks(addons);
  master.usePacks(addons);
  // - filters on the Earth and on the other worlds
  void import('./addons/filters').then((m) => m.addonFilters(addons, app, shell, space, time));
  // - quizzes, tours, daily challenges, search
  attachLearn(addons, { app, shell, space, around, sky, orrery, time, today, learn, play });
  void addons.init();
  if (shared.get('addon')) setTimeout(() => void addonsPanel.fromLink(shared.get('addon')!), 600);
  const atlas = { app, shell, time, then, customs, tools, learn, personal, compare, terrain, terrain3d, city3d, space, orrery, sky, tonight, seasons, around, galaxy, elements, myData, addons, hop, play, guide, art, lives, wild, plants, inside, deep, air, rocks, religions, tongues, legacy, master, fill, onmap, today, reminders, i18n: { L, t, tx, nm }, outside: { fetch: outside, inatLoad, clientName } };
  await Promise.all(Object.values(packs).map(async (load) => {
    try {
      const mod = (await load()) as { default?: (app: App, shell: Shell) => void | Promise<void> };
      await mod.default?.(app, shell);
    } catch (e) { console.warn('filter pack failed', e); }
  }));
  window.atlas = atlas;
  // The map in words for screen readers (v0.47.0).
  mapSay(app);
  // The tabs' lists are complete: a tab tapped while they were being built opens now.
  shell.markReady();
  // States and provinces (v0.47.1): not needed for the first frames, but a long file to read. It is read once the
  // browser is idle after the start, so a first zoom-in (a game's flight to a region, say) doesn't wait on it.
  const idle: (f: () => void, o?: { timeout: number }) => void = window.requestIdleCallback?.bind(window) ?? ((f) => window.setTimeout(f, 1500));
  idle(() => { if (mapView.regions) void loadRegions().then(() => app.renderer.requestRender(), () => {}); }, { timeout: 4000 });
  // The fonts for rare scripts: only registered here (a small list); a file is fetched when a letter shows.
  setTimeout(() => void registerScriptFonts(), 2500);
  app.emit('layers');
  // v0.41.1: a first visit is welcomed with three short cards (not one opened from a link to somewhere).
  if (shouldWelcome(shared.toString())) {
    showWelcome(app, {
      today: () => void today.openPanel(), games: () => shell.openTab('play'), stories: () => time.open(), map: () => shell.openTab('map'),
    });
  }
  // (The apps have everything inside and the phone's own notifications: no service worker there.)
  if (native) {
    native.ready({ back: () => shell.back(), openToday: () => void today.openPanel() });
    void reminders.init();
  } else void registerSW(shell).then(() => reminders.init());
  // The website: the phone's back gesture closes what is on top before it leaves (v0.43.2; the apps have Android's
  // back button).
  if (!native) backGesture(shell);
  // A reminder tapped: Today (in the app open already, or opened with #today=1).
  navigator.serviceWorker?.addEventListener('message', (e) => { if ((e.data as { type?: string } | null)?.type === 'atlas-open-today') void today.openPanel(); });
  if (shared.get('today')) setTimeout(() => void today.openPanel(), 500);
  // Home-screen shortcut: open straight into ambient mode.
  // A playlist link (#ambient=1&playlist=planet, or the reader's own in #mine=...).
  // (v0.47.0: read from the address as it was opened; by now the app has written its own state there.)
  if (shared.get('ambient') === '1') {
    const mine = playlistFromLink(`#${shared.toString()}`);
    const id = mine ? MINE_ID : /^[a-z]+$/.exec(shared.get('playlist') ?? '')?.[0];
    setTimeout(() => void shell.ambient.start(id ?? undefined), 600);
  }
  // A Border hop challenge: #hop=ESP-CHN&goal=people&beat=870.
  // (Read from the address as it was opened: the app writes its own state to the address when it starts.)
  if (shared.get('hop')) setTimeout(() => void hop.startChallenge(`#${shared.toString()}`), 500);
  // A shared trip (#trip=lima,cusco) or a city's guide (#guide=kyoto).
  if (shared.get('legacy') !== null) setTimeout(() => void legacy.openLink(shared.get('legacy') ?? ''), 500);
  if (shared.get('deeptime') !== null) setTimeout(() => void time.deep.openLink(shared.get('deeptime') ?? '', shared.get('ch') ?? undefined), 500);
  if (shared.get('trip')) setTimeout(() => void guide.openShared(shared.get('trip')!, shared.get('tp')), 500);
  else if (shared.get('guide')) setTimeout(() => void guide.openCity(shared.get('guide')!), 500);
  // A shared world: #world=moon&c=lon,lat,zoom (and &map=elev).
  const world = shared.get('world');
  if (world) {
    const c = (shared.get('c') ?? '').split(',').map(Number);
    const camera = c.length === 3 && c.every(isFinite) ? { lon: c[0], lat: c[1], zoom: c[2] } : undefined;
    setTimeout(() => void space.enter(world, { map: (shared.get('map') as 'elev' | null) ?? 'photo', camera }), 300);
  }
  // The sky, our galaxy or the elements: #sky=Ori (#sky=1: the sky from where the globe looks), #galaxy=M42, #element=Au.
  // Tonight's sky: #tonight=1 (here), or #tonight=lon,lat.
  const tn = shared.get('tonight');
  if (tn != null) {
    const c = tn.split(',').map(Number);
    setTimeout(() => void tonight.open(c.length === 2 && c.every(isFinite) ? { lon: c[0], lat: c[1] } : undefined), 450);
  }
  // How the seasons work: #seasons=1, or #seasons=lon,lat (a place's card).
  const ss = shared.get('seasons');
  if (ss != null) {
    const c = ss.split(',').map(Number);
    setTimeout(() => void seasons.open(c.length === 2 && c.every(isFinite) ? { lon: c[0], lat: c[1] } : undefined), 450);
  }
  // Religions through history: #religion=1, or a religion's page (#religion=islam).
  const rel = shared.get('religion');
  if (rel != null) setTimeout(() => void religions.open(/^[a-z-]{2,}$/.test(rel) ? rel : undefined), 450);
  // Languages through time: #languages=1, a language (#languages=english, #languages=english@1100) a place (#languages=in:gb-kent@900) the family tree (#languages=tree:germanic), a word's journey (#languages=word:sugar) or a text (#languages=text:our-father).
  const tng = shared.get('languages');
  if (tng != null) setTimeout(() => void tongues.open(/^(in:|tree:|word:|text:)?[a-z0-9-]{2,}(@-?\d{1,4})?$/.test(tng) ? tng : undefined), 450);
  // Customs of the world: #customs=1, a country's page (#customs=JPN), What's normal to me (#customs=me), Customs of the past (#customs=past, #customs=past:athens).
  const cus = shared.get('customs');
  if (cus != null) setTimeout(() => void customs.open(/^([A-Z]{3}|me|past(:[a-z0-9-]+)?)$/.test(cus) ? cus : undefined), 450);
  const skyAt = shared.get('sky'), galAt = shared.get('galaxy'), elAt = shared.get('element');
  if (skyAt != null) setTimeout(() => sky.open(skyAt && skyAt !== '1' ? { frame: 'celestial', target: skyAt } : {}), 400);
  else if (galAt != null) setTimeout(() => void galaxy.open(galAt && galAt !== '1' ? galAt : undefined), 400);
  else if (elAt != null) setTimeout(() => void elements.open(elAt && elAt !== '1' ? elAt : undefined), 400);
  // A shared story: #war=<id>&step=<n> (or #eras=, #food=, #structures=, #people=, #life=).
  for (const kind of STORY_KINDS) {
    const id = shared.get(storyHashKey(kind));
    if (id) setTimeout(() => void time.stories[kind].open(id, Number(shared.get('step') ?? 1) - 1).catch(() => {}), 300);
  }
}

async function registerSW(shell: Shell) {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({ immediate: true, onOfflineReady() { /* cached for offline use */ }, onNeedRefresh() { shell.toast(t('updated')); } });
  } catch (e) { console.warn('service worker', e); }
}

