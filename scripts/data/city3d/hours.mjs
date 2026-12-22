// When the shops of a 3D city open and close (Phase 3, step 2, docs/pompeii-3d-plan.md): the city's own solar time, for a
// day in mid-October, the Sun up from about 6:15 to 17:20. Shops worked by daylight, boards down at sunrise and up again
// before dark (Juvenal, Satires 3.302-304, has every shop shut and chained at night); bakers were up before it (Martial
// 14.223: "Rise! the baker is already selling the boys their breakfast"); and bars stayed open late: one of the painted
// notices in Pompeii itself is from "all the late drinkers". The minutes are made up, each shop's own, fixed
// by where it stands.
import { hash } from './geom.mjs';

const RULES = {
  bakery: [[4.4, 5], [14.5, 16]],
  bar: [[7, 8.75], [20, 23.75]],
  shop: [[6.3, 7.4], [15.75, 17.25]],
  workshop: [[6.2, 6.9], [14.75, 16.5]],
  fullery: [[6.2, 6.7], [14.75, 16]],
};
/** [opens, closes], in hours; undefined for what is not closed with boards (the street shrines). */
export function hoursOf(kind, [x, y]) {
  const r = RULES[kind];
  // (To the minute; the sizes in the hash keep neighbours apart.)
  return r?.map(([a, b], i) => Math.round((a + (b - a) * hash(x, y, 40.7 + i * 11.3)) * 60) / 60).map((h) => Math.round(h * 100) / 100);
}
