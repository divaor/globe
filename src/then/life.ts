// Life then (v0.65.0): the animals, plants and microbes alive at the Time machine's date, at the places their fossils
// were found (carried with the plates in the deep past), and what was happening on the planet. The same dots as
// Deep time's; a tap opens their story. Today it draws nothing and offers a few dates to go to.
import { L } from '../app/i18n';
import { maOf, yearOfAgo } from './when';
import { dateText, dateTitle } from './filters';
import type { App } from '../app/app';
import type { DeepTime } from '../deeptime/deeptime';
import type { LayerDef, Legend } from '../layers/types';

export const LIFE_THEN = 'life-then';

export function lifeThen(app: App, deep: DeepTime): LayerDef {
  let asked = false;
  const ready = () => {
    if (deep.prepared) return true;
    if (!asked) { asked = true; void deep.prepare().then(() => { app.emit('legend'); app.renderer.requestRender(); }, () => { asked = false; }); }
    return false;
  };
  return {
    id: LIFE_THEN, category: 'fauna', icon: '🦕', kind: 'overlay', stackOrder: 5,
    name: { en: 'Life then', es: 'La vida de entonces' },
    desc: {
      en: 'What lived at the date you pick with the time bar: dinosaurs, mammoths, the first fish, the dodo… at the places their fossils were found, and what was happening then. Tap one for its story.',
      es: 'Lo que vivía en la fecha que elijas con la barra del tiempo: dinosaurios, mamuts, los primeros peces, el dodo… en los lugares donde se hallaron sus fósiles, y lo que pasaba entonces. Toca uno para conocer su historia.',
    },
    keywords: 'life fossil fossils dinosaur dinosaurs mammoth extinct prehistoric past species animals ancient vida fosil fosiles dinosaurio dinosaurios mamut extinto prehistoria pasado especies animales antiguo',
    credit: 'Fossil sites: the Paleobiology Database (CC BY 4.0); plate model: Merdith et al. (2021), CC BY 4.0',
    then: { what: { en: 'What lived at the date, at its fossil sites', es: 'Lo que vivía en la fecha, en sus sitios fósiles' } },
    drawOverlay(rc) {
      const y = rc.when;
      if (y == null || !ready()) return;
      deep.paintLife(rc, maOf(y));
    },
    tap(_lon, _lat, _inst, ui) {
      return app.renderer.whenShown != null && deep.tapLife(ui.x, ui.y);
    },
    legend(): Legend | null {
      const y = app.renderer.whenShown;
      const go = (ago: number) => () => app.setWhen(yearOfAgo(ago));
      if (y == null) {
        return {
          kind: 'html', html: '', title: L('Life then', 'La vida de entonces'),
          note: L('Pick a date in the past with the time bar to see what lived then.', 'Elige una fecha del pasado con la barra del tiempo para ver lo que vivía entonces.'),
          actions: [
            { icon: '🦣', label: dateTitle(yearOfAgo(21e3)), onClick: go(21e3) },
            { icon: '🦖', label: dateTitle(yearOfAgo(100e6)), onClick: go(100e6) },
            { icon: '🐟', label: dateTitle(yearOfAgo(375e6)), onClick: go(375e6) },
          ],
        };
      }
      if (!ready()) return { kind: 'html', html: '', title: dateTitle(y), note: L('Loading…', 'Cargando…') };
      const { species, events } = deep.lifeAt(maOf(y));
      return {
        kind: 'categories', title: L('Life then: {0}', 'La vida de entonces: {0}', dateText(y)),
        note: species.length || events.length
          ? L('{0} kinds of life and {1} happenings. Tap one for its story.', '{0} formas de vida y {1} sucesos. Toca uno para conocer su historia.', species.length, events.length)
          : L('Nothing we know of lived then.', 'No sabemos de nada que viviera entonces.'),
        items: [
          { color: '#7fb069', shape: 'emoji', icon: '🦕', label: L('A kind of life, where its fossils were found', 'Una forma de vida, donde se hallaron sus fósiles') },
          { color: '#e67e22', shape: 'emoji', icon: '✨', label: L('Something happening then', 'Algo que pasaba entonces') },
        ],
      };
    },
  };
}
