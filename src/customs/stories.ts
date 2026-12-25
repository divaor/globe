// The stories of Customs and society (v0.98.0) offered from Customs of the world: how each theme's customs came about.
import { h } from '../ui/dom';
import { L, tx } from '../app/i18n';
import { loadJSON } from '../data/store';
import type { App } from '../app/app';
import type { I18nText } from '../layers/types';

/** The stories of a theme (subjects.ts), and those of the past. */
export const THEME_STORIES: Record<string, string[]> = {
  home: ['manners-at-the-table', 'forbidden'],
  meet: ['saying-hello', 'the-stranger-at-the-door'],
  wear: ['hats-hair-and-veils'],
  marry: ['getting-married'],
  who: ['what-women-could-do', 'love-and-gender', 'children-at-work'],
  belief: ['gifts-to-the-gods', 'born-to-a-rank'],
  past: ['born-to-a-rank', 'people-as-property', 'gifts-to-the-gods', 'the-stranger-at-the-door'],
};
let index: Promise<Map<string, { icon: string; name: I18nText }>> | null = null;
const load = () => (index ??= loadJSON<{ stories: { id: string; icon: string; name: I18nText }[] }>('society/index.json').then((d) => new Map(d.stories.map((s) => [s.id, s])), () => { index = null; return new Map(); }));

/** "How it changed": a button for each story of a theme. It fills itself when their names arrive. */
export function storyRow(app: App, theme: string): HTMLElement {
  const row = h('div', { class: 'chip-row customs-stories', 'data-stories': theme });
  void load().then((by) => {
    for (const id of THEME_STORIES[theme] ?? []) {
      const s = by.get(id); if (!s) continue;
      const b = h('button', { type: 'button', class: 'pill sm', 'data-story': id, title: L('How it changed: the story', 'Cómo cambió: la historia') }, `${s.icon} ${tx(s.name)}`);
      b.addEventListener('click', () => app.emit('open-story', 'society', id, 0));
      row.append(b);
    }
  });
  return row;
}
