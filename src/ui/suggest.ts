// Names to pick while typing an answer (v0.72.2), in place of the browser's own list (a <datalist>, which Android's
// WebView shows as a drop-down over the answer box and the keyboard): a row of the names that match what has been
// typed, scrolled sideways. On a phone it sits just above the keyboard, where the thumbs are; with a mouse, under the
// box. A tap on a name answers with it, and the keyboard stays open for the next question.
import { h, normalize } from './dom';
import { L } from '../app/i18n';

const coarse = () => matchMedia('(pointer: coarse)').matches;

/**
 * Binds a row of suggestions to an answer box. Returns the row, to be put after the box (on a phone it moves itself
 * to the page, docked above the keyboard, and takes itself away when the box is gone). `pick` gets the name tapped.
 */
export function suggest(input: HTMLInputElement, names: string[], pick: (name: string) => void, max = 12): HTMLElement {
  const words = (s: string) => s.split(/[\s\-–'’(),.]+/).filter(Boolean);
  const all = [...new Set(names.filter(Boolean))].map((n) => { const k = normalize(n); return { n, k, w: words(k) }; });
  const row = h('div', { class: 'name-strip', role: 'listbox', 'aria-label': L('Suggestions', 'Sugerencias'), hidden: true });
  let watch = 0;
  const hide = () => { row.hidden = true; row.replaceChildren(); };
  const gone = () => { hide(); row.remove(); clearInterval(watch); watch = 0; };
  // Docked: just above the keyboard (the bottom of what the browser still shows), or above the app's bar where that
  // stays in view above the keyboard (the app on Android, whose page shrinks for the keyboard).
  const place = () => {
    if (!row.classList.contains('docked')) return;
    const vv = window.visualViewport;
    const seen = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const r = document.querySelector('.dock')?.getBoundingClientRect();
    const edge = r && r.height && r.bottom <= seen + 2 ? r.top : seen;
    row.style.setProperty('--above', `${Math.max(0, Math.round(window.innerHeight - edge))}px`);
  };
  const fill = () => {
    if (!input.isConnected) { gone(); return; }
    const q = normalize(input.value.trim());
    if (!q) { hide(); return; }
    const hits: [number, string][] = [];
    for (const x of all) {
      const s = x.k === q ? 4 : x.k.startsWith(q) ? 3 : x.w.some((w) => w.startsWith(q)) ? 2 : q.length >= 3 && x.k.includes(q) ? 1 : 0;
      if (s) hits.push([s, x.n]);
    }
    hits.sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]));
    if (!hits.length) { hide(); return; }
    if (coarse() && row.parentElement !== document.body) { row.classList.add('docked'); document.body.append(row); }
    row.replaceChildren(...hits.slice(0, max).map(([, n]) => {
      const b = h('button', { type: 'button', class: 'pill sm name-chip', role: 'option' }, n);
      // The box keeps the focus (and the keyboard stays up) when a name is tapped.
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => { input.value = n; hide(); pick(n); });
      return b;
    }));
    row.hidden = false;
    row.scrollLeft = 0;
    place();
    // Hidden when the box loses the focus, and taken away with the box (the next question).
    if (!watch) watch = window.setInterval(() => {
      if (!input.isConnected) gone();
      else if (document.activeElement !== input) hide();
      else if (!row.hidden) place();
    }, 250);
  };
  input.addEventListener('input', fill);
  input.addEventListener('focus', fill);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') hide(); });
  return row;
}
