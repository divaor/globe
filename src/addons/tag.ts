// Add-ons (v0.58.0): the "Custom" mark on everything a pack adds (a quiz's card, a filter, a tour, a badge), with the
// pack's name for screen readers and on hover, so a reader always knows what is not Mundora's own.
import { h } from '../ui/dom';
import { L } from '../app/i18n';

export function customTag(pack?: string): HTMLElement {
  const label = L('Custom', 'Personalizado');
  const title = pack ? L('Custom: from the add-on “{0}”', 'Personalizado: del complemento «{0}»', pack) : label;
  return h('span', { class: 'custom-tag', title, 'aria-label': title, 'data-custom': '' }, label);
}

/** A group's heading in a list of a pack's quizzes, tours, stories, sets or decks (v0.59.0). */
export const groupHead = (name: string) => h('h4', { class: 'addon-group' }, name);
