// The family tree of the languages (scripts/data/tongues/tree.json): each language a line from when it parted from its
// mother to when it was last spoken, sisters together. It grows with the date shown: what had not been born yet is faint.
import { h } from '../ui/dom';
import { L, tx } from '../app/i18n';
import { dateText } from '../then/filters';
import { FIRST, LAST, language, lifeOf, t5, tree } from './data';

export interface Tree { el: HTMLElement; update: (y: number) => void }
const at = (y: number) => ((Math.min(LAST, Math.max(FIRST, y)) - FIRST) / (LAST - FIRST)) * 100;

/** The families that have a tree, and the one asked for (the first when there is none of that name). */
export const treeViews = () => tree()?.views ?? [];
export const treeView = (id: string) => treeViews().find((v) => v.id === id) ?? treeViews()[0];

export function familyTree(id: string, open: (id: string) => void): Tree {
  const T = tree()!, view = treeView(id), rows = new Map<string, { row: HTMLElement; grown: HTMLElement; from: number; to: number; stem?: HTMLElement }>();
  const now = h('i', { class: 'tng-tree-now' }), body = h('div', { class: 'tng-tree-rows' });
  for (const g of T.groups.filter((x) => view.branches.includes(x.branch))) {
    body.append(h('div', { class: 'tng-tree-g' }, h('b', null, t5(g.name)), g.note ? h('span', { class: 'muted small' }, tx(g.note)) : null));
    for (const id of g.langs) {
      const l = language(id);
      if (!l) continue;
      const [from, end] = lifeOf(id), to = end ?? LAST, a = at(from), grown = h('i', { class: 'tng-tree-on' });
      const row = h('button', { type: 'button', class: `tng-tree-l${a > 52 ? ' late' : ''}`, 'data-tree': id, style: `--a: ${a}%; --w: ${at(to) - a}%; --rel: ${l.color}`, 'aria-label': `${t5(l.name)}, ${end == null ? L('from {0} to today', 'desde {0} hasta hoy', dateText(from)) : `${dateText(from)} – ${dateText(end)}`}` },
        h('span', null, t5(l.name)), h('i', { class: 'tng-tree-bar' }, grown));
      row.addEventListener('click', () => open(id));
      rows.set(id, { row, grown, from, to });
      body.append(row);
    }
  }
  // The stems: from the mother's line down (or up) to the daughter's, at the date they parted.
  const stems: [HTMLElement, string, string][] = [];
  for (const [id, r] of rows) {
    const m = T.of[id];
    if (!m || !rows.has(m)) continue;
    r.stem = h('i', { class: 'tng-tree-stem', style: `left: ${at(r.from)}%; --rel: ${language(id)!.color}` });
    body.prepend(r.stem);
    stems.push([r.stem, m, id]);
  }
  const place = () => { for (const [s, m, id] of stems) { const y = (x: string) => { const e = rows.get(x)!.row; return e.offsetTop + e.offsetHeight - 6; }, a = y(m), b = y(id); s.style.top = `${Math.min(a, b)}px`; s.style.height = `${Math.abs(b - a)}px`; } };
  new ResizeObserver(place).observe(body);
  body.append(now);
  const el = h('div', { class: 'tng-tree', 'data-tng': 'tree', role: 'group', 'aria-label': L('Family tree: {0}', 'Árbol familiar: {0}', t5(view.name)) },
    h('div', { class: 'tng-tree-years muted small', 'aria-hidden': 'true' }, ...[FIRST, 1, 500, 1000, 1500].map((y) => h('span', { style: `left: ${at(y)}%` }, dateText(y)))), body);
  return {
    el,
    update(y) {
      now.style.left = `${at(y)}%`;
      for (const r of rows.values()) {
        const born = y >= r.from;
        r.row.classList.toggle('young', !born);
        r.row.classList.toggle('gone', y > r.to);
        r.stem?.classList.toggle('young', !born);
        r.grown.style.width = `${r.to > r.from ? Math.max(0, Math.min(1, (y - r.from) / (r.to - r.from))) * 100 : 100}%`;
      }
    },
  };
}

/** Where a language stands in its family: its mother, its grandmother…, its daughters and its sisters. */
export function family(id: string): { mothers: string[]; daughters: string[]; sisters: string[] } {
  const T = tree();
  if (!T) return { mothers: [], daughters: [], sisters: [] };
  const mothers: string[] = [];
  for (let m = T.of[id]; m && !mothers.includes(m); m = T.of[m]) mothers.unshift(m);
  return { mothers, daughters: Object.keys(T.of).filter((x) => T.of[x] === id), sisters: (T.groups.find((g) => g.langs.includes(id))?.langs ?? []).filter((x) => x !== id && T.of[x] === T.of[id]) };
}
