// What can be heard in AD 79's Pompeii from where one stands (Phase 3, step 4, docs/pompeii-3d-plan.md): the murmur of those
// about, the fountains, the carts and the mules' hooves, the mills, the workshops, children at their games; sparrows by day,
// crickets by night, the wind higher up. For every sound one loudness and one side, from what is really there just now: a
// street is as loud as it is full, and a fountain fades behind a corner of the clock as much as of the street. Nothing of the
// browser here, so that scripts/test/sound.mjs can try it; sound.ts plays it.

export type Loop = 'crowd' | 'fountain' | 'cart' | 'hooves' | 'mill' | 'hammer' | 'children' | 'birds' | 'crickets' | 'wind';
export const LOOPS: Loop[] = ['crowd', 'fountain', 'cart', 'hooves', 'mill', 'hammer', 'children', 'birds', 'crickets', 'wind'];
/** What sounds once: a step of one's own, a bark, a bray, a cock at dawn. */
export type Once = 'step' | 'bark' | 'bray' | 'cock';

/** Something that sounds, in the scene's metres; `much`: how much of it there is (1: one whole one). */
export interface Source { x: number; z: number; much?: number }
export interface Around {
  /** Where one stands, how high up, and which way one looks (0: along −z, as the camera has it). */
  x: number; z: number; up: number; yaw: number;
  hour: number; rise: number; set: number;
  /** Everyone out of doors near by (those who talk count for more), and what else sounds. */
  people: Source[]; fountains: Source[]; carts: Source[]; beasts: Source[]; mills: Source[]; hammers: Source[]; games: Source[];
  /** How many crickets there are, against October. */
  chirp?: number;
}
export interface Heard { /** 0 to 1 */ gain: number; /** −1 (left) to 1 (right) */ pan: number }

/** How far off each is half as loud as close by, and beyond how far it cannot be heard (m). */
const REACH: Record<'crowd' | 'fountain' | 'cart' | 'hooves' | 'mill' | 'hammer' | 'children', [number, number]> = {
  crowd: [9, 60], fountain: [3.5, 32], cart: [8, 75], hooves: [6, 50], mill: [4, 26], hammer: [9, 70], children: [9, 60],
};
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** From 0 at `a` to 1 at `b`, smoothly. */
const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** All of one kind together: added up as powers, as sounds are, and heard from where most of it comes. */
function sum(of: Source[], [half, far]: [number, number], at: Around, full: number): Heard {
  let power = 0, side = 0;
  // To the right of the way one looks.
  const rx = Math.cos(at.yaw), rz = -Math.sin(at.yaw);
  for (const s of of) {
    const dx = s.x - at.x, dz = s.z - at.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, at.up);
    if (d >= far) continue;
    // (Half as loud at `half`, and gently to nothing where it ends.)
    const g = (half / (half + d)) * (1 - ease(far * 0.55, far, d)), p = g * g * (s.much ?? 1);
    power += p;
    // What is right beside one is on both sides.
    side += p * ((dx * rx + dz * rz) / Math.max(flat, 2.5));
  }
  return { gain: clamp(Math.sqrt(power) / full), pan: power ? clamp((side / power) * 0.8, -0.8, 0.8) : 0 };
}

/** What is heard of everything that goes on. */
export function hear(at: Around): Record<Loop, Heard> {
  const { hour, rise, set } = at, ground = 1 - ease(14, 90, at.up), low = (h: Heard, k = 1): Heard => ({ gain: h.gain * k, pan: h.pan });
  // Sparrows wake before the Sun and are loudest soon after it; crickets begin at dusk, fewer as an October night cools.
  const birds = ease(rise - 0.7, rise + 0.1, hour) * (1 - ease(set - 0.2, set + 0.35, hour)) * (1 - 0.45 * ease(rise + 1.5, rise + 4, hour)), night = Math.max(ease(set + 0.1, set + 1, hour) * (1 - 0.5 * ease(set + 2.5, set + 6, hour)), 0.4 * (1 - ease(rise - 1.2, rise - 0.4, hour)));
  // Many voices drown out the birds.
  const crowd = sum(at.people, REACH.crowd, at, 2.5), full = 1 - 0.5 * crowd.gain;
  return {
    crowd,
    fountain: sum(at.fountains, REACH.fountain, at, 0.62),
    cart: sum(at.carts, REACH.cart, at, 0.75),
    hooves: sum(at.beasts, REACH.hooves, at, 0.85),
    mill: sum(at.mills, REACH.mill, at, 0.62),
    hammer: low(sum(at.hammers, REACH.hammer, at, 0.8), 0.8),
    children: sum(at.games, REACH.children, at, 1.1),
    birds: { gain: 0.5 * birds * full * (0.25 + 0.75 * ground), pan: 0 },
    crickets: { gain: 0.42 * (at.chirp ?? 1) * night * full * (0.15 + 0.85 * ground), pan: 0 },
    wind: { gain: 0.05 + 0.45 * ease(8, 160, at.up), pan: 0 },
  };
}
