// The telescope companion's catalogue (v0.60.0): the deep-sky objects of deepsky.json (with objects.json's cards where
// there is one), the double stars and the meteor showers, the stars from magnitude 6.5 to 8 for charts; their names
// and catalogue numbers for people, and what each looks like in the eyepiece, in words.
import { loadJSON } from '../data/store';
import { L, tx, fmtNumber } from '../app/i18n';
import { vec, type V3 } from './astro';
import { loadSky, tr, OBJECT_TYPES, type SkyData, type SkyObject, type Text } from './data';
import type { Reach } from './scope-astro';

export interface Double {
  id: string; name: Text; desig: string; con: string; hip?: number; ra: number; dec: number; wds?: string; pair?: string;
  mags: number[]; sep: number; pa?: number; epoch?: number; colours?: Text; minAperture: number; text: Text;
}
export interface Deep {
  id: string;
  /** galaxy, nebula, planetary, snr, open, globular, dark, other, star; double (a double star). */
  t: string; k?: string;
  ra: number; dec: number; mag?: number;
  /** Size: major and minor axes (arcminutes) and the major axis's angle (degrees from north through east). */
  sz?: number[]; sb?: number; con: string;
  m?: number; c?: number; d?: string; h?: string; ref?: string; n?: Text;
  v: V3;
  /** objects.json's card (its text, distance, name). */
  card?: SkyObject;
  dbl?: Double;
}
export interface ShowerInfo {
  id: string; name: Text; active: { m: number; d: number }[]; peakSL: number; peak: { m: number; d: number };
  ra: number; dec: number; drift?: number[]; zhr: number | string; speed?: number; parent?: Text; best?: Text; text: Text;
}
export interface ScopeData { sky: SkyData; deep: Deep[]; byId: Map<string, Deep>; showers: ShowerInfo[] }

let loading: Promise<ScopeData> | null = null;
/** Everything but the faint stars (a few hundred KB, loaded when Tonight's sky's deep-sky list opens). */
export function loadScope(): Promise<ScopeData> {
  if (loading) return loading;
  loading = (async () => {
    const [sky, ds, db, sh] = await Promise.all([
      loadSky(),
      loadJSON<{ objects: Omit<Deep, 'v'>[] }>('sky/deepsky.json'),
      loadJSON<{ doubles: Double[] }>('sky/doubles.json').catch(() => ({ doubles: [] as Double[] })),
      loadJSON<{ showers: ShowerInfo[] }>('sky/showers.json').catch(() => ({ showers: [] as ShowerInfo[] })),
    ]);
    const cards = new Map(sky.objects.map((o) => [o.id, o]));
    const deep: Deep[] = ds.objects.map((o) => ({ ...o, v: vec(o.ra, o.dec), card: o.ref ? cards.get(o.ref) : undefined }));
    // The famous objects without an NGC entry (the Magellanic Clouds, the Coalsack's neighbours…) from their cards.
    const have = new Set(deep.map((o) => o.ref ?? o.id));
    for (const c of sky.objects) {
      if (have.has(c.id) || !c.v || c.mag == null || ['other', 'star'].includes(c.type)) continue;
      deep.push({ id: c.id, t: c.type, ra: c.ra, dec: c.dec, mag: c.mag, con: c.con ?? '', v: c.v, card: c, ref: c.id });
    }
    for (const d of db.doubles) deep.push({ id: d.id, t: 'double', ra: d.ra, dec: d.dec, mag: d.mags[0], con: d.con, v: vec(d.ra, d.dec), dbl: d, n: d.name, d: d.desig });
    return { sky, deep, byId: new Map(deep.map((o) => [o.id, o])), showers: sh.showers };
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export interface Faint { v: V3; mag: number; bv: number }
let faintLoading: Promise<Faint[]> | null = null;
/** The stars from magnitude 6.5 to 8 (36,000), for finder charts and the sky view zoomed in. */
export function loadFaint(): Promise<Faint[]> {
  if (faintLoading) return faintLoading;
  faintLoading = loadJSON<{ stars: number[] }>('sky/stars8.json').then((j) => {
    const out: Faint[] = [];
    const s = j.stars;
    for (let k = 0; k + 3 < s.length; k += 4) out.push({ v: vec(s[k] / 1000, s[k + 1] / 1000), mag: s[k + 2] / 100, bv: s[k + 3] / 100 });
    return out;
  });
  faintLoading.catch(() => { faintLoading = null; });
  return faintLoading;
}

// ---- names ----------------------------------------------------------------------------------------------------------

/** The name people use: the card's, the common name, or the catalogue number. */
export function nameOf(o: Deep): string {
  if (o.card) return tr(o.card.name);
  if (o.dbl) return tr(o.dbl.name);
  if (o.n) return tx(o.n);
  return catalogueOf(o) || o.id;
}
/** Its numbers in the catalogues: "M57 · NGC 6720", "Caldwell 14 · NGC 869", "β Cyg". */
export function catalogueOf(o: Deep): string {
  if (o.dbl) return o.dbl.desig;
  const parts: string[] = [];
  if (o.m) parts.push(`M${o.m}`);
  if (o.c) parts.push(`Caldwell ${o.c}`);
  const desig = o.d && !/^C \d+$/.test(o.d) ? o.d : !o.m && !o.c ? o.id : '';
  if (desig && !parts.includes(desig)) parts.push(desig);
  return parts.join(' · ');
}

/** The kind of object, in words. */
export function kindOf(o: Deep): string {
  if (o.t === 'double') return L('Double star', 'Estrella doble');
  if (o.t === 'galaxy') {
    if (o.k === 'pair') return L('Pair of galaxies', 'Par de galaxias');
    if (o.k === 'trio' || o.k === 'group') return L('Group of galaxies', 'Grupo de galaxias');
    const hb = o.h ?? '';
    if (/^E/.test(hb)) return L('Elliptical galaxy', 'Galaxia elíptica');
    if (/^S0/.test(hb)) return L('Lenticular galaxy', 'Galaxia lenticular');
    if (/^SB/.test(hb)) return L('Barred spiral galaxy', 'Galaxia espiral barrada');
    if (/^S/.test(hb)) return L('Spiral galaxy', 'Galaxia espiral');
    if (/^I/.test(hb)) return L('Irregular galaxy', 'Galaxia irregular');
  }
  if (o.t === 'nebula' && o.k === 'reflection') return L('Reflection nebula', 'Nebulosa de reflexión');
  if (o.t === 'nebula' && o.k === 'cluster') return L('Star cluster in a nebula', 'Cúmulo estelar en una nebulosa');
  if (o.t === 'nebula' && o.k === 'emission') return L('Glowing gas cloud', 'Nube de gas brillante');
  if (o.t === 'other' && o.k === 'asterism') return L('Star cloud', 'Nube de estrellas');
  return tr((OBJECT_TYPES[o.t] ?? OBJECT_TYPES.other).name);
}
export const iconOf = (o: Deep) => (o.t === 'double' ? '👀' : (OBJECT_TYPES[o.t] ?? OBJECT_TYPES.other).icon);

/** Its size, readably: "13′ × 7′", "1.3′", "34″ apart". */
export function sizeOf(o: Deep): string {
  if (o.dbl) return L('{0}″ apart', '{0}″ de separación', fmtNumber(o.dbl.sep, o.dbl.sep < 10 ? 1 : 0));
  if (!o.sz?.length) return '';
  const f = (x: number) => (x >= 60 ? `${fmtNumber(x / 60, 1)}°` : `${fmtNumber(x, x < 10 ? 1 : 0)}′`);
  return o.sz[1] && Math.abs(o.sz[1] - o.sz[0]) > 0.05 * o.sz[0] ? `${f(o.sz[0])} × ${f(o.sz[1])}` : f(o.sz[0]);
}

// ---- what it looks like ---------------------------------------------------------------------------------------------

/** What to expect in the eyepiece, from its kind, size and how easy it is in the reader's instrument. */
export function expect(o: Deep, r: Reach, aperture: number): string {
  const big = (o.sz?.[0] ?? 0) > 20, small = (o.sz?.[0] ?? 0) < 2;
  const thin = o.sz && o.sz[1] && o.sz[1] / o.sz[0] < 0.3;
  const out: string[] = [];
  switch (o.t) {
    case 'double':
      out.push(o.dbl ? tx(o.dbl.text) : '');
      if (o.dbl?.colours) out.push(L('Colours: {0}.', 'Colores: {0}.', tx(o.dbl.colours)));
      break;
    case 'galaxy':
      if (r === 'beyond') out.push(L('Too faint for this instrument under this sky: try it from a darker place or with a bigger telescope.', 'Demasiado tenue para este instrumento con este cielo: inténtalo desde un lugar más oscuro o con un telescopio más grande.'));
      else if (thin) out.push(L('A thin streak of light, seen edge-on: look for a dark lane along it in a big telescope.', 'Un trazo fino de luz, visto de canto: busca una franja oscura a lo largo en un telescopio grande.'));
      else if (r === 'hard') out.push(L('A faint smudge: look a little to one side of it (averted vision) and give your eyes time.', 'Una mancha tenue: mira un poco hacia un lado (visión periférica) y dale tiempo a tus ojos.'));
      else out.push(L('An oval glow, brighter in the middle.', 'Un brillo ovalado, más intenso en el centro.'));
      if (r === 'easy' && aperture >= 200 && /^S[^0]/.test(o.h ?? '')) out.push(L('On a dark night, hints of its spiral arms.', 'En una noche oscura, indicios de sus brazos espirales.'));
      out.push(L('A galaxy needs a dark sky more than anything: no Moon, away from lights.', 'Una galaxia necesita sobre todo un cielo oscuro: sin Luna y lejos de las luces.'));
      break;
    case 'nebula':
      if (o.k === 'reflection') out.push(L('A soft haze around its stars, blue on photographs, grey to the eye.', 'Una bruma suave alrededor de sus estrellas, azul en las fotografías y gris a la vista.'));
      else out.push(r === 'hard' || r === 'beyond'
        ? L('A faint glow that a UHC or OIII filter helps a lot to see.', 'Un brillo tenue que un filtro UHC u OIII ayuda mucho a ver.')
        : L('A grey-green glow with shape: lanes, brighter knots and dark gaps. A UHC filter shows more.', 'Un brillo gris verdoso con forma: franjas, nudos más brillantes y huecos oscuros. Un filtro UHC muestra más.'));
      if (big) out.push(L('It is large: use your lowest magnification, or binoculars.', 'Es grande: usa tu menor aumento, o binoculares.'));
      break;
    case 'planetary':
      out.push(small
        ? L('A tiny disc, like a star a little out of focus: it holds magnification well, so go to ×150 or more. Hold an OIII filter between eye and eyepiece and it stands out while the stars fade.', 'Un disco diminuto, como una estrella un poco desenfocada: soporta bien el aumento, así que sube a ×150 o más. Pon un filtro OIII entre el ojo y el ocular y destacará mientras las estrellas se apagan.')
        : L('A round or oval glow, often blue-green: an OIII filter makes it much clearer.', 'Un brillo redondo u ovalado, a menudo verde azulado: un filtro OIII lo hace mucho más claro.'));
      break;
    case 'snr':
      out.push(L('The shreds of an exploded star: faint and wispy, much better with an OIII filter.', 'Los jirones de una estrella que explotó: tenues y filamentosos, mucho mejor con un filtro OIII.'));
      break;
    case 'globular':
      out.push(r === 'easy' && aperture >= 150
        ? L('A ball of light that breaks into countless stars at its edges from ×100.', 'Una bola de luz que se deshace en incontables estrellas en sus bordes desde ×100.')
        : L('A round glow brighter toward the middle, like a fuzzy star; more aperture resolves its stars.', 'Un brillo redondo más intenso hacia el centro, como una estrella borrosa; con más apertura se separan sus estrellas.'));
      break;
    case 'open':
      out.push(big
        ? L('A wide spray of stars: best in binoculars or at your lowest magnification.', 'Un amplio grupo de estrellas: mejor con binoculares o con tu menor aumento.')
        : L('A group of stars of different brightness, some in chains and pairs; low to medium magnification.', 'Un grupo de estrellas de distinto brillo, algunas en cadenas y parejas; aumento bajo a medio.'));
      break;
    case 'dark':
      out.push(L('A patch with no stars against the Milky Way: you see it by what is missing. A dark sky and a wide field.', 'Una zona sin estrellas contra la Vía Láctea: se ve por lo que falta. Cielo oscuro y campo amplio.'));
      break;
    default:
      out.push(L('A rich field of stars: low magnification.', 'Un campo rico en estrellas: aumento bajo.'));
  }
  return out.filter(Boolean).join(' ');
}

/** Can a double star be split in an instrument (aperture in mm)? */
export function doubleReach(d: Double, aperture: number): Reach {
  const need = Math.max(d.minAperture, 0);
  if (aperture >= need * 1.6 || (need === 0)) return 'easy';
  if (aperture >= need) return 'fair';
  if (aperture >= need * 0.75) return 'hard';
  return 'beyond';
}
