import { politicalColor, continentSwatch } from '../engine/colors';
import { t, tx, L } from '../app/i18n';
import { LC } from './context';
import type { LayerDef, Legend } from './types';
import { mapView } from '../engine/style';

const ORDER = ['AS', 'AF', 'EU', 'NA', 'SA', 'OC', 'AN'];

/** At a past date the Time machine paints that date's Earth in this filter's place, and says what its colours are. */
export const politicalThen: { legend: (() => Legend | null) | null } = { legend: null };

/** The default filter: every country its own colour, colour family = continent. */
export const political: LayerDef = {
  id: 'political',
  category: 'political',
  icon: '🗺️',
  kind: 'fill',
  coversLand: true,
  name: { en: 'Political map', es: 'Mapa político' },
  desc: {
    en: 'Every country with its own colour; the colour family shows the continent.',
    es: 'Cada país con su propio color; la familia de color indica el continente.',
  },
  keywords: 'countries borders nations continents países fronteras naciones continentes',
  credit: 'Natural Earth (public domain)',
  // At a past date the Time machine draws that date's borders in its place (then/machine.ts), and over them today's
  // borders, faint and dashed, to see where the peoples of the time were (v0.69.0).
  options: [
    { id: 'past', label: { en: 'At a past date', es: 'En una fecha pasada' }, type: 'select', default: 'lines', choices: [
      { value: 'lines', label: { en: 'Today’s borders over the old map', es: 'Las fronteras de hoy sobre el mapa antiguo' }, icon: '➖' },
      { value: 'names', label: { en: 'Today’s borders and names', es: 'Las fronteras y los nombres de hoy' }, icon: '🏷️' },
      { value: 'none', label: { en: 'Only the old map', es: 'Solo el mapa antiguo' }, icon: '🗺️' },
    ] },
  ],
  // The "At a past date" option only shows at a past date: today it would change nothing (v0.79.0).
  then: { what: { en: 'The Earth of the date: its borders, ice and coasts, or its continents', es: 'La Tierra de la fecha: sus fronteras, hielo y costas, o sus continentes' }, only: ['past'] },
  countryColor(id, _inst, rc) {
    const m = LC.data.meta[id];
    if (!m) return null;
    return politicalColor(m.ct, m.mc, id, rc.theme.dark);
  },
  legend(_inst, lng) {
    const then = LC.when() != null ? politicalThen.legend?.() : null;
    if (then) return then;
    // In the Map and Satellite styles the countries are not coloured: say so, and where the colours are.
    if (mapView.style !== 'atlas') {
      return {
        kind: 'html', html: '',
        note: mapView.style === 'map'
          ? L('In the Map style the countries are in one colour. For a colour per country, choose Atlas in Map → Map style and states.', 'En el estilo Mapa, los países van en un solo color. Para un color por país, elige Atlas en Mapa → Estilo del mapa y estados.')
          : L('The Satellite style shows the Earth from space. For a colour per country, choose Atlas in Map → Map style and states.', 'En el estilo Satélite se ve la Tierra desde el espacio. Para un color por país, elige Atlas en Mapa → Estilo del mapa y estados.'),
      };
    }
    const meta = LC.data.meta;
    return {
      kind: 'categories',
      title: t('continents'),
      note: t('politicalNote'),
      items: ORDER.map((c) => ({
        color: continentSwatch(c),
        label: t(`cont.${c}`),
        ids: Object.keys(meta).filter((id) => meta[id].ct === c),
      })),
    };
  },
};

export const politicalName = () => tx(political.name);
