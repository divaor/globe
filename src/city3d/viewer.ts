// A past city in 3D (v0.82.0), first Pompeii's Holconius crossroads: the town as it was in AD 79 and its ruins today,
// side by side or one at a time, under the Sun of that day. Fly over it or walk its streets; tap a building to read
// what it was and what is left of it; "How sure are we?" colours everything by what survives, what was excavated and
// recorded, what is like other buildings of the time and what is imagined.
// The model is made at build time (scripts/data/city3d) from OpenStreetMap's map of the ruins and rules about Roman
// houses: data/city3d/<city>/<area>.json (the plan: streets, places, shops) and .bin (the meshes, gzipped).
import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { ChevronsDown, ChevronsUp, DoorOpen, Footprints, Volume2, VolumeX, X } from 'lucide';
import { h, icon, segmented, toggle } from '../ui/dom';
import { L, lang } from '../app/i18n';
import { dataUrl } from '../data/store';
import type { App } from '../app/app';
import { WebGPURenderer } from 'three/webgpu';
import { cityNodeMaterial, setSure, SURE_COLOURS } from './materials';
import { evidence, sureClasses } from './sure';
import { Scans } from './scans';
import { SunDay } from './sun';
import { AIR_GLOW, PhotoLight, useAgX } from './look';
import { Ahead, aside, type Way } from './ahead';
import { Shade, TierWatch, tierChoice, type Tier, depthBias } from './shade';
import { fastRays, warmRays } from './rays';
import { Plants } from './plants';
import { Crops } from './crops';
import type { Beds } from './beds';
import type { Homes, HomesIdx } from './homes';
import { loadFrieze } from './frieze';
import { cardOf, type Crop } from './fields';
import { ostiaBeast } from './ostia-cards';
import type { Berth } from './ostia-work';
import type { Port } from './work';
import { DATES, USUAL, dayHour, townHour, type DateId } from './seasons';
import { cityFile } from './files';
import { landscapeOf } from './landscapes';
import { setValley, type Valley } from './site-tenochtitlan';
import { fieldsMap, scenery, type Land } from './scenery';
import { Clouds } from './clouds';
import { TownLight, VertexLight, type Lamp, type Time } from './townlight';
import { Day, type Soul } from './day';
import type { Animals } from './animals';
import { beastCard } from './beast-cards';
import { folkCard, nowLine } from './folk-cards';
import { tenantCard } from './tenant-cards';
import { Follow } from './follow';
import { Tour } from './tour';
import { tourName } from './cities';
import type { TourStop } from './tour-stops';
import { lifeText } from './life-texts';
import { Sound, hasSound } from './sound';
import { statusOf } from './roles';
import type { Crowd } from './crowd';
import type { Folk, Who } from './folk';
import { WalkMap, type Spot } from './walkmap';
import { inRing } from './site';
import { Shutters } from './shops';
import { LampShade } from './lampshade';
import { Night } from './night';
import type { City3DDef } from './cities';

type Lang5 = 'en' | 'es' | 'pt' | 'fr' | 'de';
export type T5 = Record<Lang5, string>;
export type XY = [number, number];
export interface Place { id: string; kind: string; name: T5; own?: string; addr?: string; q?: string; text?: T5; today?: T5; /** How we know (Phase 4). */ note?: T5; at: XY; poly?: XY[][]; /** A water basin's stone, the street's side first (Ostia; detour.ts) */ box?: XY[]; /** there in one time only */ epoch?: 'then' | 'now' }
/** A shop: where one stands before it, which way is in, how wide it opens; how high, how far in its boards stood, and when
 * it opens and closes (Phase 3, step 2). */
export interface Shop { at: XY; face: number; kind: string; w: number; h?: number; in?: number; hours?: [number, number] }
/** A street door that stays shut: where one steps out, and which way is in. */
export type Door = [number, number, number];
export interface Mill { at: XY; hours: [number, number] }
interface MeshIdx { mat: string; layer: 'then' | 'now' | 'both'; /** The tile's middle (v0.83.0), and the height its own are counted from (Phase 4). */ o?: XY; h?: number; n: number; ni: number; pos: number; nrm: number; uv?: number; ext: number; idx: number }
export interface Plan {
  origin: XY; angle: number; half: number; floor: number;
  streets: { name: string; cls: string; c: number; f: number; lines: XY[][] }[];
  crossings: { a: XY; b: XY }[];
  places: Place[]; kinds: Record<string, { name: T5; text: T5; today: T5 }>;
  shops: Shop[]; /** The mills a beast turns: where, and when their bakery is open. */ mills?: Mill[]; /** The stepping stones: x, y, the street's direction. */ stones?: Door[]; doors?: Door[]; gardens: { kind: string; rings: XY[][] }[]; blocks: XY[][];
  meshes: MeshIdx[]; bin: string;
}
/** The whole town (v0.83.0): every block, the town wall, the landmarks, from the air; the crossroads apart. */
export interface Town {
  origin: XY; floor: number; bounds: [number, number, number, number]; ring: XY[];
  streets: { name: string; cls: string; /** half the carriageway */ c?: number; lines: XY[][] }[];
  /** Every street's line and the middle of its pavements, for the people (v0.84.0). */
  walks: { w: number; line: XY[] }[];
  places: Place[]; kinds: Record<string, { name: T5; text: T5; today: T5; note?: T5 }>;
  /** Names on the map: what, where, how high, from how far. */
  labels: { text: T5; at: XY; h: number; far: number; /** only then (what stood outside the walls), or only now */ epoch?: 'then' | 'now' }[];
  /** Places to fly to: the landmarks. */
  spots: { id: string; name: T5; at: XY; dist: number; /** where a walker stands there, and looks */ stand?: { at: XY; look: XY } }[];
  /** The dug-out part of the town (outer rings). */
  dug: XY[][];
  /** What the cards of the open fields say of how sure they are (Phase 4, step 2). */
  fieldNote?: T5;
  /** Of Ostia (Phase 6): what the cards without a note of their own say of how we know, the town wall's line, and where
   * the sky's light on the meshes' vertices starts in their file. */
  note?: T5; walls?: XY[][]; light?: number; /** which app can draw it (FORMAT) */ format?: number;
  shops?: Shop[]; mills?: Mill[]; stones?: Door[]; doors?: Door[];
  /** Of Ostia, for its people (Phase 6, step 4): the great houses' street doors, openings that only have their boards, the lamps
   * and the picture of their light (townlight.ts, Lit), the ships and the landing they lie at (ostia-work.ts). */
  great?: Door[]; boards?: Shop[]; lamps?: Lamp[]; ground?: { file: string; at: XY; size: XY; cell: number };
  ships?: Berth[]; landing?: number; bank?: XY[][]; ferries?: Door[]; cranes?: [number, number, number, number][];
  /** Of Tenochtitlan (Phase 7, step 2): its houses, walls and crops (homes.ts). */
  homes?: HomesIdx;
  meshes: MeshIdx[]; bin: string;
  /** The insides of the houses to walk into (v0.85.0): a file of their own, loaded once the town is on the screen. */
  inside?: { meshes: MeshIdx[]; bin: string; /** where their share of the sky's light starts in the file (Ostia) */ light?: number };
  /** The walkers' map, of a city that is still growing (its name changes with it). */
  walk?: string;
  /** The houses to walk into (v0.85.0): each in its own frame (o on its front, f inwards, l along it), the place it is
   * (h), its street doors and its rooms as [kind (an index in rooms), d0, d1, q0, q1, 1 if OpenStreetMap maps it]. */
  rooms?: string[];
  houses?: { h?: string; o: XY; f: XY; l: XY; doors?: XY[]; r: number[][] }[];
  /** What can be climbed about the older time (stairs, seats, the tops of high bases): outlines, x east, y north. */
  climb?: XY[][];
  /** Upstairs, where one can go there (Ostia): the rooms, as in houses, each with its floor's and its ceiling's height; the houses'
   * floors, with the outlines of the stairs from each to the next (and how high these go) and the two places, on the last steps
   * and past them, where a way goes on from one floor's map to the next one's; and those maps' file. */
  upper?: NonNullable<Town['houses']>;
  floors?: { host: string; ring: XY[]; floors: { h: number; stairs?: [XY[], number][]; up?: [XY, XY] }[] }[];
  upstairs?: string;
  /** Of Tenochtitlan (Phase 7): the valley's heights and the lake's shore (site-tenochtitlan.ts), and the causeways and streets with a
   * name of their own, each with half its width. */
  valley?: Valley; ways?: { id: string; name: T5; text: T5; today?: T5; note?: T5; half: number; line: XY[] }[];
  /** What grows there, of a city that is still growing (its name changes with it). */
  plants?: string;
}
/** Outside the walls (Phase 4): what the town has inside them, and the sky's light on the meshes' vertices from byte `light` of
 * their file on. */
type Outside = Pick<Town, 'places' | 'kinds' | 'spots' | 'meshes' | 'bin'> & {
  /** Their names: AD 79's alone, or of `both` times. */
  labels: (Town['labels'][number] & { both?: boolean })[]; light: number;
  /** What is in a walker's way (`solidNow`: today), and what is paved over the water: rings, x east, z south. */
  solid: XY[][]; solidNow?: XY[][]; decks: XY[][];
  /** Its own roads, and the maps for walkers of the ground round it (scripts/data/city3d/walk.mjs). */
  streets?: { lines: XY[][] }[]; walks?: string[];
  /** The ships at the quay and where nets hang, for those who work there (work.ts). */
  ships?: [number, number, number, number][]; nets?: XY[];
};
export type Epoch = 'then' | 'now' | 'compare';
export type View = 'fly' | 'walk';
/** three.js layers: AD 79 and today. A mesh on both is on both. */
export const THEN = 1, NOW = 2;
/** The people of each are on a layer of their own, this many further on: they are left out of the far shadows (shade.ts). */
export const PEOPLE = 2;
/** Of Ostia: the kinds whose text says itself what we know and what we don't. */
const NO_NOTE = new Set(['lot', 'buried', 'street', 'imagined', 'lane', 'quay', 'later']);
const STREET_MATS = new Set(['paving', 'basalt', 'sidewalk', 'kerb']);
/** What a house shows outside: a tap on it is the house's card, not a room's (v0.85.0). */
const OUTSIDE_MATS = new Set(['roof', 'plaster-out', 'ruin', 'ruinfloor', 'meadow', 'tree']);
/** The kinds of the town's landmarks, drawn in simple forms (v0.83.0). */
const LANDMARK_KINDS = new Set(['forum', 'temple', 'basilica', 'theatre', 'amphitheatre', 'baths', 'palaestra', 'public', 'water', 'arch', 'quadriporticus', 'palaestra-large', 'gate', 'tower']);
const GROUND_MATS = new Set(['paving', 'basalt', 'sidewalk', 'stone', 'floor', 'ruinfloor', 'garden', 'marble', 'kerb', 'meadow', 'sand', 'slabs', 'mosaic', 'milpa', 'patio']);
export const t5 = (t: T5 | undefined) => {
  const l = lang() as Lang5, s = t ? t[l] ?? t.en : '';
  // (French keeps its semicolons, question marks and quotes on the line of the word they follow.)
  return l === 'fr' ? s.replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : s;
};
/** The newest kind of file this version of the app can draw (`format` in scripts/data/city3d/ostia/build-plan.mjs): the phone apps
 * read a growing city from the website, which may be ahead of them. */
const FORMAT = 6, NEWER = 'newer';
/** The detailed part of a city that has none. */
const NO_PLAN: Plan = { origin: [0, 0], angle: 0, half: 0, floor: 0, streets: [], crossings: [], places: [], kinds: {}, shops: [], gardens: [], blocks: [], meshes: [], bin: '' };
/** "about AD 200" at the start of a line. */
const first = (s: string) => s[0].toUpperCase() + s.slice(1);
const EYE = 1.6;
/** When the ruins close to visitors on a date. */
export const closesAt = (date: DateId) => (date === 'october' || date === 'january' ? 17 : 19);
/** How far away the small things are still drawn (m), Look 4: a pot a metre high is some two pixels there. */
const SEEN_TO: Record<string, number> = { amphora: 380, counter: 380, oven: 380, mill: 380, jar: 260, notice: 260, basket: 220, produce: 220, bronze: 220, cloth: 320 };
/** What stands out before the shops only while they are open. */
const GOODS = new Set(['basket', 'produce']);
/** And how near the insides of the villas are drawn: what is seen of them through a door or over a court. */
const INSIDE_TO: Record<string, number> = { frieze: 90, mosaic: 260, 'plaster-in': 420, wood: 320, column: 420, oven: 160, bronze: 90, water: 420, stone: 500 };
/** A city's rooms that are a file of their own (Ostia): how far from their square of the town they are drawn (m; by the camera's
 * height too), the small things in them, and where the dark in their doorways takes their place. */
const ROOMS_TO = 175, ROOM_GOODS_TO = 70, DARK_FROM = 150;
const ROOM_GOODS = new Set(['amphora', 'jar', 'basket', 'produce', 'bronze', 'cloth']);
/** The sky's share on the ground below which the eye starts to get used to the dark: less than any street has. */
const DAYLIGHT = 0.17;

/** The look target's views (scripts/data/city3d/lookdev/scene.py), to put the app beside its renders with
 * ?c3dview=street (or backlit, sunward, stabiana, rooftops, aerial) in the address: where the camera stands and what it looks
 * at (Blender's metres: x east, y north, z up), its lens (mm on 36 mm film, across), the hour and an exposure bias. */
const VIEWS: Record<string, { cam: [number, number, number]; at: [number, number, number]; lens: number; hour: number; ev: number; air: number }> = {
  street: { cam: [-27.9, -19.8, 1.65], at: [8.0, 3.6, 2.6], lens: 22, hour: 9.75, ev: 0, air: 0.0015 },
  backlit: { cam: [-9.0, 10.6, 1.65], at: [45.0, -52.0, 14.0], lens: 22, hour: 8.75, ev: -0.3, air: 0.004 },
  sunward: { cam: [60.0, -69.0, 1.65], at: [92.8, -106.75, 1.5], lens: 22, hour: 9.75, ev: 0, air: 0.0015 },
  stabiana: { cam: [9.6, -11.2, 1.65], at: [-46.0, 52.0, 5.0], lens: 26, hour: 16.0, ev: 0, air: 0.0015 },
  rooftops: { cam: [62.0, -58.0, 24.0], at: [-12.0, 14.0, 4.0], lens: 28, hour: 16.0, ev: 0, air: 0.0008 },
  aerial: { cam: [900.0, -1500.0, 520.0], at: [-1735.0, 2715.0, 0.0], lens: 30, hour: 9.75, ev: 0, air: 0 },
};
/** The streets' air when no view sets it. */
const AIR = 0.0012;

/** The country round the town that can be looked at and walked in: west, south, east and north of the crossroads (m). */
const OUT: [number, number, number, number] = [-1520, -1500, 1250, 1360];

const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** Moves of the camera are left out for those who ask for less motion. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** To the next stop of a tour one walks if it is no further than this (m), else the camera takes one over the roofs. */
const ON_FOOT = 75;

/** The slider's hours: from the bakers' first fires to the last bar's closing (scripts/data/city3d/hours.mjs). */
const FIRST_HOUR = 4, LAST_HOUR = 23.95;

/** An oil lamp's light at a metre, in the Sun's units: far more than a lamp gives against the Sun, but the eye is used to the
 * dark by then (look.ts, NIGHT). */
const LAMP: [number, number, number] = [0.0125, 0.0068, 0.0027];
/** A lantern's, against a lamp's: its panes of horn keep some back. */
const LANTERN = 0.8;
/** How much further the eye opens in a narrow street at night with no lamp near (stops). */
const STREET_EYE = 0.9;
/** And upstairs, where no lamp shines in. */
const UNLIT_EYE = 0.7;
/** The walker's own lamp, against a lantern in the street; and from how far off the stairs of a house are offered (m). */
const OWN_LAMP = 0.7, NIGHT_EXPOSURE = 360;
const BY_STAIRS = 14;

/** Three's renderer draws the city (Look 1, docs/pompeii-3d-plan.md) on WebGPU where the device has it, else on
 * WebGL 2; ?r3d=gl2 in the address, or city3d.renderer = gl2 in localStorage, keeps it on WebGL 2, to check that. */
function forceWebGL() {
  let v: string | null = null;
  try { v = new URLSearchParams(location.search).get('r3d') ?? localStorage.getItem('city3d.renderer'); } catch { /* storage refused */ }
  return v === 'gl2';
}

/** A frame-rate readout for the speed checks (Look 1): ?c3dfps=1 in the address, or city3d.fps = 1 in localStorage. */
function fpsShown() {
  let v: string | null = null;
  try { v = new URLSearchParams(location.search).get('c3dfps') ?? localStorage.getItem('city3d.fps'); } catch { /* storage refused */ }
  return v === '1';
}

function ringArea(r: XY[]) { let a = 0; for (let i = 1; i < r.length; i++) a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return Math.abs(a / 2); }
function segDist(p: XY, a: XY, b: XY) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return { d: Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)), q: [a[0] + t * dx, a[1] + t * dy] as XY, dir: Math.atan2(dy, dx) };
}

/** The bytes of the model: gzipped as stored, unless the server already unzipped them. */
export async function loadBin(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return unzip(await r.arrayBuffer());
}
/** A file of a city by its path under data/, unzipped: in the phone apps, from the website if they leave it out (files.ts). */
const cityBin = async (path: string) => unzip(await (await cityFile(path)).arrayBuffer());
async function unzip(raw: ArrayBuffer): Promise<ArrayBuffer> {
  const u8 = new Uint8Array(raw, 0, 2);
  if (u8[0] !== 0x1f || u8[1] !== 0x8b) return raw;
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class City3DView {
  /** For tests (scripts/smoke): what the view is showing. */
  readonly info = {
    state: 'loading' as 'loading' | 'ready' | 'error', error: '', epoch: 'then' as Epoch, view: 'fly' as View, sure: false, hour: 10.5, /** the day of the farming year, and the one whose plants stand there */ date: USUAL as DateId, grown: '' as '' | DateId,
    meshes: 0, triangles: 0, fps: 0, frames: 0, card: null as string | null, labels: 0, people: 0, animals: 0, /** whom the camera follows: one of the lives, or a role */ following: '', /** the guided tour, its stop, and whether the camera is still on its way there */ tour: '', stop: '', moving: false, split: 0.5, bytes: 0, loadMs: 0,
    /** What draws it (Look 1): three's renderer on 'webgpu' or on 'webgl2'. */
    renderer: '' as '' | 'webgpu' | 'webgl2',
    /** The houses' insides (v0.85.0): 'none' (no such file), 'loading', 'ready' or 'error'. */
    inside: 'none' as 'none' | 'loading' | 'ready' | 'error',
    /** Whether the harbour is there. */
    outside: 0,
    /** The scanned surfaces' pictures in use: 512 or 1024 px, 0 none. */
    scans: 0,
    /** Whether today's ruins and Compare are made ready (ahead.ts): null before that is begun. */
    ready: null as boolean | null,
  };
  plan: Plan | null = null;
  town: Town | null = null;
  private mats = new Map<string, THREE.Material>();
  /** The scanned surfaces the materials are drawn with (scans.ts). */
  readonly scans = new Scans();
  private el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private status: HTMLElement;
  private labelsEl: HTMLElement;
  private cardEl: HTMLElement;
  private clockEl: HTMLElement;
  /** What the town is doing at this hour. */
  private doingEl: HTMLElement;
  private sunIconEl: HTMLElement;
  private hintEl: HTMLElement;
  private splitEl: HTMLElement;
  private legendEl: HTMLElement;
  private sureKeys: HTMLElement[]; private sureSays: HTMLElement;
  /** The one of the four colours shown alone (-1: all of them). */
  private sureOnly = -1;
  private titleEl!: HTMLElement;
  private renderer: WebGPURenderer | null = null;
  /** The photoreal look's tier (shade.ts): the full one adds shadows over the whole view and contact shadows. Chosen
   * by the device's frames unless asked for (TierWatch). */
  private readonly pick = tierChoice();
  tier: Tier = this.pick.tier;
  private readonly tierWatch = this.pick.pinned ? null : new TierWatch(this.pick.tier, this.pick.seen);
  /** Those, when drawn (the full tier). */
  shade: Shade | null = null;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.3, 45000);
  /** Compare's second half is drawn through a copy of the camera: three draws a shadow at most once a frame for each
   * camera, and each half needs its own time's. */
  private readonly camera2 = new THREE.PerspectiveCamera();
  /** The time whose shadows the shadow maps hold (one set serves both; 0: neither's): a view of the other has them drawn again. */
  private shadowsOf = THEN;
  private controls: MapControls | null = null;
  private sunLight = new THREE.DirectionalLight(0xffffff, 2.4);
  private sky: { update: (sunDir: THREE.Vector3, alt: number) => void; mesh: THREE.Mesh } | null = null;
  /** The photoreal look's light (Look 1): the Sun's strength and colour, the sky's light, the haze, the exposure. */
  private light: PhotoLight | null = null;
  /** The clouds and their shadows on the land (clouds.ts). */
  private clouds: Clouds | null = null;
  /** The land around, in each time (scenery.ts), and what moves the sea's waves. */
  private land: Record<Time, Land> | null = null;
  private waves: ((t: number) => void) | null = null;
  /** An exposure bias, in stops, from a bookmarked view; and the eye's own, used to the dark of a room (adapt). */
  private evBias = 0;
  private evEye = 0;
  /** Held at a bookmarked view (in Fly), until the next touch. */
  private posed = false;
  private timeEl!: HTMLInputElement;
  /** The town's light worked out ahead of time: the sky's on every point, the Sun's bounced light. */
  townLight: TownLight | null = null;
  sun: SunDay;
  /** The Sun of the day the town's people, shops and lamps are worked out for (cities.ts); the other dates' shares of daylight
   * are the same, shorter or longer (seasons.ts). */
  readonly usual: SunDay;
  private meshes: THREE.Mesh[] = [];
  private ground: THREE.Mesh[] = [];
  private labels: { el: HTMLElement; at: THREE.Vector3; far: number; epoch?: 'then' | 'now' }[] = [];
  private raf = 0;
  private cleanup: (() => void)[] = [];
  closed = false;
  private gotoEl: HTMLSelectElement;
  /** The people whose day can be followed (lives.ts), once they are here; and the choices of time and of Fly or Walk. */
  private followEl: HTMLSelectElement;
  private epochSeg: HTMLElement;
  /** The guided tours, once everything they show is here. */
  private tourEl: HTMLSelectElement;
  /** The day of the farming year. */
  private dateEl: HTMLSelectElement;
  private soundEl: HTMLButtonElement;
  private viewSeg: HTMLElement;
  /** A flight to a place chosen in the Go to list: from, to, start time (ms), length (s). */
  private flight: { p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3; at: number; dur: number } | null = null;
  /** The camera's way to a stop of a tour that is too far to walk: up, over the roofs and down again (from, to, how high it
   * rises between them, start time and length in ms), and where the walker is till it is half way there. */
  private glide: { p0: THREE.Vector3; yaw0: number; pitch0: number; fov0: number; p1: THREE.Vector3; yaw1: number; pitch1: number; fov1: number; high: number; at: number; dur: number; /** frames still to be drawn before it sets off: the first ones of another time or another street can take a second */ rest: number; foot: THREE.Vector3 | null; target: THREE.Vector3 | null } | null = null;
  /** Whether the walker has just been set down somewhere: the eye is used to the light there at once. */
  private landed = false;
  /** The place last flown to in the Go to list: Walk stands there, unless the camera has moved on. */
  private goneTo: { id: string; at: XY } | null = null;
  private walk = { yaw: 0, pitch: -0.05, pos: new THREE.Vector3(), goal: null as THREE.Vector3 | null, /** The corners still to walk by, how fast, and whether the eye turns that way (not once the finger turned it). */ way: [] as Spot[], /** What to do once there: go on, through a gate say. */ after: null as (() => void) | null, speed: 3.2, turn: true, /** Where the eye turns to at the way's end, and how far up it looks then. */ look: null as number | null, tilt: -0.04, keys: new Set<string>(), /** Where the camera flew before the walk, and where the walk began. */ fly: null as { pos: THREE.Vector3; target: THREE.Vector3; from: THREE.Vector3 } | null };
  /** Where one can walk (walkmap.ts): null until it has loaded, or without its file. */
  walkMap: WalkMap | null = null;
  private walkMapAsked: Promise<void> | null = null;
  /** The houses with floors to climb to: each with its floors' maps (the ground's is the town's). */
  private storeys: { ring: XY[]; floors: NonNullable<Town['floors']>[number]['floors']; maps: WalkMap[] }[] = [];
  /** The trees and shrubs (plants.ts): null until they have loaded; until then, or without their file, the simple ones of the
   * town's meshes stand. */
  private plants: Plants | null = null;
  /** What is grown in rows (crops.ts), after them. */
  private crops: Crops | null = null;
  /** The button that leads back to the street, shown to a walker who has none in front. */
  private outEl: HTMLButtonElement;
  private stairsEl: HTMLButtonElement;
  private outAt = 0;
  private ray = new THREE.Raycaster();
  private last = performance.now();
  private fpsT = 0; private fpsN = 0;
  /** The readout (fpsShown), the times between the frames drawn since it was last written (ms), and when it was. */
  private fpsEl: HTMLElement | null = null;
  private frameMs: number[] = [];
  private fpsAt = 0;
  /** Things that move each frame (the people, v0.82.0). */
  readonly tickers: ((dt: number, t: number) => void)[] = [];
  /** The people of each time, once they are here (people.ts). */
  readonly folk: Partial<Record<Time, Folk>> = {};

  constructor(private app: App, readonly def: City3DDef, private onClosed: () => void) {
    this.sun = this.usual = new SunDay(def.lat, def.lon, ...def.day);
    this.info.hour = def.hour ?? Math.round((this.sun.rise + 3.5) * 4) / 4;
    this.canvas = h('canvas', { class: 'c3d-canvas' });
    this.status = h('div', { class: 'c3d-status' }, L('Loading the town…', 'Cargando la ciudad…'));
    this.labelsEl = h('div', { class: 'c3d-labels' });
    this.cardEl = h('div', { class: 'c3d-card glass', hidden: true });
    this.clockEl = h('span', { class: 'c3d-clock' });
    this.doingEl = h('span', { class: 'c3d-doing muted small' });
    this.sunIconEl = h('span', { 'aria-hidden': 'true' }, '☀️');
    this.hintEl = h('div', { class: 'muted small c3d-hint' });
    // The four colours: each can be shown alone, and says what it means.
    this.sureKeys = sureClasses().map(([name], i) => {
      const b = h('button', { type: 'button', class: 'c3d-key', 'aria-pressed': 'false' }, h('i', { style: { background: SURE_COLOURS[i] } }), name);
      b.addEventListener('click', () => this.onlySure(this.sureOnly === i ? -1 : i));
      return b;
    });
    this.sureSays = h('div', { class: 'muted small c3d-key-says' });
    this.legendEl = h('div', { class: 'c3d-legend', hidden: true }, ...this.sureKeys, this.sureSays);
    const thenLabel = h('span', { class: 'c3d-side c3d-side-l' }, first(def.then()));
    const nowLabel = h('span', { class: 'c3d-side c3d-side-r' }, L('Today', 'Hoy'));
    this.splitEl = h('div', { class: 'c3d-split', hidden: true, role: 'slider', 'aria-label': L('Move the line between the two times', 'Mueve la línea entre las dos épocas'), tabindex: '0' },
      h('div', { class: 'c3d-split-line' }), h('div', { class: 'c3d-split-knob' }, '⇆'), thenLabel, nowLabel);
    const close = h('button', { type: 'button', class: 'icon-btn c3d-close', 'aria-label': L('Close the 3D view', 'Cerrar la vista 3D') }, icon(X, 20));
    close.addEventListener('click', () => this.close());
    this.soundEl = h('button', { type: 'button', class: 'icon-btn c3d-sound', hidden: def.sketch || !hasSound() }) as HTMLButtonElement;
    this.soundEl.addEventListener('click', () => this.sound.toggle());
    this.showSound();
    const epochSeg = this.epochSeg = segmented<Epoch>('then', [{ value: 'then', label: first(def.then()) }, { value: 'now', label: L('Today', 'Hoy') }, { value: 'compare', label: L('Compare', 'Comparar') }], (v) => this.setEpoch(v));
    const viewSeg = this.viewSeg = segmented<View>('fly', [{ value: 'fly', label: L('Fly', 'Volar') }, { value: 'walk', label: L('Walk', 'Caminar') }], (v) => this.setView(v));
    viewSeg.hidden = !!def.sketch;
    // The whole town's landmarks, to fly to (v0.83.0); filled once the town has loaded.
    this.gotoEl = h('select', { class: 'c3d-goto', hidden: true, 'aria-label': L('Go to a place', 'Ir a un lugar') }) as HTMLSelectElement;
    this.gotoEl.addEventListener('change', () => {
      const spot = this.town?.spots.find((x) => x.id === this.gotoEl.value);
      this.gotoEl.value = '';
      if (!spot) return;
      this.unfollow(); this.endTour();
      // A walker is taken there on foot; from the air, the camera flies there.
      if (this.info.view === 'walk') { this.hideCard(); this.standAt(spot); }
      else { this.flyTo(spot.at, spot.dist); this.goneTo = spot; }
    });
    this.followEl = h('select', { class: 'c3d-goto', hidden: true, 'aria-label': L('Follow someone through their day', 'Seguir a alguien durante su día') }) as HTMLSelectElement;
    this.followEl.addEventListener('change', () => {
      const soul = this.day?.lives.find((s) => s.life!.id === this.followEl.value);
      this.followEl.value = '';
      if (soul) { this.followPerson(soul); this.following?.begin(); }
    });
    this.tourEl = h('select', { class: 'c3d-goto', hidden: true, 'aria-label': L('Guided tours', 'Visitas guiadas') }) as HTMLSelectElement;
    this.tourEl.addEventListener('change', () => { const id = this.tourEl.value; this.tourEl.value = ''; if (id === 'quiz') { const go = this.quiz; this.close(); go?.(); } else this.startTour(id); });
    this.outEl = h('button', { type: 'button', class: 'c3d-out', hidden: true }, icon(DoorOpen, 16), L('Back to the street', 'Volver a la calle')) as HTMLButtonElement;
    this.outEl.addEventListener('click', () => this.walkOut());
    this.stairsEl = h('button', { type: 'button', class: 'c3d-out', hidden: true }) as HTMLButtonElement;
    this.stairsEl.addEventListener('click', () => { const s = this.stairsHere(); if (s) { this.hideCard(); this.walkTo(...s.to, s.y); } });
    const time = h('input', { type: 'range', class: 'c3d-slider', min: String(FIRST_HOUR), max: String(LAST_HOUR), step: '0.05', value: String(this.info.hour), 'aria-label': L('Time of day', 'Hora del día') }) as HTMLInputElement;
    time.addEventListener('input', () => { this.info.hour = Number(time.value); this.toFields = 0; this.placeSun(); this.following?.land(); });
    this.timeEl = time;
    this.dateEl = h('select', { class: 'c3d-goto c3d-date', hidden: true, 'aria-label': L('Day of the year', 'Día del año') }, ...DATES.map((d) => h('option', { value: d.id }, this.dateName(d.id)))) as HTMLSelectElement;
    this.dateEl.value = this.info.date;
    this.dateEl.addEventListener('change', () => this.setDate(this.dateEl.value as DateId));
    const sure = toggle(false, (v) => { this.info.sure = v; this.legendEl.hidden = !v; this.onlySure(-1); }, L('How sure are we?', '¿Qué tan seguros estamos?'));
    this.el = h('div', { class: 'c3d', role: 'dialog', 'aria-label': L('{0} in 3D', '{0} en 3D', def.name()) }, this.canvas, this.labelsEl, this.splitEl,
      h('div', { class: 'c3d-head glass' },
        h('div', { class: 'c3d-title' }, (this.titleEl = h('strong', null, `🏛️ ${def.name()}, ${def.then()}`)), h('span', { class: 'c3d-pre' }, L('Preview', 'Avance')), h('span', { class: 'c3d-area muted small' }, def.area())),
        this.soundEl, close),
      h('div', { class: 'c3d-bar' }, epochSeg, viewSeg, this.gotoEl, this.followEl, this.tourEl, this.stairsEl, this.outEl),
      this.cardEl,
      h('div', { class: 'c3d-foot glass' },
        // The time on its own line: its text changes length (no Roman hour after sunset), and beside the slider that
        // made the slider wider and narrower under the finger, so the time jumped back and forth near the end.
        h('div', { class: 'c3d-time' }, h('div', { class: 'c3d-row' }, this.sunIconEl, this.clockEl, this.dateEl), this.doingEl, time),
        h('div', { class: 'c3d-row c3d-row2' }, sure), this.legendEl, this.status, this.hintEl));
    if (fpsShown()) this.el.append((this.fpsEl = h('div', { class: 'c3d-fps', 'aria-hidden': 'true' })));
    document.documentElement.classList.add('t3d-open', 'c3d-open');
    this.app.root.append(this.el);
    const foot = this.el.querySelector<HTMLElement>('.c3d-foot')!, tall = new ResizeObserver(() => this.el.style.setProperty('--c3d-foot', `${foot.offsetHeight}px`));
    tall.observe(foot);
    this.cleanup.push(() => tall.disconnect());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (!this.cardEl.hidden) this.hideCard(); else if (this.following) this.unfollow(); else if (this.touring) this.endTour(); else this.close(); return; }
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      // Walking off on one's own.
      if (this.following && /^([wasd]|arrow\w+)$/i.test(e.key)) this.unfollow();
      if (this.info.view === 'walk') this.walk.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => this.walk.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    this.cleanup.push(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); });
    this.setHint();
    void this.start();
  }

  private async start() {
    const t0 = performance.now();
    let renderer: WebGPURenderer;
    try {
      renderer = new WebGPURenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: forceWebGL() });
      await renderer.init();
      useAgX(renderer);
      this.info.renderer = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    } catch {
      return this.fail(L('This device cannot draw 3D (WebGL 2 is needed).', 'Este dispositivo no puede dibujar en 3D (hace falta WebGL 2).'));
    }
    if (this.closed) { renderer.dispose(); return; }
    this.renderer = renderer;
    const small = Math.min(screen.width, screen.height) < 600;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.resize();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.el);
    this.cleanup.push(() => ro.disconnect());
    this.cleanup.push(() => { this.plants?.dispose(); });

    let plan: Plan, buf: ArrayBuffer, town: Town | null, tbuf: ArrayBuffer | null, townLight: TownLight, outside: Outside[];
    const noTown = (e: unknown) => (e as Error)?.message === NEWER ? this.fail(L('This city needs a newer version of the app: update it, or open the website.', 'Esta ciudad necesita una versión más nueva de la app: actualízala o abre el sitio web.')) : this.fail(L('The town could not be loaded; check the connection and try again.', 'No se pudo cargar la ciudad; revisa la conexión y vuelve a intentarlo.'), String(e));
    try {
      const get = async <T>(f: string) => JSON.parse(await (await cityFile(`${f}.json`)).text()) as T, bin = async (f: string) => unzip(await (await cityFile(f)).arrayBuffer());
      const list = this.def.town ? get<Town>(this.def.town) : Promise.resolve(null);
      [plan, buf, town, tbuf, townLight, outside] = await Promise.all([
        this.def.bare ? NO_PLAN : get<Plan>(this.def.file), this.def.bare ? new ArrayBuffer(0) : bin(`${this.def.file}.bin`),
        list,
        // (A city that is still growing has its meshes under a new name each time: its list says which.)
        this.def.bare ? list.then((t) => { if ((t!.format ?? 0) > FORMAT) throw new Error(NEWER); return bin(this.folder + t!.bin); }) : this.def.town ? bin(`${this.def.town}.bin`) : Promise.resolve(null),
        this.def.bare ? list.then(async (t) => TownLight.none(this.folder, renderer, t?.ground && t.lamps ? { ...t.ground, lamps: t.lamps, picture: await bin(this.folder + t.ground.file).catch(() => null) } : undefined)) : TownLight.load(this.folder, renderer, loadBin, this.info.hour),
        // (Without them the town ends at its walls.)
        Promise.all((this.def.outside ?? []).map((f) => get<Outside>(f).catch(() => null))).then((l) => l.filter((o) => o !== null)),
        // The scanned surfaces, small ones first; without them the town is drawn plain.
        this.scans.load(512, small ? 4 : 8).then(() => { this.info.scans = this.scans.size; }),
      ]);
    } catch (e) {
      return noTown(e);
    }
    if (this.closed) { townLight.dispose(); return; }
    if (town) for (const o of outside) {
      town.places.push(...o.places); town.labels.push(...o.labels.map((l) => (l.both ? l : { ...l, epoch: 'then' as const }))); town.spots.push(...o.spots);
      Object.assign(town.kinds, o.kinds);
      if (o.ships) this.port = { ships: o.ships, nets: o.nets };
    }
    this.townLight = townLight;
    this.dateEl.hidden = !townLight.info.dates;
    this.plan = plan;
    this.town = town;
    this.info.bytes = buf.byteLength + (tbuf?.byteLength ?? 0);

    // ---- the town: the crossroads in detail and (v0.83.0) the rest of it, in tiles
    const mats = this.mats;
    try {
      this.addMeshes(plan.meshes, buf, mats, false, townLight.verts);
      if (town && tbuf) this.addMeshes(town.meshes, tbuf, mats, true, town.light ? new VertexLight(new Uint8Array(tbuf, town.light)) : townLight.verts, !!town.light);
    } catch (e) {
      return noTown(e); // a file cut short, or not the one its list describes
    }
    this.info.meshes = this.meshes.length;

    // ---- the light, the sky and the land around
    this.sunLight.layers.enableAll();
    this.sunLight.castShadow = true;
    const sz = small ? 1024 : 2048;
    this.sunLight.shadow.mapSize.set(sz, sz);
    // The shadows cover what is in view: the camera's distance sets how much (placeShadow); drawn again only when
    // asked (the light's own switch). On the full tier the cascades (shade.ts) take over.
    this.sunLight.shadow.autoUpdate = false;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    // The photoreal look: the sky lights everything (and shows in what is smooth), the haze is the scene's fogNode
    // (not an old-style fog as well: that would be drawn instead of it on whatever three makes node materials of).
    const light = (this.light = new PhotoLight());
    if (this.def.sight) { light.haze.value *= this.def.sight.haze; this.camera.far = this.def.sight.far; this.camera.updateProjectionMatrix(); }
    this.scene.environment = light.env;
    (this.scene as unknown as { fogNode: unknown }).fogNode = light.hazeNode();
    this.scene.add(this.sunLight, this.sunLight.target);
    if (this.tier === 'full') this.shade = new Shade(renderer, this.scene, this.camera, this.sunLight, light);
    this.clouds = new Clouds(renderer, light, small || this.tier === 'light');
    if (town?.valley) setValley(town.valley);
    const land = scenery(landscapeOf(this.def.id), plan, town?.ring, light, this.clouds, this.scans);
    this.sky = land.sky;
    this.land = land.land;
    this.waves = land.waves;
    this.scene.add(...land.objects);
    for (const l of land.labels) this.addLabel(l.text, l.at, l.far, l.epoch);

    // ---- names on the map: the two main streets, the known buildings
    for (const s of plan.streets) {
      if (s.cls !== 'main') continue;
      const line = s.lines.reduce((a, b) => (b.length > a.length ? b : a));
      // About 35 m from the crossing, clear of the crossroads.
      let best: XY = line[0], bd = Infinity;
      for (const p of line) { const d = Math.abs(Math.hypot(p[0], p[1]) - 35); if (d < bd) { bd = d; best = p; } }
      this.addLabel(s.name, new THREE.Vector3(best[0], 1.5, -best[1]), 320);
    }
    // Only the places with their own name and story (not "Shop (VIII.4.19)"), and not those the town names too.
    const townNames = new Set((town?.labels ?? []).map((l) => l.text.en));
    for (const p of plan.places) if (p.addr && !p.name.en.includes('(') && !townNames.has(p.name.en)) this.addLabel(t5(p.name), new THREE.Vector3(p.at[0], p.poly ? 10 : 3.5, -p.at[1]), 260);
    // The whole town's names: the landmarks, the gates, the main streets, the famous houses (v0.83.0).
    for (const l of town?.labels ?? []) this.addLabel(t5(l.text), new THREE.Vector3(l.at[0], l.h, -l.at[1]), l.far, l.epoch);
    if (town?.spots.length) {
      this.gotoEl.replaceChildren(h('option', { value: '' }, L('Go to…', 'Ir a…')), ...town.spots.map((sp) => h('option', { value: sp.id }, t5(sp.name))));
      this.gotoEl.hidden = false;
    }

    // ---- the camera: from the south-east, looking up the street towards Vesuvius
    const controls = new MapControls(this.camera, this.canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = false;
    controls.maxPolarAngle = THREE.MathUtils.degToRad(84);
    controls.minDistance = 6;
    controls.maxDistance = this.def.farthest ?? (town ? 2600 : 420);
    controls.zoomToCursor = true;
    // The target stays over the town: the crossroads, the whole town inside its walls, or the country a kilometre round it.
    this.reach = this.def.reach ?? (town ? (outside.length ? OUT : town.bounds) : [-plan.half - 20, -plan.half - 20, plan.half + 20, plan.half + 20]);
    controls.addEventListener('change', () => this.within(controls.target));
    this.controls = controls;
    // Nearer on a phone held upright, where less of it fits.
    const k = this.el.clientWidth < this.el.clientHeight ? 0.72 : 1, { start } = this.def;
    if (start) {
      controls.target.set(start.at[0], 0, -start.at[1]);
      this.camera.position.set(start.off[0], start.off[1], start.off[2]).multiplyScalar(k).add(controls.target);
    } else if (town) {
      // The whole town from the south-east, Vesuvius beyond it.
      controls.target.set(40, 0, -140);
      this.camera.position.set(40 + 660 * k, 250 * k, -140 + 760 * k);
    } else {
      this.camera.position.set(78, 42, 122);
      controls.target.set(0, 0, 0);
    }
    controls.update();

    this.bindPointer();
    this.placeSun();
    let mark: string | null = null;
    try { mark = new URLSearchParams(location.search).get('c3dview'); } catch { /* no address */ }
    if (mark) this.bookmark(mark);
    this.info.loadMs = Math.round(performance.now() - t0);
    this.tierWatch?.quiet(performance.now(), 4000);
    this.info.state = 'ready';
    this.status.textContent = '';
    this.night = new Night(light, this.clouds, this.sun, townLight, this.scene, THEN);
    this.lampShade = new LampShade(renderer, townLight, () => this.meshes.filter((m) => m.layers.isEnabled(THEN)));
    this.shutters = new Shutters([...plan.shops, ...(town?.shops ?? []), ...(town?.boards ?? [])], plan.floor, this.scans, townLight, THEN);
    this.scene.add(this.shutters.mesh);
    if (this.def.sketch) {
      this.loop(); void this.fields();
      await this.settle();
      if (!this.closed) this.readyAhead();
      return;
    }
    const people = await import('./people').catch(() => null);
    if (people && !this.closed) void people.addPeople(this);
    if (this.def.bare) {
      this.loop(); void this.fields();
      await Promise.all([this.loadWalkMap(), town?.inside ? this.loadInside(this.def.file, town.inside) : null, town?.plants ? this.grow() : null, ...this.maps]);
      this.offerTours();
      if (!this.closed) this.readyAhead();
      return;
    }
    this.loop();
    if (town) void this.plant();
    void townLight.today(this.info.hour, light.sun <= 0, this.clock);
    this.placeSun();
    if (town?.inside && this.def.town) await this.loadInside(this.def.town, town.inside);
    if (town) await this.loadWalkMap(); // so that Walk stands where the camera is at once
    for (const o of outside) await this.loadOutside(o);
    this.offerTours();
    // Then, on computers, the scans at twice the size: a phone's screen would not show the difference.
    if (!small && !matchMedia('(pointer: coarse)').matches && !this.closed) await this.scans.load(1024, 8);
    this.info.scans = this.scans.size;
    // And then what today's ruins and Compare need, so that the picture doesn't stand still when they are asked for.
    await this.growing;
    if (this.closed) return;
    aside(renderer, () => { if (!this.ahead) this.shadowsOf = 0; });
    this.readyAhead();
  }

  /** The other pictures being made ready, a little each frame (ahead.ts). */
  private ahead: Ahead | null = null;
  private readyAhead() {
    // (First what hasn't been in view yet of the time on the screen: somebody close by, a lamp.)
    const of = (time: number) => (1 << time) | (1 << (time + PEOPLE)), passes = !!this.shade, ways: Way[] = [{ layers: of(THEN), passes }, { layers: of(NOW), passes }];
    // Compare is drawn plainly on the full tier too.
    if (passes) ways.push({ layers: of(NOW), passes: false }, { layers: of(THEN), passes: false });
    this.ahead = new Ahead(this.renderer!, this.scene, this.camera, ways);
    this.info.ready = false;
  }

  /** From the air the shops' small things, less than a pixel each, are left out, from the shadows too. */
  private thinned = new THREE.Vector3(NaN, 0, 0);
  private goodsOut = true;
  private thin() {
    const p = this.camera.position, hour = this.clock, out = hour > 6.8 && hour < 16.7;
    if (Math.hypot(p.x - this.thinned.x, p.y - this.thinned.y, p.z - this.thinned.z) < 8 && out === this.goodsOut) return;
    this.thinned.copy(p); this.goodsOut = out;
    for (const m of this.meshes) {
      const sq = m.userData.square as XY | undefined;
      if (sq) {
        const d = Math.hypot(Math.max(0, Math.abs(p.x - sq[0]) - 100), p.y, Math.max(0, Math.abs(p.z + sq[1]) - 100)), mat = m.userData.mat as string;
        m.visible = mat === 'dark' ? this.info.inside !== 'ready' || d > DARK_FROM : d < (ROOM_GOODS.has(mat) ? ROOM_GOODS_TO : ROOMS_TO);
        continue;
      }
      // (What stands outside the walls throws no shadow that shows from the town.)
      if (m.userData.shades) m.castShadow = p.distanceTo((m.userData.ball as THREE.Sphere).center) - (m.userData.ball as THREE.Sphere).radius < 300;
      const to = SEEN_TO[m.userData.mat as string] ?? (m.userData.outside ? INSIDE_TO[m.userData.mat as string] : undefined);
      // (The baskets before the shops are taken in for the night.)
      if (to) m.visible = (out || !GOODS.has(m.userData.mat as string)) && p.distanceTo((m.userData.ball as THREE.Sphere).center) - (m.userData.ball as THREE.Sphere).radius < to;
    }
  }

  /** The houses, the walls and what grows on the garden beds of a city set out by rule (homes.ts). */
  private homes: Homes | null = null;
  private beds: Beds | null = null;
  private async settle() {
    const idx = this.town?.homes;
    if (!idx) return;
    try {
      const [{ Homes }, file] = await Promise.all([import('./homes'), cityBin(this.folder + idx.bin)]);
      if (this.closed) return;
      const homes = (this.homes = new Homes(file, idx, this.scans, this.townLight!, THEN));
      this.cleanup.push(() => homes.dispose());
      this.scene.add(...homes.objects);
      this.info.bytes += file.byteLength;
      this.placeShadow(true);
      await this.grow();
      if (this.closed || !this.plants) return;
      const beds = (this.beds = await (await import('./beds')).Beds.grow(homes, this.plants, THEN));
      this.cleanup.push(() => beds.dispose());
      this.scene.add(...beds.objects);
      this.plants.again();
    } catch { /* the plots stay bare */ }
  }

  /** The maps of the fields, after the town is on the screen. */
  private maps: Promise<void>[] = [];
  private fields() {
    const land = this.land!;
    this.maps = (['then', 'now'] as const).map((time) => fieldsMap(cityFile(`${this.folder}land-${time}.jpg`)).then((t) => { if (this.closed) t.dispose(); else land[time].fields(t); }).catch(() => { /* the plain's own colours */ }));
  }
  /** Those, and everything that grows. */
  private async plant() {
    this.fields();
    await this.grow();
  }

  /** The files of what grows, and the making of it: one date after the other, if the date is changed meanwhile. */
  private seeds: { plants?: ArrayBuffer; crops?: ArrayBuffer } = {};
  private growing: Promise<void> = Promise.resolve();
  private grow() { return (this.growing = this.growing.then(() => this.growAll())); }
  /** Everything that grows, as it is on the date: made beside what stands there, then put in its place. */
  private async growAll() {
    const { date } = this.info, land = this.land!, stale = () => this.closed || this.info.date !== date, first = !this.plants;
    if (this.closed || this.info.grown === date || !this.renderer || !this.townLight) return;
    let plants: Plants;
    const stand = () => {
      const was = this.plants;
      this.scene.add(...plants.objects);
      this.plants = plants;
      if (was) { this.scene.remove(...was.objects); was.dispose(); }
    };
    try {
      this.seeds.plants ??= await cityBin(this.folder + (this.town?.plants ?? 'plants.bin'));
      if (stale()) return;
      plants = await Plants.load(this.seeds.plants, date, this.town?.homes ? (await import('./lake-plants')).LAKE : undefined, this.renderer, this.townLight, { then: land.then.at, now: land.now.at }, { then: THEN, now: NOW }, innerWidth < 900);
      if (stale()) { plants.dispose(); return; }
      if (first) {
        stand();
        // The simple trees make room: neither drawn nor tapped any more.
        for (const m of this.meshes) if (m.userData.mat === 'tree') m.layers.disableAll();
        this.placeShadow(true);
      }
    } catch { return; /* the simple trees stay */ }
    let crops: Crops | null = null;
    if (!this.def.bare) try {
      this.seeds.crops ??= await loadBin(dataUrl(`${this.folder}crops.bin`));
      crops = await Crops.load(this.seeds.crops, date, plants, this.townLight, land.then.at, this.scans, { then: THEN, now: NOW });
    } catch { /* the fields stay flat colours */ }
    if (stale()) { crops?.dispose(); if (!first && !this.closed) plants.dispose(); return; }
    if (!first) stand();
    if (this.crops) { this.scene.remove(...this.crops.objects); this.crops.dispose(); }
    this.crops = crops;
    if (crops) { land.then.rows(crops.map); this.scene.add(...crops.objects); }
    if (!this.def.bare) for (const l of [land.then, land.now]) l.season(date);
    this.info.grown = date;
    this.plants!.again();
    this.placeShadow(true);
  }

  /** To another day of the farming year: its Sun and its light at once, and what grows a moment later. */
  setDate(id: DateId) {
    const d = DATES.find((x) => x.id === id);
    if (!d || id === this.info.date) return;
    this.info.date = this.dateEl.value = id;
    this.sun = id === USUAL ? this.usual : new SunDay(this.def.lat, this.def.lon, this.def.day[0], d.month, d.day);
    this.night?.day(this.sun);
    if (this.townLight) this.townLight.date = id;
    this.toFields = 2;
    this.hideCard();
    this.placeSun();
    this.following?.land();
    void this.grow();
  }
  private dateName(id: DateId) {
    return id === 'january' ? L('15 January', '15 de enero') : id === 'april' ? L('15 April', '15 de abril') : id === 'july' ? L('5 July', '5 de julio') : id === 'september' ? L('25 September', '25 de septiembre') : L('15 October', '15 de octubre');
  }

  /** What the people outside the walls need to know of the place (country.ts): the ships, the land's height, what grows where. */
  port: Port = {};
  landAt(x: number, z: number) { return this.land!.then.at(x, z); }
  cropAt(x: number, z: number): Crop { return this.crops?.at(x, z) ?? 'none'; }
  /** What stands outside the walls, once it is there. */
  private readonly outskirts: Outside[] = [];
  /** The harbour and the ships, the villas and the tombs: after the town. */
  private async loadOutside(o: Outside) {
    try {
      const [buf, ...maps] = await Promise.all([o.bin, ...(o.walks ?? [])].map((f) => loadBin(dataUrl(this.folder + f))));
      if (this.closed) return;
      this.addMeshes(o.meshes, buf, this.mats, true, new VertexLight(new Uint8Array(buf, o.light)), true);
      this.info.meshes = this.meshes.length;
      this.info.bytes += buf.byteLength;
      this.outskirts.push(o);
      this.thinned.x = NaN; // (what of it is seen from here)
      if (o.meshes.some((m) => m.mat === 'frieze')) void loadFrieze(dataUrl(`${this.folder}frieze.jpg`), this.renderer!.getMaxAnisotropy()).then(() => { if (!this.closed) this.placeShadow(true); }).catch(() => { /* the walls stay red */ });
      this.near.push(...maps.map((b) => WalkMap.read(b)));
      this.info.outside = this.outskirts.length;
      this.lampShade?.again();
      delete this.country.then; delete this.country.now;
      this.placeShadow(true);
    } catch { /* the land there stays empty */ }
  }

  /** The insides of the houses to walk into: after the town is on the screen, so it shows sooner. */
  private async loadInside(townFile: string, inside: { meshes: MeshIdx[]; bin: string; light?: number }) {
    this.info.inside = 'loading';
    try {
      if (inside.light) {
        const buf = await cityBin(this.folder + inside.bin), n = this.meshes.length;
        if (this.closed) return;
        this.addMeshes(inside.meshes, buf, this.mats, true, new VertexLight(new Uint8Array(buf, inside.light)), true);
        const at = (m: THREE.Mesh) => [m.position.x, -m.position.z] as XY;
        for (const m of this.meshes.slice(n)) { m.userData.square = at(m); m.castShadow &&= ROOM_GOODS.has(m.userData.mat as string) || m.userData.mat === 'wood' || m.userData.mat === 'plaster-in'; } // (The walls: else the Sun would come in from upstairs.)
        for (const m of this.meshes.slice(0, n)) if (m.userData.mat === 'dark') m.userData.square = at(m);
        this.thinned.x = NaN;
        this.info.meshes = this.meshes.length; this.info.bytes += buf.byteLength; this.info.inside = 'ready';
        this.lampShade?.again();
        this.placeShadow(true);
        return;
      }
      const [buf, light] = await Promise.all([loadBin(dataUrl(townFile.slice(0, townFile.lastIndexOf('/') + 1) + inside.bin)), this.townLight!.inside(this.folder, loadBin)]);
      if (this.closed) return;
      this.addMeshes(inside.meshes, buf, this.mats, true, light);
      this.info.meshes = this.meshes.length;
      this.info.bytes += buf.byteLength;
      this.sunLight.shadow.needsUpdate = true;
      this.info.inside = 'ready';
      this.lampShade?.again();
    } catch {
      // The town is whole without them: its houses stay shut.
      this.info.inside = 'error';
    }
  }

  /** The folder of the city's files. */
  private get folder() { return this.def.file.slice(0, this.def.file.lastIndexOf('/') + 1); }

  /** The meshes of a file, with their light (`light`: a byte for each vertex, in the files' order). What stands in both
   * times is two meshes on the same vertices: today it is lit differently. */
  private addMeshes(list: MeshIdx[], buf: ArrayBuffer, mats: Map<string, THREE.Material>, inTown: boolean, light: VertexLight, outside = false) {
    const town = this.townLight!;
    for (const m of list) {
      // The crossroads' cut sides are for when it stands alone; in the whole town the streets go on.
      if (!inTown && this.town && m.mat === 'plinth') continue;
      const g = new THREE.BufferGeometry(), normals = new Int8Array(buf, m.nrm, m.n * 4), mapped = !outside && town.onMap(m.mat);
      g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, m.pos, m.n * 3), 3));
      if (m.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Int16Array(buf, m.uv, m.n * 2), 2));
      g.setAttribute('ext', new THREE.BufferAttribute(new Uint8Array(buf, m.ext, m.n * 4), 4));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, m.idx, m.ni), 1));
      g.computeBoundingSphere();
      this.info.triangles += m.ni / 3;
      const times = m.layer === 'both' ? (['then', 'now'] as const) : [m.layer];
      for (const [i, time] of times.entries()) {
        // The normals' spare fourth byte is the vertex's share of the sky's light. (The ground's is in a map: the same
        // vertices serve both times.)
        let geo = g;
        if (i && !mapped) {
          geo = new THREE.BufferGeometry();
          for (const a of ['position', 'uv', 'ext']) if (g.hasAttribute(a)) geo.setAttribute(a, g.getAttribute(a));
          geo.setIndex(g.index);
          geo.boundingSphere = g.boundingSphere;
        }
        if (geo !== g || !i) {
          const nl = i ? normals.slice() : normals;
          if (!mapped) { const s = light.next(m.n); for (let k = 0; k < m.n; k++) nl[k * 4 + 3] = s[k]; }
          const ib = new THREE.InterleavedBuffer(nl, 4);
          geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true));
          if (!mapped) geo.setAttribute('light', new THREE.InterleavedBufferAttribute(ib, 4, 0, true));
        }
        const key = `${m.mat}|${m.layer}|${time}${outside ? '|out' : ''}`;
        let mat = mats.get(key);
        if (!mat) {
          mats.set(key, (mat = cityNodeMaterial(m.mat, m.layer, time, this.scans, town, outside)));
          // Ostia's tall fronts cast by both sides too, as roofs do: else a slit of sunlight runs down the corners of its yards.
          if (this.def.bare && (m.mat === 'brick' || m.mat === 'plaster-out')) mat.shadowSide = THREE.DoubleSide;
        }
        const mesh = new THREE.Mesh(geo, mat);
        mesh.scale.setScalar(0.01); // centimetres to metres
        if (m.o) mesh.position.set(m.o[0], m.h ?? 0, -m.o[1]); // the tile's middle
        mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.updateMatrixWorld(true);
        mesh.layers.set(time === 'then' ? THEN : NOW);
        mesh.castShadow = !GROUND_MATS.has(m.mat) && m.mat !== 'water' && m.mat !== 'plinth';
        mesh.receiveShadow = true;
        mesh.userData.mat = m.mat;
        mesh.userData.shades = outside && mesh.castShadow && !this.def.bare;
        if (SEEN_TO[m.mat] || outside) mesh.userData.ball = geo.boundingSphere!.clone().applyMatrix4(mesh.matrix);
        mesh.userData.town = inTown; mesh.userData.outside = outside;
        fastRays(mesh);
        this.scene.add(mesh);
        this.meshes.push(mesh);
        if (GROUND_MATS.has(m.mat)) this.ground.push(mesh);
      }
    }
  }

  private fail(msg: string, err = '') {
    this.info.state = 'error';
    this.info.error = err || msg;
    this.status.textContent = msg;
  }

  private resize() {
    const r = this.renderer;
    if (!r) return;
    const w = this.el.clientWidth || innerWidth, hgt = this.el.clientHeight || innerHeight;
    r.setSize(w, hgt, false);
    this.camera.aspect = w / Math.max(1, hgt);
    this.camera.updateProjectionMatrix();
  }

  /** The Sun at the slider's hour: its direction, its colour (warmer when low), the sky's colours. */
  private placeSun() {
    this.hourSet++; this.passed = 0;
    const { alt, az } = this.sun.at(this.info.hour);
    const a = THREE.MathUtils.degToRad(alt), z = THREE.MathUtils.degToRad(az);
    const dir = new THREE.Vector3(Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a));
    this.sunDir.copy(dir);
    if (this.light) {
      // The sky's update sets the hour's light; the Sun as in the look target, redder when low.
      this.sky?.update(dir, alt);
      const f = Math.max(0, Math.min(1, (alt - 2) / 30));
      this.sunLight.color.setRGB(1, 0.62 + 0.36 * f, 0.35 + 0.58 * f, THREE.LinearSRGBColorSpace);
      this.sunLight.intensity = this.light.sun;
      // With the Sun well down, the lamps' light takes the place of its own thrown back by the town.
      const night = this.light.sun <= 0, town = this.townLight;
      if (town) {
        if (night) town.sun.value.set(...LAMP).multiplyScalar(town.lampTimes * Math.max(0, Math.min(1, (-1.9 - alt) / 3)));
        else town.sun.value.copy(this.light.sunHaze.value);
        town.lantern.value.set(...LAMP).multiplyScalar(night ? LANTERN * Math.max(0, Math.min(1, (-1.9 - alt) / 3)) : 0);
        town.hour(night ? this.clock : this.info.hour, night, this.clock);
      }
      this.night?.hour(this.info.hour, alt, dir, this.clock);
      this.expose();
    }
    this.placeShadow(true);
    this.showClock();
  }
  private showClock() {
    const mins = Math.round(this.info.hour * 60), hh = Math.floor(mins / 60), mm = mins % 60;
    const clock = `${hh}:${String(mm).padStart(2, '0')}`;
    const rh = this.sun.romanHour(this.info.hour);
    this.clockEl.textContent = rh && this.def.hours === 'plain' ? clock : rh ? L('{0} · Roman hour {1} of 12', '{0} · hora romana {1} de 12', clock, rh)
      : this.info.hour < this.sun.rise ? L('{0} · before sunrise', '{0} · antes de la salida del sol', clock) : L('{0} · after sunset', '{0} · después de la puesta del sol', clock);
    this.sunIconEl.textContent = rh ? '☀️' : this.info.hour > this.sun.rise - 1 && this.info.hour < this.sun.set + 1 ? '🌅' : '🌙';
    this.doingEl.textContent = this.doing();
    if (!this.def.bare) this.clockEl.title = L('{0}, {1}', '{0}, {1}', this.dateName(this.info.date), this.def.then());
  }
  /** Whether the line below the clock tells of the fields: where one walks outside the walls, or looks from not too high up, and
   * for a minute or two after the date is changed. */
  private toFields = 0;
  private inFields = false;
  /** What is being done in the fields on this date. */
  private farming() {
    const { hour, date } = this.info;
    if (hour < this.sun.rise || hour > this.sun.set) return L('In the fields: nobody, it is dark', 'En los campos: nadie, es de noche');
    switch (date) {
      case 'january': return L('In the fields: vines are pruned, and the last olives picked', 'En los campos: se podan las vides y se recogen las últimas aceitunas');
      case 'april': return L('In the fields: vines in new leaf, apples in flower, the first ploughing', 'En los campos: brotan las vides, florecen los manzanos y empieza a ararse');
      case 'july': return L('In the fields: the wheat is being cut', 'En los campos: se siega el trigo');
      case 'september': return L('In the fields: the grape harvest', 'En los campos: la vendimia');
      default: return L('In the fields: the last grapes are in, and the oxen plough', 'En los campos: se recoge la última uva y los bueyes aran');
    }
  }

  /** When today's site closes. */
  get closes() { return this.def.bare ? 19 : closesAt(this.info.date); }
  /** What the town is doing at this hour, in a few words (day.ts has the reasons). */
  private doing() {
    if (this.def.sketch) return L('Houses and gardens stand; the temples are only blocks so far, and the people come later.', 'Ya están las casas y las chinampas; los templos son por ahora simples bloques y la gente llegará después.');
    const h = this.info.hour, { rise, set } = this.sun, R = (roman: number) => rise + ((set - rise) * roman) / 12;
    // Today the ruins are a site to visit: 9 to 17 from 15 October to 15 March, 9 to 19 the rest of the year.
    if (this.info.epoch === 'now' && this.def.bare) return h >= 9 && h < 19 ? L('By day the ruins are open to visitors', 'De día, las ruinas están abiertas a las visitas') : L('The ruins are closed: nobody about', 'Las ruinas están cerradas: no hay nadie');
    if (this.info.epoch === 'now' && this.closes === 19) return h >= 9 && h < 19 ? L('The site is open to visitors, from 9:00 to 19:00', 'El sitio está abierto a las visitas, de 9:00 a 19:00') : L('The site is closed: nobody about', 'El sitio está cerrado: no hay nadie');
    if (this.info.epoch !== 'now' && (this.inFields || this.toFields > 0)) return this.farming();
    if (this.info.epoch === 'now') return h >= 9 && h < 17 ? L('The site is open to visitors, from 9:00 to 17:00', 'El sitio está abierto a las visitas, de 9:00 a 17:00') : L('The site is closed: nobody about', 'El sitio está cerrado: no hay nadie');
    if (h < rise - 1) return L('Night: only the bakers are at work', 'Noche: solo trabajan los panaderos');
    if (h < R(0.4)) return L('First light: warm bread, and the first shutters come down', 'Primera luz: pan caliente y las primeras tiendas que abren');
    if (h < R(2)) return L('The shops open; people call on their patrons', 'Abren las tiendas; la gente visita a sus patronos');
    if (h < R(5)) return L('The busiest hours: shopping, work, and talk in the forum', 'Las horas de más movimiento: compras, trabajo y charla en el foro');
    if (h < R(7)) return L('Towards noon: a bite to eat, then a rest indoors', 'Hacia el mediodía: algo de comer y un descanso en casa');
    if (h < R(9)) return L('Work is over: the baths fill, and children play', 'Termina el trabajo: se llenan las termas y juegan los niños');
    if (h < R(10.6)) return L('Dinner time, and the last errands of the day', 'Hora de cenar y últimos recados del día');
    if (h < set + 0.4) return L('The shutters go up; people head home', 'Cierran las tiendas; la gente vuelve a casa');
    if (h < 22) return L('Dark: only the bars are still open', 'De noche: solo siguen abiertas las tabernas');
    return L('Late: the last customers go home', 'Tarde: los últimos clientes vuelven a casa');
  }

  private sunDir = new THREE.Vector3(0, 1, 0);
  private shadowAt = { x: NaN, z: NaN, r: NaN };
  /** To the other tier while the view is open (TierWatch). three builds a light's shadow into the materials' shaders
   * once and keeps it: a new Sun, the same in all else, has them built again with the cascades or with the one map. */
  private setTier(t: Tier) {
    if (t === this.tier || !this.renderer) return;
    this.tier = t;
    const old = this.sunLight, sun = new THREE.DirectionalLight(old.color.clone(), old.intensity);
    sun.layers.mask = old.layers.mask;
    sun.castShadow = true;
    sun.shadow.mapSize.copy(old.shadow.mapSize);
    sun.shadow.autoUpdate = false;
    sun.shadow.bias = old.shadow.bias;
    sun.shadow.normalBias = old.shadow.normalBias;
    sun.position.copy(old.position);
    sun.target = old.target;
    this.scene.remove(old);
    this.shade?.dispose();
    old.dispose();
    this.scene.add(sun);
    this.sunLight = sun;
    this.shade = t === 'full' ? new Shade(this.renderer, this.scene, this.camera, sun, this.light!) : null;
    this.shadowAt = { x: NaN, z: NaN, r: NaN };
    if (this.info.ready !== null) this.readyAhead();
  }
  /** The Sun's shadows over what is in view (v0.83.0): around the point looked at, as wide as the camera is far (from
   * 80 metres across, close up, to the whole town), drawn again when that changes, the Sun moves or people are near. */
  private placeShadow(force = false) {
    // No Sun, no shadows to draw: they are all due again when it is back.
    if (this.light && this.light.sun <= 0) { this.shadowAt.r = NaN; return; }
    const c = this.controls;
    const t = this.info.view === 'walk' ? this.walk.pos : c ? c.target : new THREE.Vector3();
    const dist = this.info.view === 'walk' && !this.glide ? 60 : Math.max(this.glide ? 60 : 0, this.camera.position.distanceTo(t));
    const R = Math.max(40, Math.min(this.town ? 900 : this.plan ? this.plan.half * 1.45 : 100, dist * 0.75));
    const s = this.shadowAt;
    const moved = Math.hypot(t.x - s.x, t.z - s.z) > R * 0.08 || Math.abs(R - s.r) > R * 0.08;
    if (this.shade) {
      // The cascades follow the camera by themselves: only the Sun's direction is set here.
      if (force || moved || !(s.r === s.r)) {
        this.shadowAt = { x: t.x, z: t.z, r: R };
        this.sunLight.position.set(t.x, 0, t.z).addScaledVector(this.sunDir, 1000);
        this.sunLight.target.position.set(t.x, 0, t.z);
        this.sunLight.target.updateMatrixWorld();
      }
      this.shade.update(dist, force, R < 260 && !!this.info.people);
      return;
    }
    if (force || moved || !(s.r === s.r)) {
      this.shadowAt = { x: t.x, z: t.z, r: R };
      const sc = this.sunLight.shadow.camera;
      sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 2 * R + 900;
      sc.updateProjectionMatrix();
      const texel = (2 * R) / this.sunLight.shadow.mapSize.width;
      this.sunLight.shadow.bias = depthBias(sc, texel);
      this.sunLight.shadow.normalBias = 1.5 * texel;
      this.sunLight.position.set(t.x, 0, t.z).addScaledVector(this.sunDir, R + 450);
      this.sunLight.target.position.set(t.x, 0, t.z);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.shadow.needsUpdate = true;
    } else if (R < 260 && this.info.people && this.info.frames & 1) this.sunLight.shadow.needsUpdate = true; // people walking: every other frame does
  }

  private addLabel(text: string, at: THREE.Vector3, far: number, epoch?: 'then' | 'now') {
    const el = h('div', { class: 'c3d-label' }, text);
    this.labelsEl.append(el);
    this.labels.push({ el, at, far, epoch });
  }

  setEpoch(e: Epoch) {
    this.info.epoch = e;
    this.titleEl.textContent = `🏛️ ${e === 'now' ? L('{0} today', '{0} hoy', this.def.name()) : e === 'compare' ? L('{0}, {1} and today', '{0}, {1} y hoy', this.def.name(), this.def.then()) : `${this.def.name()}, ${this.def.then()}`}`;
    this.splitEl.hidden = e !== 'compare';
    this.doingEl.textContent = this.doing();
    this.hideCard();
    // Nobody of AD 79 to follow in today's ruins.
    if (e === 'now') this.unfollow();
    // The other time's walls may stand where the walker does: to the nearest place clear of them then.
    const { pos, yaw } = this.walk;
    this.walk.way = []; this.walk.goal = null; this.walk.after = null;
    if (this.info.view === 'walk' && this.storeyAt([pos.x, pos.z], pos.y)) return;
    if (this.info.view === 'walk' && this.outside(pos.x, pos.z)) { this.stand([pos.x, pos.z], yaw); return; }
    if (this.info.view === 'walk' && this.walkMap?.holds([pos.x, pos.z])) {
      if (!this.walkMap.near(this.time, [pos.x, pos.z], 0.8)) this.stand([pos.x, pos.z], yaw);
      else pos.y = this.footing(pos.x, pos.z);
    }
  }

  private expose() {
    if (this.light && this.renderer) this.renderer.toneMappingExposure = this.light.exposure * 2 ** (this.evBias + this.evEye);
  }

  /** The eye gets used to the light about it: walking indoors, the picture brightens by up to 3.6 stops, by how
   * much of the sky's light reaches the floor here and just ahead. The places ahead that one can walk straight to are
   * also counted by themselves, and the darker answer holds: a closed room next to a bright court was left in the dark.
   * In the streets nothing changes. */
  private adapt(dt: number) {
    let ev = 0, own = 0;
    if (this.info.view === 'walk' && this.townLight && !this.glide) {
      const { pos, yaw } = this.walk, { time } = this, here: Spot = [pos.x, pos.z];
      let s = 0, n = 0, open = 0, seen = true;
      for (const d of [0.5, 3, 6]) {
        const q: Spot = [pos.x - Math.sin(yaw) * d, pos.z - Math.cos(yaw) * d];
        const a = this.def.bare ? this.lightOn(...q) : this.townLight.at(time, ...q);
        // Today's ruins have no roofs: where the map is black, it is of the ground under a floor of marble or a podium.
        if (a === null || (time === 'now' && a < 0.02)) continue;
        s += Math.log2(a + 0.012); n++;
        seen &&= d < 1 || !!(this.storeyAt(here, pos.y)?.map ?? this.walkMap)?.clear(time, here, q);
        if (seen) open = Math.min(Math.log2(DAYLIGHT) - s / n, 3.6);
      }
      if (n) ev = Math.max(0, open, Math.min((Math.log2(DAYLIGHT) - s / n) * 0.85, 2.8));
      // (Rooms whose light is worked out by their distance from the door are never as dark as those the rays are followed in.)
      // (Little by little after sunrise, and back before sunset.)
      if (this.def.bare) ev *= 1 + 0.9 * Math.max(0, Math.min(1, (this.clock - this.sun.rise) / 1.2, (this.sun.set - this.clock) / 1.2));
      // After dark: a street without a lamp is a little less black than it was, the narrower the more; and by lamps and lanterns the
      // eye need not open up as far.
      if (n && this.night && this.light && this.light.night.value > 0) {
        const lamps = time === 'then' ? this.night.near(pos.x, pos.z, this.clock) : 0, narrow = Math.max(0, Math.min(1, (-0.6 - s / n) / 1.6));
        ev += (ev / (1 + 3 * lamps) + STREET_EYE * narrow * Math.max(0, 1 - 1.5 * lamps) - Math.min(0.25, 0.2 * lamps) - ev) * this.light.night.value;
        // (Upstairs, in a passage or a room that no lamp shines into, further still.)
        if (this.storeyAt(here, pos.y)) ev += UNLIT_EYE * Math.max(0, 1 - 4 * lamps) * this.light.night.value;
      }
      // From dusk to dawn, under a roof with no lamp near, there is nothing for an eye to open up to: a small lamp of one's own, as
      // bright in the picture while there is still some light in the sky as later.
      const dusk = Math.max(this.clock - this.sun.set, this.sun.rise - this.clock) / 0.4;
      if (n && dusk > 0 && time === 'then' && this.night && this.light && !this.following)
        own = this.roofed() * Math.min(1, dusk) * Math.max(0, Math.min(1, -1.5 - s / n)) * Math.max(0, 1 - 2 * this.night.near(pos.x, pos.z, this.clock)) * Math.max(1, Math.min(4, NIGHT_EXPOSURE / this.light.exposure));
      if (this.dim && Math.hypot(pos.x - this.dim.at.x, pos.z - this.dim.at.z) < 4) ev += this.dim.ev;
      if (this.light) this.light.nearAir.value = 2 ** -this.evEye;
    } else if (this.light) this.light.nearAir.value = 1;
    this.ownLamp(own, dt);
    if (Math.abs(ev - this.evEye) < 0.002) return;
    // Slowly on foot; at once for somebody just set down somewhere else.
    this.evEye += (ev - this.evEye) * (this.landed ? 1 : 1 - Math.exp(-dt / 0.45));
    this.landed = false;
    this.expose();
  }

  /** How much of a lamp the walker needs under a ceiling or a roof (looked at a few times a second): none without one; less with a
   * wall close ahead, which would be as bright as by day. */
  private roofed(): number {
    const { roof, ray, walk: { pos, yaw } } = this, now = performance.now();
    if (now - roof.at < 200 && Math.hypot(pos.x - roof.x, pos.z - roof.z) < 1) return roof.much;
    const from = new THREE.Vector3(pos.x, pos.y + EYE, pos.z), far = (dir: THREE.Vector3, most: number) => { ray.layers.set(THEN); ray.set(from, dir); ray.far = most; return ray.intersectObjects(this.meshes, false)[0]?.distance ?? most; };
    const over = far(new THREE.Vector3(0, 1, 0), 14) < 14, wall = over ? far(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), 4) : 4;
    Object.assign(roof, { at: now, x: pos.x, z: pos.z, much: over ? 0.16 + 0.84 * Math.min(1, Math.max(0, (wall - 0.5) / 3)) ** 1.3 : 0 });
    return roof.much;
  }
  private readonly roof = { at: -1e9, x: 0, z: 0, much: 0 };
  /** The walker's own lamp (lanterns.ts), held low, a little to the right and ahead: lit up and put out little by little, and the
   * weaker the wider the eye is open. */
  private ownLamp(want: number, dt: number) {
    const own = this.night?.lanterns.own, { pos, yaw } = this.walk, s = Math.sin(yaw), c = Math.cos(yaw);
    if (!own) return;
    own.here += (want * OWN_LAMP * 2 ** (-0.8 * Math.max(0, this.evEye - 1)) - own.here) * (this.landed ? 1 : 1 - Math.exp(-dt / 0.5));
    if (own.here < 0.004) { own.here = 0; return; }
    own.x = pos.x + c * 0.28 - s * 0.3; own.z = pos.z - s * 0.28 - c * 0.3; own.y = pos.y + 1.05;
  }

  /** The share of the sky's light on the ground at a place, from the ground's own corners (a city without a map of it). */
  private lightOn(x: number, z: number): number | null {
    const hit = this.groundHit(x, z, this.time, this.walk.pos.y + 1.5), f = hit?.face, g = (hit?.object as THREE.Mesh | undefined)?.geometry, l = g?.getAttribute('light');
    if (!f || !g || !l) return null;
    const p = g.getAttribute('position'), v = [f.a, f.b, f.c].map((i) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, i)), w = new THREE.Vector3();
    THREE.Triangle.getBarycoord(hit!.object.worldToLocal(hit!.point.clone()), v[0], v[1], v[2], w);
    const s = l.getW(f.a) * w.x + l.getW(f.b) * w.y + l.getW(f.c) * w.z;
    return s * s;
  }

  /** One of the look target's views (VIEWS): Walk at street level, Fly held still above; the hour and the exposure
   * too. The first touch lets go of a Fly view. */
  bookmark(name: string) {
    const b = VIEWS[name];
    if (!b || !this.controls) return false;
    const cam = new THREE.Vector3(b.cam[0], b.cam[2], -b.cam[1]), at = new THREE.Vector3(b.at[0], b.at[2], -b.at[1]);
    this.info.hour = b.hour;
    this.timeEl.value = String(b.hour);
    const aspect = this.camera.aspect || 16 / 9;
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.atan(18 / b.lens)) / aspect));
    if (cam.y < 3) {
      this.setView('walk');
      const d = at.clone().sub(cam);
      this.walk.pos.set(cam.x, 0, cam.z);
      this.walk.yaw = Math.atan2(-d.x, -d.z);
      this.walk.pitch = Math.atan2(d.y - (EYE - cam.y), Math.hypot(d.x, d.z));
      this.walk.goal = null;
    } else {
      this.setView('fly');
      this.flight = null;
      this.posed = true;
      this.controls.enabled = false;
      this.camera.position.copy(cam);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(at);
      // What the shadows and the near plane go by: the point looked at, or the town's middle if that is outside it.
      const bx = this.reach, inside = at.x >= bx[0] && at.x <= bx[2] && -at.z >= bx[1] && -at.z <= bx[3];
      this.controls.target.copy(inside ? at : new THREE.Vector3(40, 0, -140));
    }
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.evBias = b.ev;
    if (this.light) this.light.air.value = b.air;
    this.placeSun();
    return true;
  }

  /** How far out the point looked at may go: west, south, east and north of the crossroads. */
  private reach: [number, number, number, number] = [-100, -100, 100, 100];
  /** Keeps a point looked at within reach, on the ground. */
  private within(t: THREE.Vector3) {
    const [x0, y0, x1, y1] = this.reach;
    t.x = Math.max(x0, Math.min(x1, t.x)); t.z = Math.max(-y1, Math.min(-y0, t.z)); t.y = this.lie(t.x, t.z);
  }
  /** How high the ground lies that a town or a harbour stands on: 0 inside the walls and round them, the land's outside, and
   * the sea's where that is under water. */
  private lie(x: number, z: number) {
    const land = this.land?.[this.time];
    if (!land || !this.town || land.town(x, z)) return 0;
    return Math.min(0, Math.max(land.sea, land.at(x, z)));
  }
  /** Outside the walls, where one walks on the open land. */
  private outside(x: number, z: number) {
    const land = this.land?.[this.time];
    // (Ostia's own map goes on past its walls, over the quays and down to the beach.)
    return !!land && !!this.town && !land.town(x, z) && !(this.def.bare && (!this.walkMap || this.walkMap.holds([x, z])));
  }

  /** Lets go of a held view: the controls take over again, round a point in the town. */
  private unpose() {
    if (!this.posed || !this.controls) return;
    this.posed = false;
    this.evBias = 0;
    if (this.light) this.light.air.value = AIR;
    const c = this.controls;
    this.within(c.target);
    c.enabled = true;
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    c.update();
    this.placeSun();
  }

  setView(v: View) {
    this.halt();
    if (this.posed) this.unpose();
    if (v === 'fly') this.unfollow();
    if (v === this.info.view) return;
    this.info.view = v;
    this.hideCard();
    const c = this.controls!;
    if (v === 'walk') {
      const f = this.flight, fly = { pos: (f?.p1 ?? this.camera.position).clone(), target: (f?.t1 ?? c.target).clone() };
      c.enabled = false;
      this.standHere();
      this.walk.fly = { ...fly, from: this.walk.pos.clone() };
      this.camera.fov = 68;
    } else {
      c.enabled = true;
      this.outEl.hidden = this.stairsEl.hidden = true;
      // Up again over where the walk ended, as high as before and looking the same way.
      if (this.walk.fly) {
        const { pos, target, from } = this.walk.fly, at = this.walk.pos.clone().setY(target.y);
        if (at.distanceTo(from.setY(target.y)) > 2) { pos.sub(target).add(at); target.copy(at); }
        this.camera.position.copy(pos); c.target.copy(target);
      }
      this.camera.fov = 55;
      this.camera.up.set(0, 1, 0);
      c.update();
    }
    this.camera.updateProjectionMatrix();
    this.setHint();
  }

  /** From the air to the ground: at the place just flown to in the Go to list, else where the camera is looking. */
  private standHere() {
    const { target } = this.controls!, dir = target.clone().sub(this.camera.position).setY(0), spot = this.goneTo, end = this.flight?.t1 ?? target;
    this.flight = null;
    if (spot && Math.hypot(end.x - spot.at[0], end.z + spot.at[1]) < 3) return this.standAt(spot);
    // A little back from the middle of the picture, so what was in it lies ahead: under the camera if it is low.
    const back = Math.min(dir.length(), 8);
    if (dir.lengthSq() > 1e-6) dir.normalize();
    this.stand([target.x - dir.x * back, target.z - dir.z * back], Math.atan2(-dir.x, -dir.z));
  }

  /** Stands the walker at a place of the Go to list: where it is seen best, or as near its middle as one can. */
  private standAt(spot: { id: string; at: XY }) {
    this.halt();
    const p = this.def.stands?.[spot.id] ?? this.town?.spots.find((s) => s.id === spot.id)?.stand;
    if (!p) return this.stand([spot.at[0], -spot.at[1]], null);
    const own = this.def.stands?.[spot.id], up = own?.up;
    this.stand([p.at[0], -p.at[1]], Math.atan2(p.at[0] - p.look[0], p.look[1] - p.at[1]), own?.floor);
    if (this.def.bare && up !== undefined) this.walk.pitch = up;
  }

  /** Puts the walker on the ground nearest to a place, looking a way (null: along the longest view); on the nearest
   * street where the map doesn't say, or has nothing near; upstairs, on the floor of that height. */
  private stand(p: Spot, yaw: number | null, floor?: number) {
    const above = floor === undefined ? null : this.storeyAt(p, floor), spot = above?.map.near(this.time, p, 3);
    if (above && spot) {
      this.walk.pos.set(spot[0], Math.max(this.groundAt(...spot, this.time, floor! + 1) ?? floor!, floor! - 0.3), spot[1]);
      Object.assign(this.walk, { yaw: yaw ?? this.longestView(spot), pitch: -0.04, goal: null, way: [], look: null, after: null });
      this.landed = true;
      return;
    }
    if (this.outside(...p)) {
      // Where a finer map reaches (the villas, the road of tombs), at the nearest place clear of the walls.
      const fine = this.near.find((m) => m.holds(p))?.near(this.time, p, 12);
      if (fine) {
        this.walk.pos.set(fine[0], this.footing(...fine), fine[1]);
        Object.assign(this.walk, { yaw: yaw ?? this.longestView(fine), pitch: -0.04, goal: null, way: [], look: null, after: null });
        this.landed = true;
        return;
      }
      // On the open land; on its bank, if the place is in the water.
      const land = this.land![this.time], under = () => this.groundAt(x, z, this.time, Math.max(land.at(x, z), land.sea) + 3);
      let [x, z] = p, y = under();
      for (let r = 2, a = 0; y === null && r < 400; a += 0.7, r += 0.35) { x = p[0] + Math.cos(a) * r; z = p[1] + Math.sin(a) * r; y = under(); }
      this.walk.pos.set(x, y ?? this.lie(x, z), z);
      Object.assign(this.walk, { yaw: yaw ?? Math.atan2(x + 40, z), pitch: -0.04, goal: null, way: [], look: null, after: null });
      this.landed = true;
      return;
    }
    const map = this.walkMap, q = map?.near(this.time, p, 60), w = this.walk;
    if (!map || !q) {
      this.startOnStreet([p[0], -p[1]]);
      // The map is still on its way: there as soon as it comes, unless the walker has gone on.
      if (!map) {
        const { x, z } = w.pos;
        void this.loadWalkMap().then(() => {
          if (!this.walkMap || this.closed || this.info.view !== 'walk' || w.pos.x !== x || w.pos.z !== z) return;
          this.stand(p, yaw, floor);
          this.walk.fly?.from.copy(w.pos);
        });
      }
      return;
    }
    w.pos.set(q[0], this.footing(q[0], q[1]), q[1]);
    this.landed = true;
    w.yaw = yaw ?? this.longestView(q);
    w.pitch = -0.04;
    w.goal = null; w.way = []; w.look = null;
  }

  /** The height of the ground the map means at a place (scripts/data/city3d/walk.mjs): the highest within a man's height
   * of the streets, else the lowest above. */
  private footing(x: number, z: number) {
    if (this.time === 'then' && this.town?.climb?.some((r) => inRing([x, -z], r))) return this.groundAt(x, z, this.time, 30) ?? 0;
    // (On the stairs of a house with floors to climb to, not in the hollow under them.)
    const flight = this.time === 'then' && this.storeys.flatMap((h) => h.floors[0].stairs!).find(([r]) => inRing([x, -z], r));
    if (flight) return this.groundAt(x, z, 'then', flight[1] + 0.05) ?? 0;
    const low = this.groundAt(x, z, this.time, 1.6);
    if (low !== null) return low;
    let y = 30, g: number | null = null;
    for (let k = 0; k < 12; k++) { const at = this.groundAt(x, z, this.time, y); if (at === null) break; g = at; y = at - 0.01; }
    return g ?? 0;
  }

  /** The way one sees furthest along the ground from a place. */
  private longestView(q: Spot) {
    let best = { m: -1, yaw: 0 };
    for (let k = 0; k < 16; k++) {
      const yaw = (k / 8) * Math.PI;
      let m = 0;
      while (m < 60 && this.mapAt(q)?.clear(this.time, q, [q[0] - Math.sin(yaw) * (m + 3), q[1] - Math.cos(yaw) * (m + 3)])) m += 3;
      if (m > best.m) best = { m, yaw };
    }
    return best.yaw;
  }

  /** Puts the walker on the street nearest to a place (not at its very end), looking along its longer part. */
  private startOnStreet(p: XY) {
    let best = { d: Infinity, line: null as XY[] | null, s: 0 };
    for (const st of this.streets()) for (const l of st.lines) {
      let acc = 0;
      for (let i = 1; i < l.length; i++) {
        const r = segDist(p, l[i - 1], l[i]), L_ = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
        if (r.d < best.d) best = { d: r.d, line: l, s: acc + Math.hypot(r.q[0] - l[i - 1][0], r.q[1] - l[i - 1][1]) };
        acc += L_;
      }
    }
    const line = best.line ?? [[0, 0], [1, 0]] as XY[];
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = cum[cum.length - 1];
    const s0 = total > 14 ? Math.max(6, Math.min(total - 6, best.s)) : total / 2;
    const along = (s: number) => {
      let i = 1;
      while (i < line.length - 1 && cum[i] < s) i++;
      const a = line[i - 1], b = line[i], t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dir: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    };
    const q = along(s0), forward = total - s0 >= s0;
    this.walk.pos.set(q.x, 0, -q.y);
    // Plan direction (x east, y north) to the camera's yaw (0 looks north, along -z; turning left is positive).
    const dir = forward ? q.dir : q.dir + Math.PI;
    this.walk.yaw = dir - Math.PI / 2;
    this.walk.pitch = -0.04;
    this.walk.goal = null;
    this.walk.way = [];
    this.walk.look = null;
  }

  /** The time whose walls stand: today's only when it is shown alone. */
  private get time(): 'then' | 'now' { return this.info.epoch === 'now' ? 'now' : 'then'; }

  private loadWalkMap() {
    return (this.walkMapAsked ??= Promise.all([cityBin(this.folder + (this.town?.walk ?? 'walk.bin')), this.town?.upstairs ? cityBin(this.folder + this.town.upstairs).catch(() => null) : null]).then(([b, up]) => { if (up) this.readStoreys(up); this.walkMap = WalkMap.read(b); })
      .catch(() => { /* without it: straight ahead, as far as the first wall */ }));
  }

  /** Walks to a place on the ground: round the corners and through the doors where the map knows the way, else straight
   * ahead as far as the first wall. */
  walkTo(x: number, z: number, y = 0) {
    const w = this.walk, from: Spot = [w.pos.x, w.pos.z];
    w.after = null;
    // Up or down the stairs, all the way to the next floor, and wherever else is on another floor than the street's.
    const [to0, y0] = this.landingOf([x, z], y);
    if (this.storeyAt(from, w.pos.y) || this.storeyAt(to0, y0)) {
      w.goal = null;
      this.follow(this.byStairs(from, w.pos.y, to0, y0) ?? []);
      // At the top of a flight one would stand before a wall.
      const up = this.storeyAt(to0, y0);
      if (w.way.length && up && Math.abs(y0 - w.pos.y) > 1) w.look = this.furthest(up.map.near(this.time, to0, 1.2) ?? to0, up.map);
      return;
    }
    [x, z] = to0;
    if (this.walkMap && this.reach === OUT && (this.outside(...from) || this.outside(x, z))) {
      w.goal = null;
      const through = this.through(from, [x, z]);
      if (through) this.follow(through, 16);
      else if (!this.walkOutside(from, [x, z])) { w.way = []; w.look = null; w.turn = true; w.goal = new THREE.Vector3(x, 0, z); }
      return;
    }
    const to = this.walkMap?.near(this.time, [x, z], 2, this.walkMap.near(this.time, from, 1.2));
    const way = to ? this.walkMap!.way(this.time, from, [to]) : null;
    w.goal = way ? null : new THREE.Vector3(x, 0, z);
    this.follow(way ?? []);
  }

  /** The floors' maps, as walk.mjs writes them: one house after the other, from the first floor up. */
  private readStoreys(buf: ArrayBuffer) {
    const maps = WalkMap.readAll(buf);
    this.storeys = (this.town!.floors ?? []).map(({ ring, floors }) => ({ ring, floors, maps: maps.splice(0, floors.length - 1) }));
    // Their street doors look like all the others: a name over them, for who comes near.
    for (const { floors: [f] } of this.storeys) { const [a, b] = f.stairs![0][0]; this.addLabel(L('Stairs', 'Escalera'), new THREE.Vector3((a[0] + b[0]) / 2, 2.5, -(a[1] + b[1]) / 2), 45, 'then'); }
  }
  /** Which floor above the ground a place at a height is on, if any: the house, the floor (1 the first) and its map. Someone on the
   * stairs is still on the floor below, up to the last steps. */
  private storeyAt([x, z]: Spot, y: number) {
    if (this.time !== 'then' || y < 2) return null;
    const house = this.storeys.find((s) => inRing([x, -z], s.ring));
    if (!house) return null;
    let k = house.floors.length - 1;
    while (k > 0 && house.floors[k].h > y + 0.3) k--;
    return k ? { house, k, map: house.maps[k - 1] } : null;
  }
  /** Where a tap on some stairs leads: to the floor they go up to, or, seen from above, to the one they come from. */
  private landingOf(p: Spot, y: number): [Spot, number] {
    if (this.time === 'then') for (const { ring, floors } of this.storeys) if (inRing([p[0], -p[1]], ring)) {
      // (Under the stairs, where the map means the steps overhead: as far as the way in.)
      const under = ([x, z]: Spot) => floors[0].stairs!.some(([r]) => inRing([x, -z], r));
      if (y < 0.5 && under(p) && (this.groundAt(...p, 'then', floors[1].h + 0.5) ?? y) > y + 0.6) {
        const { pos } = this.walk, d = Math.hypot(pos.x - p[0], pos.z - p[1]) || 1, q: Spot = [...p];
        for (let s = 0; s < d && (under(q) || !this.walkMap?.near('then', q, 0)); s += 0.1) { q[0] += ((pos.x - p[0]) / d) * 0.1; q[1] += ((pos.z - p[1]) / d) * 0.1; }
        return [q, y];
      }
      for (const [k, f] of floors.entries()) {
        if (!f.up || y < f.h + 0.12 || y > floors[k + 1].h - 0.05 || !f.stairs!.some(([r, top]) => y < top && inRing([p[0], -p[1]], r))) continue;
        if (y > this.walk.pos.y + 0.1) return [[f.up[1][0], -f.up[1][1]], floors[k + 1].h];
        if (k) return [[floors[k - 1].up![1][0], -floors[k - 1].up![1][1]], f.h];
        // At the foot of the first flight, just inside the door.
        const [a, b, , d] = f.stairs![0][0], L = Math.hypot(d[0] - a[0], d[1] - a[1]);
        return [[(a[0] + b[0]) / 2 + ((d[0] - a[0]) * 0.3) / L, -((a[1] + b[1]) / 2 + ((d[1] - a[1]) * 0.3) / L)], 0];
      }
    }
    return [p, y];
  }
  /** The way on foot from one floor to another, or about one of them: from map to map, by the stairs. */
  private byStairs(from: Spot, y0: number, to: Spot | null, y1: number): Spot[] | null {
    const { time } = this, a = this.storeyAt(from, y0), b = to && this.storeyAt(to, y1), same = a?.house === b?.house, out: Spot[] = [];
    let here = from;
    const go = (map: WalkMap, goals: Spot[]) => {
      const on = map.near(time, here, 1.2), ends = goals.map((g) => map.near(time, g, 2, on)).filter((g) => g !== null), way = ends.length ? map.way(time, here, ends) : null;
      if (way) { out.push(...way); here = way[way.length - 1]; }
      return !!way;
    };
    const link = (h: NonNullable<typeof a>['house'], k: number): [Spot, Spot] => { const [p, q] = h.floors[k].up!; return [[p[0], -p[1]], [q[0], -q[1]]]; };
    if (a) for (let k = a.k; k > (same ? Math.min(a.k, b!.k) : 0); k--) { const [foot, head] = link(a.house, k - 1); if (!go(a.house.maps[k - 1], [head])) return null; out.push(foot); here = foot; }
    if (b) for (let k = a && same ? a.k : 0; k < b.k; k++) { const [foot, head] = link(b.house, k); if (!go(k ? b.house.maps[k - 1] : this.walkMap!, [foot])) return null; out.push(head); here = head; }
    const last = b ? b.map : this.walkMap!;
    // (No goal: to the street.)
    if (to) return go(last, [to]) ? out : null;
    for (const reach of [40, 120]) if (go(last, this.streetSpots(reach).filter((q) => last.near(time, q, 0)))) return out;
    return null;
  }

  /** The town's gates: a place inside each and one before it. */
  private gates: { in: Spot; out: Spot }[] | null = null;
  private gateways() {
    const town = this.town!, map = this.walkMap!;
    return (this.gates ??= town.places.filter((p) => p.kind === 'gate').flatMap((p) => {
      // Out is the way that leads furthest from the wall.
      const at = (a: number, s: number): Spot => [p.at[0] + Math.cos(a) * s, -(p.at[1] + Math.sin(a) * s)], off = ([x, z]: Spot) => (inRing([x, -z], town.ring) ? -1 : 1) * Math.min(...town.ring.slice(1).map((b, i) => segDist([x, -z], town.ring[i], b).d));
      let way = 0, best = -Infinity;
      for (let k = 0; k < 24; k++) { const a = (k / 12) * Math.PI, d = off(at(a, 10)) - off(at(a, -10)); if (d > best) { best = d; way = a; } }
      // (Some gates lie back between two arms of the wall: on until clear of them.)
      const inner = map.near('then', at(way, -9), 6), clear = [8, 11, 14, 17, 20, 24].find((s) => off(at(way, s)) > 5) ?? 24;
      return inner ? [{ in: inner, out: at(way, clear) }] : [];
    }));
  }
  /** Where one can walk outside the walls (Phase 4), in squares of 2.5 m: not in the water, up a cliff or through a house. Worked
   * out the first time somebody goes there. */
  private readonly country: Partial<Record<Time, WalkMap>> = {};
  /** Finer maps of the ground round what one can walk into out there. */
  private readonly near: WalkMap[] = [];
  private countryMap(): WalkMap {
    const time = this.time, had = this.country[time];
    if (had) return had;
    const land = this.land![time], cell = 2.5, [x0, y0, x1, y1] = OUT, X = x0 - 50, Z = -y1 - 50, w = Math.ceil((x1 - x0 + 100) / cell), h = Math.ceil((y1 - y0 + 100) / cell), at = (i: number, j: number): Spot => [X + (i + 0.5) * cell, Z + (j + 0.5) * cell];
    const y = new Float32Array(w * h), shut = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) y[j * w + i] = land.at(...at(i, j));
    /** Marks the squares whose middle is in a ring, or `grown` metres off its sides. */
    const over = (l: XY[], grown: number, each: (p: Spot, k: number) => void) => {
      const xs = l.map((p) => p[0]), zs = l.map((p) => p[1]), i0 = Math.max(0, Math.floor((Math.min(...xs) - grown - X) / cell)), i1 = Math.min(w - 1, (Math.max(...xs) + grown - X) / cell), j0 = Math.max(0, Math.floor((Math.min(...zs) - grown - Z) / cell)), j1 = Math.min(h - 1, (Math.max(...zs) + grown - Z) / cell);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(at(i, j), j * w + i);
    };
    const fill = (ring: XY[], v: number, grown = 0) => {
      over(ring, 0, (p, k) => { if (shut[k] !== v && inRing(p, ring)) shut[k] = v; });
      if (grown) for (let n = 1; n < ring.length; n++) over([ring[n - 1], ring[n]], grown, (p, k) => { if (segDist(p, ring[n - 1], ring[n]).d < grown) shut[k] = v; });
    };
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (y[k] < land.sea - 0.15 || Math.hypot(y[k + 1] - y[k - 1], y[k + w] - y[k - w]) > 0.95 * 2 * cell) shut[k] = 1; }
    if (time === 'then') for (const o of this.outskirts) for (const r of o.decks) fill(r, 0);
    for (const o of this.outskirts) for (const r of (time === 'then' ? o.solid : o.solidNow) ?? []) fill(r, 1, 0.9);
    fill(this.town!.ring.map(([a, b]) => [a, -b]), 1, 2.6);
    return (this.country[time] = WalkMap.country(time, [w, h], [X, Z], cell, (i, j) => i > 0 && j > 0 && i < w - 1 && j < h - 1 && !shut[j * w + i]));
  }
  /** The finer map of a place, inside the walls or out. */
  private mapAt(p: Spot) { return this.storeyAt(p, this.walk.pos.y)?.map ?? this.near.find((m) => m.holds(p)) ?? (this.outside(...p) ? null : this.walkMap); }
  /** The way over the open land from one place outside the walls to another: on the finer maps where they reach, across the
   * country between. */
  private across(from: Spot, to: Spot): Spot[] | null {
    const { time } = this, country = this.countryMap(), [a, b] = [from, to].map((p) => this.near.find((m) => m.holds(p)) ?? null);
    const dist = (p: Spot, q: Spot) => Math.hypot(p[0] - q[0], p[1] - q[1]), reach = 30;
    if (a && a === b) { const end = a.near(time, to, 4, from) ?? a.near(time, to, 4), way = end && a.way(time, from, [end], 500); if (way) return way; }
    /** From a place on a finer map to its edge, on the side that a goal lies on. */
    const leave = (m: WalkMap, p: Spot, goal: Spot) => m.way(time, p, m.edge(time).filter((q) => country.near(time, q, 0)).sort((q, r) => dist(q, goal) - dist(r, goal)).slice(0, 12), 500);
    const out = a ? leave(a, from, to) : [], back = b ? leave(b, b.near(time, to, 4) ?? to, from) : [];
    if (!out || !back) return null;
    const p = out[out.length - 1] ?? from, q = back[back.length - 1] ?? country.near(time, to, reach), way = q && country.way(time, p, [q], 700);
    return way ? [...out, ...way, ...back.slice(0, -1).reverse(), ...(b ? [b.near(time, to, 4) ?? to] : [])] : null;
  }
  /** Walks to a place outside the walls, or in from there: across the country round what is in the way, and through the gate
   * that is nearest on foot. False: no way was found. */
  private walkOutside(from: Spot, to: Spot): boolean {
    const w = this.walk, here = this.outside(...from), there = this.outside(...to), map = this.countryMap(), { time } = this;
    const long = (p: Spot, way: Spot[]) => way.reduce((s, q, i) => s + Math.hypot(q[0] - (way[i - 1] ?? p)[0], q[1] - (way[i - 1] ?? p)[1]), 0);
    /** On from the last corner straight to the place itself, as far as the first wall: into a house, say. */
    const last = (end: Spot) => { w.after = () => { if (Math.hypot(end[0] - to[0], end[1] - to[1]) > 0.5) w.goal = new THREE.Vector3(to[0], 0, to[1]); }; };
    if (here && there) {
      const way = this.across(from, to);
      if (!way?.length) return false;
      this.follow(way, 16); last(way[way.length - 1]);
      return true;
    }
    // By whichever of the nearest gates the way is shortest.
    const place = there ? to : from, inner = there ? from : to, gates = this.gateways().map((g) => ({ g, d: Math.hypot(g.out[0] - place[0], g.out[1] - place[1]) + 0.5 * Math.hypot(g.in[0] - inner[0], g.in[1] - inner[1]) })).sort((a, b) => a.d - b.d);
    let best: { long: number; way: Spot[]; end: Spot } | null = null;
    for (const { g } of gates.slice(0, 3)) {
      const q = map.near(time, g.out, 8), way = q && (there ? this.across(q, to) : this.across(from, q));
      if (!q || !way?.length) continue;
      const town = there ? this.walkMap!.way(time, from, [g.in], 90) : [];
      if (!town) continue;
      const all = there ? [...town, g.out, ...way] : [...way, g.out, g.in], l = long(from, all) + (there ? 0 : Math.hypot(g.in[0] - to[0], g.in[1] - to[1]));
      if (!best || l < best.long) best = { long: l, way: all, end: way[way.length - 1] };
    }
    if (!best) return false;
    this.follow(best.way, 16);
    if (there) last(best.end); else w.after = () => this.walkTo(...to);
    return true;
  }

  /** The short way through a gate one stands before, or in: by the passage that leads there most directly, where the town's
   * own map and the finer one of the ground outside meet. Null: there is none, or only a long way round. */
  private through(from: Spot, to: Spot): Spot[] | null {
    const { time } = this, town = this.walkMap!, dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz);
    if (L < 0.5 || L > 60) return null;
    const on = (m: WalkMap, p: Spot, r: number) => (m.holds(p) ? m.near(time, p, r) : null);
    const leg = (m: WalkMap, p: Spot, q: Spot) => { const end = m.near(time, q, 1.2, m.near(time, p, 1.2)); return end && m.way(time, p, [end], 8); };
    const good = (way: Spot[]) => way.reduce((s, q, i) => s + Math.hypot(q[0] - (way[i - 1] ?? from)[0], q[1] - (way[i - 1] ?? from)[1]), 0) < 1.25 * L + 2;
    if (on(town, from, 1.2) && on(town, to, 1.2)) { const way = leg(town, from, to); if (way && good(way)) return way; }
    for (const m of this.near) for (const [a, b] of [[m, town], [town, m]]) {
      if (!on(a, from, 1.2) || !on(b, to, 1.2)) continue;
      const meet: { p: Spot; d: number }[] = [];
      for (let u = 0; u <= L; u += 0.5) for (let s = -6; s <= 6; s += 0.5) {
        const p: Spot = [from[0] + (dx * u - dz * s) / L, from[1] + (dz * u + dx * s) / L];
        if (on(a, p, 0.15) && on(b, p, 0.15)) meet.push({ p, d: Math.hypot(u, s) + Math.hypot(L - u, s) });
      }
      for (const { p } of meet.sort((c, d) => c.d - d.d).slice(0, 5)) {
        const out = leg(a, from, p), back = out && leg(b, p, to), way = back && [...out, ...back];
        if (way && good(way)) return way;
      }
    }
    return null;
  }

  private follow(way: Spot[], most = 7) {
    const w = this.walk;
    let long = 0, a: Spot = [w.pos.x, w.pos.z];
    for (const b of way) { long += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
    // A long way is walked faster: across the town in seconds, not minutes.
    w.way = way; w.turn = true; w.look = null; w.tilt = -0.04; w.speed = Math.min(most, Math.max(3.2, long / 7));
  }

  /** The streets of the town, and the roads outside it that have their own maps. */
  private streets(): { lines: XY[][] }[] { return [...(this.plan?.streets ?? []), ...(this.town?.streets ?? []), ...this.outskirts.flatMap((o) => o.streets ?? [])]; }
  /** Every place in the middle of the streets within so many metres of the walker. */
  private streetSpots(reach: number): Spot[] {
    const { x, z } = this.walk.pos, out: Spot[] = [];
    for (const st of this.streets()) for (const l of st.lines) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      if (segDist([x, -z], a, b).d > reach) continue;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5) || 1;
      for (let k = 0; k <= n; k++) {
        const q: Spot = [a[0] + ((b[0] - a[0]) * k) / n, -(a[1] + ((b[1] - a[1]) * k) / n)];
        if (Math.hypot(q[0] - x, q[1] - z) <= reach) out.push(q);
      }
    }
    return out;
  }

  /** Back to the street on foot, by the doors; or straight there, where walls close the walker in. */
  walkOut() {
    const { pos } = this.walk, map = this.mapAt([pos.x, pos.z]);
    this.hideCard();
    this.walk.goal = null; this.walk.after = null;
    if (this.storeyAt([pos.x, pos.z], pos.y)) {
      const way = this.byStairs([pos.x, pos.z], pos.y, null, 0);
      if (way) { this.follow(way); this.walk.look = this.alongStreet(way[way.length - 1]); return; }
    }
    for (const reach of [40, 120]) {
      const way = map?.way(this.time, [pos.x, pos.z], this.streetSpots(reach).filter((q) => map.near(this.time, q, 0)));
      if (!way) continue;
      this.follow(way);
      this.walk.look = this.alongStreet(way[way.length - 1]);
      return;
    }
    this.startOnStreet([pos.x, -pos.z]);
  }

  /** The way to look from a place on a street: along it, where the view is longest (not at the wall opposite). */
  private alongStreet(q: Spot): number | null {
    let best = { d: 1, dir: null as number | null };
    const map = this.mapAt(q);
    for (const st of this.streets()) for (const l of st.lines) for (let i = 1; i < l.length; i++) {
      const { d } = segDist([q[0], -q[1]], l[i - 1], l[i]);
      if (d < best.d) best = { d, dir: Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) };
    }
    if (best.dir === null) return null;
    const free = (dir: number) => {
      let m = 0;
      while (m < 40 && map?.clear(this.time, q, [q[0] + Math.cos(dir) * (m + 4), q[1] - Math.sin(dir) * (m + 4)])) m += 4;
      return m;
    };
    const dir = free(best.dir) >= free(best.dir + Math.PI) ? best.dir : best.dir + Math.PI;
    return dir - Math.PI / 2;
  }

  /** The way to look from a place upstairs: where there is the most room. */
  private furthest(p: Spot, map: WalkMap): number | null {
    let best = 1.5, yaw: number | null = null;
    for (let k = 0; k < 24; k++) {
      const a = (k / 12) * Math.PI;
      let m = 0;
      while (m < 14 && map.clear(this.time, p, [p[0] - Math.sin(a) * (m + 0.5), p[1] - Math.cos(a) * (m + 0.5)])) m += 0.5;
      if (m > best) { best = m; yaw = a; }
    }
    return yaw;
  }

  /** The streets' sound (sound.ts), off until its button is tapped. */
  readonly sound = new Sound(this, () => this.showSound());
  private showSound() {
    const { on, state } = this.sound, words = state === 'error' ? L('The sound could not be loaded', 'No se pudo cargar el sonido') : on ? L('Turn the sound off', 'Quitar el sonido') : L('Turn the sound on', 'Poner el sonido');
    this.soundEl.replaceChildren(icon(on ? Volume2 : VolumeX, 20));
    this.soundEl.setAttribute('aria-label', words); this.soundEl.title = words;
    this.soundEl.setAttribute('aria-pressed', String(on));
    this.soundEl.classList.toggle('c3d-loading', state === 'loading');
  }
  /** Whom the camera follows through their day (follow.ts). */
  following: Follow | null = null;
  /** AD 79's people as they are on the screen (crowd.ts). */
  crowd: Crowd | null = null;
  /** Where one stands on foot: with someone followed, where they are. */
  get onFoot() { return this.walk.pos; }
  /** The one followed is somewhere else all at once: the eye is used to the light there. */
  moved() { this.landed = true; }
  /** The clock is turned to an hour of the town's people (`clock`). */
  setClock(hour: number) { this.setHour(this.hourOf(hour)); }
  /** Their hour, by the clock on this date. */
  hourOf(hour: number) { return dayHour(hour, this.sun, this.usual); }
  /** The clock is turned to an hour. */
  setHour(hour: number) {
    this.info.hour = Math.max(FIRST_HOUR, Math.min(LAST_HOUR, hour));
    this.timeEl.value = String(this.info.hour);
    this.placeSun();
    this.following?.land();
  }
  /** Follows someone of AD 79 from now on. */
  followPerson(soul: Soul) {
    if (!this.day) return;
    this.unfollow(); this.endTour(); this.halt();
    if (this.info.epoch === 'now') this.press(this.epochSeg, 0);
    this.press(this.viewSeg, 1);
    this.hideCard();
    this.walk.way = []; this.walk.goal = null; this.walk.look = null;
    this.following = new Follow(this, soul, () => this.unfollow());
    this.cardEl.after(this.following.panel);
    this.el.classList.add('c3d-following');
    this.outEl.hidden = this.stairsEl.hidden = true;
    this.following.land();
    this.hourSet++; // (everyone is at once where this hour finds them, there)
    this.info.following = soul.life?.id ?? soul.role;
  }
  /** One of the choices of the bar, as a finger would. */
  private press(seg: HTMLElement, k: number) { const b = seg.querySelectorAll<HTMLButtonElement>('.seg-btn')[k]; if (b && !b.classList.contains('on')) b.click(); }

  /** The guided tour that is on (tour.ts), and the one asked for before the town was here. */
  touring: Tour | null = null;
  wanted = '';
  /** Told which tour has been followed to its last stop. */
  toured: ((id: string) => void) | null = null;
  /** The city's tours in their list, once every place they go to is here. */
  private offerTours() {
    const tours = this.def.tours ?? [];
    if (!tours.length || !this.walkMap || this.closed) return;
    this.tourEl.replaceChildren(h('option', { value: '' }, L('Tours…', 'Visitas…')), ...tours.map((t) => h('option', { value: t.id }, `${t.icon} ${tourName(t.id)}`)));
    this.tourEl.hidden = false;
    if (this.quiz) this.tourEl.append(h('option', { value: 'quiz' }, `❓ ${L('A quiz about it', 'Un concurso sobre ella')}`));
    if (this.wanted) this.startTour(this.wanted);
    if (this.sought) this.see(this.sought);
  }
  /** The app's quiz about this city, for the list of tours. */
  quiz: (() => void) | null = null;
  private sought = '';
  /** Goes to a place and stays there, on one's own: a stop of a tour ("town/forum"), or a place that `stands` names. */
  see(id: string) {
    if (this.tourEl.hidden) { this.sought = id; return; }
    this.sought = '';
    const [tour, stop] = id.split('/'), at = this.def.stands?.[id];
    const s: TourStop | undefined = stop ? this.def.tours?.find((t) => t.id === tour)?.stops.find((x) => x.id === stop) : at && { id, hour: 10, stand: at };
    if (s) { this.endTour(); void this.visit(s); }
  }
  startTour(id: string) {
    const plan = this.def.tours?.find((t) => t.id === id);
    if (!plan) return;
    if (this.tourEl.hidden) { this.wanted = id; return; }
    this.wanted = '';
    this.unfollow(); this.endTour();
    this.touring = new Tour(this, plan, () => this.endTour());
    this.cardEl.after(this.touring.panel);
    this.el.classList.add('c3d-following', 'c3d-touring');
    this.info.tour = id;
    this.touring.to(0);
  }
  /** The tour's panel goes; the camera stays where it is. */
  endTour() {
    if (!this.touring) return;
    this.touring.close();
    this.touring = null;
    this.el.classList.remove('c3d-following', 'c3d-touring');
    this.info.tour = this.info.stop = '';
    this.info.moving = this.strolling = false;
  }
  private visits = 0;
  /** A dark hall that is a stop of the tour: where one stands in it, and how much more the eye opens there. */
  private dim: { at: THREE.Vector3; ev: number } | null = null;
  /** Whether one is walking to a stop. */
  private strolling = false;
  /** Takes the camera to a stop of a tour (or, without one, to a place), and the town to its day and hour. */
  async visit(s: TourStop) {
    const n = ++this.visits, tour = this.touring;
    this.unfollow(); this.hideCard(); this.halt();
    this.info.stop = s.id; this.info.moving = true; this.strolling = false;
    this.press(this.epochSeg, s.epoch === 'now' ? 1 : s.epoch === 'compare' ? 2 : 0);
    if (s.epoch === 'compare') { this.info.split = 0.5; this.placeSplit(); }
    const date = s.date ?? USUAL;
    if (date !== this.info.date) {
      this.info.hour = s.hour; this.timeEl.value = String(s.hour);
      this.setDate(date);
      // What grows then is made first, so that the camera's way there is smooth.
      await Promise.race([this.growing, new Promise((r) => setTimeout(r, 2500))]);
      if (this.closed || n !== this.visits || this.touring !== tour) return;
    } else if (Math.abs(this.info.hour - s.hour) > 0.02) this.setHour(s.hour);
    this.goTo(s);
    if (tour && tour.plan.stops.at(-1) === s) this.toured?.(tour.plan.id);
  }
  /** On foot if it is near, else through the air. */
  private goTo(s: TourStop) {
    const cam = this.camera, turn = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ'), p0 = cam.position.clone(), fov0 = cam.fov, here = this.focus(), foot = this.info.view === 'walk';
    // The panel covers the lower part of the picture: what is looked at stands in the middle of the rest.
    const below = (fov: number) => (this.touring ? this.roomAbove(this.touring.panel, fov, 0.5) : 0);
    const begin = (p1: THREE.Vector3, yaw1: number, pitch1: number, fov1: number, target: THREE.Vector3 | null, on: THREE.Vector3 | null) => {
      const far = Math.hypot(p1.x - p0.x, p1.z - p0.z), d = p0.distanceTo(p1);
      this.glide = { p0, yaw0: turn.y, pitch0: turn.x, fov0, p1, yaw1, pitch1, fov1, target, foot: on, at: 0, rest: 3, dur: still() ? 1 : Math.min(5500, 1900 + d * 5),
        // From street to street it has to clear the roofs; from or to a place in the air less, or nothing.
        high: Math.max(0, Math.min(110, 15 + far * 0.16) - 0.6 * Math.max(p0.y, p1.y)) };
      if (this.controls) this.controls.enabled = false;
    };
    if (s.stand) {
      const { at, look, up = 0, floor } = s.stand;
      this.dim = s.dim ? { at: new THREE.Vector3(at[0], this.walk.pos.y, -at[1]), ev: s.dim } : null;
      const yaw = Math.atan2(at[0] - look[0], look[1] - at[1]), to: Spot = [at[0], -at[1]], from: Spot = [this.walk.pos.x, this.walk.pos.z], tilt = up - below(68);
      if (foot && !still() && Math.hypot(to[0] - from[0], to[1] - from[1]) < ON_FOOT) {
        const out = this.outside(...from) || this.outside(...to), stairs = !!this.storeyAt(from, this.walk.pos.y) || (floor !== undefined && !!this.storeyAt(to, floor)), way = stairs ? this.byStairs(from, this.walk.pos.y, to, floor ?? 0) : out ? (this.outside(...from) && this.outside(...to) ? this.across(from, to) : null) : this.walkMap!.way(this.time, from, [this.walkMap!.near(this.time, to, 1) ?? to]);
        const long = way?.reduce((l, q, i) => l + Math.hypot(q[0] - (way[i - 1] ?? from)[0], q[1] - (way[i - 1] ?? from)[1]), 0) ?? Infinity;
        if (way && long < ON_FOOT) {
          this.follow(way);
          Object.assign(this.walk, { look: yaw, tilt, goal: null, after: null });
          this.strolling = true;
          return;
        }
      }
      this.press(this.viewSeg, 1);
      this.stand(to, yaw, floor);
      this.landed = false;
      const end = this.walk.pos.clone();
      this.walk.pitch = tilt;
      begin(end.clone().setY(end.y + EYE), yaw, tilt, 68, null, end);
      this.walk.pos.set(here.x, this.walk.pos.y, here.z);
    } else if (s.over) {
      const { at, from, high } = s.over, c = this.controls!, k = cam.aspect < 1 ? 1.25 : 1, t = new THREE.Vector3(at[0], 0, -at[1]);
      this.press(this.viewSeg, 0);
      this.within(t);
      const p1 = new THREE.Vector3(t.x + from[0] * k, t.y + high * k, t.z - from[1] * k), flat = Math.hypot(from[0], from[1]) * k, yaw = Math.atan2(from[0], -from[1]), pitch = Math.max(-1.35, -Math.atan2(p1.y - t.y, flat) - below(55));
      // (The controls turn round the point in the middle of the picture, nearer than what is looked at.)
      const near = (p1.y - t.y) / Math.tan(-pitch), target = new THREE.Vector3(p1.x - Math.sin(yaw) * near, t.y, p1.z - Math.cos(yaw) * near);
      this.within(target);
      cam.position.copy(p0); cam.fov = fov0;
      begin(p1, yaw, pitch, 55, target, null);
      c.target.set(here.x, 0, here.z);
    }
  }
  private stepGlide(now: number) {
    const g = this.glide!, cam = this.camera;
    if (g.rest) { g.rest--; g.at = now; cam.up.set(0, 1, 0); cam.position.copy(g.p0); cam.rotation.set(g.pitch0, g.yaw0, 0, 'YXZ'); return; }
    const t = Math.min(1, (now - g.at) / g.dur), over = smooth((t - 0.15) / 0.7), lift = smooth(t / 0.42) * smooth((1 - t) / 0.42);
    if (over > 0.4) { if (g.foot) this.walk.pos.copy(g.foot); if (g.target) this.controls!.target.copy(g.target); }
    cam.position.lerpVectors(g.p0, g.p1, over);
    cam.position.y += g.high * lift;
    // High up it looks down a little, at the town below.
    const dy = Math.atan2(Math.sin(g.yaw1 - g.yaw0), Math.cos(g.yaw1 - g.yaw0));
    cam.up.set(0, 1, 0);
    cam.rotation.set(g.pitch0 + (g.pitch1 - g.pitch0) * over - Math.min(0.5, g.high / 90) * lift, g.yaw0 + dy * over, 0, 'YXZ');
    cam.fov = g.fov0 + (g.fov1 - g.fov0) * over;
    cam.updateProjectionMatrix();
    if (t >= 1) this.halt();
  }
  /** The camera's way to a stop ends where it is. */
  private halt() {
    const g = this.glide;
    if (!g) return;
    this.glide = null;
    this.info.moving = false;
    if (g.foot) this.walk.pos.copy(g.foot);
    if (g.target) this.controls!.target.copy(g.target);
    this.camera.fov = g.fov1;
    this.camera.updateProjectionMatrix();
    if (this.controls && this.info.view === 'fly') { this.controls.enabled = true; this.controls.update(); }
  }
  /** On one's own again, where the camera is. */
  unfollow() {
    const f = this.following;
    if (!f) return;
    this.following = null;
    f.panel.remove();
    this.el.classList.remove('c3d-following');
    this.info.following = '';
    if (this.info.view === 'walk') { const { x, z } = this.camera.position; this.stand([x, z], this.walk.yaw); this.walk.fly?.from.copy(this.walk.pos); }
  }
  /** How far below somebody's head the camera has to look for them to stand between the buttons above and a panel below, so
   * far down there. */
  roomAbove(panel: HTMLElement, fov: number, share = 0.3) {
    const H = this.el.clientHeight, top0 = this.el.getBoundingClientRect().top, card = this.cardEl.hidden ? panel : this.cardEl;
    const high = this.viewSeg.getBoundingClientRect().bottom - top0, low = card.getBoundingClientRect().top - top0, half = H / 2;
    if (!H || low <= high) return 0;
    return Math.max(0, Math.atan(((half - (high + (low - high) * share)) / half) * Math.tan(THREE.MathUtils.degToRad(fov / 2))));
  }
  /** How far one can see from a place in a direction (m), `far` at most, and be seen from there: many walls have one side
   *  only, so that one looks through them from behind; what is met on the way back counts as well. */
  clearance(from: THREE.Vector3, dir: THREE.Vector3, far: number) {
    const { ray, meshes } = this;
    ray.layers.set(THEN);
    ray.set(from, dir);
    ray.far = far;
    let d = ray.intersectObjects(meshes, false)[0]?.distance ?? far;
    for (let i = 0; i < 6 && d > 0.05; i++) {
      ray.ray.origin.copy(from).addScaledVector(dir, d - 0.02);
      ray.ray.direction.copy(dir).negate();
      ray.far = d - 0.02;
      const back = ray.intersectObjects(meshes, false)[0];
      if (!back) break;
      d = Math.max(0, d - 0.02 - back.distance);
    }
    return d;
  }
  /** The height of the ground where someone of AD 79 is. */
  groundUnder(x: number, z: number) { return this.groundAt(x, z, 'then', 1.6) ?? this.plan?.floor ?? 0; }

  /** Whether a street lies in front of the walker, nothing between: if not, the way back to one is offered. */
  private offerOut(now: number) {
    if (now - this.outAt < 300) return;
    this.outAt = now;
    const p: Spot = [this.walk.pos.x, this.walk.pos.z], map = this.mapAt(p);
    let near: Spot | null = null, d = 25;
    for (const q of this.streetSpots(25)) { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; near = q; } }
    this.outEl.hidden = !!near && (map ? map.clear(this.time, p, near) : d < 5);
    // The stairs, of a house that has any to climb.
    const s = this.stairsHere();
    this.stairsEl.hidden = !s;
    if (s && this.stairsEl.dataset.up !== String(s.up)) {
      this.stairsEl.dataset.up = String(s.up);
      this.stairsEl.replaceChildren(icon(s.up ? ChevronsUp : ChevronsDown, 16), s.up ? L('Up the stairs', 'Subir la escalera') : L('Down the stairs', 'Bajar la escalera'));
    }
  }
  /** Where the stairs lead from here, in one of the houses with floors to climb to, or before it: a floor up; from the top one, down. */
  private stairsHere(): { to: Spot; y: number; up: boolean } | null {
    const { x, y, z } = this.walk.pos, on = this.storeyAt([x, z], y), head = (h: City3DView['storeys'][number], k: number, up: boolean) => { const [a, b] = h.floors[k - 1].up![1]; return { to: [a, -b] as Spot, y: h.floors[k].h, up }; };
    if (on) return on.house.floors[on.k].up ? head(on.house, on.k + 1, true) : on.k > 1 ? head(on.house, on.k - 1, false) : null;
    if (this.time !== 'then' || y > 2) return null;
    const off = (r: XY[]) => (inRing([x, -z], r) ? 0 : Math.min(...r.slice(1).map((b, i) => segDist([x, -z], r[i], b).d))), near = this.storeys.map((h) => ({ h, d: off(h.ring) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d < BY_STAIRS ? head(near.h, 1, true) : null;
  }

  /** The four of lives.ts in their list, once their day is made. */
  offerLives() {
    const lives = this.day?.lives ?? [];
    this.followEl.replaceChildren(h('option', { value: '' }, L('Follow…', 'Seguir a…')), ...lives.map((s) => h('option', { value: s.life!.id }, lifeText(s.life!.id)?.name ?? s.life!.id)));
    this.followEl.hidden = !lives.length;
  }

  private setHint() {
    this.hintEl.textContent = this.info.view === 'walk'
      ? L('Tap the ground to walk there · drag to look around · tap a building to read about it', 'Toca el suelo para caminar hasta allí · arrastra para mirar alrededor · toca un edificio para saber qué era')
      : this.def.sketch ? L('Drag to move · two fingers or right-drag to turn · pinch or scroll to zoom · tap a place to read about it', 'Arrastra para moverte · dos dedos o botón derecho para girar · pellizca o usa la rueda para acercar · toca un lugar para saber qué era')
      : L('Drag to move · two fingers or right-drag to turn · pinch or scroll to zoom · tap a building to read about it', 'Arrastra para moverte · dos dedos o botón derecho para girar · pellizca o usa la rueda para acercar · toca un edificio para saber qué era');
  }

  /** The layers the camera shows: at x (CSS pixels) in Compare, the side x is on. */
  private epochAt(x: number): 'then' | 'now' {
    if (this.info.epoch !== 'compare') return this.info.epoch;
    return x < this.canvas.clientWidth * this.info.split ? 'then' : 'now';
  }

  private bindPointer() {
    const cv = this.canvas;
    let down: { x: number; y: number; t: number; yaw: number; pitch: number; id: number } | null = null;
    // Following someone, one finger turns the camera round them, two (or the wheel) bring it nearer.
    const fingers = new Map<number, { x: number; y: number }>(), apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    const onDown = (e: PointerEvent) => {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.posed) this.unpose();
      if (down && e.pointerId !== down.id) { down = null; return; } // a second finger: a pinch, not a tap
      down = { x: e.clientX, y: e.clientY, t: performance.now(), yaw: this.walk.yaw, pitch: this.walk.pitch, id: e.pointerId };
      if (this.info.view === 'walk') cv.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const f = fingers.get(e.pointerId);
      if (f && this.following) {
        const was = fingers.size === 2 ? apart() : 0, k = 3.2 / Math.max(300, cv.clientHeight), dx = e.clientX - f.x, dy = e.clientY - f.y;
        f.x = e.clientX; f.y = e.clientY;
        if (was) this.following.zoom(was / Math.max(20, apart()));
        else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) this.following.drag(-dx * k, -dy * k);
        return;
      }
      if (!down || e.pointerId !== down.id || this.info.view !== 'walk') return;
      const k = 3.2 / Math.max(300, cv.clientHeight);
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) this.walk.turn = false;
      this.walk.yaw = down.yaw + (e.clientX - down.x) * k;
      this.walk.pitch = Math.max(-1.2, Math.min(1.2, down.pitch + (e.clientY - down.y) * k));
    };
    const onUp = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      if (!down || e.pointerId !== down.id) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
      down = null;
      if (moved < 8 && dt < 500) this.tap(e.clientX, e.clientY);
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', (e) => { down = null; fingers.delete(e.pointerId); });
    cv.addEventListener('wheel', (e) => { if (!this.following) return; e.preventDefault(); this.following.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
    // The line between AD 79 and today: drag it (or the arrow keys).
    const sp = this.splitEl;
    let dragging = false;
    const setSplit = (x: number) => { this.info.split = Math.max(0.04, Math.min(0.96, x / Math.max(1, this.el.clientWidth))); this.placeSplit(); };
    sp.addEventListener('pointerdown', (e) => { dragging = true; sp.setPointerCapture(e.pointerId); e.stopPropagation(); });
    sp.addEventListener('pointermove', (e) => { if (dragging) setSplit(e.clientX - this.el.getBoundingClientRect().left); });
    sp.addEventListener('pointerup', () => { dragging = false; });
    sp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { this.info.split = Math.max(0.04, Math.min(0.96, this.info.split + (e.key === 'ArrowLeft' ? -0.05 : 0.05))); this.placeSplit(); e.preventDefault(); }
    });
    this.placeSplit();
  }

  private placeSplit() {
    this.splitEl.style.left = `${this.info.split * 100}%`;
    this.splitEl.setAttribute('aria-valuenow', String(Math.round(this.info.split * 100)));
  }

  /** Where a ray meets the open land or the water outside the walls, if nearer than `near`. */
  private landHit(ray: THREE.Ray, epoch: Time, near: number): THREE.Vector3 | null {
    const land = this.land?.[epoch], { origin: o, direction: d } = ray;
    if (!land || !this.town) return null;
    const over = (t: number) => { const x = o.x + d.x * t, z = o.z + d.z * t; return o.y + d.y * t - Math.max(land.at(x, z), land.sea); };
    let a = 0;
    for (let t = 0.5; t < near; t += Math.max(0.5, Math.min(25, over(t) * 0.6))) {
      if (over(t) > 0) { a = t; continue; }
      let b = t;
      for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (over(m) > 0) a = m; else b = m; }
      const p = o.clone().addScaledVector(d, b);
      return land.town(p.x, p.z) ? null : p;
    }
    return null;
  }

  /** What is under a point of the screen, in the layers shown there. */
  private hit(x: number, y: number, only?: THREE.Object3D[]) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    this.ray.layers.set(this.epochAt(x - r.left) === 'then' ? THEN : NOW);
    this.ray.far = this.def.farthest ? this.def.farthest * 1.3 : 2000;
    return this.ray.intersectObjects(only ?? this.meshes.filter((m) => m.visible || !m.userData.square), false)[0] ?? null;
  }

  private tap(x: number, y: number) {
    if (this.glide) return;
    const epoch = this.epochAt(x - this.canvas.getBoundingClientRect().left), first = this.hit(x, y), open = this.landHit(this.ray.ray, epoch, first?.distance ?? Math.max(4000, this.ray.far)), hit = open ? null : first;
    // An animal or a cart in front of it.
    const ray = this.ray.ray.clone(), beast = epoch === 'then' ? this.animals?.beasts.hit(ray, hit?.distance ?? 400) : null;
    // Someone, unless the animal is nearer.
    const one = epoch === 'then' ? this.folk.then?.hit(ray, Math.min(hit?.distance ?? 120, 120)) : null;
    if (one && !(beast && Math.hypot(beast.x - ray.origin.x, beast.z - ray.origin.z) < one.d - 0.4)) { this.personCard(one.who); return; }
    // A house, a wall, a bed of maize (homes.ts).
    const piece = epoch === 'then' ? this.homes?.hit(ray, first?.distance ?? this.ray.far) : null;
    if (piece) { this.townCard([piece.at.x, -piece.at.z], 'then', piece.card); return; }
    if (beast) { this.renderCard({ ...beastCard(beast.card), ...(this.def.bare ? ostiaBeast(beast.card) : {}), sub: [] }, epoch); return; }
    if (open) {
      // The open land, or the water: on foot, there; from the air, what it is.
      const p: XY = [open.x, -open.z], wet = open.y < this.land![epoch].sea + 0.02;
      if (this.info.view === 'walk' && !this.following && !wet) { this.walkTo(open.x, open.z); this.hideCard(); } else this.showCard(p, epoch, wet ? 'water' : 'land');
      return;
    }
    if (!hit) { this.hideCard(); return; }
    const mat = (hit.object as THREE.Mesh).userData.mat as string;
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    if (this.following && GROUND_MATS.has(mat)) { this.hideCard(); return; }
    // (Of stairs to another floor one sees mostly the steps' fronts, from below: these count too.)
    const front = this.info.view === 'walk' && mat === 'slabs' && n.y <= 0.7 && this.landingOf([hit.point.x, hit.point.z], hit.point.y + 0.13)[1] !== hit.point.y + 0.13;
    if (front || (this.info.view === 'walk' && GROUND_MATS.has(mat) && n.y > 0.7 && mat !== 'kerb')) {
      this.walkTo(hit.point.x, hit.point.z, hit.point.y + (front ? 0.13 : 0));
      this.hideCard();
      // (In a room of Ostia, a counter's or a bench's top also says what it is.)
      if (front || !this.def.bare || !(hit.object as THREE.Mesh).userData.square || hit.point.y - this.walk.pos.y < 0.45 || this.landingOf([hit.point.x, hit.point.z], hit.point.y)[1] !== hit.point.y) return;
    }
    // A wall's face: the building is on the far side of it; in the rooms of Ostia, the room is on the near side.
    const deep = this.def.bare && (hit.object as THREE.Mesh).userData.square && mat !== 'dark' ? -0.3 : 0.3, p: XY = [hit.point.x - n.x * deep, -(hit.point.z - n.z * deep)];
    const ext = hit.face && (hit.object as THREE.Mesh).geometry.getAttribute('ext');
    this.tapped = ext ? Math.min(3, ext.getZ(hit.face!.a)) : null;
    this.tappedAt = hit.point.y;
    this.showCard(p, epoch, mat);
    this.tapped = null; this.tappedAt = 0;
  }

  /** The card of someone in the street, with a way to follow them. */
  private personCard(who: Who) {
    const soul = this.crowd?.soul(who);
    if (!soul && who.own) {
      // (Upstairs in Ostia: Saturninus in his room has his story, the others their cards.)
      const life = who.own.life && this.day?.lives.find((s) => s.life!.id === who.own!.life);
      if (life) { if (this.following?.soul !== life) this.followPerson(life); } else this.renderCard(tenantCard(who.own.id, who.act, who.clip === 'walk' || who.clip === 'carry'));
      return;
    }
    if (!soul) { if (who.part) this.renderCard(folkCard(who.part, statusOf(who.part, Math.round(who.look[0] * 997 + who.look[8] * 991)), undefined, '', this.def.bare)); return; }
    // (One of the four: their own story.)
    if (soul.life) { if (this.following?.soul !== soul) this.followPerson(soul); return; }
    const { i, on } = Day.at(soul, this.clock), b = h('button', { type: 'button', class: 'c3d-out c3d-follow' }, icon(Footprints, 16), L('Follow', 'Seguir'));
    b.addEventListener('click', () => this.followPerson(soul));
    this.renderCard(folkCard(soul.role, soul.status, soul, nowLine(soul.stays[i], on >= 0), this.def.bare), 'then', this.following?.soul === soul ? undefined : b);
  }

  /** The card of what is at a plan point: a known place (a house, the baths, a bakery), else the shop or workshop
   * whose front it is, else the house it belongs to. */
  showCard(p: XY, epoch: 'then' | 'now', mat = '') {
    const plan = this.plan;
    if (!plan) return;
    // The whole town (v0.83.0): outside the crossroads' square, its own cards.
    if (this.town && !this.inCrossroads(p)) { this.townCard(p, epoch, mat); return; }
    let place: Place | null = null, area = Infinity;
    for (const pl of plan.places) {
      if (!pl.poly) continue;
      for (const r of pl.poly) if (inRing(p, r)) { const a = ringArea(r); if (a < area) { area = a; place = pl; } }
    }
    let shop: Shop | null = null, sd = 3.4;
    for (const s of plan.shops) { const d = Math.hypot(s.at[0] - p[0], s.at[1] - p[1]); if (d < sd) { sd = d; shop = s; } }
    let name: string, kindName = '', text: string, today: string, own = '', addr = '';
    if (place && (place.kind !== 'house' || !shop)) {
      name = t5(place.name); text = t5(place.text); today = t5(place.today); own = place.own ?? ''; addr = place.addr ?? '';
      const k = plan.kinds[place.kind];
      if (k && t5(k.name) !== name && !name.startsWith(t5(k.name))) kindName = t5(k.name);
    } else if (shop && plan.kinds[shop.kind]) {
      const k = plan.kinds[shop.kind];
      name = t5(k.name); text = t5(k.text); today = t5(k.today);
      if (place) kindName = L('Part of: {0}', 'Parte de: {0}', t5(place.name));
    } else { this.hideCard(); return; }
    const sureNote = place?.id.startsWith('w') && place.poly
      ? L('Its outline is from the excavations, as OpenStreetMap maps them; the rooms, roofs and upper floors are reconstructed.', 'Su contorno viene de las excavaciones, tal como las recoge OpenStreetMap; las habitaciones, los tejados y los pisos altos están reconstruidos.')
      : L('Where exactly its walls and rooms were is reconstructed from other buildings of the time.', 'Dónde estaban exactamente sus paredes y habitaciones está reconstruido a partir de otros edificios de la época.');
    this.renderCard({ name, sub: [[own, addr].filter(Boolean).join(' · '), kindName], text, today, note: sureNote, built: true }, epoch);
  }

  /** Shows one of the four colours of How sure are we? alone, or all of them (-1), and says what it means. */
  private onlySure(i: number) {
    this.sureOnly = i;
    setSure(this.info.sure, i);
    this.sureKeys.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); b.classList.toggle('off', i >= 0 && k !== i); });
    this.sureSays.textContent = i < 0 ? L('Tap a colour to see it alone. Tap a wall to read how we know.', 'Toca un color para verlo solo. Toca un muro para leer cómo lo sabemos.') : sureClasses()[i][1];
  }
  /** How sure we are of the surface tapped just now: one of the four. */
  private tapped: number | null = null;
  /** How high up the tap was. */
  private tappedAt = 0;

  private renderCard(c: { name: string; sub: string[]; text: string; today: string; note: string; /** the second half tells of laws and books, not of what can be seen today */ known?: boolean; /** of a building: what was tapped has a colour of its own */ built?: boolean }, epoch: 'then' | 'now' = 'then', more?: HTMLElement) {
    const sure = c.built && this.tapped !== null ? this.tapped : -1;
    const x = h('button', { type: 'button', class: 'icon-btn c3d-card-x', 'aria-label': L('Close', 'Cerrar') }, icon(X, 18));
    x.addEventListener('click', () => this.hideCard());
    this.cardEl.replaceChildren(
      h('div', { class: 'c3d-card-head' }, h('div', null, h('h3', null, c.name), ...c.sub.filter(Boolean).map((t) => h('div', { class: 'muted small' }, t))), x),
      // "AD 79:" and "Today:" (French puts a space before the colon).
      h('p', { class: epoch === 'then' ? 'c3d-now' : '' }, h('strong', null, `${L('{0}:', '{0}:', first(this.def.then()))} `), c.text),
      h('p', { class: epoch === 'now' ? 'c3d-now' : '' }, h('strong', null, `${L('{0}:', '{0}:', c.known ? L('What we know', 'Lo que sabemos') : L('Today', 'Hoy'))} `), c.today),
      ...(more ? [h('p', { class: 'c3d-now' }, more)] : []));
    // How we know: at the end, or first of all where that is what is being asked.
    const known = [...(sure >= 0 ? [h('p', { class: 'small c3d-sure' }, h('i', { style: { background: SURE_COLOURS[sure] } }), h('strong', null, `${L('{0}:', '{0}:', L('What you tapped', 'Lo que tocaste'))} `), sureClasses()[sure][0])] : []),
      ...(c.note ? [h('p', { class: 'muted small' }, c.note)] : [])];
    if (this.info.sure && c.built) this.cardEl.firstElementChild!.after(...known); else this.cardEl.append(...known);
    this.cardEl.scrollTop = 0;
    this.cardEl.hidden = false;
    this.info.card = c.name;
  }

  /** Inside the crossroads' square, which has its own, more detailed model and cards. */
  inCrossroads(p: XY) {
    const plan = this.plan!, a = (plan.angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return Math.max(Math.abs(p[0] * c + p[1] * s), Math.abs(-p[0] * s + p[1] * c)) <= plan.half;
  }

  /** The card of a point in the whole town: a mapped place (a landmark, a gate, a house), else the town wall, the
   * street, an unnamed house in the dug-out part, or the part still buried. */
  private townCard(p: XY, epoch: 'then' | 'now', mat: string) {
    const town = this.town!;
    if (town.ways) { this.groundCard(p, epoch, mat); return; }
    let place: Place | null = null, area = Infinity;
    for (const pl of town.places) if (!pl.epoch || pl.epoch === epoch) for (const r of pl.poly ?? []) if (inRing(p, r)) { const a = ringArea(r); if (a < area) { area = a; place = pl; } }
    const { ring, walls } = town;
    let wallD = Infinity;
    for (let i = 1; i < ring.length; i++) wallD = Math.min(wallD, segDist(p, ring[i - 1], ring[i]).d);
    const inside = inRing(p, ring);
    let kind = '', name = '', sub = '';
    // The street level (v0.84.0): a painted notice, a street shrine, the stepping stones say what they are.
    const streetD = (q: XY) => { let d = Infinity; for (const st of town.streets) for (const l of st.lines) for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(q, l[i - 1], l[i]).d); return d; };
    // (A shop or a bar known only by where it was doesn't reach into the street.)
    if (walls && place?.kind === 'shops' && STREET_MATS.has(mat)) place = null;
    const own = place?.kind === 'fountain' || place?.kind === 'shrine';
    const matKind = own ? '' : mat === 'notice' ? 'notice' : mat === 'fresco' ? 'shrine' : mat === 'stone' && town.kinds.stones && streetD(p) < 2.2 ? 'stones' : '';
    // Inside a house to walk into (v0.85.0): the room, in AD 79 (not its roof, nor its walls to the street).
    if (!matKind && epoch === 'then' && !OUTSIDE_MATS.has(mat) && !STREET_MATS.has(mat)) {
      const room = this.roomAt(p, this.tappedAt);
      if (room) {
        const k = town.kinds[`room-${room.kind}`];
        const host = room.house.h ? town.places.find((q) => q.id === room.house.h && t5(q.name) !== t5(k?.name)) : undefined;
        this.renderCard({
          name: t5(k?.name), sub: [host || !town.note ? L('Part of: {0}', 'Parte de: {0}', host ? t5(host.name) : t5(town.kinds.lot?.name)) : ''], text: t5(k?.text), today: t5(k?.today), built: !!town.note,
          note: town.note ? t5(k?.note ?? town.note) : room.mapped
            ? L('The garden is from the excavations, as OpenStreetMap maps it; the rooms round it are laid out by rule.', 'El jardín viene de las excavaciones, tal como lo recoge OpenStreetMap; las salas de alrededor están dispuestas según la regla.')
            : L('The rooms are laid out the way Roman houses usually were: the atrium behind the street door, bedrooms round it, the tablinum facing the door, a garden behind. Where they were in this house exactly is reconstructed.', 'Las salas están dispuestas como solían estarlo las casas romanas: el atrio tras la puerta de la calle, los dormitorios alrededor, el tablinum frente a la puerta y un jardín detrás. Dónde estaban exactamente en esta casa está reconstruido.'),
        }, epoch);
        this.info.card = `room-${room.kind}`;
        return;
      }
    }
    // The open fields (Phase 4, step 2): what stood there in AD 79.
    const field = !place && !inside && mat === 'land' ? cardOf(this.crops?.at(p[0], -p[1]) ?? 'none') : '';
    if (field) { const f = town.kinds[`${field}-${this.info.grown}`] ?? town.kinds[field]; this.renderCard({ name: t5(f?.name), sub: [], text: t5(f?.text), today: t5(f?.today), note: t5(town.fieldNote) }, epoch); return; }
    if (matKind) { kind = matKind; place = null; }
    else if (place) kind = place.kind;
    // (In Ostia yards are paved like pavements: only those by a street are its own.)
    else if (walls ? mat === 'paving' || mat === 'basalt' || mat === 'kerb' || (mat === 'sidewalk' && epoch === 'then' && streetD(p) < 6.5) : STREET_MATS.has(mat)) {
      kind = 'street';
      let best = 9;
      for (const st of town.streets) for (const l of st.lines) for (let i = 1; i < l.length; i++) { const d = segDist(p, l[i - 1], l[i]).d; if (d < best) { best = d; name = st.name; } }
      if (walls && epoch === 'then' && (this.tapped === null ? best === 9 : this.tapped === 3)) { kind = 'lane'; name = ''; }
    } else if (walls) {
      // A town known in part (Ostia): its wall, open ground, what we made up where nothing is mapped, else a building of the dug-out part.
      const dug = town.dug.some((r) => inRing(p, r)), madeUp = epoch === 'then' && (this.tapped === null ? !dug : this.tapped === 3);
      if (mat === 'ashlar' && walls.some((l) => l.some((b, i) => i > 0 && segDist(p, l[i - 1], b).d < 3))) kind = 'wall'; else if (inside && mat) kind = mat === 'meadow' || (epoch === 'now' && mat === 'garden') ? 'buried' : madeUp ? (mat === 'slabs' ? 'quay' : 'imagined') : 'lot'; else { this.hideCard(); return; }
    } else if (inside && wallD > 6.5) kind = town.dug.some((r) => inRing(p, r)) ? 'lot' : 'buried';
    else if (wallD < 7.5) kind = 'wall';
    else { this.hideCard(); return; }
    const k = town.kinds[kind] ?? (place ? undefined : town.kinds.lot);
    if (place) {
      name = t5(place.name);
      if (k && t5(k.name) !== name && !name.startsWith(t5(k.name))) sub = t5(k.name);
    } else if (name) sub = t5(k?.name);
    else name = t5(k?.name);
    const text = t5(place?.text) || t5(k?.text) || t5(town.kinds.lot?.text), today = t5(place?.today) || t5(k?.today) || t5(town.kinds.lot?.today);
    // How the building is drawn: from OpenStreetMap's outline, or by rule.
    const note = place?.note ? t5(place.note) : town.note ? t5(k?.note) || (NO_NOTE.has(kind) ? '' : t5(town.note))
      : kind === 'fountain' ? (place?.id.startsWith('fi') ? L('Imagined: in the part still buried, a fountain stands at the crossings, spaced as they are in the excavated part.', 'Imaginada: en la parte todavía enterrada hay una fuente en los cruces, separadas como en la parte excavada.') : L('Where it stands is from OpenStreetMap; its form follows the town’s other fountains.', 'Dónde está viene de OpenStreetMap; su forma sigue la de las demás fuentes de la ciudad.'))
      : kind === 'shrine' || kind === 'notice' || kind === 'stones' ? ''
      : kind === 'wall' || kind === 'gate' || kind === 'tower' ? L('The wall’s line is from OpenStreetMap; its height, towers and battlements follow what survives of it.', 'El trazado de la muralla viene de OpenStreetMap; su altura, sus torres y sus almenas siguen lo que se conserva de ella.')
      : kind === 'street' || kind === 'buried' ? ''
      : place?.id.startsWith('o') && evidence(kind) ? evidence(kind)
      : place?.id.startsWith('o') && LANDMARK_KINDS.has(kind) ? L('Its outline is from the excavations, as OpenStreetMap maps them; its walls, roofs and columns are drawn in simple forms.', 'Su contorno viene de las excavaciones, tal como las recoge OpenStreetMap; sus muros, tejados y columnas están dibujados en formas simples.')
      : place?.id.startsWith('o') ? L('Its outline is from the excavations, as OpenStreetMap maps them; the rooms, roofs and upper floors are reconstructed.', 'Su contorno viene de las excavaciones, tal como las recoge OpenStreetMap; las habitaciones, los tejados y los pisos altos están reconstruidos.')
      : L('Where exactly its walls and rooms were is reconstructed from other buildings of the time.', 'Dónde estaban exactamente sus paredes y habitaciones está reconstruido a partir de otros edificios de la época.');
    // (Bare ground has nothing to be sure of.)
    this.renderCard({ name, sub: [place?.addr ?? '', sub], text, today, note, built: !(town.note && kind === 'buried') }, epoch);
  }

  /** The card of a point of a ground plan (Tenochtitlan): a known place, a causeway with a name, else what the ground there is: a garden
   * plot, a yard, a street, a canal, the lake, the valley; today, the city over it all. */
  private groundCard(p: XY, epoch: 'then' | 'now', mat: string) {
    const town = this.town!, road = mat === 'sidewalk' || mat === 'stone' || mat === 'wood', inside = inRing(p, [...town.ring]);
    let place: Place | null = null, area = Infinity;
    for (const pl of town.places) if (!pl.epoch || pl.epoch === epoch) for (const r of pl.poly ?? []) if (inRing(p, r)) { const a = ringArea(r); if (a < area) { area = a; place = pl; } }
    let way: NonNullable<Town['ways']>[number] | null = null, best = Infinity;
    if (!place && epoch === 'then' && road) for (const w of town.ways!) for (let i = 1; i < w.line.length; i++) { const d = segDist(p, w.line[i - 1], w.line[i]).d; if (d < w.half + 3 && d < best) { best = d; way = w; } }
    const piece = mat.startsWith('piece-') && town.kinds[mat] ? mat : '', kind = piece || (place?.kind ?? (epoch === 'now' ? 'city' : road ? (inside ? 'street' : 'causeway') : mat === 'milpa' || mat === 'patio' ? (!inside ? 'isle' : mat === 'milpa' ? 'chinampa' : 'plot') : mat === 'water' ? (inside ? 'canal' : 'lake') : mat === 'land' ? 'land' : ''));
    const k = town.kinds[kind], own = piece ? null : place ?? way;
    if (!k) { this.hideCard(); return; }
    const name = t5(own?.name ?? k.name);
    this.renderCard({ name, sub: [own && t5(k.name) !== name ? t5(k.name) : ''], text: t5(own?.text ?? k.text), today: t5(own?.today ?? k.today), note: t5(own?.note ?? k.note ?? town.note), built: mat !== 'land' && mat !== 'water' }, epoch);
  }

  /** The room of a house to walk into at a plan point (the smallest that holds it), if any; over the ground floor of the houses with
   * floors to climb to, the one at that height. */
  roomAt(p: XY, y = 0): { kind: string; house: NonNullable<Town['houses']>[number]; mapped: boolean } | null {
    const town = this.town;
    if (!town?.houses || !town.rooms) return null;
    let best: { kind: string; house: NonNullable<Town['houses']>[number]; mapped: boolean } | null = null, area = Infinity;
    const above = !!town.floors?.some((f) => y > f.floors[1].h - 0.2 && inRing(p, f.ring));
    for (const hs of above ? town.upper ?? [] : town.houses) {
      const dx = p[0] - hs.o[0], dy = p[1] - hs.o[1];
      if (Math.abs(dx) > 140 || Math.abs(dy) > 140) continue;
      const d = dx * hs.f[0] + dy * hs.f[1], q = dx * hs.l[0] + dy * hs.l[1];
      for (const r of hs.r) {
        if (d < r[1] || d > r[2] || q < r[3] || q > r[4] || (above && (y < r[5] - 0.1 || y > r[6] + 0.1))) continue;
        // The smallest room that holds the point; the gardens (drawn by their outline's box) give way to rooms.
        const kind = town.rooms[r[0]], a = (r[2] - r[1]) * (r[4] - r[3]) * (kind === 'peristyle' || kind === 'garden' ? 4 : 1);
        if (a < area) { area = a; best = { kind, house: hs, mapped: !above && r[5] === 1 }; }
      }
    }
    return best;
  }

  /** Fly the camera to a place, keeping the direction it looks from. */
  flyTo(at: XY, dist: number) {
    this.halt();
    const c = this.controls;
    if (!c) return;
    const t1 = new THREE.Vector3(at[0], this.lie(at[0], -at[1]), -at[1]);
    const dir = this.camera.position.clone().sub(c.target).setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 1);
    dir.normalize();
    const p1 = t1.clone().addScaledVector(dir, dist * 0.8).setY(t1.y + dist * 0.55);
    const far = this.camera.position.distanceTo(p1);
    this.flight = { p0: this.camera.position.clone(), t0: c.target.clone(), p1, t1, at: performance.now(), dur: Math.min(3, 1 + far / 900) };
    this.hideCard();
  }

  hideCard() { this.cardEl.hidden = true; this.info.card = null; }

  /** Where the eye is on the ground: where we walk, or where the camera looks (v0.84.0, for the people), and how far
   * the camera is from it. */
  focus(): { x: number; z: number; dist: number } {
    if (this.info.view === 'walk') return { x: this.walk.pos.x, z: this.walk.pos.z, dist: 0 };
    const t = this.controls?.target ?? new THREE.Vector3();
    return { x: t.x, z: t.z, dist: this.camera.position.distanceTo(t) };
  }

  /** The ground's height under a point (in the layers of `epoch`), or null off the model. `from`: how high to look
   * down from (v0.85.0: a walker looks from just above the head, so a gallery's floor overhead is not the ground). */
  private groundHit(x: number, z: number, epoch: 'then' | 'now', from: number) {
    this.ray.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
    this.ray.layers.set(epoch === 'then' ? THEN : NOW);
    this.ray.far = 30;
    return this.ray.intersectObjects(this.ground, false)[0];
  }
  groundAt(x: number, z: number, epoch: 'then' | 'now', from = 12): number | null {
    const g = this.groundHit(x, z, epoch, from), land = this.land?.[epoch];
    // Outside the walls the open land, where nothing is laid on it: not where it lies under water.
    if (land && this.town && !land.town(x, z)) {
      const y = land.at(x, z);
      if (y <= from && (!g || y > g.point.y)) return y > land.sea - 0.45 ? y : null;
    }
    return g ? g.point.y : null;
  }

  /** At the end of a way, or at its goal: on, if there is more to it. */
  private arrived() { const { after } = this.walk; this.walk.after = null; after?.(); }

  /** Whether the ground there is a storey further down: on the stairs and upstairs two floors may meet with a crack between them,
   * and whoever set foot right there fell through it. */
  private drops(x: number, z: number, g: number | null) {
    const y = this.walk.pos.y;
    return y > 0.7 && (g === null || g < y - 0.6) && this.time === 'then' && this.storeys.some((s) => inRing([x, -z], s.ring));
  }

  private stepWalk(dt: number) {
    const w = this.walk, epoch = this.time;
    if (this.following) { w.yaw = this.following.step(dt, this.camera); return; }
    const fwd = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const move = new THREE.Vector3();
    const k = w.keys;
    if (k.has('w') || k.has('arrowup')) move.add(fwd);
    if (k.has('s') || k.has('arrowdown')) move.sub(fwd);
    if (k.has('a')) move.sub(right);
    if (k.has('d')) move.add(right);
    if (k.has('arrowleft')) w.yaw += dt * 1.6;
    if (k.has('arrowright')) w.yaw -= dt * 1.6;
    const speed = 3.2;
    if (move.lengthSq() > 0) { w.goal = null; w.after = null; w.way = []; w.look = null; move.normalize().multiplyScalar(speed * dt); }
    else if (w.way.length) {
      // On the way found on the map, which keeps clear of the walls: from corner to corner.
      let left = w.speed * dt;
      while (left > 0 && w.way.length) {
        const [gx, gz] = w.way[0], d = Math.hypot(gx - w.pos.x, gz - w.pos.z);
        if (d <= left) { w.pos.x = gx; w.pos.z = gz; w.way.shift(); left -= d; if (!w.way.length) this.arrived(); }
        else { w.pos.x += ((gx - w.pos.x) * left) / d; w.pos.z += ((gz - w.pos.z) * left) / d; left = 0; }
      }
      if (w.turn && w.way.length) {
        // The eye goes to a place a little way on, round the next corner if that is near.
        let [ax, az] = [w.pos.x, w.pos.z], on = 1.6;
        for (const [bx, bz] of w.way) { const d = Math.hypot(bx - ax, bz - az), k = d ? Math.min(1, on / d) : 1; ax += (bx - ax) * k; az += (bz - az) * k; on -= d; if (on <= 0) break; }
        const want = Math.atan2(w.pos.x - ax, w.pos.z - az), dy = want - w.yaw;
        if (Math.hypot(ax - w.pos.x, az - w.pos.z) > 0.3) w.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * Math.min(1, dt * 4);
      }
    } else if (w.look !== null) {
      const dy = Math.atan2(Math.sin(w.look - w.yaw), Math.cos(w.look - w.yaw));
      w.yaw += dy * Math.min(1, dt * 4);
      w.pitch += (w.tilt - w.pitch) * Math.min(1, dt * 4);
      if (!w.turn || (Math.abs(dy) < 0.01 && Math.abs(w.tilt - w.pitch) < 0.01)) w.look = null;
    }
    else if (w.goal) {
      const d = new THREE.Vector3(w.goal.x - w.pos.x, 0, w.goal.z - w.pos.z);
      const L_ = d.length();
      if (L_ < 0.15) { w.goal = null; this.arrived(); }
      else {
        move.copy(d).multiplyScalar(Math.min(1, (speed * dt) / L_));
        // Turn gently towards where we are going.
        const want = Math.atan2(-d.x, -d.z);
        let dy = want - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        w.yaw += dy * Math.min(1, dt * 3);
      }
    }
    if (move.lengthSq() > 0) {
      // Walls stop us: a ray at knee height in the direction of the step.
      const L_ = move.length();
      this.ray.set(new THREE.Vector3(w.pos.x, w.pos.y + 0.6, w.pos.z), move.clone().normalize());
      this.ray.layers.set(epoch === 'then' ? THEN : NOW);
      this.ray.far = L_ + 0.35;
      // (Where marble stands upright too, as in Ostia's rooms, what can be walked on stops us by its steep faces.)
      const solid = !!this.def.bare, ground = (m: THREE.Object3D) => GROUND_MATS.has(m.userData.mat as string);
      const block = this.ray.intersectObjects(this.meshes.filter((m) => (solid || !ground(m)) && (m.visible || !m.userData.square)), false).find((h) => !ground(h.object) || Math.abs(h.face?.normal.y ?? 1) < 0.3);
      if (block) { w.goal = null; w.after = null; }
      else {
        const nx = w.pos.x + move.x, nz = w.pos.z + move.z;
        let g = this.groundAt(nx, nz, epoch, w.pos.y + 1.5);
        const land = this.land?.[epoch];
        // Over a crack in a floor upstairs, but not down a stairwell.
        if (this.drops(nx, nz, g)) g = this.drops(nx, nz, this.groundAt(nx + (move.x / L_) * 0.06, nz + (move.z / L_) * 0.06, epoch, w.pos.y + 1.5)) ? null : w.pos.y;
        // Not up or down a cliff.
        const steep = !!land && this.outside(nx, nz) && Math.abs(land.at(nx, nz) - land.at(w.pos.x, w.pos.z)) > L_ && g === land.at(nx, nz);
        if (g !== null && g - w.pos.y < 0.45 && !steep) w.pos.set(nx, g, nz);
        else { w.goal = null; w.after = null; }
      }
    } else {
      const g = this.groundAt(w.pos.x, w.pos.z, epoch, w.pos.y + 1.5);
      if (g !== null && !this.drops(w.pos.x, w.pos.z, g)) w.pos.y = g;
    }
    this.camera.position.set(w.pos.x, w.pos.y + EYE, w.pos.z);
    this.camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
  }

  private placeLabels() {
    const W = this.el.clientWidth, H = this.el.clientHeight;
    const v = new THREE.Vector3(), both = this.info.epoch === 'compare';
    let n = 0;
    for (const l of this.labels) {
      v.copy(l.at);
      const d = v.distanceTo(this.camera.position);
      const shown = (!l.epoch || both || l.epoch === this.info.epoch) && d < (this.info.view === 'walk' ? Math.min(l.far, 90) : l.far);
      v.project(this.camera);
      // (In Compare a name of one time stays on that time's half.)
      const vis = shown && (!both || !l.epoch || (l.epoch === 'then') === ((v.x + 1) / 2 < this.info.split)) && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      l.el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      n++;
      l.el.style.transform = `translate(${((v.x + 1) / 2) * W}px, ${((1 - v.y) / 2) * H}px)`;
    }
    this.info.labels = n;
  }

  /** The stars, the Moon and the lamps (night.ts). */
  night: Night | null = null;
  /** What stops the light of the lanterns and of the lamps upstairs. */
  lampShade: LampShade | null = null;
  /** AD 79's shops, boarded up while they are closed (shops.ts). */
  shutters: Shutters | null = null;
  /** AD 79's people and their day (day.ts). */
  day: Day | null = null;
  /** The carts, the pack animals, the mills' donkeys and the dogs, once they are here (animals.ts). */
  animals: Animals | null = null;
  /** Seconds gone by since the clock last showed a new minute: the day goes on by itself, as slowly as a real one. */
  private passed = 0;
  /** How often the hour has been set by hand: whoever follows the clock then has to jump. */
  hourSet = 0;
  /** The hour of the day, to the second. */
  get hourNow() { return this.info.hour + this.passed / 3600; }
  /** The same as AD 79's people have it, whose day goes by the daylight: as it would be on the usual day (seasons.ts). */
  get clock() { return townHour(this.hourNow, this.sun, this.usual); }
  private tick(dt: number) {
    if (this.posed || this.info.hour >= LAST_HOUR) return;
    this.passed += dt;
    if (this.passed < 60) return;
    this.passed -= 60;
    this.info.hour = Math.min(LAST_HOUR, this.info.hour + 1 / 60);
    if (this.toFields) this.toFields--;
    this.timeEl.value = String(this.info.hour);
    this.showClock();
  }

  /** Has the camera see one of the two times, and its people. */
  private seeing(time: number, cam = this.camera) { cam.layers.set(time); cam.layers.enable(time + PEOPLE); }

  private loop = () => {
    if (this.closed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden || !this.renderer) return;
    const now = performance.now();
    if (this.fpsEl) this.timeFrame(now);
    if (this.tierWatch && this.info.state === 'ready') {
      const t = this.tierWatch.frame(now, now - this.last);
      if (t) this.setTier(t);
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.glide) this.stepGlide(now);
    else if (this.info.view === 'walk') {
      this.stepWalk(dt);
      if (this.strolling && !this.walk.way.length && this.walk.look === null) this.strolling = this.info.moving = false;
      if (!this.following) this.offerOut(now);
      warmRays(this.meshes, this.walk.pos.x, this.walk.pos.z, 60, 2);
    } else if (this.flight && this.controls) {
      const f = this.flight, t = Math.min(1, (now - f.at) / (f.dur * 1000)), e = t * t * (3 - 2 * t);
      this.camera.position.lerpVectors(f.p0, f.p1, e);
      // Up and over on the way: the path rises with the distance flown.
      this.camera.position.y += Math.sin(Math.PI * e) * Math.min(400, f.p0.distanceTo(f.p1) * 0.3);
      this.controls.target.lerpVectors(f.t0, f.t1, e);
      this.camera.lookAt(this.controls.target);
      if (t >= 1) { this.flight = null; this.controls.update(); }
    } else if (!this.posed && this.controls) {
      this.controls.update();
      // Not under a hill, or a cliff behind the camera.
      const { position: p } = this.camera, land = this.land?.[this.time];
      if (land && p.y < 40) p.y = Math.max(p.y, Math.max(land.sea, land.at(p.x, p.z)) + 1.5);
    }
    // The near plane moves out with the camera, so the far-off town's floors and roofs don't flicker into each other.
    const near = this.glide ? Math.max(0.3, Math.min(12, this.camera.position.y / 40)) : this.info.view === 'walk' ? 0.3 : Math.max(0.3, Math.min(12, this.camera.position.distanceTo(this.controls!.target) / 150));
    if (Math.abs(near - this.camera.near) > this.camera.near * 0.1) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    this.placeShadow();
    // (The line below the clock, as one goes out at a gate or over the wall, or comes in.)
    if (this.info.frames % 40 === 0) {
      const f = this.focus(), out = f.dist < 700 && this.outside(f.x, f.z);
      if (!this.def.bare && out !== this.inFields) { this.inFields = out; this.toFields = 0; this.showClock(); }
    }
    this.tick(dt);
    if (this.shutters && this.info.epoch !== 'now') { const f = this.focus(); if (this.shutters.update(this.clock, f.x, f.z)) this.placeShadow(true); }
    for (const f of this.tickers) f(dt, now / 1000);
    this.sound.frame(dt);
    this.sky?.mesh.position.copy(this.camera.position);
    this.clouds?.update(dt, this.tier === 'full');
    this.waves?.(now / 1000);
    this.thin();
    this.night?.frame(now / 1000, this.renderer.toneMappingExposure);
    this.homes?.update(this.camera.position, this.sunDir, this.tier === 'light');
    if (this.plants?.update(now / 1000, this.camera.position, this.sunDir, this.info.epoch, this.tier === 'light')) { this.crops?.pick(this.info.epoch, this.camera.position, this.plants.u.mid.value); this.beds?.pick(this.camera.position, this.plants.u.mid.value); }
    this.adapt(dt);
    if (this.info.epoch !== 'now') this.lampShade?.update(this.camera.position, this.tier === 'light');
    // The full tier works the Sun's light in the streets' air out with its shadows (beams.ts); Compare is drawn plain.
    if (this.light) {
      const finished = this.shade && this.info.epoch !== 'compare';
      this.light.airGlow.value = finished ? 0 : AIR_GLOW * this.light.nearAir.value ** 2; // (squared: the eye makes up for one)
      this.light.aureole.value = finished ? 0 : 1;
    }
    const r = this.renderer;
    if (this.ahead) {
      const { taken, shadows } = this.ahead.step(this.shade, this.sunLight);
      if (shadows) this.shadowsOf = 0;
      if (this.ahead.done) { this.ahead = null; this.info.ready = true; }
      this.tierWatch?.quiet(now, 1500);
      if (taken) { this.info.frames++; return; }
    }
    const W = this.el.clientWidth, H = this.el.clientHeight;
    const shadowsFor = (time: number) => {
      if (time === this.shadowsOf) return;
      this.shadowsOf = time;
      if (this.shade) this.shade.again();
      else this.sunLight.shadow.needsUpdate = true;
    };
    if (this.info.epoch === 'compare') {
      const sx = Math.round(W * this.info.split);
      // Cleared once for both halves: on WebGPU the renderer clears the whole picture, not the scissor's part.
      r.autoClear = false;
      r.clear();
      r.setScissorTest(true);
      r.setViewport(0, 0, W, H);
      // First the half whose time's shadows the maps hold, then the other's, with them drawn again: once a frame.
      const first = this.shadowsOf || THEN, second = first === THEN ? NOW : THEN;
      for (const [cam, time] of [[this.camera, first], [this.camera2.copy(this.camera, false), second]] as const) {
        this.seeing(time, cam);
        shadowsFor(time);
        this.shade?.see(cam.layers.mask);
        if (time === THEN) r.setScissor(0, 0, sx, H);
        else r.setScissor(sx, 0, W - sx, H);
        r.render(this.scene, cam);
      }
      r.setScissorTest(false);
      r.autoClear = true;
    } else {
      const time = this.info.epoch === 'then' ? THEN : NOW;
      this.seeing(time);
      shadowsFor(time);
      if (this.shade) this.shade.render(this.meshes);
      else r.render(this.scene, this.camera);
    }
    this.placeLabels();
    this.info.frames++;
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 1) { this.info.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = 0; this.fpsT = 0; }
  };

  /** The readout, about once a second, from the real times between frames (info.fps caps each at 100 ms): the frames
   * a second, the middle and the slowest 5% of those times (33 ms or less holds 30 fps), what draws them and the tier. */
  private timeFrame(now: number) {
    if (!this.fpsAt) { this.fpsAt = now; return; }
    this.frameMs.push(now - this.last);
    if (now - this.fpsAt < 1000 || !this.fpsEl) return;
    const t = this.frameMs.sort((a, b) => a - b), fps = (1000 * t.length) / (now - this.fpsAt);
    const at = (q: number) => t[Math.min(t.length - 1, Math.floor(q * t.length))].toFixed(1);
    this.fpsEl.textContent = `${fps.toFixed(fps < 10 ? 1 : 0)} fps · p50 ${at(0.5)} ms · p95 ${at(0.95)} ms · ${this.info.renderer} · ${this.tier}`;
    this.frameMs = []; this.fpsAt = now;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    for (const f of this.cleanup) f();
    this.touring?.close();
    this.sound.close();
    this.controls?.dispose();
    const mats = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
    });
    for (const m of mats) m.dispose();
    this.sunLight.shadow.map?.dispose();
    this.light?.dispose();
    this.townLight?.dispose();
    this.lampShade?.dispose();
    this.clouds?.dispose();
    this.shutters?.dispose();
    this.night?.dispose();
    this.shade?.dispose();
    this.scans.dispose();
    this.renderer?.dispose();
    this.el.remove();
    document.documentElement.classList.remove('t3d-open', 'c3d-open');
    this.onClosed();
  }
}
