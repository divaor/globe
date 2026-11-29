// Add-ons (v0.58.0): each pack's achievements in Your progress, under the pack's name and marked Custom.
import { h } from '../ui/dom';
import { L, Lc, fmtNumber, appLocale } from '../app/i18n';
import type { Addons } from './addons';
import { measure, packProgress, badgeKey } from './progress';
import { customTag } from './tag';
import { ptx } from './text';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

export function addonProgress(addons: Addons): HTMLElement | null {
  const packs = addons.packs().filter((l) => l.pack.achievements?.length);
  if (!packs.length) return null;
  const box = h('div', { class: 'addon-progress', 'data-addon-progress': '' });
  for (const live of packs) {
    const p = live.pack, pg = packProgress(p.id), name = ptx(p.name);
    const chips = (p.achievements ?? []).flatMap((a) => (a.tiers?.length ? a.tiers.map((g, k) => ({ a, tier: k + 1, goal: g })) : [{ a, tier: 0, goal: 0 }])).map(({ a, tier, goal }) => {
      const day = pg.badges[badgeKey(a, tier)];
      const hidden = a.secret && !day;
      const m = measure(p, a.when, pg, goal || undefined);
      const title = hidden ? '?' : `${ptx(a.name)}${tier ? ` ${ROMAN[tier - 1]}` : ''}`;
      const when = day ? new Date(`${day}T12:00:00`).toLocaleDateString(appLocale(), { dateStyle: 'medium' }) : '';
      return h('div', { class: `badge-chip${day ? ' got' : ''}`, title: hidden ? '' : ptx(a.how), 'data-addon-badge': `${p.id}:${badgeKey(a, tier)}` },
        h('span', { class: 'badge-icon', 'aria-hidden': 'true' }, hidden ? '❔' : a.icon),
        h('span', { class: 'badge-text' }, h('span', { class: 'badge-name' }, title),
          h('span', { class: 'badge-how' }, day ? Lc('an achievement', 'Earned on {0}', 'Obtenido el {0}', when) : `${hidden ? L('Secret', 'Secreto') : ptx(a.how)}${m.goal > 1 ? ` · ${fmtNumber(Math.min(m.have, m.goal))}/${fmtNumber(m.goal)}` : ''}`)));
    });
    const got = Object.keys(pg.badges).length;
    box.append(h('h3', { class: 'sec-title', 'data-addon': p.id }, `${p.icon ?? '🧩'} ${name} `, customTag(name)),
      h('div', { class: 'prog-row muted small' }, L('{0} of {1} achievements', '{0} de {1} logros', got, chips.length)),
      h('div', { class: 'badge-list' }, ...chips));
  }
  return box;
}
