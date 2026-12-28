// The guided tour of Ostia about AD 200 (Phase 6, step 5, docs/pompeii-3d-plan.md): through one day, from the quay to the
// shrine of Mithras and a bar by lamplight, and last to the shore of today. Where the stops are, as plain data, so that
// scripts/test/ostia-tour.mjs can try them on the real town. What is told at them is ostia-tour-texts.ts.
import type { TourPlan } from './tour-stops';

export const OSTIA_TOURS: TourPlan[] = [
  { id: 'port', icon: '⚓', stops: [
    { id: 'air', hour: 8.75, over: { at: [60, 60], from: [-420, -640], high: 330 } },
    { id: 'quay', hour: 9.5, stand: { at: [470, 482], look: [463, 496], up: -0.1 } },
    { id: 'grain', hour: 10, stand: { at: [85.1, 128.6], look: [95, 165] } },
    { id: 'mill', hour: 10.5, stand: { at: [70.7, 106.4], look: [69, 104], up: -0.1 } },
    { id: 'flats', hour: 11, stand: { at: [38.4, 92], look: [40.1, 99], up: 0.02 } },
    { id: 'forum', hour: 11.5, stand: { at: [12, -14], look: [-25, 43], up: 0.08 } },
    { id: 'baths', hour: 14.5, stand: { at: [90.6, -30.4], look: [105.8, -11], up: 0.1 } },
    { id: 'guilds', hour: 15.25, stand: { at: [267.7, 247.6], look: [237.2, 299.3], up: -0.1 } },
    { id: 'theatre', hour: 16, stand: { at: [246.4, 179.3], look: [254.7, 214.4], up: -0.18 } },
    { id: 'mithras', hour: 17, stand: { at: [184.5, 184.3], look: [180.6, 191], up: -0.12 }, dim: 0.6 },
    { id: 'lamps', hour: 20.55, stand: { at: [20, 59.4], look: [15.6, 61.3], up: -0.1 } },
    { id: 'today', epoch: 'compare', hour: 10, over: { at: [-350, -350], from: [900, 900], high: 380 } },
  ] },
];
