// A religion's page: how it began (as its followers tell it, and as historians do), what it teaches and how it is
// lived, its sacred books and who wrote them, its people, its branches as a tree, how it grew step by step on the map,
// its holy places, where it stands today and its ties with the others.
import { ArrowLeft, ChevronLeft, ChevronRight, Play, Pause } from 'lucide';
import { h, icon, englishNote, add } from '../ui/dom';
import { L, Lc, tx, fmtNumber, wikiHref } from '../app/i18n';
import { dateText } from '../then/filters';
import { storyKind, wikiThumb } from '../modes/stories';
import { followersLine, type Areas } from './chart';
import { LAST, codeColor, famCode, manyPeople, pair, peopleText, profileRef, profiles, seriesOf, spanText, worldAt, type Profile, type T2 } from './data';

export interface PageHost {
  back(): void;
  open(id: string): void;
  /** To a date (null: today). */
  date(y: number | null): void;
  /** Flies to a place. */
  fly(at: [number, number], zoom?: number): void;
  step(i: number): void;
  play(): void;
  playing(): boolean;
  story(id: string): void;
  branches(): void;
}
export interface Page { el: HTMLElement; update: (y: number) => void; step: (i: number | null) => void; playing: () => void }

const year = (y: number, about?: boolean) => (about ? Lc('a year', 'about {0}', 'hacia {0}', dateText(y)) : dateText(y));
/** "1483–1546", "about 570–632", "551–479 BC". */
export function lifeText(life: [number | null, number | null], about?: boolean): string {
  const [a, b] = life;
  if (a == null && b == null) return '';
  if (a == null) return about ? L('died about {0}', 'murió hacia {0}', dateText(b!)) : L('died {0}', 'murió en {0}', dateText(b!));
  if (b == null) return about ? L('born about {0}', 'nació hacia {0}', dateText(a)) : L('born {0}', 'nació en {0}', dateText(a));
  return about ? Lc('a year', 'about {0}', 'hacia {0}', spanText(a, b)) : spanText(a, b);
}

let watcher: IntersectionObserver | null = null;
/** A small round picture from Wikipedia, asked for when it comes into view; its icon until then (or for good). */
function picture(wiki: T2 | undefined, emoji: string, none = false): HTMLElement {
  const box = h('span', { class: 'rel-pic', 'aria-hidden': 'true' }, emoji);
  if (none || !wiki?.en) return box;
  watcher ??= new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      watcher!.unobserve(e.target);
      const w = wants.get(e.target);
      if (w) void wikiThumb(w).then((src) => { if (src && e.target.isConnected) { const img = h('img', { alt: '', src }) as HTMLImageElement; img.addEventListener('load', () => e.target.replaceChildren(img)); } });
    }
  }, { rootMargin: '120px' });
  wants.set(box, wiki);
  watcher.observe(box);
  return box;
}
const wants = new WeakMap<Element, T2>();

const link = (wiki?: T2) => { const href = wikiHref(wiki); return href ? h('a', { class: 'rel-wiki', href, target: '_blank', rel: 'noopener' }, 'Wikipedia') : null; };
const goBtn = (label: string, onClick: () => void) => { const b = h('button', { type: 'button', class: 'pill sm' }, label); b.addEventListener('click', onClick); return b; };

export function religionPage(p: Profile, host: PageHost): Page {
  const ref = profileRef(p.id), code = p.codes[0] ? famCode(p.codes[0]) : null, color = code ? codeColor(code) : '#8b8b86';
  // A page about a part of what the map counts together (Roman gods with the Greek, Vodou with the other Afro-American
  // religions) has no line of its own.
  const own = !!p.codes.length && profiles().filter((x) => x.codes.some((c) => p.codes.includes(c))).length === 1;
  const none = p.id === 'no-religion';
  const sections: [string, string, HTMLElement | null][] = [];
  const sec = (id: string, title: string, ...kids: (Node | null)[]) => {
    const body = kids.filter((k): k is Node => !!k);
    if (!body.length) return;
    sections.push([id, title, h('section', { class: 'rel-sec', 'data-rel-sec': id }, h('h3', null, title), ...body)]);
  };
  const para = (t: T2) => h('p', null, tx(t));
  const two = (label: string, t?: T2) => (t ? h('div', { class: 'rel-view' }, h('b', null, label), para(t)) : null);

  // ---- How it began ----
  sec('began', L('How it began', 'Cómo empezó'),
    h('p', null, h('b', null, `${year(p.began.y, p.began.about)} · ${tx(p.began.place)}. `), tx(p.began.text)),
    h('div', { class: 'chip-row' }, goBtn(`📍 ${L('See where on the map', 'Ver dónde en el mapa')}`, () => { if (p.began.y >= -3000) host.date(p.began.y); host.fly(p.began.at); })),
    two(none ? L('As those without a religion tell it', 'Como lo cuentan quienes no tienen religión') : p.kind === 'ancient' ? L('As they told it', 'Como lo contaban') : L('As its followers tell it', 'Como lo cuentan sus fieles'), p.how.believers),
    two(L('What historians say', 'Lo que dicen los historiadores'), p.how.historians));
  // ---- What it teaches, how it is lived ----
  const list = (xs: { t: T2; x: T2 }[]) => h('dl', { class: 'rel-list' }, ...xs.flatMap((x) => [h('dt', null, tx(x.t)), h('dd', null, tx(x.x))]));
  if (p.beliefs.length) sec('beliefs', none ? L('What they hold', 'Qué piensan') : L('What it teaches', 'Qué enseña'), list(p.beliefs));
  if (p.life.length) sec('life', p.kind === 'ancient' ? L('How it was lived', 'Cómo se vivía') : L('How it is lived', 'Cómo se vive'), list(p.life));
  // ---- The books ----
  if (p.books.length) sec('books', none ? L('Books and who wrote them', 'Libros y quién los escribió') : L('Sacred books and who wrote them', 'Libros sagrados y quién los escribió'), ...p.books.map((b) => h('article', { class: 'rel-item' },
    picture(b.wiki, '📖'),
    h('div', null, h('b', null, tx(b.name)), h('div', { class: 'muted small' }, `${tx(b.lang)} · ${tx(b.when)}`), para(b.about),
      h('p', { class: 'rel-by' }, h('b', null, `✍️ ${L('Who wrote it', 'Quién lo escribió')}: `), ...(b.by.believers
        ? [h('span', { class: 'rel-by-part' }, h('i', null, `${L('its followers say', 'según sus fieles')}: `), tx(b.by.believers)), h('span', { class: 'rel-by-part' }, h('i', null, `${L('historians say', 'según los historiadores')}: `), tx(b.by.historians))]
        : [tx(b.by.historians)])),
      link(b.wiki)))));
  // ---- The people ----
  if (p.people.length) sec('people', L('Important people', 'Personas importantes'), ...p.people.map((x) => h('article', { class: 'rel-item' },
    picture(x.wiki, '👤', x.nopic),
    h('div', null, h('b', null, tx(x.name)), h('div', { class: 'muted small' }, [x.life ? lifeText(x.life, x.about) : '', tx(x.role)].filter(Boolean).join(' · ')), para(x.text),
      h('div', { class: 'rel-item-links' }, x.at ? goBtn(L('On the map', 'En el mapa'), () => host.fly(x.at!)) : null, link(x.wiki))))));
  // ---- The branches, as a tree ----
  if (p.branches.length) {
    const kids = (of: string | undefined) => p.branches.filter((b) => (b.of && p.branches.some((o) => o.id === b.of) ? b.of : undefined) === of).sort((a, b) => a.from - b.from);
    const node = (b: Profile['branches'][number]): HTMLElement => {
      const under = kids(b.id);
      const when = b.to != null ? spanText(b.from, b.to) : L('since {0}', 'desde {0}', dateText(b.from));
      return h('li', null,
        h('details', { class: 'rel-branch', 'data-branch': b.id },
          h('summary', null, h('b', null, tx(b.name)), h('span', { class: 'muted small' }, [when, b.people ? peopleText(b.people) : ''].filter(Boolean).join(' · '))),
          para(b.why), h('p', { class: 'muted small' }, `📍 ${tx(b.where)}`)),
        under.length ? h('ul', { class: 'rel-tree' }, ...under.map(node)) : null);
    };
    const onMap = p.branches.some((b) => b.code && b.code !== code);
    sec('branches', L('Its branches', 'Sus ramas'),
      h('p', { class: 'muted small' }, L('Each hangs from the one it came out of. Tap one for why they parted.', 'Cada una cuelga de aquella de la que salió. Toca una para ver por qué se separaron.')),
      h('ul', { class: 'rel-tree rel-tree-top' }, ...kids(undefined).map(node)),
      p.branches.some((b) => b.people) ? h('p', { class: 'muted small' }, L('The numbers are mostly the branches’ own counts or older estimates: they need not add up to the total.', 'Las cifras son sobre todo las que da cada rama o estimaciones más antiguas: no tienen por qué sumar el total.')) : null,
      onMap ? h('div', { class: 'chip-row' }, goBtn(`🌿 ${L('The branches on the map', 'Las ramas en el mapa')}`, () => host.branches())) : null);
  }
  // ---- How it grew ----
  let line: Areas | null = null;
  const stepEls: HTMLElement[] = [];
  const playBtn = h('button', { type: 'button', class: 'pill sm primary', 'data-rel': 'watch' });
  playBtn.addEventListener('click', () => host.play());
  const nav = h('div', { class: 'rel-steps-nav' });
  let at: number | null = null;
  if (p.grew.length) {
    const prev = h('button', { type: 'button', class: 'icon-btn sm', 'data-rel': 'prev', 'aria-label': L('Back', 'Volver') }, icon(ChevronLeft, 18)), next = h('button', { type: 'button', class: 'icon-btn sm', 'data-rel': 'next', 'aria-label': L('Next', 'Siguiente') }, icon(ChevronRight, 18));
    prev.addEventListener('click', () => host.step(Math.max(0, (at ?? 1) - 1)));
    next.addEventListener('click', () => host.step(Math.min(p.grew.length - 1, at == null ? 0 : at + 1)));
    if (own) { line = followersLine(seriesOf(p.codes), color, L('Followers through time', 'Seguidores a lo largo del tiempo'), (y) => host.date(y === LAST ? null : y)); nav.append(playBtn); }
    nav.append(h('span', { class: 'rel-steps-arrows' }, prev, next));
    p.grew.forEach((g, i) => {
      const b = h('button', { type: 'button', class: 'rel-step', 'data-step': String(i) }, h('span', { class: 'rel-step-y' }, dateText(g.y)), h('span', { class: 'rel-step-t' }, h('b', null, tx(g.t)), h('span', null, tx(g.x))));
      b.addEventListener('click', () => host.step(i));
      stepEls.push(b);
    });
    sec('grew', p.kind === 'ancient' ? L('How it grew and ended', 'Cómo creció y terminó') : L('How it grew', 'Cómo creció'),
      line?.el ?? null, nav,
      h('p', { class: 'muted small' }, L('Tap a step: the map goes to its date and place.', 'Toca un paso: el mapa va a su fecha y su lugar.')),
      h('div', { class: 'rel-steps' }, ...stepEls));
  }
  // ---- The holy places ----
  if (p.places.length) sec('places', L('Holy places', 'Lugares sagrados'), ...p.places.map((x) => h('article', { class: 'rel-item' },
    picture(x.wiki, '🛕'),
    h('div', null, h('b', null, tx(x.name)), para(x.x), h('div', { class: 'rel-item-links' }, goBtn(L('Go', 'Ir'), () => host.fly(x.at, 6)), link(x.wiki))))));
  // ---- Today, and its ties ----
  sec('today', p.kind === 'ancient' ? L('What is left today', 'Qué queda hoy') : L('Today', 'Hoy'), para(p.today.x));
  const led = profiles().filter((x) => x.links.some(([id]) => id === p.id));
  const tie = (id: string, text: string) => { const r = profileRef(id); if (!r) return null; const b = h('button', { type: 'button', class: 'rel-tie', 'data-rel-tie': id }, h('span', { class: 'rel-pic' }, r.icon), h('span', null, h('b', null, tx(r.name)), h('span', { class: 'small' }, text))); b.addEventListener('click', () => host.open(id)); return b; };
  sec('ties', L('Its ties with others', 'Sus lazos con otras'),
    ...p.links.map((l) => tie(l.id, pair(l.how === 'from' ? L('It grew out of it', 'Nació de ella') : L('It was shaped by it', 'Recibió su influencia'), tx(l.x)))),
    ...led.map((x) => tie(x.id, x.links.some(([id, how]) => id === p.id && how === 'from') ? L('Grew out of this one', 'Nació de esta') : L('Was shaped by this one', 'Recibió la influencia de esta'))));
  if (p.src.length) sec('sources', L('Sources', 'Fuentes'), h('ul', { class: 'rel-src muted small' }, ...p.src.map((x) => h('li', null, x))));

  // ---- The head ----
  const back = h('button', { type: 'button', class: 'pill sm', 'data-rel': 'back' }, icon(ArrowLeft, 15), L('All religions', 'Todas las religiones'));
  back.addEventListener('click', () => host.back());
  const nowV = h('b', null), nowL = h('span', { class: 'muted small' });
  const facts = h('div', { class: 'rel-facts' },
    p.kind === 'many' ? null : h('div', null, h('b', null, year(p.began.y, p.began.about)), h('span', { class: 'muted small' }, L('began', 'empezó'))),
    p.today.people ? h('div', null, h('b', null, manyPeople(p.today.people)), h('span', { class: 'muted small' }, L('followers today', 'seguidores hoy'))) : null,
    own ? h('div', { 'data-rel': 'then' }, nowV, nowL) : null);
  const jump = h('nav', { class: 'chip-row rel-jump', 'aria-label': L('On this page', 'En esta página') });
  const el = h('div', { class: 'rel-page', 'data-rel-page': p.id },
    back,
    h('div', { class: 'rel-head', style: `--rel: ${color}` }, h('span', { class: 'rel-emblem' }, p.icon), h('div', null, h('h2', null, tx(p.name)), h('p', null, tx(p.short)))),
    facts);
  add(el, englishNote(), p.id === 'aboriginal' ? h('p', { class: 'muted small' }, L('Aboriginal and Torres Strait Islander readers: this page names people who have died.', 'Para lectores aborígenes e isleños del estrecho de Torres: esta página nombra a personas que han muerto.')) : null);
  const extra = h('div', { class: 'chip-row' });
  if (p.story) { const k = storyKind('beliefs'); extra.append(goBtn(`${k.icon} ${L('Its story on the map', 'Su historia en el mapa')}`, () => host.story(p.story!))); }
  const w = link(p.wiki);
  if (w) { w.className = 'pill sm'; extra.append(w); }
  el.append(jump, extra);
  for (const [id, title, node] of sections) {
    if (id !== 'sources') { const c = h('button', { type: 'button', class: 'pill sm', 'data-jump': id }, title); c.addEventListener('click', () => node!.scrollIntoView({ block: 'start', behavior: 'smooth' })); jump.append(c); }
    el.append(node!);
  }
  const playing = () => { const on = host.playing(); playBtn.replaceChildren(icon(on ? Pause : Play, 15), on ? L('Pause', 'Pausa') : L('Watch it grow', 'Ver cómo crece')); };
  playing();
  return {
    el, playing,
    update(y) {
      line?.at(y);
      if (own && code) {
        const v = worldAt(y).by[code] ?? 0;
        nowV.textContent = v > 0 ? manyPeople(v) : L('Nobody yet', 'Nadie todavía');
        if (v <= 0 && y > p.began.y) nowV.textContent = L('Nobody any more', 'Ya nadie');
        nowL.textContent = y === LAST ? L('by the map’s count', 'según el mapa') : Lc('a year', 'in {0}', 'en {0}', dateText(y));
        nowV.parentElement!.hidden = y === LAST;
      }
    },
    step(i) {
      at = i;
      stepEls.forEach((e, k) => { e.classList.toggle('on', k === i); e.setAttribute('aria-current', String(k === i)); });
      if (i != null) stepEls[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
  };
}
