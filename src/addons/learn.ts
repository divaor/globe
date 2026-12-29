// Add-ons (v0.58.0): the packs' quizzes, tours and daily challenges where the app's own are: a Custom section at the
// top of Learn's Quiz and Guided tours panels, each daily as a line of Today, the packs' items and places in the
// search, and items born or made on this day in Today's reads.
import { h } from '../ui/dom';
import { L, lang } from '../app/i18n';
import type { App } from '../app/app';
import type { Shell } from '../ui/shell';
import type { Today } from '../today/today';
import type { Addons, Live } from './addons';
import type { Item } from './format';
import { AddonPlayer } from './player';
import { ViewShow, type ViewHost } from './view';
import { openItem, fmtDate } from './cards';
import { packProgress } from './progress';
import { customTag, groupHead } from './tag';
import { packFold } from '../ui/fold';
import { ptx, pall, byGroup } from './text';

export interface LearnHost extends Omit<ViewHost, 'addons'> {
  shell: Shell;
  today: Today;
  learn: { extraQuizzes: (() => HTMLElement[]) | null; extraTours: (() => HTMLElement[]) | null; closeAll: () => Promise<void>; beforeStart: (() => void) | null };
  play: { host: { close: () => Promise<void> | void; beforeStart: (() => Promise<void> | void) | null } };
}

export function attachLearn(addons: Addons, x: LearnHost): AddonPlayer {
  const { app, shell } = x;
  const countryName = (iso3: string) => app.data.name(iso3, lang());
  const view = new ViewShow({ ...x, addons });
  const player = new AddonPlayer({
    app, shell, addons, view, countryName,
    closeOthers: async () => { await x.learn.closeAll(); await x.play.host.close(); },
  });
  // A Learn quiz or tour, or a map game, closes a pack's quiz or tour first.
  const learnBefore = x.learn.beforeStart;
  x.learn.beforeStart = () => { learnBefore?.(); void player.close(); };
  const gameBefore = x.play.host.beforeStart;
  x.play.host.beforeStart = async () => { await gameBefore?.(); await player.close(); };
  shell.asking.push(() => player.asking);
  shell.onBack(() => { if (!player.busy) return false; void player.close(); return true; }, () => player.busy);

  addons.open.quiz = (live, id) => void player.startQuiz(live, id);
  addons.open.tour = (live, id) => void player.startTour(live, id);
  addons.open.daily = (live, id) => void player.startDaily(live, id);

  // (Inside its pack's group, whose heading has the pack's name and the Custom mark, a card needs neither.)
  const card = (attrs: Record<string, string>, ic: string, title: string, desc: string, go: () => void) => {
    const c = h('button', { type: 'button', class: 'mode-card', ...attrs }, h('span', { class: 'mode-icon' }, ic),
      h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, title), desc ? h('span', { class: 'mode-desc' }, desc) : null));
    c.addEventListener('click', () => { shell.sheet.close(); go(); });
    return c;
  };
  const pack = (live: Live) => ({ id: live.id, name: ptx(live.pack.name), icon: live.pack.icon });
  // Each pack's quizzes and daily challenges in a group of its own that folds (v0.63.0; one Custom section for all
  // the packs before, at the top of the panel).
  x.learn.extraQuizzes = () => {
    const lives = addons.packs().filter((l) => l.pack.dailies?.length || l.pack.quizzes?.length);
    return lives.map((live) => {
      const pg = packProgress(live.id), cards: HTMLElement[] = [];
      for (const d of live.pack.dailies ?? []) {
        const l = player.dailyLine(live, d);
        cards.push(card({ 'data-addon-daily': `${live.id}:${d.id}` }, d.icon ?? '🗓️', ptx(d.name), l.desc, () => void player.startDaily(live, d.id)));
      }
      let n = 0;
      for (const g of byGroup(live.pack.quizzes ?? [])) {
        if (g.name) cards.push(groupHead(g.name));
        for (const q of g.xs) {
          n++;
          const best = pg.quizzes[q.id];
          cards.push(card({ 'data-addon-quiz': `${live.id}:${q.id}` }, q.icon ?? live.pack.icon ?? '🧩', ptx(q.name),
            [ptx(q.desc), best ? `${L('Best', 'Récord')}: ${best.best}/${best.n}` : ''].filter(Boolean).join(' · '), () => void player.startQuiz(live, q.id)));
        }
      }
      return packFold('quiz', pack(live), lives.length, [h('div', { class: 'mode-list', 'data-addon-section': 'quizzes' }, ...cards)],
        L('{0, plural, one {# quiz} other {# quizzes}}', '{0, plural, one {# concurso} other {# concursos}}', n));
    });
  };
  x.learn.extraTours = () => {
    const lives = addons.packs().filter((l) => l.pack.tours?.length);
    return lives.map((live) => {
      const cards: HTMLElement[] = [];
      for (const g of byGroup(live.pack.tours ?? [])) {
        if (g.name) cards.push(groupHead(g.name));
        for (const t of g.xs) {
          cards.push(card({ 'data-addon-tour': `${live.id}:${t.id}` }, t.icon ?? live.pack.icon ?? '🧭', ptx(t.name),
            [ptx(t.desc), `${t.stops.length} ${L('stops', 'paradas')}`].filter(Boolean).join(' · '), () => void player.startTour(live, t.id)));
        }
      }
      return packFold('tours', pack(live), lives.length, [h('div', { class: 'mode-list', 'data-addon-section': 'tours' }, ...cards)],
        L('{0, plural, one {# tour} other {# tours}}', '{0, plural, one {# visita} other {# visitas}}', live.pack.tours!.length));
    });
  };

  // Today: each pack daily is a line (added as packs come; a pack turned off has none).
  const added = new Set<string>();
  const syncToday = () => {
    for (const live of addons.packs()) (live.pack.dailies ?? []).forEach((d, k) => {
      const key = `addon-${live.id}-${d.id}`;
      if (added.has(key)) return;
      added.add(key);
      const cur = () => { const l = addons.live.get(live.id); const def = l?.pack.dailies?.find((z) => z.id === d.id); return l && def ? { l, def } : null; };
      x.today.add({
        id: key, order: 60 + added.size + k, section: 'main',
        done: () => { const c = cur(); return !c || player.dailyLine(c.l, c.def).done; },
        card: () => {
          const c = cur();
          if (!c) return null;
          const line = player.dailyLine(c.l, c.def);
          const el = x.today.line(key, c.def.icon ?? '🗓️', line.title, line.desc, line.done, () => { shell.sheet.close(); void player.startDaily(c.l, c.def.id); });
          el.querySelector('.mode-title')?.append(customTag(ptx(c.l.pack.name)));
          return el;
        },
        share: () => { const c = cur(); return c ? player.dailyLine(c.l, c.def).share : null; },
      });
    });
  };
  addons.onChange(syncToday);

  // On this day: items whose date (or end) is today's day and month.
  x.today.addRead({
    id: 'addon-onthisday', order: 12,
    card: () => {
      const d = new Date();
      const md = `-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const hits: { live: Live; it: Item; end: boolean }[] = [];
      for (const live of addons.packs()) for (const it of live.pack.items ?? []) {
        if (it.date?.length === 10 && it.date.endsWith(md)) hits.push({ live, it, end: false });
        else if (it.end?.length === 10 && it.end.endsWith(md)) hits.push({ live, it, end: true });
      }
      if (!hits.length) return null;
      const first = hits[0];
      const el = x.today.line('addon-onthisday', first.it.icon ?? '📅', L('On this day in your add-ons', 'Tal día como hoy en tus complementos'),
        hits.slice(0, 3).map((x) => `${ptx(x.it.name)} (${fmtDate(x.end ? x.it.end : x.it.date)})`).join(' · '), false, () => {
          if (hits.length === 1) { openItem(addons, shell, first.live, first.it.id, { countryName, fly: (it) => fly(first.live, it) }); return; }
          const list = h('div', { class: 'mode-list' }, ...hits.map((x) => {
            const b = h('button', { type: 'button', class: 'mode-card' }, h('span', { class: 'mode-icon' }, x.it.icon ?? '📅'),
              h('span', { class: 'mode-text' }, h('span', { class: 'mode-title' }, ptx(x.it.name), customTag(ptx(x.live.pack.name))), h('span', { class: 'mode-desc' }, fmtDate(x.end ? x.it.end : x.it.date))));
            b.addEventListener('click', () => openItem(addons, shell, x.live, x.it.id, { countryName, fly: (it) => fly(x.live, it) }));
            return b;
          }));
          shell.openPanel('addon-otd', L('On this day', 'Tal día como hoy'), list);
        });
      return el;
    },
  });

  // Search: the packs' items and places (an item on another world opens that world).
  const fly = (live: Live, it: Item) => {
    const w = addons.where(live, it);
    if (!w) return;
    void view.show(live, { world: w.world, at: w.at, zoom: w.zoom ?? (w.world === 'earth' ? 7 : 4), pins: [{ at: w.at, label: it.name, icon: it.icon }] });
  };
  shell.search.extra.push((_q, score) => {
    const out: ReturnType<typeof shell.search.extra[number]> = [];
    for (const live of addons.packs()) {
      const tag = `${live.pack.icon ?? '🧩'} ${ptx(live.pack.name)} · ${L('Custom', 'Personalizado')}`;
      for (const it of live.pack.items ?? []) {
        const s = Math.max(...pall(it.name).map(score), ...(it.aka ?? []).map((a) => score(a) - 5));
        if (s < 55) continue;
        const w = addons.where(live, it);
        out.push({ kind: 'place', lon: w?.at[0] ?? 0, lat: w?.at[1] ?? 0, label: ptx(it.name), sub: [fmtDate(it.date), it.cat ? ptx(live.cats.get(it.cat)?.name) : ''].filter(Boolean).join(' · '), icon: it.icon ?? '📌', score: s, tag,
          pick: () => openItem(addons, shell, live, it.id, { countryName, fly: (i) => fly(live, i) }) });
      }
      for (const pl of live.pack.places ?? []) {
        const s = Math.max(...pall(pl.name).map(score));
        if (s < 60) continue;
        out.push({ kind: 'place', lon: pl.at[0], lat: pl.at[1], label: ptx(pl.name), sub: ptx(pl.text), icon: pl.icon ?? '📍', score: s - 2, tag,
          pick: () => void view.show(live, { world: pl.world ?? 'earth', at: pl.at, zoom: pl.zoom ?? 8, pins: [pl.id] }) });
      }
    }
    return out;
  });
  return player;
}
