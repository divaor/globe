// The look target for photoreal Pompeii (2026-12): CC0 scans from Poly Haven (polyhaven.com, CC0 1.0) for the
// Blender/Cycles renders of the crossroads, kept in .cache/lookdev/polyhaven (not in the repository).
// node scripts/data/city3d/lookdev/polyhaven.mjs [--list]
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const OUT = join(ROOT, '.cache/lookdev/polyhaven');
const UA = { 'User-Agent': 'pompeii-lookdev/0.1' };

// Each texture: its Poly Haven id, the resolution, and the maps (Diffuse, nor_gl, Rough, AO, Displacement).
const MAPS = ['Diffuse', 'nor_gl', 'Rough', 'AO'];
export const TEXTURES = {
  // Lime plaster: whitewash and painted outside walls; smoother inside.
  painted_plaster_wall: { res: '2k', maps: [...MAPS, 'Displacement'] },
  red_plaster_weathered: { res: '2k', maps: MAPS },
  yellow_plaster: { res: '1k', maps: MAPS },
  // Masonry: opus incertum of lava and limestone, tufa blocks.
  plaster_stone_wall_01: { res: '2k', maps: [...MAPS, 'Displacement'] },
  stone_wall_05: { res: '1k', maps: MAPS },
  sandstone_blocks_05: { res: '1k', maps: MAPS },
  // The streets: polygonal basalt, kerbs, sidewalks of beaten earth and crushed tile.
  volcanic_rock_tiles: { res: '2k', maps: [...MAPS, 'Displacement'] },
  rock_08: { res: '1k', maps: MAPS },
  gravel_concrete_02: { res: '1k', maps: MAPS },
  // Terracotta roofs.
  clay_roof_tiles_03: { res: '2k', maps: [...MAPS, 'Displacement'] },
  // Wood, marble, floors, ground.
  weathered_planks: { res: '1k', maps: MAPS },
  marble_01: { res: '1k', maps: MAPS },
  clay_floor_001: { res: '1k', maps: MAPS },
  dirt_floor: { res: '1k', maps: MAPS },
  clay_plaster: { res: '1k', maps: MAPS },
  // Look 2: the fields and gardens, dry Mediterranean grass.
  withered_grass: { res: '1k', maps: MAPS },
  // v0.87.0, street life: clothes, awnings and sacks; sandals and belts.
  rough_linen: { res: '1k', maps: MAPS },
  hessian_230: { res: '1k', maps: MAPS },
  brown_leather: { res: '1k', maps: MAPS },
};
export const SKIES = { kloofendal_38d_partly_cloudy_puresky: '4k', kloofendal_43d_clear_puresky: '4k', syferfontein_18d_clear_puresky: '4k' };

async function json(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}
async function get(url, file) {
  try { if ((await stat(file)).size > 0) return 0; } catch { /* not yet */ }
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer());
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, b);
  return b.byteLength;
}

let total = 0;
for (const [id, t] of Object.entries(TEXTURES)) {
  const f = await json(`https://api.polyhaven.com/files/${id}`);
  for (const m of t.maps) {
    const e = f[m]?.[t.res]?.jpg ?? f[m]?.[t.res]?.png;
    if (!e) { console.warn(`${id}: no ${m} at ${t.res}`); continue; }
    const ext = e.url.split('.').pop();
    total += await get(e.url, join(OUT, id, `${m}_${t.res}.${ext}`));
  }
  console.log(id);
}
for (const [id, res] of Object.entries(SKIES)) {
  const f = await json(`https://api.polyhaven.com/files/${id}`);
  const e = f.hdri?.[res]?.hdr ?? f.hdri?.[res]?.exr;
  total += await get(e.url, join(OUT, 'sky', `${id}_${res}.hdr`));
  console.log(id);
}
console.log(`${(total / 1e6).toFixed(1)} MB downloaded to ${OUT}`);
