// Folding groups (v0.63.0): a menu's parts under headings that fold them away. Mundora's own part of a menu, and each
// add-on pack's, so a reader with several packs sees the one they want, or only Mundora's; and a menu's settings, out
// of the way of what is played. Open or closed is remembered per menu and group on this device, once the reader has
// folded or unfolded it (until then a group follows its default, which may change as packs come and go).
import { ChevronDown } from 'lucide';
import { h, icon } from './dom';
import { L } from '../app/i18n';
import { customTag } from '../addons/tag';

const KEY = 'atlas-globe:folds';
let saved: Record<string, boolean> | null = null;
const read = (): Record<string, boolean> => {
  if (!saved) { try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, boolean>; } catch { saved = {}; } }
  return saved!;
};
const write = (id: string, open: boolean) => {
  read()[id] = open;
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private mode: kept for this visit */ }
};

export interface FoldOpts {
  /** Remembered under this: "<menu>:<group>", e.g. "master:mundora", "quiz:pack:<pack id>". */
  id: string;
  icon?: string;
  title: string;
  /** A line under the title: how many, what it holds. */
  sub?: string;
  /** The Custom mark, for a pack's group. */
  tag?: HTMLElement | null;
  /** Open until the reader folds it. */
  open: boolean;
  /** Open whatever was remembered (a search finding something in it), without remembering it. */
  force?: boolean;
  body: (Node | null | false | undefined)[];
}

/** A group that folds: its heading opens and closes it. */
export function fold(o: FoldOpts): HTMLDetailsElement {
  const d = h('details', { class: 'fold', 'data-fold': o.id }) as HTMLDetailsElement;
  d.open = o.force || (read()[o.id] ?? o.open);
  const head = h('summary', { class: 'fold-head' },
    o.icon ? h('span', { class: 'fold-icon', 'aria-hidden': 'true' }, o.icon) : null,
    h('span', { class: 'fold-text' }, h('span', { class: 'fold-title' }, o.title, o.tag ?? null), o.sub ? h('span', { class: 'fold-sub' }, o.sub) : null),
    icon(ChevronDown, 18, 'ic fold-chev'));
  // Remembered when the reader folds or unfolds it (the click comes before the group opens or closes).
  head.addEventListener('click', () => { if (!o.force) write(o.id, !d.open); });
  d.append(head, h('div', { class: 'fold-body' }, ...o.body.filter((x): x is Node => !!x)));
  return d;
}

/** Mundora's own part of a menu, when packs add theirs (open until folded). */
export function mundoraFold(menu: string, body: FoldOpts['body'], sub?: string, force = false): HTMLDetailsElement {
  return fold({ id: `${menu}:mundora`, icon: '🌍', title: 'Mundora', sub: sub ?? L('Made by Mundora', 'Hecho por Mundora'), open: true, force, body });
}

/** An add-on pack's part of a menu: its icon, name and Custom mark. The only pack of a menu is open until folded;
 *  several start folded, so that none of them takes the room of the others (`open` opens one anyway: the pack of the
 *  deck being played). */
export function packFold(menu: string, pack: { id: string; name: string; icon?: string }, n: number, body: FoldOpts['body'], sub?: string, o: { open?: boolean; force?: boolean } = {}): HTMLDetailsElement {
  return fold({ id: `${menu}:pack:${pack.id}`, icon: pack.icon ?? '🧩', title: pack.name, tag: customTag(pack.name), sub, open: o.open || n <= 1, force: o.force, body });
}
