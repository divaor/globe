// Who the people of a Roman town were in its own eyes: enslaved, freed or free (Phase 3, step 4, docs/pompeii-3d-plan.md).
// Nobody counted them. Guesses for a town like Pompeii go from a fifth to over a third enslaved, and freed people
// were many of those who kept its shops and workshops. The shares below, made up within that, give each of the day's people
// (day.ts) one of the three; nothing in how they look tells which, as nothing did then.
import type { Status } from './lives';

/** What someone's day is about; what their card says (folk-cards.ts). */
export type Role = 'keeper' | 'baker' | 'bread' | 'worker' | 'carrier' | 'caller' | 'townsman' | 'old' | 'water' | 'woman' | 'matron' | 'drinker' | 'teacher' | 'pupil' | 'errand' | 'player'
  | 'names' | 'friend' | 'dealer' | 'doorman' | 'miller' | 'leader' | 'driver' | 'life' | WorkRole;
/** Those at work outside the walls (work.ts; Phase 4, step 4). */
export type WorkRole = 'merchant' | 'bather' | 'fireman' | 'docker' | 'clerk' | 'sailor' | 'boatman' | 'netmender' | 'traveller' | 'mourner' | 'pruner' | 'digger' | 'weeder' | 'reaper' | 'binder' | 'vintager' | 'grapes' | 'treader' | 'plucker' | 'olives' | 'ploughman' | 'shepherd' | 'gardener' | 'steward' | 'farmhand' | 'tenant';

/** Of a hundred: how many are enslaved, and how many were once. */
const SHARES: Record<Role, [number, number]> = {
  keeper: [28, 40], baker: [75, 12], bread: [60, 6], worker: [45, 20], carrier: [55, 15],
  // The toga was a citizen's dress, the stola a married citizen woman's: some were freed, none enslaved.
  caller: [0, 25], townsman: [6, 38], matron: [0, 22],
  old: [18, 36], water: [65, 10], woman: [38, 20], drinker: [30, 28], teacher: [35, 40], pupil: [0, 0], errand: [55, 2], player: [28, 0],
  names: [100, 0], friend: [0, 40], dealer: [10, 45], doorman: [100, 0], miller: [100, 0], leader: [60, 15], driver: [50, 20], life: [0, 0],
  // On the farms: gangs of the enslaved, and poor free people hired by the day for the harvests (Varro, On Agriculture 1.17).
  // (Ostia's firemen were soldiers of Rome's own brigade, many of them freedmen.)
  merchant: [6, 45], bather: [15, 32], fireman: [0, 55],
  // (Those upstairs in Ostia each have a status of their own: tenants.ts.)
  tenant: [0, 0],
  docker: [40, 25], clerk: [50, 30], sailor: [25, 20], boatman: [20, 25], netmender: [5, 10], traveller: [25, 25], mourner: [15, 45],
  pruner: [75, 8], digger: [85, 5], weeder: [70, 5], reaper: [40, 8], binder: [40, 8], vintager: [45, 8], grapes: [60, 8], treader: [70, 8], plucker: [60, 8], olives: [60, 8], ploughman: [80, 6], shepherd: [85, 5], gardener: [50, 15], steward: [85, 10], farmhand: [85, 5],
};

export function statusOf(role: Role, id: number): Status {
  // (The same person is the same every time the day is made.)
  let h = Math.imul(id + 1, 0x9e3779b1) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  const x = ((h >>> 0) / 4294967296) * 100, [slaves, freed] = SHARES[role];
  return x < slaves ? 'enslaved' : x < slaves + freed ? 'freed' : 'free';
}
