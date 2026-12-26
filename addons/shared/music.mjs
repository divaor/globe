// Background music for the packs that are not about music (literature, cinema): recordings of a time and place, from
// Mundora's own world-music recordings (by region) and the classical-music pack's checked recordings (by country and
// nearest years), each with its performer and licence.
import fs from 'node:fs';
import path from 'node:path';
import { loadData as loadClassical } from '../classical-music/lib/data.mjs';
import { buildCore as coreClassical } from '../classical-music/lib/core.mjs';
import { yearOf, plain, slug, uniq } from './util.mjs';

/** Mundora's own recordings of the world's music (public/data/music and books items), by the region they suit. */
const WORLD = {
  'seikilos-epitaph': 'greece-ancient', 'hurrian-hymn': 'near-east-ancient', guqin: 'china', pipa: 'china', erhu: 'china', abing: 'china',
  koto: 'japan', shamisen: 'japan', raga: 'india', sitar: 'india', tabla: 'india', oud: 'islamic', gamelan: 'southeast-asia',
  'gregorian-chant': 'medieval-europe', 'guido-of-arezzo': 'medieval-europe', 'hildegard-of-bingen': 'medieval-europe', perotin: 'medieval-europe', troubadours: 'medieval-europe',
  kalevala: 'finland', charango: 'andes', siku: 'andes', tango: 'river-plate', 'la-cumparsita': 'river-plate', 'el-choclo': 'river-plate', 'mi-noche-triste': 'river-plate',
  berimbau: 'brazil', capoeira: 'brazil', habanera: 'cuba', djembe: 'africa', spirituals: 'us-black', blues: 'us-black', 'fisk-jubilee-singers': 'us-black',
  'st-louis-blues': 'us-black', 'crazy-blues': 'us-black', 'maple-leaf-rag': 'us-black', ragtime: 'us-black', jazz: 'us-jazz', 'louis-armstrong': 'us-jazz', 'king-oliver': 'us-jazz',
  'great-highland-bagpipe': 'scotland', 'irish-dance': 'ireland', didgeridoo: 'australia', 'aloha-oe': 'pacific',
};
const REGION_OF_COUNTRY = {
  CHN: 'china', TWN: 'china', HKG: 'china', JPN: 'japan', IND: 'india', PAK: 'india', BGD: 'india', NPL: 'india', LKA: 'india',
  IRN: 'islamic', AFG: 'islamic', TJK: 'islamic', IRQ: 'islamic', SYR: 'islamic', LBN: 'islamic', EGY: 'islamic', SAU: 'islamic', TUR: 'islamic', MAR: 'islamic', TUN: 'islamic', DZA: 'islamic', AZE: 'islamic', UZB: 'islamic', SDN: 'islamic', PSE: 'islamic', JOR: 'islamic', YEM: 'islamic',
  IDN: 'southeast-asia', MYS: 'southeast-asia', THA: 'southeast-asia', FIN: 'finland', PER: 'andes', BOL: 'andes', ECU: 'andes', ARG: 'river-plate', URY: 'river-plate',
  BRA: 'brazil', CUB: 'cuba', NGA: 'africa', SEN: 'africa', MLI: 'africa', GIN: 'africa', GHA: 'africa', KEN: 'africa', ZAF: 'africa', BWA: 'africa', CMR: 'africa', CIV: 'africa', TZA: 'africa', UGA: 'africa', ETH: 'africa', MTQ: 'africa',
  IRL: 'ireland', AUS: 'australia', NZL: 'pacific',
};

/** The music sources: `musicFor` picks a list for a time and place, adding what it uses to the pack's `media`. */
export function buildMusic(root, media) {
  // ---- music: the classical pack's checked recordings, and the app's world recordings
  const clog = [];
  const C = loadClassical(path.join(root, 'addons/classical-music/data'), root, clog);
  const KC = coreClassical(C, { unverified: false }, clog);
  const useClassical = (mid) => { if (!mid) return null; const id = mid.replace(/^@/, ''); if (!media[id] && KC.media[id]) media[id] = KC.media[id]; return media[id] ? `@${id}` : null; };
  const world = [];
  for (const f of ['music', 'books']) {
    let d; try { d = JSON.parse(fs.readFileSync(path.join(root, `public/data/${f}/items.json`), 'utf8')).items; } catch { continue; }
    for (const it of d) {
      const a = it.audio, region = WORLD[it.id];
      if (!a?.src || !a.license || !region) continue;
      const id = `w-${slug(it.id)}`;
      media[id] = { src: a.src, by: typeof a.by === 'string' ? a.by : a.by?.en ?? '', license: a.license, ...(a.page ? { page: a.page } : {}), title: plain(it.name?.en ?? it.id) };
      world.push({ id, region, year: yearOf(it.date) ?? 0 });
    }
  }
  const classicalTracks = KC.worksWithSound.map((w) => ({ w, track: KC.trackOf(w), year: yearOf(w.year) ?? null, country: C.composerById.get(w.composer)?.country ?? null, level: w.level })).filter((x) => x.track && x.year != null);
  /**
   * Music for a time and place: the world recordings of its region first, then classical recordings of its country and
   * nearest years, then of its years anywhere (several by a composer at most); up to n tracks. `regions`: more of the world recordings' regions to
   * start with ('us-jazz' for a film noir).
   */
  const musicFor = ({ year, country, n = 12, regions = [] }) => {
    const out = [];
    const region = REGION_OF_COUNTRY[country] ?? (year != null && year < 500 && ['GRC', 'ITA', 'TUR'].includes(country) ? 'greece-ancient' : year != null && year < 0 && ['IRQ', 'SYR', 'EGY', 'ISR'].includes(country) ? 'near-east-ancient' : null);
    for (const x of world) if (x.region === region) out.push(`@${x.id}`);
    for (const r of regions) for (const x of world) if (x.region === r && !out.includes(`@${x.id}`)) out.push(`@${x.id}`);
    if (year != null && year < 500 && !out.length) for (const x of world) if (x.region === 'greece-ancient' || x.region === 'near-east-ancient') out.push(`@${x.id}`);
    if (year != null && year >= 500 && year < 1400) for (const x of world) if (x.region === 'medieval-europe' && !REGION_OF_COUNTRY[country]) out.push(`@${x.id}`);
    const y = year ?? 1800;
    const per = new Map();
    const pickFrom = (xs) => {
      for (const x of xs) {
        if (out.length >= n) break;
        const k = per.get(x.w.composer) ?? 0; if (k >= 2) continue;
        const id = useClassical(x.track); if (!id || out.includes(id)) continue;
        per.set(x.w.composer, k + 1); out.push(id);
      }
    };
    const near = (x) => Math.abs(x.year - Math.max(1150, y)) + x.level * 8;
    if (country) pickFrom(classicalTracks.filter((x) => x.country === country).sort((a, b) => near(a) - near(b)).slice(0, 30));
    pickFrom(classicalTracks.slice().sort((a, b) => near(a) - near(b)).slice(0, 80));
    return uniq(out).slice(0, n);
  };
  return { C, KC, useClassical, musicFor };
}
