#!/usr/bin/env node
// Headless smoke test with regression checks. Run against a dev or preview server:
//   npm run build && npx vite preview --port 4173 &   then   npm run test:smoke [-- http://localhost:4173/]
// Checks: the app boots without errors; country colours survive at the most detailed zoom
// (a flipped lake polygon once painted over them); the More menu sits above the legend; a legend
// highlight is dropped when the filter changes; the organisations filter can compare two; frames
// get lighter while the map moves; the compact country strip; the filters search box stays clear
// of the scrolled list; the filters list stays put when you tap a filter and when you reopen it;
// data grids keep their colours over land while the map moves; northern countries stay drawn on
// zoomed-in flat maps; yesterday's satellite picture is not empty (needs NASA GIBS online); the
// wars and conquests mode plays a conflict, with battle cards and step details; a story opens from a
// shared link; a journey keeps its trail on the map; the Writing systems filter with its script letters in
// the app's own fonts; a script sample on a story card (Phoenician letters) and a religions story; a
// disaster step with its time of day and a plagues story;
// Compare two filters (the two-colour map, its chart linked to the globe, a total divided
// by another, categories, Spanish); the quizzes made from the stories (with a picture opened full screen and
// zoomed), Guess the link and Which language
// family?, a city tour that hops between collections, and the tours of holy places, the alphabet,
// pandemics and tsunamis; Put them in order, Time detective, the daily challenge, your progress, On this day
// with the stories, and a new city tour; terrain in detail (with stand-in tiles): tiles loaded and freed, memory
// capped, detail off, only on Wi-Fi, the counter, the deeper zoom, a saved area offline, and the 3D view.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
let chromium, devices;
try { ({ chromium, devices } = require('playwright')); } catch { ({ chromium, devices } = require(require.resolve('playwright', { paths: [process.env.NODE_PATH || '', '/opt/node-tools/node_modules', '/usr/local/lib/node_modules', '/usr/lib/node_modules'] }))); }

const url = process.argv[2] || 'http://localhost:4173/';
const browser = await chromium.launch({ args: ['--disable-accelerated-2d-canvas'] });
// The app's theme follows the device's (v0.40.0): the checks below were written for the dark theme, so every page
// opens as on a phone in dark mode unless a check asks for light (section 46).
{ const plain = browser.newContext.bind(browser); browser.newContext = (o = {}) => plain({ colorScheme: 'dark', ...o }); }
const failures = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures.push(msg); };

// The More menu (v0.33.1) keeps most entries in groups: window.__menu(re) taps the entry at the top, or opens the
// group whose row names it and taps it there.
// window.__menu(re): opens the tab (or the button for you, top right) whose list has an entry matching re, and taps
// that entry, as a person would (v0.41.1: the five tabs and their lists).
const MENU_HELPER = () => {
  window.__menu = (re) => {
    const r = new RegExp(re), sh = window.atlas?.shell;
    const it = sh?.['menuItems'].find((m) => r.test(m.label()));
    if (!it) return;
    if (document.querySelector('.menu').hidden || sh['menuGroup'] !== it.group) sh.openTab(it.group);
    document.querySelector(`.menu [data-menu="${it.id}"]`)?.click();
  };
  // Master the world (v0.63.0): window.__deck(id) chooses a deck as a person would, on the list of decks (back to it
  // first from a deck's page; the deck's page follows once its cards are in); window.__decks() goes to that list and
  // reads the names on it.
  window.__deck = (id) => { document.querySelector('[data-master="all-decks"]')?.click(); document.querySelector(`[data-master-deck="${id}"]`)?.click(); };
  window.__decks = () => { document.querySelector('[data-master="all-decks"]')?.click(); return [...document.querySelectorAll('[data-master-deck] .mode-title')].map((x) => x.textContent); };
};

async function open(opts, hash, via = browser) {
  const ctx = await via.newContext(opts);
  await ctx.addInitScript(MENU_HELPER);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // A page whose outside server is slow (NASA's satellite tiles) may never go quiet: the checks that need its
  // layer wait for it themselves, so a long load does not stop the whole run.
  await page.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => {
    if (!/Timeout/.test(String(e))) throw e;
    console.log(`note: ${hash} was still loading after 45 s (a slow outside server); going on`);
  });
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  return { page, errors, ctx };
}

// 1. Boot + colours at the most detailed level of detail.
{
  const { page, errors, ctx } = await open({ viewport: { width: 1000, height: 600 } }, '#p=globe&l=political&c=84.1,28.3,14&lang=en');
  await page.waitForFunction(() => window.atlas.app.renderer.lod === '10m', null, { timeout: 30000 }).catch(() => {});
  // Labels and grid lines off, so the sample hits the country fill.
  await page.evaluate(() => {
    const ren = window.atlas.app.renderer;
    ren.settings.labels = { countries: false, capitals: false, cities: false, seas: false };
    ren.settings.graticule = false;
    ren.requestRender();
  });
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => {
    const ren = window.atlas.app.renderer;
    const p = ren.view.project(84.1, 28.3); // central Nepal
    const c = document.getElementById('fg');
    const d = c.getContext('2d').getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data;
    const lake = ren.theme.lake;
    return { lod: ren.lod, px: [...d], lake };
  });
  check(r.lod === '10m', `detailed (10m) data loads when zoomed in (lod ${r.lod})`);
  const hex = '#' + r.px.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
  const lake = [1, 3, 5].map((i) => parseInt(r.lake.slice(i, i + 2), 16));
  const dist = Math.hypot(...lake.map((v, i) => v - r.px[i]));
  check(r.px[3] === 255 && dist > 60, `country colour visible at 10m (pixel ${hex}, lake ${r.lake}, distance ${Math.round(dist)})`);
  check(!errors.length, `no page errors on boot${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 2. Phone: the More menu is above the open legend.
{
  const { page, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-100,25,3&lang=en');
  await page.evaluate(() => (window.atlas.shell.legend.open ? document.querySelector('.legend-toggle') : document.querySelector('.chips [data-legend]'))?.click());
  await page.click('[data-dock="explore"]');
  await page.waitForTimeout(300);
  const onTop = await page.evaluate(() => {
    const m = document.querySelector('.menu');
    const lg = document.querySelector('.legend');
    const a = m.getBoundingClientRect(), b = lg.getBoundingClientRect();
    const x = Math.max(a.left, b.left) + 4, y = Math.max(a.top, b.top) + 4; // a point inside both
    return m.contains(document.elementFromPoint(x, y));
  });
  check(onTop, 'a tab\'s list sits above the legend');
  await ctx.close();
}

// 3. Legend highlight is dropped on filter change; organisations compare.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=organizations&c=15,48,2.2&lang=en');
  await page.evaluate(() => (window.atlas.shell.legend.open ? document.querySelector('.legend-toggle') : document.querySelector('.chips [data-legend]'))?.click());
  const pickers = await page.locator('.lg-select').count();
  check(pickers === 2, `organisation pickers in the legend (${pickers})`);
  if (pickers === 2) {
    await page.selectOption('.lg-select >> nth=0', 'nato');
    await page.selectOption('.lg-select >> nth=1', 'eu');
    await page.waitForTimeout(500);
    const items = await page.evaluate(() => [...document.querySelectorAll('.lg-item .lg-label')].map((e) => e.textContent));
    check(items.length === 3 && /Both/.test(items.join()), `compare shows only/both/only (${items.join(' | ')})`);
  }
  await page.click('.lg-item >> nth=0');
  const banner = await page.evaluate(() => { const b = document.querySelector('.lg-banner'); return b && !b.hidden ? b.textContent : ''; });
  check(/countries/.test(banner), `selected category's full name shown on the map (${banner})`);
  const before = await page.evaluate(() => window.atlas.app.renderer.highlight?.size ?? 0);
  await page.evaluate(() => { window.atlas.app.deactivate('organizations'); window.atlas.app.activate('fact-daylight_saving'); });
  await page.waitForTimeout(1200);
  const after = await page.evaluate(() => window.atlas.app.renderer.highlight?.size ?? 0);
  check(before > 0 && after === 0, `legend highlight cleared when the filter changes (${before} -> ${after})`);
  check(await page.evaluate(() => document.querySelector('.lg-banner').hidden), 'banner hidden once the highlight is cleared');
  check(!errors.length, `no page errors in filters${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 4. Motion: frames from the GPU world texture while moving, at full resolution (v0.57.0); frames drawn as vectors
// (GPU motion off) lighter while moving; sharp again after.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,15,1.3&lang=en');
  const r = await page.evaluate(async () => {
    const ren = window.atlas.app.renderer;
    const frames = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const full = ren.view.dpr;
    Object.defineProperty(ren.gl, 'software', { value: false, configurable: true });
    ren.requestRender();
    await new Promise((res) => setTimeout(res, 500));
    ren.moving = true;
    for (let i = 0; i < 4; i++) { ren.view.lon += 1; ren.requestRender(); await frames(); }
    const moving = { dpr: ren.view.dpr, gpu: ren.gpuFrame, lod: ren.lod };
    ren.moving = false; ren.requestRender();
    await new Promise((res) => setTimeout(res, 600));
    ren.settings.gpuMotion = false;
    ren.moving = true;
    for (let i = 0; i < 4; i++) { ren.view.lon += 1; ren.requestRender(); await frames(); }
    const vectors = { dpr: ren.view.dpr, gpu: ren.gpuFrame };
    ren.moving = false; ren.settings.gpuMotion = true; ren.requestRender();
    await new Promise((res) => setTimeout(res, 600));
    return { full, moving, vectors, after: { dpr: ren.view.dpr, gpu: ren.gpuFrame } };
  });
  check(r.moving.gpu && r.moving.dpr === r.full && !r.vectors.gpu && r.vectors.dpr < r.full && r.after.dpr === r.full,
    `while moving, frames from the GPU at full resolution (×${r.moving.dpr}), frames drawn as vectors with fewer pixels (×${r.vectors.dpr}); ×${r.after.dpr} again when still`);
  check(r.moving.gpu && !r.after.gpu, `GPU world texture while moving, vectors when still (${r.moving.gpu} / ${r.after.gpu})`);
  check(!errors.length, `no page errors in motion${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 5. With a filter on, a tapped country gets the compact strip (outline kept); the flag opens the full panel.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=fact-tobacco_pct&c=0,18,3&lang=en');
  const tap = (lon, lat) => page.evaluate(([lon, lat]) => { const p = window.atlas.app.renderer.view.project(lon, lat); window.atlas.app.emit('tap', p[0], p[1]); }, [lon, lat]);
  const state = () => page.evaluate(() => {
    const c = document.querySelector('.country-card');
    return { sel: window.atlas.app.selection, compact: c.classList.contains('compact'), hidden: c.hidden, h: c.offsetHeight, text: c.innerText };
  });
  await tap(-2, 17);
  await page.waitForTimeout(600);
  const a = await state();
  check(a.sel === 'MLI' && a.compact && !a.hidden && a.h < 120 && /Tobacco/.test(a.text), `compact strip with the filter value (${a.sel}, ${a.h}px)`);
  await page.click('.cc-flag');
  await page.waitForTimeout(400);
  const b = await state();
  check(!b.compact && b.sel === 'MLI', 'flag opens the full panel, selection kept');
  await tap(9, 17);
  await page.waitForTimeout(600);
  const c = await state();
  check(c.sel === 'NER' && c.compact, 'next country starts compact again');
  check(!errors.length, `no page errors with the card${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 6. Filters sheet on a phone: the search box stays above the list, so scrolled cards never show
// through it (it used to scroll with the list and was see-through), and it still filters.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-100,60,3&lang=en');
  await page.click('[data-dock="map"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="filters"]');
  await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const body = document.querySelector('.sheet-body');
    body.scrollTop = 900;
    await new Promise((res) => setTimeout(res, 300));
    const s = document.querySelector('.search-row').getBoundingClientRect();
    const v = body.getBoundingClientRect();
    // A card shows only where the scrolling body doesn't clip it.
    const behind = [...body.querySelectorAll('.fcard')].filter((c) => {
      const b = c.getBoundingClientRect();
      const top = Math.max(b.top, v.top), bottom = Math.min(b.bottom, v.bottom);
      return bottom > top && bottom > s.top && top < s.bottom && b.right > s.left && b.left < s.right;
    }).length;
    return { scrolled: body.scrollTop, behind, shown: s.height > 0 };
  });
  check(r.scrolled > 0 && r.shown && r.behind === 0, `filter search stays clear of the scrolled list (${r.behind} card(s) behind it)`);
  await page.fill('.search-input', 'tobacco');
  await page.waitForTimeout(200);
  const names = await page.$$eval('.sheet-body .fcard-name', (els) => els.map((e) => e.textContent));
  check(names.length > 0 && names.some((n) => /tobacco/i.test(n)), `filter search still filters (${names.length} result(s) for "tobacco")`);
  check(!errors.length, `no page errors in the filters sheet${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 7. Filters list on a phone: the tapped filter stays under your finger (also once its data has
// loaded, and at the top of the list, where the browser doesn't hold it), and the list reopens
// where it was left after the sheet is closed by tapping the map.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-100,40,2&lang=en');
  await page.waitForTimeout(4800); // let the gesture hint go
  await page.tap('[data-dock="map"]'); await page.waitForTimeout(250); await page.tap('.menu [data-menu="filters"]');
  await page.waitForTimeout(600);
  const where = (id) => page.evaluate((id) => {
    const body = document.querySelector('.sheet-body');
    const c = body.querySelector(`.fcard[data-id="${id}"]`);
    return { top: Math.round(c.getBoundingClientRect().top), scroll: Math.round(body.scrollTop) };
  }, id);
  // A filter that turns on in the list (Compare two filters opens its own card and closes the panel; "Add your
  // data" is a button that opens its panel, not a filter).
  const pickCard = () => page.evaluate(() => {
    const b = document.querySelector('.sheet-body').getBoundingClientRect();
    return [...document.querySelectorAll('.sheet-body .fcard')].find((c) => c.getBoundingClientRect().top > b.top + 150 && c.getBoundingClientRect().bottom < b.bottom && !c.classList.contains('on') && c.dataset.id !== 'compare' && !c.classList.contains('fcard-add')).dataset.id;
  });
  const tapAndWait = async (id) => {
    await page.tap(`.sheet-body .fcard[data-id="${id}"]`);
    await page.waitForTimeout(150);
    const tapped = await where(id);
    await page.waitForFunction((id) => window.atlas.app.layers.find((l) => l.def.id === id)?.ready, id, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(400);
    return { tapped, loaded: await where(id) };
  };
  const a = await pickCard();
  const a0 = await where(a);
  const at = await tapAndWait(a);
  check(a0.scroll === 0 && Math.abs(at.tapped.top - a0.top) <= 2 && Math.abs(at.loaded.top - a0.top) <= 2, `tapped filter stays put at the top of the list (${a0.top} -> ${at.tapped.top} -> ${at.loaded.top} px)`);
  await page.evaluate(() => { document.querySelector('.sheet-body').scrollTop += 1200; });
  await page.waitForTimeout(300);
  const b = await pickCard();
  const b0 = await where(b);
  const bt = await tapAndWait(b);
  check(Math.abs(bt.tapped.top - b0.top) <= 2 && Math.abs(bt.loaded.top - b0.top) <= 2, `tapped filter stays put further down (${b0.top} -> ${bt.tapped.top} -> ${bt.loaded.top} px)`);
  await page.touchscreen.tap(200, 150); // the map above the sheet closes it on a phone
  await page.waitForTimeout(600);
  const closed = await page.evaluate(() => document.querySelector('.sheet').hidden);
  await page.tap('[data-dock="map"]'); await page.waitForTimeout(250); await page.tap('.menu [data-menu="filters"]');
  // The sheet slides in from the next frame on; a slow frame (the globe redrawn) can hold that back, so measure once
  // it is fully open.
  await page.waitForFunction(() => { const s = document.querySelector('.sheet'); return s.classList.contains('open') && !s.getAnimations().some((a) => a.playState === 'running'); }, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const back = await where(b);
  check(closed && Math.abs(back.top - b0.top) <= 2 && Math.abs(back.scroll - bt.loaded.scroll) <= 2, `filters list reopens where it was left (scroll ${bt.loaded.scroll} -> ${back.scroll}, its filter at ${b0.top} -> ${back.top} px, the sheet ${closed ? 'closed' : 'still open'} after the map tap)`);
  check(!errors.length, `no page errors in the filters list${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 8. Data grids (rainfall) keep their colours over land while the map moves: the GPU textures go
// under the grid (plain land) and over it (lakes, borders), as in a still frame.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=precipitation&c=-55,-12,1.6&lang=en');
  const r = await page.evaluate(async () => {
    const ren = window.atlas.app.renderer;
    ren.settings.labels = { countries: false, capitals: false, cities: false, seas: false, values: false };
    ren.settings.graticule = false;
    Object.defineProperty(ren.gl, 'software', { value: false, configurable: true });
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const px = (lon, lat) => {
      const p = ren.view.project(lon, lat);
      const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    ren.requestRender();
    await wait(800);
    const pts = [[-60, -5], [-50, -12], [-65, -20]]; // Amazon, central Brazil, Bolivia
    const still = pts.map(([a, b]) => px(a, b));
    ren.moving = true;
    for (let i = 0; i < 60 && !ren.gpuFrame; i++) { ren.requestRender(); await wait(100); }
    const moving = pts.map(([a, b]) => px(a, b));
    const gpu = ren.gpuFrame;
    ren.moving = false; ren.requestRender(); await wait(600);
    return { gpu, still, moving };
  });
  const worst = Math.max(...r.still.map((s, i) => Math.hypot(...s.map((v, k) => v - r.moving[i][k]))));
  check(r.gpu && worst < 40, `rainfall keeps its colours over land while moving (GPU ${r.gpu}, largest difference ${Math.round(worst)})`);
  check(!errors.length, `no page errors with rainfall in motion${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 9. Zoomed-in flat maps draw the countries far from the equator (they were skipped as off screen).
for (const proj of ['equirectangular', 'mercator', 'miller']) {
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, `#p=${proj}&l=political&c=-18.6,64.9,6&lang=en`);
  const r = await page.evaluate(async () => {
    const ren = window.atlas.app.renderer;
    ren.settings.labels = { countries: false, capitals: false, cities: false, seas: false, values: false };
    ren.settings.graticule = false;
    // Pinch in on Iceland (links cap the zoom of flat maps).
    const at = ren.view.project(-18.6, 64.9);
    ren.view.zoomAt(8, at[0], at[1]);
    ren.requestRender();
    await new Promise((res) => setTimeout(res, 1500));
    const px = (lon, lat) => {
      const p = ren.view.project(lon, lat);
      const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data;
      return [d[0], d[1], d[2], d[3]];
    };
    return { iceland: px(-18.6, 64.9), kind: ren.view.current.kind, zoom: Math.round(ren.view.webZoom * 10) / 10 };
  });
  // The map canvas is see-through where nothing is drawn (the sea is painted underneath it).
  check(r.kind === 'flat' && r.iceland[3] === 255, `${proj}: Iceland drawn when zoomed in (zoom ${r.zoom}, pixel ${r.iceland.join(',')})`);
  check(!errors.length, `no page errors on ${proj}${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 10. Yesterday's satellite picture is not empty (a satellite that sent nothing comes back black).
{
  const { page, errors, ctx } = await open({ viewport: { width: 1000, height: 600 } }, '#p=globe&l=gibs&c=-60,0,1.2&lang=en');
  await page.waitForFunction(() => { const l = window.atlas.app.layers.find((x) => x.def.id === 'gibs'); return l && (l.ready || l.error); }, null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const ren = window.atlas.app.renderer;
    const l = window.atlas.app.layers.find((x) => x.def.id === 'gibs');
    const c = document.getElementById('fg');
    const g = c.getContext('2d');
    // Share of lit pixels on a grid of points across the visible globe.
    let lit = 0, n = 0;
    for (let lon = -100; lon <= -20; lon += 5) for (let lat = -50; lat <= 50; lat += 5) {
      const p = ren.view.project(lon, lat);
      if (!p) continue;
      const d = g.getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data;
      n++; if (d[0] + d[1] + d[2] > 60) lit++;
    }
    return { ready: !!l?.ready, error: l?.error ? String(l.error) : null, sat: l?.state.sat ?? null, date: l?.state.date ?? null, lit: n ? lit / n : 0 };
  });
  check(r.ready && r.lit > 0.5 && !!r.sat, `satellite picture of ${r.date} from ${r.sat} is not empty (${Math.round(r.lit * 100)}% lit${r.error ? ', ' + r.error : ''})`);
  check(!errors.length, `no page errors with the satellite picture${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 11. Wars and conquests: pick a conflict from Time travel, it plays on the map; a battle marker
// opens its card; "Details" tells the step; exiting brings the normal map back.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=30,35,1.5&lang=en');
  await page.waitForTimeout(4200);
  await page.tap('[data-dock="explore"]'); await page.waitForTimeout(250); await page.tap('.menu [data-menu="time"]');
  await page.waitForTimeout(400);
  await page.locator('.mode-card', { hasText: 'Wars' }).tap();
  await page.waitForSelector('.war-card[data-war="alexander"]', { timeout: 15000 });
  const listed = await page.$$eval('.war-card', (els) => els.length);
  await page.tap('.war-card[data-war="alexander"]');
  await page.waitForSelector('.warbar', { timeout: 15000 });
  await page.waitForTimeout(2500);
  const first = await page.evaluate(() => ({ mode: window.atlas.app.mode, date: document.querySelector('.wb-date').textContent, ticks: document.querySelectorAll('.wb-tick').length, playing: !!document.querySelector('.warbar .tb-play svg') }));
  check(first.mode === 'wars' && first.ticks >= 3 && /BC/.test(first.date), `wars mode plays a conflict (${listed} listed; ${first.date}, ${first.ticks} steps)`);
  // Step 4 of Alexander is Issus: territory drawn, battle marker tappable.
  await page.evaluate(() => document.querySelectorAll('.wb-tick')[3].click());
  await page.waitForTimeout(3200);
  const r = await page.evaluate(() => {
    const ren = window.atlas.app.renderer;
    const px = (lon, lat) => { const p = ren.view.project(lon, lat); const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data; return [...d]; };
    return { macedon: px(22.5, 40.0), persia: px(44.4, 32.5), issus: ren.view.project(36.2, 36.85) };
  });
  const red = r.macedon[0] > r.macedon[2] + 40, blue = r.persia[2] > r.persia[0] + 30;
  check(red && blue, `sides drawn in their colours (Macedon ${r.macedon.slice(0, 3)}, Persia ${r.persia.slice(0, 3)})`);
  await page.touchscreen.tap(r.issus[0], r.issus[1]);
  await page.waitForTimeout(600);
  const card = await page.evaluate(() => { const c = document.querySelector('.country-card'); return c && !c.hidden ? c.innerText : ''; });
  check(/Issus/.test(card) && /150/.test(card), `battle card with casualties (${card.split('\n')[0]})`);
  await page.tap('.wb-more');
  await page.waitForTimeout(500);
  const details = await page.evaluate(() => ({ open: !document.querySelector('.sheet').hidden, battles: document.querySelectorAll('.war-battle').length, text: document.querySelector('.war-details')?.innerText.length ?? 0 }));
  check(details.open && details.battles === 1 && details.text > 300, `step details (${details.battles} battle, ${details.text} characters)`);
  await page.tap('.sheet .sheet-head .icon-btn');
  await page.waitForTimeout(300);
  await page.tap('.wb-exit');
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({ mode: window.atlas.app.mode, bar: !!document.querySelector('.warbar'), stack: window.atlas.app.layers.map((l) => l.def.id).join(','), base: window.atlas.app.renderer.baseMap }));
  check(after.mode === null && !after.bar && after.stack === 'political' && after.base, `leaving restores the map (${after.stack})`);
  check(!errors.length, `no page errors in wars mode${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12. Story collections (Great structures): a shared link opens a story at its step; a marker
// opens its card; Browse lists the story's items; exiting brings the normal map back.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#structures=seven-wonders&step=1&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(4500);
  await page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
  const st = await page.evaluate(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.wb-title')?.textContent, ticks: document.querySelectorAll('.wb-tick').length, on: [...document.querySelectorAll('.wb-tick')].findIndex((t) => t.classList.contains('on')) }));
  check(st.mode === 'structures' && st.on === 0 && st.ticks >= 8 && /Pyramid/.test(st.title), `a shared link opens a structures story (${st.title}, step ${st.on + 1} of ${st.ticks})`);
  const at = await page.evaluate(() => window.atlas.app.renderer.view.project(31.1342, 29.9792));
  await page.touchscreen.tap(at[0], at[1]);
  await page.waitForTimeout(900);
  const card = await page.evaluate(() => { const c = document.querySelector('.country-card'); return c && !c.hidden ? { text: c.innerText, img: !!c.querySelector('.card-img') } : null; });
  check(!!card && /Great Pyramid of Giza/.test(card.text) && /2600–2560/.test(card.text) && card.img, `a marker opens its card with a picture slot (${card?.text.split('\n')[0]})`);
  // A tap that opens a card under the finger must not also select its words (phones then open a dictionary bar).
  const picked = [];
  for (const q of ['.country-card .card-title', '.wb-title']) {
    const box = await page.locator(q).first().boundingBox();
    await page.mouse.dblclick(box.x + 30, box.y + box.height / 2);
    picked.push(await page.evaluate(() => { const s = window.getSelection().toString(); window.getSelection().removeAllRanges(); return s; }));
  }
  check(picked.every((s) => !s.trim()), `the card and the step bar are not text to select${picked.some((s) => s.trim()) ? ` (selected: ${picked.join(' | ')})` : ''}`);
  await page.tap('.country-card .card-close');
  await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('.country-card').hidden), 'the X closes an item card in Time travel');
  await page.tap('.wb-browse');
  await page.waitForTimeout(500);
  const rows = await page.evaluate(() => document.querySelectorAll('.story-list .story-item').length);
  check(rows === 8, `Browse lists the story's items (${rows})`);
  await page.fill('.story-browse-head input', 'colossus');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => [...document.querySelectorAll('.story-list .story-item-name')].map((e) => e.textContent));
  check(found.length === 1 && /Colossus/.test(found[0]), `Browse search finds one (${found.join(', ')})`);
  await page.tap('.sheet .sheet-head .icon-btn');
  await page.waitForTimeout(300);
  await page.tap('.wb-exit');
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({ mode: window.atlas.app.mode, bar: !!document.querySelector('.warbar'), base: window.atlas.app.renderer.baseMap, story: document.documentElement.classList.contains('mode-story') }));
  check(after.mode === null && !after.bar && after.base && !after.story, 'leaving a story restores the map');
  check(!errors.length, `no page errors in a story${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12b. Crowded markers move apart (with a line to their place), so each can be tapped; a step text
// too long for the bar ends in "… more" and opens whole when tapped.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#eras=renaissance&step=10&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(6000);
  await page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
  await page.waitForTimeout(500);
  const sp = await page.evaluate(() => {
    const pts = [...window.atlas.time.stories.eras.spots.at.values()];
    let worst = Infinity;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) worst = Math.min(worst, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y) - pts[i].r - pts[j].r);
    return { n: pts.length, moved: pts.filter((p) => Math.hypot(p.x - p.ax, p.y - p.ay) > p.r * 0.7).length, worst };
  });
  check(sp.n >= 10 && sp.moved > 0 && sp.worst >= 2, `crowded markers in Florence move apart (${sp.moved} of ${sp.n} moved; closest gap ${sp.worst.toFixed(1)} px)`);
  const tap = await page.evaluate(() => {
    const s = window.atlas.time.stories.eras;
    const k = s.c.items.findIndex((it) => /Machiavelli/.test(it.name.en));
    const p = s.spots.at.get(k);
    return p ? [p.x, p.y] : null;
  });
  if (tap) await page.touchscreen.tap(tap[0], tap[1]);
  await page.waitForTimeout(700);
  const title = await page.evaluate(() => { const c = document.querySelector('.country-card'); return c.hidden ? '' : c.querySelector('.card-title')?.textContent; });
  check(/Machiavelli/.test(title ?? ''), `a moved marker opens its own card (${title})`);
  await page.tap('.country-card .card-close');
  await page.waitForTimeout(300);
  // Great structures, castles and cathedrals: three lines and "… more", then all of it.
  await page.goto(`${url}?r=2#structures=great-structures-ancient&step=15&p=globe&lang=en`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(2500);
  const cut = await page.evaluate(() => { const e = document.querySelector('.wb-text'); return { cut: e.classList.contains('cut'), more: /… more$/.test(e.textContent), h: e.clientHeight }; });
  await page.tap('.wb-text');
  await page.waitForTimeout(300);
  const whole = await page.evaluate(() => { const e = document.querySelector('.wb-text'); return { open: e.classList.contains('open'), h: e.clientHeight, less: /less$/.test(e.textContent) }; });
  check(cut.cut && cut.more && whole.open && whole.less && whole.h > cut.h, `a long step text ends in "… more" and opens whole (${cut.h} → ${whole.h} px)`);
  check(!errors.length, `no page errors with crowded markers${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12c. Peoples and civilizations: a shared link opens a story millions of years back, with its date
// in years ago (in English and Spanish).
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#people=earliest-ancestors&step=1&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(2500);
  const en = await page.evaluate(() => ({ mode: window.atlas.app.mode, date: document.querySelector('.wb-date')?.textContent ?? '', title: document.querySelector('.wb-title')?.textContent ?? '' }));
  check(en.mode === 'people' && /^7\smillion years ago$/.test(en.date) && /Touma/.test(en.title), `a people story opens in deep time (${en.date}: ${en.title})`);
  await page.goto(`${url}?r=3#people=earliest-ancestors&step=5&p=globe&lang=es`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(2500);
  const es = await page.evaluate(() => document.querySelector('.wb-date')?.textContent ?? '');
  check(/^hace 3,66\smillones de años$/.test(es), `deep-time dates in Spanish (${es})`);
  check(!errors.length, `no page errors in Peoples and civilizations${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12d. Life through time: a step millions of years back is drawn on the continents of its age, its
// fossils move with them (a card gives the latitude then), the continents drift to the next step's
// age, and a tap on the old land says what it is today.
{
  const idx = await (await fetch(`${url}data/life/index.json`)).json();
  let pick = null;
  for (const e of idx.stories) {
    const st = (await (await fetch(`${url}data/life/${e.id}.json`)).json());
    // An old step followed by another old step, showing a fossil within the plate model's reach (5–1000 million years).
    const fossil = (s) => (s.show ?? []).find((k) => st.items[k].pl && st.items[k].t <= -5e6 && st.items[k].t >= -1e9);
    const i = st.steps.findIndex((s, k) => s.ma != null && fossil(s) != null && st.steps[k + 1]?.ma != null && st.steps[k + 1].ma !== s.ma);
    if (i >= 0) { pick = { id: e.id, i, ma: st.steps[i].ma, next: st.steps[i + 1].ma, k: fossil(st.steps[i]), item: st.items[fossil(st.steps[i])] }; break; }
  }
  check(!!pick, `a life story with old steps is published (${pick ? `${pick.id}, step ${pick.i + 1}, ${pick.ma} Ma` : 'none'})`);
  if (pick) {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, `#life=${pick.id}&step=${pick.i + 1}&p=globe&lang=en`);
    await page.waitForSelector('.warbar', { timeout: 30000 });
    await page.waitForTimeout(5000);
    await page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
    await page.waitForTimeout(500);
    const old = await page.evaluate(() => { const s = window.atlas.time.stories.life; return { age: s.ageNow(), chip: document.querySelector('.wb-age')?.textContent ?? '' }; });
    check(old.age === pick.ma && /🌋/.test(old.chip), `a life step is drawn on the continents of ${pick.ma} million years ago (${old.chip})`);
    // The fossil's marker is where its plate carried it, not where it is found today.
    const moved = await page.evaluate((k) => {
      const s = window.atlas.time.stories.life, it = s.c.items[k];
      const now = s.itemAt(it, s.ageNow()), today = it.at;
      return { km: Math.round(Math.acos(Math.min(1, Math.sin(now[1] * Math.PI / 180) * Math.sin(today[1] * Math.PI / 180) + Math.cos(now[1] * Math.PI / 180) * Math.cos(today[1] * Math.PI / 180) * Math.cos((now[0] - today[0]) * Math.PI / 180))) * 6371), pl: it.pl };
    }, pick.k);
    check(!!moved.pl && moved.km > 50, `its fossils move with their plate (${pick.item.name.en}: ${moved.km} km from today's place)`);
    // Tap the marker: its card, with the latitude it lay at.
    const sp = await page.evaluate((k) => { const p = window.atlas.time.stories.life.spots.at.get(k); return p ? [p.x, p.y] : null; }, pick.k);
    if (sp) await page.touchscreen.tap(sp[0], sp[1]);
    await page.waitForTimeout(800);
    const card = await page.evaluate(() => { const c = document.querySelector('.country-card'); return { open: !c.hidden, rows: [...c.querySelectorAll('.row')].map((r) => r.textContent).join(' | ') }; });
    check(card.open && /Latitude then/.test(card.rows), `the fossil's card says where it lay then (${card.rows.slice(0, 90)})`);
    await page.evaluate(() => document.querySelector('.country-card .card-close')?.click());
    // The next step: the continents drift to its age.
    await page.evaluate(() => document.querySelectorAll('.wb-nav .icon-btn')[1].click());
    const ages = [];
    for (let i = 0; i < 8; i++) { await page.waitForTimeout(350); ages.push(await page.evaluate(() => window.atlas.time.stories.life.ageNow())); }
    const between = ages.some((a) => a != null && Math.abs(a - pick.ma) > 0.01 && Math.abs(a - pick.next) > 0.01);
    check(between && ages[ages.length - 1] === pick.next, `the continents drift from ${pick.ma} to ${pick.next} million years ago (${ages.map((a) => (a == null ? '-' : Math.round(a))).join(' → ')})`);
    // A tap on old land away from the markers: what it is today.
    const land = await page.evaluate(() => {
      const s = window.atlas.time.stories.life, v = window.atlas.app.renderer.view, w = s.paleo, cur = s.c.steps[s.step];
      // Away from every marker on the map: this step's and the earlier ones' dots.
      const marks = s.c.items.filter((it, k) => (cur.show ?? []).includes(k) || s.onMap(it, cur)).map((it) => v.project(...s.itemAt(it, s.ageNow()))).filter(Boolean);
      for (let y = 120; y < v.h - v.insetBottom - 20; y += 23) for (let x = 20; x < v.w - 20; x += 23) {
        const g = v.invert(x, y);
        if (!g || marks.some((p) => Math.hypot(p[0] - x, p[1] - y) < 40) || [...s.spots.at.values()].some((p) => Math.hypot(p.x - x, p.y - y) < 40)) continue;
        if (w.tapRows(g[0], g[1], s.ageNow(), window.atlas.app)) return [x, y];
      }
      return null;
    });
    if (land) await page.touchscreen.tap(land[0], land[1]);
    await page.waitForTimeout(700);
    const lc = await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) .row')].map((r) => r.textContent).join(' | '));
    check(!!land && /Today it is/.test(lc), `a tap on the old land says what it is today (${lc.slice(0, 80)})`);
    // Details link to the plate model at this age.
    await page.evaluate(() => document.querySelector('.country-card .card-close')?.click());
    await page.tap('.wb-more');
    await page.waitForTimeout(500);
    await page.tap('.story-drift');
    await page.waitForTimeout(3000);
    // v0.45.0: Pangea to today is part of Deep time, which opens at the step's age.
    const drift = await page.evaluate(() => ({ mode: window.atlas.app.mode, ma: window.atlas.time.deep.info.ma }));
    check(drift.mode === 'deeptime' && drift.ma > 5, `"See the continents move" opens Deep time at the step's age (${drift.mode}, ${Math.round(drift.ma)} Ma)`);
    check(!errors.length, `no page errors in Life through time${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
}

// 12e. Games of the world: a Games step colours each country by how it took part (Moscow 1980: the
// hosts, and the boycott), the host's card holds its medal table, a tap on a country tells its team
// (Kazakhstan was part of the Soviet Union; Turkey boycotted), and Details lists the medal table and
// who stayed away. A World Cup step in Spanish ranks the champions first.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#games=olympics-1948-1988&step=9&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  // A story opens playing; a tap on its step's tick stops it there.
  await page.evaluate(() => document.querySelectorAll('.wb-tick')[8].click());
  await page.waitForTimeout(5000);
  const g = await page.evaluate(() => {
    const s = window.atlas.time.stories.games, gm = s.c.steps[s.step].games, ren = window.atlas.app.renderer;
    const by = (iso) => gm.teams.find((tm) => tm.u.includes(iso))?.s ?? null;
    const px = (lon, lat) => { const p = ren.view.project(lon, lat); return p ? [...document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data] : [0, 0, 0, 0]; };
    const k = s.c.items.findIndex((it) => it.id === 'games-summer-1980'), sp = s.spots.at.get(k);
    return { id: gm.id, usa: by('USA'), kaz: by('KAZ'), away: gm.teams.filter((tm) => tm.s === 'g_boycott').length, host: px(58, 55), turkey: px(30.5, 39), marker: sp ? [sp.x, sp.y] : null };
  });
  const yellow = g.host[0] > g.host[2] + 80 && g.host[1] > g.host[2] + 50, red = g.turkey[0] > g.turkey[2] + 40 && g.turkey[0] > g.turkey[1] + 40;
  check(g.id === 'summer-1980' && g.usa === 'g_boycott' && g.kaz === 'g_host' && g.away >= 60 && yellow && red, `Moscow 1980: the hosts in gold, ${g.away} boycotting teams in red (Soviet Union ${g.host.slice(0, 3)}, Turkey ${g.turkey.slice(0, 3)})`);
  if (g.marker) await page.touchscreen.tap(g.marker[0], g.marker[1]);
  await page.waitForTimeout(700);
  const host = await page.evaluate(() => { const c = document.querySelector('.country-card:not([hidden])'); return { title: c?.querySelector('h2, .cc-name, .card-title')?.textContent ?? c?.innerText.split('\n')[0] ?? '', rows: c?.querySelectorAll('.medal-table tbody tr').length ?? 0, first: c?.querySelector('.medal-table tbody tr')?.textContent ?? '' }; });
  check(host.rows === 10 && /Soviet Union/.test(host.first), `the host's card shows the top of the medal table (${host.rows} rows, first: ${host.first.slice(0, 30)})`);
  const tapAt = async (lon, lat) => {
    // The open card (a tall medal table) would cover the land; close it first.
    await page.evaluate(() => document.querySelector('.country-card .card-close')?.click());
    await page.waitForTimeout(500);
    const p = await page.evaluate(([lon, lat]) => window.atlas.app.renderer.view.project(lon, lat), [lon, lat]);
    await page.touchscreen.tap(p[0], p[1]);
    await page.waitForTimeout(700);
    return page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  };
  const kaz = await tapAt(58, 49);
  check(/Kazakhstan was part of/.test(kaz) && /Soviet Union/.test(kaz) && /Host/.test(kaz), `a tap on Kazakhstan: part of the Soviet Union's team (${kaz.replace(/\n+/g, ' · ').slice(0, 90)})`);
  const tur = await tapAt(32.5, 39);
  check(/Turkey/.test(tur) && /Boycotted/.test(tur) && /Afghanistan/.test(tur), `a tap on Turkey: boycotted, and why (${tur.replace(/\n+/g, ' · ').slice(0, 90)})`);
  await page.tap('.wb-more');
  await page.waitForTimeout(600);
  const det = await page.evaluate(() => { const d = document.querySelector('.war-details'); return { rows: d?.querySelectorAll('.medal-table tbody tr').length ?? 0, away: d?.querySelectorAll('.war-events li').length ?? 0, text: d?.textContent ?? '' }; });
  check(det.rows >= 30 && det.away >= 60 && /Medal table/.test(det.text) && /Stayed away/.test(det.text), `Details: the whole medal table (${det.rows} nations) and the ${det.away} teams that stayed away`);
  await page.tap('.sheet .sheet-head .icon-btn');
  await page.waitForTimeout(300);
  await page.goto(`${url}?r=4#games=world-cup-1974-2026&step=14&p=globe&lang=es`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll('.wb-tick')[13].click());
  await page.waitForTimeout(3000);
  await page.tap('.wb-more');
  await page.waitForTimeout(600);
  const es = await page.evaluate(() => { const d = document.querySelector('.war-details'); return { text: d?.textContent ?? '', first: d?.querySelector('.medal-table tbody tr')?.textContent ?? '' }; });
  check(/Clasificación final/.test(es.text) && /España/.test(es.first) && /Campeón/.test(es.first), `World Cup 2026 in Spanish: the final ranking starts with the champions (${es.first})`);
  check(!errors.length, `no page errors in Games of the world${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12g. Journeys and trade routes: a shared link opens Marco Polo's travels at step 10; the routes of the
// earlier steps stay on the map as a trail (a point on the Yunnan mission of step 9 is drawn in the
// traveller's red), and the step bar counts the steps.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#journeys=marco-polo&step=10&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll('.wb-tick')[9].click());
  await page.waitForTimeout(4500);
  const j = await page.evaluate(() => {
    const m = window.atlas.time.stories.journeys, ren = window.atlas.app.renderer, v = ren.view;
    // The middle of the longest leg of step 9's route, where no marker sits.
    const path = m.c.steps[8].moves[0].path;
    let best = 0, at = path[0];
    for (let k = 1; k < path.length; k++) {
      const d = Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]);
      if (d > best) { best = d; at = [(path[k][0] + path[k - 1][0]) / 2, (path[k][1] + path[k - 1][1]) / 2]; }
    }
    const p = v.project(at[0], at[1]);
    let red = 0;
    if (p) {
      const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * v.dpr) - 4, Math.round(p[1] * v.dpr) - 4, 9, 9).data;
      for (let i = 0; i < d.length; i += 4) red = Math.max(red, d[i] - Math.max(d[i + 1], d[i + 2]));
    }
    return { mode: window.atlas.app.mode, step: m.step, steps: m.c.steps.length, red, bar: document.querySelector('.warbar')?.textContent ?? '' };
  });
  check(j.mode === 'journeys' && j.step === 9 && /step 10 of 15/.test(j.bar) && j.red > 40, `Marco Polo at step 10: the way already travelled stays on the map as a trail (redness ${j.red})`);
  check(!errors.length, `no page errors in Journeys and trade routes${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12h. Writing systems: each country in the colour of its main language's script, with a letter of each
// script in the legend, drawn with the app's own fonts for scripts (only the ones on screen are fetched).
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=fact-script&c=95,25,2.4&lang=en');
  await page.evaluate(() => (window.atlas.shell.legend.open ? document.querySelector('.legend-toggle') : document.querySelector('.chips [data-legend]'))?.click());
  await page.waitForTimeout(2500);
  const w = await page.evaluate(async () => {
    await document.fonts.ready;
    const faces = [...document.fonts].filter((f) => f.family.includes('Atlas Scripts'));
    return { items: [...document.querySelectorAll('.lg-item')].map((e) => e.textContent.trim()), faces: faces.length, loaded: faces.filter((f) => f.status === 'loaded').length };
  });
  const has = (re) => w.items.some((x) => re.test(x));
  check(has(/A\s*Latin/) && has(/Ж\s*Cyrillic/) && has(/ع\s*Arabic/) && has(/字\s*Chinese characters/) && has(/अ\s*Devanagari/) && has(/한\s*Hangul/) && w.faces >= 15 && w.loaded >= 10,
    `Writing systems legend with a letter of each script (${w.items.length} scripts; ${w.loaded} of ${w.faces} script fonts fetched)`);
  await page.evaluate(() => { const p = window.atlas.app.renderer.view.project(104, 34); window.atlas.app.emit('tap', p[0], p[1]); });
  await page.waitForTimeout(700);
  const cn = await page.evaluate(() => ({ sel: window.atlas.app.selection, text: document.querySelector('.country-card')?.innerText ?? '' }));
  check(cn.sel === 'CHN' && /Writing system/.test(cn.text) && /Chinese characters/.test(cn.text), `China's strip: written in Chinese characters (${cn.sel})`);
  check(!errors.length, `no page errors with Writing systems${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12i. Writing and languages, Religions and philosophies: a card in the alphabet story shows its sample
// in Phoenician letters, drawn with the app's script fonts (fetched for those letters only); a shared link
// opens a religions story at its step.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#writing=alphabet&step=3&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
  await page.evaluate(() => { const m = window.atlas.time.stories.writing; m.itemCard(m.c.items.find((it) => it.id === 'mesha-stele')); });
  await page.waitForSelector('.country-card .item-sample', { timeout: 10000 });
  const sm = await page.evaluate(async () => {
    const text = document.querySelector('.country-card .sample-text')?.textContent ?? '';
    await document.fonts.load('30px "Atlas Scripts"', text);
    const cp = 0x10900;
    const covers = (f) => f.unicodeRange.split(',').some((r) => { const [a, b] = r.trim().replace(/^U\+/i, '').split('-').map((x) => parseInt(x, 16)); return cp >= a && cp <= (b ?? a); });
    const face = [...document.fonts].find((f) => f.family.includes('Atlas Scripts') && covers(f));
    return { text, latin: document.querySelector('.country-card .sample-latin')?.textContent ?? '', means: document.querySelector('.country-card .sample-means')?.textContent ?? '', mode: window.atlas.app.mode, title: document.querySelector('.wb-title')?.textContent ?? '', face: face?.status ?? 'none' };
  });
  check(sm.mode === 'writing' && /Phoenician/.test(sm.title) && /𐤌𐤔𐤏/.test(sm.text) && /mlk mʾb/.test(sm.latin) && /king of Moab/.test(sm.means) && sm.face === 'loaded',
    `the Mesha Stele card shows its words in Phoenician letters, in the app's font for them (${sm.face}; ${sm.means})`);
  await ctx.close();
  const b = await open({ ...devices['Pixel 7'] }, '#beliefs=buddhism&step=1&p=globe&lang=en');
  await b.page.waitForSelector('.warbar', { timeout: 30000 });
  await b.page.waitForTimeout(2500);
  const bu = await b.page.evaluate(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.wb-title')?.textContent ?? '', items: window.atlas.time.stories.beliefs.c?.items?.length ?? 0 }));
  check(bu.mode === 'beliefs' && /awakening/i.test(bu.title) && bu.items > 20, `a shared link opens the story of Buddhism at its first step (${bu.title})`);
  check(!errors.length && !b.errors.length, `no page errors in Writing and Religions stories${errors.length || b.errors.length ? ': ' + [...errors, ...b.errors].join(' | ') : ''}`);
  await b.ctx.close();
}

// 12j. Plagues and cures, Natural disasters: a step with a time of day shows it after the date, in English
// and in Spanish (with a short month when the long date would not fit); a shared link opens the cholera
// story in Soho.
{
  const stepDate = async (hash) => {
    const s = await open({ ...devices['Pixel 7'] }, hash);
    await s.page.waitForSelector('.warbar', { timeout: 30000 });
    await s.page.waitForTimeout(2500);
    await s.page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
    const r = await s.page.evaluate(() => ({ mode: window.atlas.app.mode, date: document.querySelector('.wb-date')?.textContent ?? '', title: document.querySelector('.wb-title')?.textContent ?? '', items: window.atlas.time.stories[window.atlas.app.mode]?.c?.items?.length ?? 0 }));
    await s.ctx.close();
    return { ...r, errors: s.errors };
  };
  const en = await stepDate('#disasters=lisbon-1755&step=1&p=globe&lang=en');
  check(en.mode === 'disasters' && /1 Nov(ember)? 1755, 09:40/.test(en.date) && /All Saints/.test(en.title), `the Lisbon earthquake opens at its time of day (${en.date}: ${en.title})`);
  const es = await stepDate('#disasters=lisbon-1755&step=1&p=globe&lang=es');
  check(/1 (de noviembre de|nov\.) 1755, 09:40/.test(es.date), `in Spanish, the month shortened if the date would not fit: ${es.date}`);
  const ch = await stepDate('#plagues=cholera&step=5&p=globe&lang=en');
  check(ch.mode === 'plagues' && /Soho/.test(ch.title) && ch.items > 20, `a shared link opens the cholera story in Soho (${ch.date}: ${ch.title})`);
  const errs = [...en.errors, ...es.errors, ...ch.errors];
  check(!errs.length, `no page errors in Plagues and Disasters stories${errs.length ? ': ' + errs.join(' | ') : ''}`);
}

// 12k. Music, books and art: a music card plays its clip (Commons is answered here by a stand-in tone, so the
// test does not depend on Commons), and with music on each step plays its clip and names it; a book card shows
// its first line in its own language, with a translation for readers of other languages; an art card shows the
// work, which opens full screen.
{
  const n = 8000 * 12, wav = Buffer.alloc(44 + n);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) wav[44 + i] = 128 + Math.round(60 * Math.sin((2 * Math.PI * 440 * i) / 8000));
  const tone = async (ctx) => ctx.route('https://upload.wikimedia.org/**', (route) => {
    const u = route.request().url();
    if (!/\/transcoded\/|\.(ogg|oga|opus|mp3|flac|wav)$/i.test(u)) return route.continue();
    const m = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    if (!m) return route.fulfill({ status: 200, body: wav, contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes' } });
    const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), wav.length - 1) : wav.length - 1;
    return route.fulfill({ status: 206, body: wav.subarray(a, b + 1), contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${wav.length}` } });
  });
  const pause = (page) => page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
  const card = async (page, name) => {
    await page.tap('.wb-browse');
    await page.waitForSelector('.story-list .story-item', { timeout: 30000 });
    await page.evaluate((nm) => [...document.querySelectorAll('.story-list .story-item')].find((b) => b.querySelector('.story-item-name')?.textContent.replace(/ ♪$/, '') === nm)?.click(), name);
    await page.waitForFunction((nm) => document.querySelector('.country-card:not([hidden]) .card-title')?.textContent === nm, name, { timeout: 10000 }).catch(() => {});
  };
  // Music: the violins of Cremona.
  {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#music=instruments-of-the-world&step=8&p=globe&lang=en');
    await tone(ctx);
    await page.waitForSelector('.warbar', { timeout: 30000 });
    await page.waitForTimeout(1500);
    await pause(page);
    const off = await page.evaluate(() => ({ has: !!document.querySelector('.wb-music'), on: document.querySelector('.wb-music')?.classList.contains('on') }));
    check(off.has && !off.on, 'a music story has the ♪ button, off by default');
    await card(page, 'Violin');
    await page.waitForSelector('.country-card .item-clip', { timeout: 10000 }).catch(() => {});
    await page.evaluate(() => document.querySelector('.country-card .clip-play')?.click());
    // Playing, and a second in: a busy test machine's sound can take a second or two to start moving after the
    // player says it plays.
    await page.waitForFunction(() => /playing/.test(document.querySelector('.country-card .item-clip')?.className ?? '') && !/^0:00 \//.test(document.querySelector('.country-card .clip-time')?.textContent ?? '0:00 /'), null, { timeout: 10000 }).catch(() => {});
    const clip = await page.evaluate(() => ({ cls: document.querySelector('.country-card .item-clip')?.className ?? '', time: document.querySelector('.country-card .clip-time')?.textContent ?? '', credit: document.querySelector('.country-card .clip-credit')?.textContent ?? '' }));
    check(/playing/.test(clip.cls) && !/^0:00 \//.test(clip.time) && /Wikimedia Commons/.test(clip.credit), `a music card plays its clip, with its credit (${clip.time}; ${clip.credit.slice(0, 70)})`);
    await page.evaluate(() => document.querySelector('.country-card .card-close')?.click());
    await page.tap('.wb-music');
    await page.waitForSelector('.wb-now.playing', { timeout: 10000 }).catch(() => {});
    const now = await page.evaluate(() => document.querySelector('.wb-now')?.textContent ?? '');
    await page.tap('[aria-label="Next step"]');
    await page.waitForTimeout(2500);
    const next = await page.evaluate(() => ({ now: document.querySelector('.wb-now')?.textContent ?? '', playing: !!document.querySelector('.wb-now.playing') }));
    check(/Violin/.test(now) && /^♪/.test(next.now) && next.now !== now && next.playing, `with music on, each step plays its own clip (${now} → ${next.now})`);
    check(!errors.length, `no page errors in a music story${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  // Books: the first line of Don Quixote, in Spanish, with Ormsby's English for English readers only.
  for (const lg of ['en', 'es']) {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, `#books=literature-in-spanish&step=5&p=globe&lang=${lg}`);
    await page.waitForSelector('.warbar', { timeout: 30000 });
    await page.waitForTimeout(1500);
    await pause(page);
    await card(page, lg === 'en' ? 'Don Quixote' : 'Don Quijote de la Mancha');
    await page.waitForSelector('.country-card .item-quote', { timeout: 10000 }).catch(() => {});
    const q = await page.evaluate(() => ({ lang: document.querySelector('.country-card .quote-text')?.getAttribute('lang'), text: document.querySelector('.country-card .quote-text')?.textContent ?? '', means: document.querySelector('.country-card .quote-means')?.textContent ?? null }));
    check(q.lang === 'es' && /^En un lugar de la Mancha/.test(q.text) && (lg === 'en' ? /^In a village of La Mancha/.test(q.means ?? '') : q.means === null), `a book card shows its first line (${lg}: ${q.text.slice(0, 30)}…${q.means ? ' / ' + q.means.slice(0, 30) + '…' : ''})`);
    check(!errors.length, `no page errors in a books story (${lg})${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  // Art: the Mona Lisa, made in Florence and now in the Louvre.
  {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#art=art-through-time&step=8&p=globe&lang=en');
    await page.waitForSelector('.warbar', { timeout: 30000 });
    await page.waitForTimeout(1500);
    await pause(page);
    await card(page, 'Mona Lisa');
    const a = await page.evaluate(() => ({ zoom: !!document.querySelector('.country-card .zoom-wrap'), rows: document.querySelector('.country-card .rows')?.textContent ?? '' }));
    check(a.zoom && /Louvre/.test(a.rows), `an art card shows the work and where it is now (${a.rows.slice(0, 80)})`);
    check(!errors.length, `no page errors in an art story${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
}

// 12l. World Heritage: the filter shows every site on the list with its counts by category and in danger; a tap
// on the Taj Mahal opens its card (year, UNESCO's page); "Watch the list grow" plays the years; India's card counts
// its sites.
{
  const { page, errors, ctx } = await open({ viewport: { width: 1366, height: 820 } }, '#p=globe&l=political,heritage&c=78,27,4&lang=en');
  await page.waitForFunction(() => /World Heritage sites/.test(document.querySelector('.legend')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
  const leg = await page.evaluate(() => document.querySelector('.legend')?.textContent ?? '');
  const n = Number((/([\d,]+) World Heritage sites/.exec(leg)?.[1] ?? '0').replace(/,/g, ''));
  const by = ['Cultural', 'Natural', 'Mixed \\(cultural and natural\\)', 'In danger'].map((k) => Number((new RegExp(`${k}: ([\\d,]+)`).exec(leg)?.[1] ?? '0').replace(/,/g, '')));
  check(n > 1200 && by[0] + by[1] + by[2] === n && by[3] > 30, `the World Heritage filter shows ${n} sites (${by[0]} cultural, ${by[1]} natural, ${by[2]} mixed; ${by[3]} in danger)`);
  const xy = await page.evaluate(() => window.atlas.app.renderer.view.project(78.0419, 27.175));
  if (xy) await page.mouse.click(xy[0], xy[1]);
  await page.waitForFunction(() => /Taj Mahal/.test(document.querySelector('.country-card:not([hidden])')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => {});
  const c = await page.evaluate(() => ({ text: document.querySelector('.country-card:not([hidden])')?.textContent ?? '', links: [...document.querySelectorAll('.country-card:not([hidden]) a')].map((a) => a.href) }));
  check(/Taj Mahal/.test(c.text) && /1983/.test(c.text) && c.links.some((l) => /whc\.unesco\.org\/en\/list\/252/.test(l)), `a tap on the Taj Mahal opens its card, listed in 1983, with UNESCO's page (${c.text.slice(0, 60)})`);
  await page.evaluate(() => [...document.querySelectorAll('.legend button')].find((b) => /Watch the list grow/.test(b.textContent))?.click());
  await page.waitForTimeout(2200);
  const t1 = await page.evaluate(() => /(\d{4}): ([\d,]+) sites/.exec(document.querySelector('.legend')?.textContent ?? '')?.slice(1) ?? null);
  await page.waitForTimeout(2500);
  const t2 = await page.evaluate(() => /(\d{4}): ([\d,]+) sites/.exec(document.querySelector('.legend')?.textContent ?? '')?.slice(1) ?? null);
  check(!!t1 && !!t2 && Number(t2[0]) > Number(t1[0]) && Number(t2[1].replace(/,/g, '')) > Number(t1[1].replace(/,/g, '')) && Number(t1[0]) < 2000, `"Watch the list grow" plays the years (${t1?.join(': ')} → ${t2?.join(': ')} sites)`);
  await page.evaluate(() => { window.atlas.app.select('IND'); });
  await page.waitForTimeout(800);
  const ind = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.textContent ?? '');
  check(/World Heritage sites\s*\d+ \(/.test(ind), `India's card counts its World Heritage sites (${/World Heritage sites[^A-Z]*/.exec(ind)?.[0] ?? ind.slice(0, 60)})`);
  check(!errors.length, `no page errors with the World Heritage filter${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12m. Inventions and World Heritage stories: a World Heritage story card says when the site was listed, with UNESCO's
// page; the inventions map shows the collection's inventions, and a tap opens one's card.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#heritage=world-heritage-begins&step=3&p=globe&lang=en');
  await page.waitForSelector('.warbar', { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const b = document.querySelector('.warbar .tb-play'); if (b && b.getAttribute('aria-label') === 'Pause') b.click(); });
  await page.evaluate(() => { const m = window.atlas.time.stories.heritage; m.itemCard(m.c.items.find((it) => it.id === 'abu-simbel')); });
  await page.waitForTimeout(800);
  const c = await page.evaluate(() => ({ rows: document.querySelector('.country-card:not([hidden]) .rows')?.textContent ?? '', links: [...document.querySelectorAll('.country-card:not([hidden]) a')].map((a) => a.href) }));
  check(/World Heritage\s*Since 1979/.test(c.rows) && c.links.some((l) => /whc\.unesco\.org\/en\/list\/88$/.test(l)), `a World Heritage story card says when Abu Simbel was listed, with UNESCO's page (${/World Heritage[^📜]*/.exec(c.rows)?.[0].slice(0, 50) ?? c.rows.slice(0, 60)})`);
  check(!errors.length, `no page errors in a World Heritage story${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
{
  const { page, errors, ctx } = await open({ viewport: { width: 1366, height: 820 } }, '#p=globe&l=political,inventions&c=-99.15,19.43,6&lang=en');
  await page.waitForFunction(() => /\d+ inventions/.test(document.querySelector('.legend')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
  const n = await page.evaluate(() => Number(/(\d+) inventions/.exec(document.querySelector('.legend')?.textContent ?? '')?.[1] ?? 0));
  const xy = await page.evaluate(() => window.atlas.app.renderer.view.project(-99.153, 19.4302));
  if (xy) await page.mouse.click(xy[0], xy[1]);
  await page.waitForTimeout(1200);
  const card = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.textContent ?? '');
  check(n > 100 && /Invented by/.test(card) && /Open its story/.test(card), `the inventions map shows ${n} inventions, and a tap in Mexico City opens one (${card.slice(0, 60)})`);
  check(!errors.length, `no page errors on the inventions map${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 12f. Compare two filters: from the Filters panel, GDP per capita against life expectancy on a
// two-colour map, with its chart (a strong link); the legend's nine squares count the countries and a
// tap lights theirs; a dot on the chart picks its country, whose strip shows both values with their
// ranks; a total divided by another (Olympic medals per person) ranks who leads; a category against
// a number and two categories; Spanish, with the decimal comma; and "Compare with…" in a filter's
// legend starts from that filter, which the card's X gives back.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  await page.waitForFunction(() => window.atlas.app.registry.has('compare'), null, { timeout: 30000 });
  await page.tap('[data-dock="map"]'); await page.waitForTimeout(250); await page.tap('.menu [data-menu="filters"]');
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('.fcard[data-id="compare"]').click());
  await page.waitForSelector('.compare-card:not([hidden]) .cmp-canvas', { timeout: 30000 });
  await page.waitForTimeout(800);
  const c1 = await page.evaluate(() => ({
    hash: decodeURIComponent(location.hash), sheet: document.querySelector('.sheet').hidden, sum: document.querySelector('.cmp-sum')?.textContent ?? '',
    stats: document.querySelector('.cmp-stats')?.textContent ?? '', exc: document.querySelectorAll('.cmp-exc .cmp-country').length, w: document.querySelector('.cmp-canvas')?.width ?? 0,
  }));
  check(/o=compare:a=gdp_per_capita;b=life_expectancy/.test(c1.hash) && c1.sheet && /strong link/.test(c1.sum) && /ρ = 0\.\d\d/.test(c1.stats) && c1.exc === 3 && c1.w > 0, `Compare two filters opens from the Filters panel with its chart (${c1.stats.slice(0, 60)})`);
  // "Map" folds the chart away; the legend's nine squares count the countries, and a tap lights them.
  await page.evaluate(() => document.querySelector('.cmp-fold').click());
  await page.waitForTimeout(500);
  if (await page.evaluate(() => !document.querySelector('.lg-bi-grid'))) await page.evaluate(() => (window.atlas.shell.legend.open ? document.querySelector('.legend-toggle') : document.querySelector('.chips [data-legend]'))?.click());
  await page.waitForTimeout(400);
  const grid = await page.evaluate(() => [...document.querySelectorAll('.lg-bi-cell')].map((c) => Number(c.textContent || 0)));
  const big = grid.indexOf(Math.max(...grid)), total = grid.reduce((n, k) => n + k, 0);
  await page.evaluate((i) => document.querySelectorAll('.lg-bi-cell')[i].click(), big);
  await page.waitForTimeout(500);
  const lit = await page.evaluate(() => ({ n: window.atlas.app.renderer.highlight?.size ?? 0, banner: document.querySelector('.lg-banner:not([hidden])')?.textContent ?? '' }));
  // The banner counts countries as the square does (territories drawn apart are lit, not counted).
  check(grid.length === 9 && total >= 200 && lit.n >= grid[big] && lit.banner.includes(`· ${grid[big]} countries`), `the legend's nine squares hold ${total} countries; a tap lights ${grid[big]} of them (${lit.banner.slice(0, 60)}…${lit.banner.slice(-14)})`);
  await page.evaluate(() => document.querySelector('.lg-banner-x')?.click());
  await page.evaluate(() => document.querySelector('.cmp-fold').click());
  await page.waitForSelector('.compare-card .cmp-canvas', { timeout: 10000 });
  await page.waitForTimeout(500);
  // A dot on the chart: the first spot where the chart's own hit test finds a country.
  const dot = await page.evaluate(() => {
    const cv = document.querySelector('.cmp-canvas'), r = cv.getBoundingClientRect(), hit = window.atlas.compare.hit;
    for (let y = 20; y < r.height - 20; y += 6) for (let x = 50; x < r.width - 10; x += 6) { const iso = hit(x, y); if (iso) return { x: r.left + x, y: r.top + y, iso }; }
    return null;
  });
  if (dot) await page.touchscreen.tap(dot.x, dot.y);
  await page.waitForTimeout(1800);
  const picked = await page.evaluate(() => {
    const sel = window.atlas.app.selection;
    return { iso: sel ? window.atlas.app.data.meta[sel]?.iso ?? sel : null, rows: [...document.querySelectorAll('.country-card:not([hidden]) .cc-row')].map((r) => r.textContent) };
  });
  check(!!dot && picked.iso === dot.iso && picked.rows.length === 2 && picked.rows.every((r) => /\d+(st|nd|rd|th) of \d+/.test(r)), `a dot on the chart picks its country, whose strip shows both values with their ranks (${picked.rows.join(' | ')})`);
  await page.evaluate(() => document.querySelector('.country-card .card-close')?.click());
  // Olympic medals and population: the legend offers the medals per person, ranked in the card.
  await page.selectOption('.compare-card select[data-pick="a"]', 'olympic_medals');
  await page.waitForTimeout(400);
  await page.selectOption('.compare-card select[data-pick="b"]', 'population');
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('.cmp-fold').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => [...document.querySelectorAll('.legend .lg-act')].find((b) => /^÷/.test(b.textContent))?.click());
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('.cmp-fold').click());
  await page.waitForTimeout(600);
  const ratio = await page.evaluate(() => ({
    hash: decodeURIComponent(location.hash), title: document.querySelector('.cmp-title')?.textContent ?? '',
    lists: [...document.querySelectorAll('.cmp-rank')].map((l) => l.querySelectorAll('.cmp-country').length), first: document.querySelector('.cmp-rank .cmp-country')?.textContent ?? '',
  }));
  check(/view=ratio/.test(ratio.hash) && /^÷ Olympic medals/.test(ratio.title) && ratio.lists.join() === '10,4', `a total divided by another: ${ratio.title} (first: ${ratio.first})`);
  // A category against a number: life expectancy by continent, a dot plot with medians.
  await page.selectOption('.compare-card select[data-pick="a"]', 'continent');
  await page.waitForTimeout(400);
  await page.selectOption('.compare-card select[data-pick="b"]', 'life_expectancy');
  await page.waitForTimeout(800);
  const cn = await page.evaluate(() => ({ canvas: !!document.querySelector('.compare-card .cmp-canvas'), stats: document.querySelector('.cmp-stats')?.textContent ?? '' }));
  check(cn.canvas && /Medians/.test(cn.stats) && /η² = 0\.\d\d/.test(cn.stats), `a category against a number: a dot plot by continent (${cn.stats.slice(0, 70)})`);
  // Two categories: driving side by continent, a cross table whose squares light their countries.
  await page.selectOption('.compare-card select[data-pick="a"]', 'driving_side');
  await page.waitForTimeout(400);
  await page.selectOption('.compare-card select[data-pick="b"]', 'continent');
  await page.waitForTimeout(800);
  const cc = await page.evaluate(() => ({ cells: document.querySelectorAll('.cmp-table .cmp-cell').length, stats: document.querySelector('.cmp-stats')?.textContent ?? '' }));
  await page.evaluate(() => document.querySelector('.cmp-table .cmp-cell').click());
  await page.waitForTimeout(500);
  const ccLit = await page.evaluate(() => window.atlas.app.renderer.highlight?.size ?? 0);
  check(cc.cells >= 6 && /Cramér's V = 0\.\d\d/.test(cc.stats) && ccLit > 0, `two categories: a cross table whose squares light their countries (${cc.cells} squares; ${ccLit} lit; ${cc.stats})`);
  // In Spanish, with the decimal comma.
  await page.selectOption('.compare-card select[data-pick="a"]', 'gdp_per_capita');
  await page.waitForTimeout(400);
  await page.selectOption('.compare-card select[data-pick="b"]', 'life_expectancy');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.waitForTimeout(800);
  const es = await page.evaluate(() => ({ sum: document.querySelector('.cmp-sum')?.textContent ?? '', stats: document.querySelector('.cmp-stats')?.textContent ?? '' }));
  check(/relación muy fuerte/.test(es.sum) && /ρ de Spearman = 0,\d\d/.test(es.stats) && /países/.test(es.stats), `in Spanish: ${es.sum.slice(0, 40)}… (${es.stats.slice(0, 40)})`);
  await page.evaluate(() => window.atlas.app.setLang('en'));
  await page.waitForTimeout(300);
  // "Compare with…" in GDP per capita's legend: Compare starts from it, and the X gives it back.
  await page.evaluate(() => document.querySelector('.compare-card [aria-label="Close"]').click());
  await page.waitForTimeout(400);
  await page.evaluate(() => window.atlas.app.activate('fact-gdp_per_capita'));
  await page.waitForTimeout(1200);
  if (await page.evaluate(() => !document.querySelector('.legend .lg-act'))) await page.evaluate(() => (window.atlas.shell.legend.open ? document.querySelector('.legend-toggle') : document.querySelector('.chips [data-legend]'))?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => [...document.querySelectorAll('.legend .lg-act')].find((b) => /Compare with/.test(b.textContent))?.click());
  await page.waitForTimeout(1500);
  const from = await page.evaluate(() => ({ ids: window.atlas.app.layers.map((l) => l.def.id), o: window.atlas.app.instance('compare')?.options, card: !document.querySelector('.compare-card').hidden }));
  await page.evaluate(() => document.querySelector('.compare-card [aria-label="Close"]').click());
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => window.atlas.app.layers.map((l) => l.def.id));
  check(from.card && from.o?.a === 'gdp_per_capita' && from.o?.b === 'life_expectancy' && !from.ids.includes('fact-gdp_per_capita') && after.includes('fact-gdp_per_capita') && !after.includes('compare'),
    `"Compare with…" starts from GDP per capita and the card's X gives it back (${from.ids.join(',')} → ${after.join(',')})`);
  check(!errors.length, `no page errors in Compare two filters${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 13. Learn: the quizzes made from the stories ask ten questions with four answers (or a tap on the
// globe), and "See it in the story" opens the story at the item; a city tour opens steps of stories
// from different collections and flies to the city each time.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const menu = async (re) => {
    await page.evaluate((re) => window.__menu(re), re);
    await page.waitForTimeout(400);
  };
  const storyButton = () => page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /See it in the story/.test(b.textContent)));
  for (const kind of ['when', 'dish', 'era', 'civ', 'period', 'champion', 'journey', 'faith', 'script', 'plague', 'disaster']) {
    await menu('Quiz');
    await page.evaluate((k) => document.querySelector(`[data-quiz="${k}"]`).click(), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
    const q = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent, item: document.querySelector('.learn-card .quiz-item, .learn-card .item-sample')?.textContent, opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
    await page.waitForTimeout(400);
    const fb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    const story = await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].some((b) => /See it in the story/.test(b.textContent)));
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && !!q.item && !!fb && story, `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')})`);
    // Closed, so the next quiz's card is not this one.
    await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
    await page.waitForTimeout(300);
  }
  // Wikimedia may refuse a test machine: a stand-in picture answers for its pictures from here on, so the
  // zoom viewer is tested on its own.
  const pic = fs.readFileSync(new URL('../../docs/screenshots/globe.jpg', import.meta.url));
  await ctx.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (r) => r.fulfill({ status: 200, body: pic, contentType: 'image/jpeg' }));
  await ctx.route(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//, (r) => r.fulfill({ status: 200, body: pic, contentType: 'image/jpeg' }));
  await ctx.route(/^https:\/\/[a-z-]+\.wikipedia\.org\/api\/rest_v1\/page\/summary\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Stand-in.jpg/330px-Stand-in.jpg' } }) }));
  // A quiz picture opens full screen; a double tap zooms in, and the X closes it and leaves the quiz open.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="disaster"]').click());
  await page.waitForSelector('.learn-card .zoom-wrap .quiz-img:not([hidden])', { timeout: 30000 });
  await page.tap('.learn-card .quiz-img');
  await page.waitForSelector('.zoom-view .zoom-img', { timeout: 5000 });
  await page.waitForTimeout(300);
  const zr = await page.evaluate(() => { const r = document.querySelector('.zoom-img').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  await page.touchscreen.tap(zr.x, zr.y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(zr.x, zr.y);
  await page.waitForTimeout(400);
  const zt = await page.evaluate(() => document.querySelector('.zoom-img')?.style.transform ?? '');
  await page.tap('.zoom-close');
  await page.waitForTimeout(300);
  const zc = await page.evaluate(() => ({ gone: !document.querySelector('.zoom-view'), quiz: !document.querySelector('.learn-card').hidden }));
  check(zr.w > 300 && /scale\(2\.5\)/.test(zt) && zc.gone && zc.quiz, `a quiz picture opens full screen (${Math.round(zr.w)} px wide), a double tap zooms in (${zt}), and the X closes it`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Guess the link: two country facts and four answers; the answer comes with its chart, and "See it
  // on the map" opens Compare two filters on that pair.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="link"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
  const lq = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', pair: document.querySelector('.learn-card .quiz-link')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
  await page.waitForTimeout(500);
  const la = await page.evaluate(() => ({ fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '', plot: !!document.querySelector('.learn-card .quiz-plot'), k: window.atlas.learn.quiz.qs[0].link }));
  check(/1\/10/.test(lq.head) && lq.opts.length === 4 && new Set(lq.opts).size === 4 && /×/.test(lq.pair) && /ρ = −?0\.\d\d/.test(la.fb) && la.plot, `quiz "link": ${lq.pair} (${lq.opts.join(' / ')}): ${la.fb.slice(0, 60)}`);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /See it on the map/.test(b.textContent))?.click());
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => ({ learn: document.querySelector('.learn-card').hidden, card: !document.querySelector('.compare-card').hidden, o: window.atlas.app.instance('compare')?.options }));
  check(seen.learn && seen.card && seen.o?.a === la.k?.a && seen.o?.b === la.k?.b, `"See it on the map" opens Compare two filters on that pair (${seen.o?.a} × ${seen.o?.b})`);
  await page.evaluate(() => document.querySelector('.compare-card [aria-label="Close"]')?.click());
  // Which language family?: a language and where it is official, four families; the answer names its close
  // relatives, and "See the families on the map" turns on the Languages filter by family.
  await page.waitForTimeout(400);
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="family"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
  const fq = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', hint: document.querySelector('.learn-card .tool-hint')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
  await page.waitForTimeout(400);
  const ff = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  check(/1\/10/.test(fq.head) && fq.opts.length === 4 && new Set(fq.opts).size === 4 && /🗣️/.test(fq.item) && /Official in/.test(fq.hint) && / is an? .+ language/.test(ff), `quiz "family": ${fq.item} (${fq.opts.join(' / ')}): ${ff}`);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /See the families on the map/.test(b.textContent))?.click());
  await page.waitForTimeout(1200);
  const fam = await page.evaluate(() => ({ learn: document.querySelector('.learn-card').hidden, view: window.atlas.app.instance('languages')?.options.view }));
  check(fam.learn && fam.view === 'family', `"See the families on the map" turns on Languages by family (${fam.view})`);
  await page.evaluate(() => window.atlas.app.deactivate('languages'));
  await page.waitForTimeout(300);
  // The quiz card folds to show the map ("Map") and comes back ("Quiz"); the answer's pin is named
  // and sits below the card; after ten questions the result lists each with right or wrong.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="dish"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
  await page.waitForTimeout(2600);
  const ans = await page.evaluate(() => {
    const v = window.atlas.app.renderer.view, q = window.atlas.learn.quiz, cur = q.qs[0];
    const pin = window.atlas.learn.pin, p = pin && v.project(pin.lon, pin.lat);
    const marked = [...document.querySelectorAll('.learn-card .quiz-opt')].filter((b) => b.classList.contains('ok') || b.classList.contains('bad')).length;
    return { bottom: document.querySelector('.learn-card').getBoundingClientRect().bottom, inset: v.insetTop, pinY: p ? p[1] : -1, named: window.atlas.app.renderer.labels.items.some((l) => l.text === pin?.text), marked: cur.ok ? marked === 1 : marked === 2 };
  });
  check(ans.inset > ans.bottom && ans.pinY > ans.bottom && ans.named && ans.marked, `the answer's pin is named and in view below the card (pin at ${Math.round(ans.pinY)} px, card ends at ${Math.round(ans.bottom)})`);
  await page.evaluate(() => document.querySelector('.learn-card .quiz-peek').click());
  await page.waitForTimeout(400);
  const folded = await page.evaluate(() => ({ opts: document.querySelectorAll('.learn-card .quiz-opt').length, h: document.querySelector('.learn-card').getBoundingClientRect().height, next: !!document.querySelector('.learn-card .primary') }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-peek').click());
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => document.querySelectorAll('.learn-card .quiz-opt').length);
  check(folded.opts === 0 && folded.h < 200 && folded.next && back === 4, `"Map" folds the quiz to one line (${Math.round(folded.h)} px) and "Quiz" brings it back`);
  for (let i = 0; i < 10; i++) {
    if (i > 0) await page.evaluate(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await page.waitForTimeout(250);
    await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /Next|See result/.test(b.textContent))?.click());
    await page.waitForTimeout(300);
  }
  const res = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', rows: document.querySelectorAll('.quiz-sum-row').length, marks: [...document.querySelectorAll('.quiz-sum-mark')].map((m) => m.textContent).join(''), thumbs: document.querySelectorAll('.quiz-sum-row .quiz-thumb').length }));
  check(/Result \d+\/10/.test(res.head) && res.rows === 10 && /^[✓✗]{10}$/.test(res.marks) && res.thumbs === 10, `the result lists all ten questions with a picture each (${res.marks})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // States and provinces: 48 countries; in Mexico, a tap on the state asked for scores, and the
  // result lists every state asked with its shape.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="region"]').click());
  await page.waitForSelector('[data-region="MEX"]', { timeout: 15000 });
  const nCountries = await page.evaluate(() => document.querySelectorAll('[data-region]').length);
  await page.evaluate(() => document.querySelector('[data-region="MEX"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-q', { timeout: 15000 });
  await page.waitForTimeout(2800);
  const tgt = await page.evaluate(() => {
    const L = window.atlas.learn, q = L.quiz, r = L.regions.list.find((x) => x.id === q.qs[q.i].id);
    return { p: window.atlas.app.renderer.view.project(r.at[0], r.at[1]), n: r.n };
  });
  // Every state can be tapped: none sits under the zoom buttons or the card once Mexico is framed.
  const hidden = await page.evaluate(() => window.atlas.learn.regions.list.filter((x) => !x.far).filter((x) => {
    const p = window.atlas.app.renderer.view.project(x.at[0], x.at[1]);
    return !p || document.elementFromPoint(p[0], p[1])?.tagName !== 'CANVAS';
  }).map((x) => x.n));
  check(hidden.length === 0, `States and provinces: every state of Mexico can be tapped once it is framed${hidden.length ? ` (under the buttons: ${hidden.join(', ')})` : ''}`);
  if (tgt.p) await page.touchscreen.tap(tgt.p[0], tgt.p[1]);
  await page.waitForTimeout(800);
  const got = await page.evaluate(() => ({ score: window.atlas.learn.quiz?.score, fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '' }));
  check(nCountries === 48 && got.score === 1 && /Correct/.test(got.fb), `States and provinces: a tap on ${tgt.n} scores in Mexico (${nCountries} countries; ${got.fb})`);
  // The map's own state names are hidden while it asks (v0.56.1: COAHUILA was written on Coahuila), on every question.
  const namesAsked = [await page.evaluate(() => window.atlas.app.renderer.regionLabels)];
  await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((x) => /Next/.test(x.textContent))?.click());
  await page.waitForTimeout(400);
  namesAsked.push(await page.evaluate(() => window.atlas.app.renderer.regionLabels));
  for (let i = 0; i < 30 && !(await page.evaluate(() => !!window.atlas.learn.quiz?.done)); i++) {
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('.learn-card .tool-actions button')];
      (b.find((x) => /Show me/.test(x.textContent)) ?? b.find((x) => /Next|See result/.test(x.textContent)))?.click();
    });
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(400);
  const regRes = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', rows: document.querySelectorAll('.quiz-sum-row').length, shapes: [...document.querySelectorAll('.quiz-sum-row .quiz-thumb img')].filter((i) => i.complete && i.naturalWidth > 0).length }));
  check(/Result 1\/10/.test(regRes.head) && regRes.rows === 10 && regRes.shapes === 10, `its result lists the ten states with their shapes (${regRes.head.slice(0, 16)})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  const namesAfter = await page.evaluate(() => window.atlas.app.renderer.regionLabels);
  check(namesAsked.every((x) => x === false) && namesAfter === true, `the map's state names are hidden while the quiz asks (${namesAsked.join(', ')}) and back after it (${namesAfter})`);
  // Where in the world: a tap on the globe is the answer; then the story opens at the item.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="where"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-item', { timeout: 30000 });
  await page.touchscreen.tap(206, 640);
  await page.waitForTimeout(700);
  const fb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  check(/km/.test(fb), `quiz "where": a tap on the globe is scored by distance (${fb.slice(0, 70)})`);
  // v0.41.1: a line from the tap to the place; a tap on the map after answering is the quiz's (no country card under it).
  const line = await page.evaluate(() => ({ guess: !!window.atlas.learn['guess'], pin: !!window.atlas.learn['pin'] }));
  await page.touchscreen.tap(206, 700);
  await page.waitForTimeout(500);
  const noCard = await page.evaluate(() => ({ sel: window.atlas.app.selection ?? null, card: !!document.querySelector('.country-card:not([hidden])') }));
  check(line.guess && line.pin && !noCard.sel && !noCard.card, `quiz "where": a line from your tap to the place (${line.guess && line.pin}); a tap on the map while the quiz runs opens no country card (${noCard.sel ?? 'none'})`);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /See it in the story/.test(b.textContent))?.click());
  await page.waitForSelector('.warbar', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const opened = await page.evaluate(() => ({ mode: window.atlas.app.mode, card: !!document.querySelector('.country-card:not([hidden])') }));
  // Any collection the Where quiz draws from.
  check(['eras', 'food', 'structures', 'people', 'life', 'games', 'sports', 'breeds', 'journeys', 'beliefs', 'writing', 'plagues', 'disasters', 'music', 'art', 'inventions', 'heritage'].includes(opened.mode) && opened.card, `"See it in the story" opens the story at the item (${opened.mode})`);
  // A city tour: Hagia Sophia (Great structures), then the siege of 717 (Wars), both over Istanbul.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Istanbul through time"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const stop = async () => {
    await page.waitForTimeout(3500);
    return page.evaluate(() => { const v = window.atlas.app.renderer.view; return { mode: window.atlas.app.mode, lon: v.lon, lat: v.lat, zoom: v.zoom, n: document.querySelector('.learn-card .tour-tools')?.textContent ?? '', bar: document.querySelector('.wb-title')?.textContent ?? '' }; });
  };
  const near = (s) => Math.abs(s.lon - 28.97) < 0.3 && Math.abs(s.lat - 41.01) < 0.3 && s.zoom > 15;
  const s1 = await stop();
  check(s1.mode === 'structures' && near(s1) && /1\/9/.test(s1.n), `a city tour opens a Great structures step over Istanbul (${s1.bar}, zoom ${s1.zoom.toFixed(0)})`);
  const below = await page.evaluate(() => ({ inset: window.atlas.app.renderer.view.insetTop, bottom: document.querySelector('.learn-card').getBoundingClientRect().bottom, mid: window.atlas.app.renderer.view.midY }));
  check(below.inset > below.bottom && below.mid > below.bottom, `the tour's map centres below its card (middle at ${Math.round(below.mid)} px, card ends at ${Math.round(below.bottom)})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Next"]').click());
  const s2 = await stop();
  check(s2.mode === 'wars' && near(s2) && /2\/9/.test(s2.n), `its next stop is a Wars step, still over Istanbul (${s2.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('.learn-card').hidden), 'closing the tour hides its card');
  // Capitals of the ancient world: its first stop opens Mesopotamia and flies to Uruk.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Capitals of the ancient world"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const uruk = await stop();
  check(uruk.mode === 'people' && Math.abs(uruk.lon - 45.64) < 0.3 && Math.abs(uruk.lat - 31.32) < 0.3 && /1\/11/.test(uruk.n), `a tour of ancient capitals starts at Uruk (${uruk.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Winter Games: its first stop opens the Chamonix 1924 step of Games of the world.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Winter Games"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const cham = await stop();
  check(cham.mode === 'games' && /first Winter Games/.test(cham.bar) && /1\/12/.test(cham.n), `the Winter Games tour starts at Chamonix (${cham.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Along the Silk Road: its first stop opens the Silk Road story at Zhang Qian's mission.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Along the Silk Road"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const silk = await stop();
  check(silk.mode === 'journeys' && /Zhang Qian/.test(silk.bar) && /1\/13/.test(silk.n), `the Silk Road tour starts with Zhang Qian (${silk.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Holy places: its first stop opens the faiths story at Göbekli Tepe; The story of the alphabet starts
  // with the first letters, in Egypt.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Holy places"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const holy = await stop();
  check(holy.mode === 'beliefs' && Math.abs(holy.lon - 38.92) < 0.3 && Math.abs(holy.lat - 37.22) < 0.3 && /1\/12/.test(holy.n), `the Holy places tour starts at Göbekli Tepe (${holy.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="The story of the alphabet"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const abc = await stop();
  check(abc.mode === 'writing' && /letters/.test(abc.bar) && /1\/9/.test(abc.n), `the alphabet tour starts with the first letters (${abc.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Pandemics that changed history starts at Constantinople in 542; Tsunamis across the oceans with the
  // orphan tsunami of 1700 in Japan.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Pandemics that changed history"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const pan = await stop();
  check(pan.mode === 'plagues' && Math.abs(pan.lon - 28.98) < 0.3 && Math.abs(pan.lat - 41.01) < 0.3 && /1\/7/.test(pan.n), `the pandemics tour starts at Constantinople (${pan.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Tsunamis across the oceans"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const tsu = await stop();
  check(tsu.mode === 'disasters' && /orphan tsunami/i.test(tsu.bar) && /1\/9/.test(tsu.n), `the tsunamis tour starts with the orphan tsunami of 1700 (${tsu.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // What are you hearing?, Which book is it from?, Who made it?: the clip, the line or the picture is the
  // question, and the name stays hidden until the answer.
  for (const kind of ['listen', 'opening', 'artist', 'site']) {
    await menu('Quiz');
    await page.evaluate((k) => document.querySelector(`[data-quiz="${k}"]`).click(), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
    const q = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', named: !!document.querySelector('.learn-card .quiz-item'), clip: !!document.querySelector('.learn-card .item-clip'), quote: !!document.querySelector('.learn-card .item-quote'), img: !!document.querySelector('.learn-card .quiz-img'), opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
    await page.waitForTimeout(400);
    const a = await page.evaluate(() => ({ fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '', named: !!document.querySelector('.learn-card .quiz-item') }));
    const shown = kind === 'listen' ? q.clip : kind === 'opening' ? q.quote : q.img;
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && shown && !q.named && a.named && !!a.fb, `quiz "${kind}": ${q.q} (${q.opts.join(' / ')}) → ${a.fb.slice(0, 60)}`);
    await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
    await page.waitForTimeout(300);
  }
  // Sounds of the world opens the gamelan of Java; First lines opens The Tale of Genji in Kyoto.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Sounds of the world"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const snd = await stop();
  check(snd.mode === 'music' && /gamelan/i.test(snd.bar) && /1\/11/.test(snd.n), `the instruments tour starts with the gamelan (${snd.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="First lines"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const fl = await stop();
  check(fl.mode === 'books' && /Genji|Heian/i.test(fl.bar) && /1\/10/.test(fl.n), `the First lines tour starts in Heian Kyoto (${fl.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Lost and rebuilt starts in Warsaw; Invented in Latin America starts with Olmec rubber.
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Lost and rebuilt"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const lr = await stop();
  check(lr.mode === 'heritage' && /Warsaw|paintings/i.test(lr.bar) && /1\/6/.test(lr.n), `the Lost and rebuilt tour starts in Warsaw (${lr.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  await menu('Guided tours');
  await page.evaluate(() => document.querySelector('[data-tour="Invented in Latin America"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  const ila = await stop();
  check(ila.mode === 'inventions' && /rubber/i.test(ila.bar) && /1\/11/.test(ila.n), `the Invented in Latin America tour starts with rubber (${ila.bar})`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // Who invented it?: the invention is named, four inventors to choose from.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="inventor"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
  const iq = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', named: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
  await page.waitForTimeout(400);
  const ifb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  check(/1\/10/.test(iq.head) && /Who invented it/.test(iq.q) && !!iq.named && iq.opts.length === 4 && new Set(iq.opts).size === 4 && /: /.test(ifb), `quiz "inventor": ${iq.named} (${iq.opts.join(' / ')}) → ${ifb.slice(0, 70)}`);
  await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  check(!errors.length, `no page errors in quizzes and tours${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 14. Play and learn more: Put them in order, Time detective, the daily challenge (the same questions in two
// browsers on the same day), your progress and its badges, On this day with the stories, and a new city tour.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const menu = async (re) => {
    await page.evaluate((re) => window.__menu(re), re);
    await page.waitForTimeout(500);
  };
  const close = async () => { await page.evaluate(() => document.querySelector('.learn-card [aria-label="Close"]')?.click()); await page.waitForTimeout(500); };
  await menu('Quiz');
  const panel = await page.evaluate(() => ({ daily: document.querySelector('[data-quiz="daily"]')?.textContent ?? '', progress: !!document.querySelector('[data-panel="progress"]'), order: !!document.querySelector('[data-quiz="order"]'), det: !!document.querySelector('[data-quiz="detective"]') }));
  check(/Daily challenge #\d+/.test(panel.daily) && panel.progress && panel.order && panel.det, `the Quiz panel has the daily challenge, your progress and the two new games (${panel.daily.slice(0, 60)})`);
  // Put them in order: four things; three taps number all four; the check puts them in order with their dates.
  await page.evaluate(() => document.querySelector('[data-quiz="order"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .order-row', { timeout: 30000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll('.learn-card .order-row')].map((r) => r.dataset.order));
  for (let k = 0; k < 3; k++) { await page.evaluate(() => [...document.querySelectorAll('.learn-card .order-row:not(.picked)')][0]?.click()); await page.waitForTimeout(150); }
  const nums = await page.evaluate(() => [...document.querySelectorAll('.learn-card .order-row .order-num')].map((x) => x.textContent).join(''));
  // A tap on the second takes it and the ones after it back.
  await page.evaluate(() => document.querySelectorAll('.learn-card .order-row.picked')[1]?.click());
  await page.waitForTimeout(150);
  const back = await page.evaluate(() => document.querySelectorAll('.learn-card .order-row.picked').length);
  for (let k = 0; k < 2; k++) { await page.evaluate(() => [...document.querySelectorAll('.learn-card .order-row:not(.picked)')][0]?.click()); await page.waitForTimeout(150); }
  await page.evaluate(() => document.querySelector('.learn-card [data-check]')?.click());
  await page.waitForTimeout(800);
  const ord = await page.evaluate(() => {
    const q = window.atlas.learn.quiz, cur = q.qs[0];
    return { fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '', ts: [...document.querySelectorAll('.learn-card .order-row')].map((r) => cur.set.find((x) => (x.id ?? x.name.en) === r.dataset.order).t), pins: window.atlas.learn.pins.length, subs: [...document.querySelectorAll('.learn-card .order-sub')].map((x) => x.textContent) };
  });
  check(rows.length === 4 && nums === '1234' && back === 1 && /in the right place|All four/.test(ord.fb) && ord.ts.every((t, i) => i === 0 || t >= ord.ts[i - 1]) && ord.pins === 4, `Put them in order: 4 things, numbered as tapped, then in order with dates (${ord.subs.map((x) => x.split(' · ')[0]).join(', ')}) → ${ord.fb}`);
  await close();
  // Time detective: the old borders with no names, four years; the answer names them and says what the world was like.
  await menu('Quiz');
  await page.evaluate(() => document.querySelector('[data-quiz="detective"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 });
  await page.waitForFunction(() => window.atlas.app.layers.some((l) => l.def.id === 'history'), null, { timeout: 30000 });
  const det = await page.evaluate(() => ({ q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', region: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent), stack: window.atlas.app.layers.map((l) => l.def.id).join(','), base: window.atlas.app.renderer.baseMap, labels: window.atlas.app.renderer.settings.labels.countries }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt').click());
  await page.waitForTimeout(800);
  const deta = await page.evaluate(() => ({ fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '', cap: document.querySelector('.learn-card .quiz-caption')?.textContent ?? '' }));
  check(/When is this map from/.test(det.q) && det.opts.length === 4 && new Set(det.opts).size === 4 && det.stack === 'history' && !det.base && !det.labels && /The world in/.test(deta.cap), `Time detective: ${det.region} (${det.opts.join(' / ')}), old borders without names → ${deta.fb} ${deta.cap.slice(0, 50)}`);
  await close();
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({ stack: window.atlas.app.layers.map((l) => l.def.id).join(','), base: window.atlas.app.renderer.baseMap, labels: window.atlas.app.renderer.settings.labels.countries }));
  check(after.stack === 'political' && after.base && after.labels, `closing Time detective brings back today's map and its names (${after.stack})`);
  // The daily challenge: eight questions (one of them Which country in between?); another browser gets the same ones
  // the same day.
  const dailyQs = async (p) => {
    await p.evaluate(() => window.atlas.learn.startQuiz('daily', 'world'));
    await p.waitForFunction(() => window.atlas.learn.quiz?.kind === 'daily', null, { timeout: 30000 });
    return p.evaluate(() => window.atlas.learn.quiz.qs.map((q) => `${q.kind}:${q.item?.id ?? q.det?.year ?? (q.set ? q.set.map((x) => x.id).join('+') : q.id)}`));
  };
  const d1 = await dailyQs(page);
  const other = await open({ viewport: { width: 1000, height: 700 } }, '#p=globe&l=political&c=20,30,1.4&lang=es');
  const d2 = await dailyQs(other.page);
  await other.ctx.close();
  check(d1.length === 8 && JSON.stringify(d1) === JSON.stringify(d2) && d1[0].startsWith('find') && d1.some((x) => x.startsWith('hop')) && d1.some((x) => x.startsWith('order')) && d1.some((x) => x.startsWith('detective')), `the daily challenge has 8 questions, the same in a second browser (${d1.map((x) => x.split(':')[0]).join(', ')})`);
  for (let i = 0; i < 8; i++) {
    const k = await page.evaluate(() => { const q = window.atlas.learn.quiz; return q.qs[q.i].kind; });
    // The questions answered on the map (find, where, and the days' rotating Where does it live? / Where does it grow?)
    // have Show me.
    if (['find', 'where', 'region', 'habitat', 'grows'].includes(k)) await page.evaluate(() => [...document.querySelectorAll('.learn-card button')].find((b) => /Show me/.test(b.textContent))?.click());
    else if (k === 'order') { for (let j = 0; j < 3; j++) { await page.evaluate(() => [...document.querySelectorAll('.learn-card .order-row:not(.picked)')][0]?.click()); await page.waitForTimeout(100); } await page.evaluate(() => document.querySelector('.learn-card [data-check]')?.click()); }
    else await page.evaluate(() => { const q = window.atlas.learn.quiz, cur = q.qs[q.i]; const b = [...document.querySelectorAll('.learn-card .quiz-opt')]; (b.find((x) => x.textContent && cur.options && cur.options.indexOf(cur.id) === b.indexOf(x)) ?? b[0])?.click(); });
    await page.waitForTimeout(700);
    await page.evaluate(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((b) => /Next|See result/.test(b.textContent))?.click());
    await page.waitForTimeout(700);
  }
  const res = await page.evaluate(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', marks: document.querySelector('.learn-card .result .result-headline')?.textContent ?? '', rows: document.querySelectorAll('.learn-card .quiz-sum-row').length, share: !!document.querySelector('.learn-card [data-share]'), p: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}') }));
  check(/Daily challenge #\d+/.test(res.head) && (res.marks.match(/🟩|🟥/gu) ?? []).length === 8 && res.rows === 8 && res.share && !!res.p.badges?.['daily-1'] && res.p.daily?.streak === 1, `the daily result: ${res.marks}, 8 rows, Share, the first daily badge and a 1-day streak`);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card .result-actions button')].find((b) => /Done/.test(b.textContent))?.click());
  await page.waitForTimeout(500);
  await menu('Quiz');
  const done = await page.evaluate(() => document.querySelector('[data-quiz="daily"]')?.textContent ?? '');
  await page.evaluate(() => document.querySelector('[data-panel="progress"]').click());
  await page.waitForTimeout(500);
  const prog = await page.evaluate(() => ({ subjects: document.querySelectorAll('.progress [data-subject]').length, got: [...document.querySelectorAll('.progress .badge-chip.got')].map((b) => b.dataset.badge), all: document.querySelectorAll('.progress .badge-chip').length }));
  check(/Done: \d\/8/.test(done) && prog.subjects === 6 && prog.got.includes('daily-1') && prog.all > 40, `once played, the card says "${done.slice(done.indexOf('Done'), done.indexOf('Done') + 30)}"; your progress shows 6 subjects and ${prog.all} badges (${prog.got.join(', ')} earned)`);
  await page.evaluate(() => document.querySelector('.sheet-close, .sheet [aria-label="Close"]')?.click());
  await page.waitForTimeout(300);
  // On this day: 11 November in the stories (the armistice of 1918), the day after, and a story opened at its step.
  await page.evaluate(() => window.atlas.learn.openOnThisDay(new Date(2026, 10, 11)));
  await page.waitForSelector('.otd-story', { timeout: 30000 });
  const otd = await page.evaluate(() => ({ date: document.querySelector('.otd-date')?.textContent ?? '', rows: [...document.querySelectorAll('.otd-story')].map((r) => r.textContent) }));
  await page.evaluate(() => document.querySelector('[data-otd="next"]').click());
  await page.waitForFunction(() => /12 November|November 12/.test(document.querySelector('.otd-date')?.textContent ?? ''), null, { timeout: 10000 });
  await page.waitForSelector('.otd-story', { timeout: 30000 });
  const story = await page.evaluate(() => document.querySelector('.otd-story').dataset.story);
  await page.evaluate(() => document.querySelector('.otd-story').click());
  await page.waitForFunction((k) => window.atlas.app.mode === k.split('/')[0], story, { timeout: 30000 }).catch(() => {});
  const opened = await page.evaluate(() => ({ mode: window.atlas.app.mode, bar: document.querySelector('.wb-title')?.textContent ?? '' }));
  check(/11 November|November 11/.test(otd.date) && otd.rows.some((r) => /1918/.test(r)) && opened.mode === story.split('/')[0], `On this day: 11 November in the stories (${otd.rows.length} entries, 1918 among them); the next day opens ${story} (${opened.bar})`);
  if (opened.mode) await page.evaluate((m) => window.atlas.time?.modes?.find((x) => x.id === m)?.exit(), opened.mode);
  await page.evaluate(() => document.querySelector('.warbar [aria-label="Close"], .wb-close')?.click());
  await page.waitForTimeout(800);
  // A new city tour: Buenos Aires starts with the May Revolution, at the Cabildo.
  await menu('Guided tours');
  const cities = await page.evaluate(() => document.querySelectorAll('[data-tour$="through time"]').length);
  await page.evaluate(() => document.querySelector('[data-tour="Buenos Aires through time"]').click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-tools', { timeout: 30000 });
  await page.waitForTimeout(3000);
  const ba = await page.evaluate(() => { const v = window.atlas.app.renderer.view; return { mode: window.atlas.app.mode, lon: v.lon, lat: v.lat, n: document.querySelector('.learn-card .tour-tools')?.textContent ?? '', title: document.querySelector('.learn-card .tool-head strong')?.textContent ?? '' }; });
  check(cities >= 20 && ba.mode === 'wars' && Math.abs(ba.lon + 58.37) < 0.3 && Math.abs(ba.lat + 34.61) < 0.3 && /1\/11/.test(ba.n), `${cities} city tours; Buenos Aires starts with ${ba.title} over the Cabildo`);
  await close();
  check(!errors.length, `no page errors in the new games, the daily challenge and On this day${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 15. Terrain in detail, with stand-in tiles (no outside server): zoomed in, the relief is drawn from height tiles
// that load for the area on screen and are freed as the map moves on (memory stays capped); detail can be turned
// off or kept to Wi-Fi; the counter counts; the zoom goes deeper; a saved area works offline and can be deleted;
// the 3D view raises the land.
{
  const zlib = await import('node:zlib');
  /** A PNG of 256 × 256 RGBA pixels from a function. */
  const png = (px) => {
    const raw = Buffer.alloc(256 * (256 * 4 + 1));
    for (let y = 0; y < 256; y++) { raw[y * 1025] = 0; for (let x = 0; x < 256; x++) { const [r, g, b] = px(x, y); const o = y * 1025 + 1 + x * 4; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255; } }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(256, 0); ihdr.writeUInt32BE(256, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  };
  // Terrarium heights: ridges from 0 to 3,000 m (R*256 + G + B/256 - 32768).
  const heightTile = (z, x, y) => png((px, py) => {
    const gx = x * 256 + px, gy = y * 256 + py;
    const hh = Math.round(1500 + 1500 * Math.sin(gx / 23) * Math.cos(gy / 31)) + 32768;
    return [hh >> 8, hh & 255, 0];
  });
  const picTile = png((px, py) => [60 + (px & 63), 110 + (py & 63), 70]);
  const run = async (opts, fn) => {
    const ctx = await browser.newContext(opts);
    const counts = { terrain: 0, sat: 0 };
    await ctx.route(/^https:\/\/s3\.amazonaws\.com\/elevation-tiles-prod\/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/, (r) => { counts.terrain++; const [, z, x, y] = r.request().url().match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/).map(Number); return r.fulfill({ status: 200, body: heightTile(z, x, y), contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); });
    await ctx.route(/^https:\/\/tiles\.maps\.eox\.at\//, (r) => { counts.sat++; return r.fulfill({ status: 200, body: picTile, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); });
    await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '#p=globe&l=relief&c=10.4,46.4,2&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    try { await fn(page, ctx, counts); } finally { check(!errors.length, `no page errors with detailed terrain (${opts.isMobile ? 'phone' : 'laptop'})${errors.length ? ': ' + errors.join(' | ') : ''}`); await ctx.close(); }
  };
  // Moves the map, then waits two frames, so the detail has seen the new place before anyone asks it.
  const zoomTo = (page, lon, lat, wz) => page.evaluate(async ([lo, la, w]) => {
    const r = window.atlas.app.renderer, v = r.view;
    v.lon = lo; v.lat = la; v.zoom *= 2 ** (w - v.webZoom); r.requestRender();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, [lon, lat, wz]);
  const mosaic = (page) => page.evaluate(() => { const m = window.atlas.app.layers[0]?.state.mosaic; const t = window.atlas.terrain; return { loaded: m?.loaded ?? 0, total: m?.total ?? 0, inMemory: t.tiles.size, max: t.tiles.max, requests: t.stats.requests, session: t.stats.session, fromSaved: t.stats.fromSaved }; });
  const settle = (page) => page.waitForFunction(() => { const m = window.atlas.app.layers[0]?.state.mosaic; return m && m.total > 0 && m.loaded === m.total; }, null, { timeout: 30000 }).catch(() => {});

  await run({ ...devices['Pixel 7'] }, async (page, ctx, counts) => {
    // Zoomed out: the world image alone, no tiles.
    const far = await mosaic(page);
    await zoomTo(page, 10.4, 46.4, 8);
    await settle(page);
    const a = await mosaic(page);
    // The relief is drawn from the heights: the map's pixels change when the detail arrives (mountains get shadows).
    const maxZoom = await page.evaluate(() => window.atlas.app.renderer.view.maxZoom);
    check(far.requests === 0 && a.total > 0 && a.loaded === a.total && a.requests >= a.total && counts.terrain >= a.total && a.session > 0 && maxZoom > 400,
      `zoomed in on the Alps, ${a.loaded} height tiles load for the area on screen (none zoomed out), ${(a.session / 1e3).toFixed(0)} KB counted; the zoom goes deeper (max ${maxZoom})`);
    // Moving round the world: new tiles at each place, but memory stays capped.
    for (let lon = -170; lon <= 175; lon += 12) {
      await zoomTo(page, lon, 30, 10);
      await settle(page);
    }
    const b = await mosaic(page);
    check(b.inMemory <= b.max && b.requests > b.max && b.loaded === b.total, `round the world, ${b.requests} tiles fetched but only ${b.inMemory} kept in memory (cap ${b.max}); the last place is complete (${b.loaded}/${b.total})`);
    // Detail off: no more downloads, and the zoom limit is back.
    await page.evaluate(() => { const t = window.atlas.terrain; t.prefs.detail = false; t.tiles.clear(); window.atlas.app.syncMaxZoom(); window.atlas.app.renderer.requestRender(); });
    await zoomTo(page, 15, 47, 8);
    await page.waitForTimeout(2500);
    const c = await mosaic(page);
    const m2 = await page.evaluate(() => window.atlas.app.renderer.view.maxZoom);
    check(c.requests === b.requests && c.total === 0 && m2 === 400, `with detail off, no tiles are fetched (${c.requests - b.requests}) and the deepest zoom is back to normal`);
    await page.evaluate(() => { const t = window.atlas.terrain; t.prefs.detail = true; window.atlas.app.syncMaxZoom(); window.atlas.app.renderer.requestRender(); });
    // Save the area on screen, at the "as on screen" level, heights and satellite.
    await zoomTo(page, 10.4, 46.4, 10);
    await settle(page);
    await page.evaluate(() => window.atlas.terrain.openSave());
    await page.waitForSelector('.terrain-est');
    await page.evaluate(() => { for (const el of document.querySelectorAll('.terrain-save .switch-input')) if (!el.checked) el.click(); });
    const est = await page.evaluate(() => document.querySelector('.terrain-est').textContent);
    await page.evaluate(() => document.querySelector('[data-terrain="save"]').click());
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('atlas-globe:saved-areas') || '[]').length === 1, null, { timeout: 60000 });
    const area = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-globe:saved-areas'))[0]);
    const cached = await page.evaluate(async () => (await (await caches.open('atlas-saved-tiles')).keys()).length);
    check(area.tiles > 0 && cached === area.tiles && area.bytes > 0 && /tiles, about/.test(est) && area.sources.length === 2, `saved "${area.name.en}": ${area.tiles} tiles (${(area.bytes / 1e6).toFixed(1)} MB), estimated beforehand as "${est}"`);
    // Offline: the saved tiles still draw the area.
    await ctx.setOffline(true);
    await page.evaluate(() => { const t = window.atlas.terrain; t.tiles.clear(); window.atlas.app.layers[0].state.mosaic?.free(); window.atlas.app.renderer.requestRender(); });
    const before = await mosaic(page);
    await zoomTo(page, 10.4, 46.4, 10);
    await settle(page);
    const off = await mosaic(page);
    check(off.total > 0 && off.loaded === off.total && off.fromSaved >= off.total && off.requests === before.requests, `offline, the saved area is sharp again from the device (${off.loaded}/${off.total} tiles, ${off.fromSaved - before.fromSaved} from the saved area, no downloads)`);
    await ctx.setOffline(false);
    // Delete it: the list is empty and so is the cache.
    page.once('dialog', (d) => d.accept());
    await page.evaluate(() => window.atlas.terrain.openSave());
    await page.waitForSelector('[data-delete]');
    await page.evaluate(() => document.querySelector('[data-delete]').click());
    // (waitForFunction cannot wait on an async check: poll.)
    let gone = { list: -1, cache: -1 };
    for (let k = 0; k < 30; k++) {
      gone = await page.evaluate(async () => ({ list: JSON.parse(localStorage.getItem('atlas-globe:saved-areas') || '[]').length, cache: (await (await caches.open('atlas-saved-tiles')).keys()).length }));
      if (!gone.list && !gone.cache) break;
      await page.waitForTimeout(300);
    }
    check(gone.list === 0 && gone.cache === 0, `deleting the area empties the list and its tiles (${gone.cache} left)`);
    await page.evaluate(() => window.atlas.shell.sheet.close());
    // 3D: the area on screen raised; the slider raises it more.
    await zoomTo(page, 10.4, 46.4, 8);
    await settle(page);
    await page.evaluate(() => { window.atlas.shell.openTab('map'); document.querySelector('.menu [data-menu="terrain3d"]').click(); });
    await page.waitForFunction(() => window.atlas.terrain3d.info.ready && window.atlas.terrain3d.info.frames > 0, null, { timeout: 60000 });
    const t3 = await page.evaluate(() => ({ ...window.atlas.terrain3d.info }));
    const nonEmpty = await page.evaluate(() => { const c = document.querySelector('.t3d-canvas'); const g = c.getContext('webgl2'); const px = new Uint8Array(4); g.readPixels(c.width >> 1, c.height >> 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return px[3]; });
    await page.evaluate(() => { const s = document.querySelector('.t3d-slider'); s.value = s.max; s.dispatchEvent(new Event('input')); });
    await page.waitForTimeout(400);
    const k2 = await page.evaluate(() => window.atlas.terrain3d.info.k);
    await page.evaluate(() => document.querySelector('[data-drape="satellite"]').click());
    await page.waitForFunction(() => window.atlas.terrain3d.info.tiles > 0, null, { timeout: 30000 }).catch(() => {});
    const sat = await page.evaluate(() => window.atlas.terrain3d.info.tiles);
    await page.evaluate(() => document.querySelector('.t3d-close').click());
    await page.waitForTimeout(500);
    const closed = await page.evaluate(() => ({ el: !!document.querySelector('.t3d'), cls: document.documentElement.classList.contains('t3d-open') }));
    check(t3.heights > 0 && t3.top > 2000 && k2 > t3.k && sat > 0 && !closed.el && !closed.cls, `3D: ${t3.heights} height tiles, highest point ${Math.round(t3.top)} m, ×${t3.k.toFixed(1)} raised to ×${k2.toFixed(1)}; a satellite drape of ${sat} tiles; closing leaves the map (${nonEmpty ? 'drawn' : 'not drawn'} at the centre)`);
  });
  // Only on Wi-Fi, on a device that says it is on mobile data: no downloads.
  await run({ viewport: { width: 1000, height: 700 } }, async (page) => {
    await page.evaluate(() => { Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ type: 'cellular' }) }); const t = window.atlas.terrain; t.prefs.wifiOnly = true; });
    await zoomTo(page, 10.4, 46.4, 8);
    await page.waitForTimeout(3000);
    const m = await mosaic(page);
    await page.evaluate(() => { Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ type: 'wifi' }) }); window.atlas.app.renderer.requestRender(); });
    await settle(page);
    const w = await mosaic(page);
    await page.evaluate(() => { window.atlas.terrain.prefs.wifiOnly = false; });
    check(m.requests === 0 && w.loaded > 0 && w.loaded === w.total, `"Only on Wi-Fi": nothing is fetched on mobile data (${m.requests}); on Wi-Fi the area loads (${w.loaded}/${w.total})`);
  });
}


// 16. Beyond Earth, with stand-in Trek tiles: the Space panel lists the worlds; the Moon shows its map, IAU names and
// landing sites, sharper tiles as you zoom in, a place's card ("named after") and a landing's card; Mars in 3D from its
// own heights; the solar system on a date; a space story steps onto the Moon and back; Which world is this? and Who
// landed here? show the world with no names; Back to Earth restores the map.
{
  const zlib = await import('node:zlib');
  const png = (px) => {
    const raw = Buffer.alloc(256 * (256 * 4 + 1));
    for (let y = 0; y < 256; y++) { raw[y * 1025] = 0; for (let x = 0; x < 256; x++) { const [r, g, b] = px(x, y); const o = y * 1025 + 1 + x * 4; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255; } }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(256, 0); ihdr.writeUInt32BE(256, 4); ihdr[8] = 8; ihdr[9] = 6;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  };
  const greyTile = png((px, py) => [90 + (px & 31), 90 + (py & 31), 95]);
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  let trek = 0;
  await ctx.route(/^https:\/\/trek\.nasa\.gov\/tiles\//, (r) => { trek++; return r.fulfill({ status: 200, body: greyTile, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=0,20,1&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // The Space panel: every world, by planets, moons and dwarf planets.
  await page.click('[data-dock="explore"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="space"]');
  await page.waitForTimeout(500);
  const worlds = await page.$$eval('.world-btn[data-world]', (b) => b.map((x) => x.getAttribute('data-world')));
  check(worlds.length >= 19 && worlds.includes('moon') && worlds.includes('pluto') && worlds.includes('titan'), `the Space panel lists ${worlds.length} worlds (${worlds.slice(0, 6).join(', ')}…)`);

  // The Moon: its map, names, landings and a bar with its maps; zoomed in, Trek tiles sharpen it.
  await page.click('.world-btn[data-world="moon"]');
  await page.waitForFunction(() => window.atlas.space.surface.ready && window.atlas.space.surface.names, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const moon = await page.evaluate(() => { const s = window.atlas.space.surface; return { mode: window.atlas.app.mode, id: s.id, names: s.names?.rows.length ?? 0, landings: s.here.length, chips: [...document.querySelectorAll('.worldbar [data-map]')].map((b) => b.getAttribute('data-map')), glow: window.atlas.app.renderer.worldStyle }; });
  check(moon.mode === 'world' && moon.id === 'moon' && moon.names > 1500 && moon.landings >= 30 && moon.chips.join() === 'photo,elev', `the Moon: ${moon.names} IAU names, ${moon.landings} landing sites, maps ${moon.chips.join(' and ')}`);
  await page.evaluate(() => { const v = window.atlas.app.renderer.view; v.flyTo({ lon: -20.08, lat: 9.62, zoom: 30 }, 10); window.atlas.app.renderer.requestRender(); });
  await page.waitForFunction(() => { const m = window.atlas.space.surface.mosaic; return m && m.total > 0 && m.loaded === m.total; }, null, { timeout: 20000 }).catch(() => {});
  const det = await page.evaluate(() => { const m = window.atlas.space.surface.mosaic; return { loaded: m?.loaded ?? 0, total: m?.total ?? 0 }; });
  check(det.total > 0 && det.loaded === det.total && trek > 0, `zoomed in on Copernicus, ${det.loaded}/${det.total} Trek tiles sharpen the map (${trek} fetched)`);
  // A named place's card.
  const cp = await page.evaluate(() => window.atlas.app.renderer.view.project(-20.08, 9.62));
  await page.mouse.click(cp[0], cp[1]);
  await page.waitForTimeout(500);
  const card = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(/Copernicus/.test(card) && /Crater/.test(card) && /Named after/.test(card) && /Polish astronomer/.test(card), `a tap on Copernicus opens its card: ${card.split('\n').slice(0, 9).join(' · ').slice(0, 140)}`);
  // A landing's card: Apollo 11.
  await page.evaluate(() => { window.atlas.shell.card.hide(); const v = window.atlas.app.renderer.view; v.flyTo({ lon: 23.47, lat: 0.67, zoom: 12 }, 10); window.atlas.app.renderer.requestRender(); });
  await page.waitForTimeout(800); await frames();
  const a11 = await page.evaluate(() => window.atlas.app.renderer.view.project(23.473, 0.6741));
  await page.mouse.click(a11[0], a11[1]);
  await page.waitForTimeout(500);
  const lcard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(/Apollo 11/.test(lcard) && /Armstrong/.test(lcard), `a tap on the Apollo 11 marker opens its card (${lcard.split('\n').slice(0, 3).join(' · ')})`);
  // The pointer over the Moon names no Earth country (on the Earth, Apollo 11's spot is in the Congo) and outlines none.
  await page.mouse.move(a11[0] + 30, a11[1] + 30);
  await page.waitForTimeout(400);
  const hov = await page.evaluate(() => ({ tip: !document.querySelector('.tooltip')?.hidden, hover: window.atlas.app.renderer.hover }));
  check(!hov.tip && !hov.hover, `the pointer over the Moon names no Earth country${hov.tip || hov.hover ? ` (${hov.hover})` : ''}`);

  // Mars in 3D: its own heights (Olympus Mons is about 21 km high).
  await page.evaluate(() => { window.atlas.shell.card.hide(); return window.atlas.space.enter('mars', { camera: { lon: -134, lat: 18.6, zoom: 6 } }); });
  await page.waitForTimeout(1500);
  await page.click('.wd-3d');
  await page.waitForFunction(() => window.atlas.terrain3d.info.ready, null, { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const t3 = await page.evaluate(() => window.atlas.terrain3d.info);
  check(t3.ready && t3.heights > 0 && t3.top > 20000 && t3.top < 23000 && t3.drape === 'photo', `Mars in 3D: ${t3.heights} height tiles, top ${Math.round(t3.top)} m, drape ${t3.drape}, ×${t3.k}`);
  await page.click('.t3d-close');

  // The solar system on a date: on 9 February 1986 Halley's Comet was at its closest to the Sun.
  await page.evaluate(() => window.atlas.space.openOrrery());
  await page.waitForTimeout(600);
  await page.fill('.orr-input', '1986-02-09');
  await page.dispatchEvent('.orr-input', 'change');
  await page.waitForTimeout(500);
  const orr = await page.evaluate(() => window.atlas.orrery.info);
  await page.click('[data-scale="inner"]');
  await page.waitForTimeout(400);
  const ep = await page.evaluate(() => { const s = window.atlas.orrery.spots?.find?.((x) => x.id === 'earth'); return s ? [s.x, s.y] : null; }).catch(() => null);
  // Halley's Comet (no globe to visit) opens its card with its distance; a planet goes straight to its globe (v0.49.0).
  const tappedH = await page.evaluate(() => { const o = window.atlas.orrery; const s = o.spots.find((x) => x.id === 'halley'); return s ? o.tap(s.x, s.y) : null; });
  await page.waitForTimeout(800);
  const ocard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const tapped = await page.evaluate(() => { const o = window.atlas.orrery; const s = o.spots.find((x) => x.id === 'mars'); return s ? o.tap(s.x, s.y) : null; });
  await page.waitForFunction(() => window.atlas.space.surface.id === 'mars' && !window.atlas.orrery.isOpen, null, { timeout: 10000 }).catch(() => {});
  const went = await page.evaluate(() => ({ id: window.atlas.space.surface.id, open: window.atlas.orrery.isOpen }));
  check(orr.open && Math.abs(orr.jd - 2446470.5) < 1 && !!ep && tappedH === 'halley' && /From the Sun on this date/.test(ocard) && tapped === 'mars' && went.id === 'mars' && !went.open,
    `the solar system on 9 February 1986 (JD ${orr.jd}); a tap on Halley's Comet opens its card with its distance, a tap on Mars goes to Mars`);
  if (went.open) await page.click('.orr-close');

  // A space story steps onto the Moon and back to the Earth.
  await page.evaluate(() => window.atlas.space.exit());
  await page.evaluate(() => window.atlas.time.stories.space.open('space-race', 0));
  await page.waitForTimeout(1500);
  const steps = await page.evaluate(async () => { const r = await fetch('data/space/space-race.json'); const c = await r.json(); return c.steps.map((s) => s.world ?? 'earth'); });
  const mi = steps.indexOf('moon');
  let onMoon = null, back = null;
  if (mi >= 0) {
    await page.evaluate((i) => window.atlas.time.stories.space.show('space-race', i), mi);
    await page.waitForTimeout(1500);
    onMoon = await page.evaluate(() => ({ id: window.atlas.space.surface.id, style: !!window.atlas.app.renderer.worldStyle }));
    const ei = steps.findIndex((w, k) => k > mi && w === 'earth');
    await page.evaluate((i) => window.atlas.time.stories.space.show('space-race', i), ei >= 0 ? ei : 0);
    await page.waitForTimeout(1000);
    back = await page.evaluate(() => ({ id: window.atlas.space.surface.id, style: !!window.atlas.app.renderer.worldStyle }));
  }
  check(mi >= 0 && onMoon?.id === 'moon' && onMoon.style && back?.id === null && !back.style, `The space race: step ${mi + 1} is on the Moon (the globe turns into it), the next Earth step brings the Earth back`);
  await page.evaluate(() => window.atlas.time.stories.space.exit());

  // Which world is this?: a world with no names and no bar; after the answer, the names come out.
  await page.evaluate(() => window.atlas.learn['startQuiz']('world', 'world'));
  await page.waitForTimeout(1500);
  const wq = await page.evaluate(() => ({ active: window.atlas.space.active, bare: window.atlas.space.surface.bare, bar: !!document.querySelector('.worldbar'), q: document.querySelector('.learn-card .quiz-q')?.textContent, opts: document.querySelectorAll('.learn-card .quiz-opt').length }));
  await page.click('.learn-card .quiz-opt');
  await page.waitForTimeout(600);
  const wa = await page.evaluate(() => ({ bare: window.atlas.space.surface.bare, fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '' }));
  check(wq.active && wq.bare && !wq.bar && wq.opts === 4 && !wa.bare && wa.fb.length > 5, `Which world is this?: a world with no names or bar, four answers; then "${wa.fb.slice(0, 60)}"`);
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  // Who landed here?: a pin on the Moon or Mars, four missions to that world.
  await page.evaluate(() => window.atlas.learn['startQuiz']('landed', 'world'));
  await page.waitForTimeout(1500);
  const lq = await page.evaluate(() => ({ id: window.atlas.space.surface.id, bare: window.atlas.space.surface.bare, q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: document.querySelectorAll('.learn-card .quiz-opt').length }));
  check((lq.id === 'moon' || lq.id === 'mars') && lq.bare && /Who landed here/.test(lq.q) && lq.opts === 4, `Who landed here?: "${lq.q}" with four missions`);
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.waitForTimeout(500);
  const afterQuiz = await page.evaluate(() => ({ active: window.atlas.space.active, id: window.atlas.space.surface.id }));
  check(!afterQuiz.active && afterQuiz.id === null, 'closing the quiz brings the Earth back');

  // Mercury's map; Back to Earth restores the map.
  await page.evaluate(() => window.atlas.space.enter('mercury'));
  await page.waitForTimeout(1500);
  const merc = await page.evaluate(() => ({ id: window.atlas.space.surface.id, ready: window.atlas.space.surface.ready }));
  await page.click('.wd-exit');
  await page.waitForTimeout(1200);
  const earth = await page.evaluate(() => ({ mode: window.atlas.app.mode, base: window.atlas.app.renderer.baseMap, style: window.atlas.app.renderer.worldStyle, layers: window.atlas.app.layers.map((l) => l.def.id) }));
  check(merc.id === 'mercury' && merc.ready && earth.mode === null && earth.base && earth.style === null && earth.layers.includes('political'), `Mercury's map loads; Back to Earth restores the map (${earth.layers.join(', ')})`);
  check(!errors.length, `no page errors beyond Earth${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 17. Stars, the galaxy and the elements: the real sky behind the globe; the sky from Paranal on a June night (the
// Southern Cross, Scorpius, the Milky Way), a tap and a constellation's card, Jupiter and Saturn at their 2020 conjunction,
// daylight; the galaxy from the nearest stars to the Local Group; the periodic table by origin, an element's card and its
// mines; Which constellation? and Where was this element made?; a tour under the Southern sky; search.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=-60,-20,1&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForFunction(() => window.atlas.sky.info.backdrop > 0, null, { timeout: 30000 }).catch(() => {});
  const bd = await page.evaluate(() => window.atlas.sky.info.backdrop);
  check(bd > 0, `the globe's backdrop is the real sky (${bd} frames drawn)`);

  // The Space panel opens the sky, the galaxy and the elements.
  await page.click('[data-dock="explore"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="space"]');
  await page.waitForTimeout(500);
  const btns = await page.$$eval('[data-space]', (b) => b.map((x) => x.getAttribute('data-space')));
  check(['sky', 'galaxy', 'elements'].every((k) => btns.includes(k)), `the Space panel opens the night sky, our galaxy and the elements (${btns.join(', ')})`);
  await page.click('[data-space="sky"]');
  await page.waitForTimeout(1500);
  const opened = await page.evaluate(() => window.atlas.sky.info.open);

  // From Paranal on a June night, looking at the Southern Cross with Centaurus beside it (a 90° view: on its own the
  // Cross, the smallest constellation, fills a phone's screen).
  await page.evaluate(() => window.atlas.sky.open({ place: { lon: -70.404, lat: -24.627, label: 'Paranal' }, time: '2027-06-10T03:30:00Z', target: 'Cru', fov: 90 }));
  await page.waitForTimeout(2000);
  const s1 = await page.evaluate(() => window.atlas.sky.info);
  check(opened && s1.open && s1.frame === 'horizon' && s1.sunAlt < -18 && s1.stars > 100 && s1.visible.includes('Cru') && s1.visible.includes('Cen'),
    `the sky from Paranal at night: ${s1.stars} stars, ${s1.visible.length} constellations in view (the Southern Cross, Centaurus…), the Sun ${Math.round(-s1.sunAlt)}° below the horizon`);
  // A tap in the middle of the view: the Southern Cross, or one of its stars.
  const mid = await page.evaluate(() => { const h = document.querySelector('.sky .orr-head').getBoundingClientRect(), f = document.querySelector('.sky .orr-foot').getBoundingClientRect(); return [innerWidth / 2, (h.bottom + f.top) / 2]; });
  const tapped = await page.evaluate(([x, y]) => window.atlas.sky.tap(x, y), mid);
  await page.waitForTimeout(800);
  const tcard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(!!tapped && /Crux|Southern Cross/.test(tcard), `a tap in the middle opens ${tapped}'s card (${tcard.split('\n').slice(0, 2).join(' · ')})`);
  // A constellation's card.
  await page.evaluate(() => window.atlas.sky.cardOf('Ori'));
  await page.waitForTimeout(800);
  const ocard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(/Orion/.test(ocard) && /Rigel|Betelgeuse/.test(ocard) && /square degrees/.test(ocard) && /Best seen/.test(ocard), `Orion's card: ${ocard.split('\n').filter(Boolean).slice(0, 6).join(' · ').slice(0, 150)}`);
  await page.evaluate(() => window.atlas.shell.card.hide());
  // Jupiter and Saturn side by side on 21 December 2020, from Madrid.
  await page.evaluate(() => window.atlas.sky.open({ place: { lon: -3.7, lat: 40.4, label: 'Madrid' }, time: '2020-12-21T17:30:00Z', target: 'jupiter', fov: 12 }));
  await page.waitForTimeout(1500);
  const mid2 = await page.evaluate(() => { const h = document.querySelector('.sky .orr-head').getBoundingClientRect(), f = document.querySelector('.sky .orr-foot').getBoundingClientRect(); return [innerWidth / 2, (h.bottom + f.top) / 2]; });
  const conj = await page.evaluate(([x, y]) => window.atlas.sky.tap(x, y), mid2);
  check(conj === 'jupiter' || conj === 'saturn', `Jupiter and Saturn together on 21 December 2020 (a tap on them: ${conj})`);
  // In daylight the Sun is up.
  await page.evaluate(() => window.atlas.sky.open({ time: '2027-06-10T16:00:00Z' }));
  await page.waitForTimeout(800);
  const day = await page.evaluate(() => window.atlas.sky.info.sunAlt);
  check(day > 20, `at noon in Madrid the Sun is ${Math.round(day)}° up`);
  await page.click('.sky-close');
  await page.waitForTimeout(400);

  // Our galaxy: the Milky Way from above, the nearest stars and the Local Group.
  await page.evaluate(() => window.atlas.galaxy.open('galaxy'));
  await page.waitForTimeout(2500);
  const g1 = await page.evaluate(() => window.atlas.galaxy.info);
  await page.evaluate(() => window.atlas.galaxy.go('nearby'));
  await page.waitForTimeout(2200);
  const g2 = await page.evaluate(() => window.atlas.galaxy.info);
  await page.evaluate(() => window.atlas.galaxy.go('local'));
  await page.waitForTimeout(2200);
  const g3 = await page.evaluate(() => window.atlas.galaxy.info);
  check(g1.labels.some((l) => /The Sun/.test(l)) && g2.R < 100 && g2.labels.some((l) => /Centauri|Proxima/.test(l)) && g3.R > 1e6 && g3.labels.some((l) => /Andromeda/.test(l)),
    `our galaxy: the Sun on the Milky Way, then the nearest stars (${g2.labels.slice(0, 3).join(', ')}…), then the Local Group (${g3.labels.filter((l) => /Andromeda|Triangulum|Magellanic/.test(l)).slice(0, 3).join(', ')})`);
  await page.click('.gal-close');

  // Where the elements come from: 118 squares; gold's card and its mines.
  await page.evaluate(() => window.atlas.elements.open());
  await page.waitForSelector('.elm-cell[data-z="79"]', { timeout: 15000 }).catch(() => {});
  const cells = await page.$$eval('.elm-cell', (c) => c.length);
  await page.click('[data-origin="ns"]').catch(() => {});
  const dim = await page.$$eval('.elm-cell.dim', (c) => c.length);
  await page.click('.elm-cell[data-z="79"]');
  await page.waitForTimeout(900);
  const ecard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(cells === 118 && dim > 50 && /Gold/.test(ecard) && /neutron/i.test(ecard) && /Mined/.test(ecard), `the periodic table: ${cells} elements, ${dim} dimmed for "merging neutron stars"; gold's card: ${ecard.split('\n').filter(Boolean).slice(0, 4).join(' · ').slice(0, 120)}`);
  await page.evaluate(() => [...document.querySelectorAll('.country-card a, .country-card button')].find((b) => /who mines it/i.test(b.textContent))?.click());
  await page.waitForTimeout(1200);
  const res = await page.evaluate(() => { const l = window.atlas.app.layers.find((x) => x.def.id === 'resources'); return l ? l.options.res : null; });
  check(res === 'gold' && !(await page.evaluate(() => window.atlas.elements.info.open)), `"Show who mines it" turns on the resources filter for gold (${res})`);

  // Which constellation?: one figure, no names; the answer brings them back; the end closes the sky.
  await page.evaluate(() => window.atlas.learn['startQuiz']('constellation', 'world'));
  await page.waitForTimeout(2500);
  const cq = await page.evaluate(() => ({ open: window.atlas.sky.info.open, bare: window.atlas.sky.bare, focus: window.atlas.sky.info.focus, opts: document.querySelectorAll('.learn-card .quiz-opt').length }));
  await page.click('.learn-card .quiz-opt');
  await page.waitForTimeout(700);
  const ca = await page.evaluate(() => ({ bare: window.atlas.sky.bare, fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '' }));
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.waitForTimeout(500);
  const cs = await page.evaluate(() => window.atlas.sky.info.open);
  check(cq.open && cq.bare && !!cq.focus && cq.opts === 4 && !ca.bare && ca.fb.length > 4 && !cs, `Which constellation?: ${cq.focus} drawn alone with four answers; then "${ca.fb.slice(0, 50)}"; closing the quiz closes the sky`);
  // Where was this element made?
  await page.evaluate(() => window.atlas.learn['startQuiz']('element', 'world'));
  await page.waitForTimeout(1200);
  const eq = await page.evaluate(() => ({ sym: document.querySelector('.learn-card .quiz-el-sym')?.textContent ?? '', opts: document.querySelectorAll('.learn-card .quiz-opt').length }));
  await page.click('.learn-card .quiz-opt');
  await page.waitForTimeout(500);
  const ea = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  check(eq.sym.length >= 1 && eq.opts === 4 && /%/.test(ea), `Where was this element made?: ${eq.sym} with four origins; then "${ea.slice(0, 70)}"`);
  await page.evaluate(() => window.atlas.learn['stopQuiz']());

  // A tour under the Southern sky: the sky from Paranal; the tour's end closes it.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(500);
  await page.click('[data-tour="A night under the Southern sky"]');
  await page.waitForTimeout(2500);
  const t1 = await page.evaluate(() => ({ open: window.atlas.sky.info.open, lat: window.atlas.sky.info.lat, card: document.querySelector('.learn-card .tour-title, .learn-card strong')?.textContent ?? '' }));
  await page.evaluate(async () => { const L = window.atlas.learn; L['tour'].i = 4; await L['showStep'](); });
  await page.waitForTimeout(1500);
  const t2 = await page.evaluate(() => window.atlas.sky.info.visible.includes('Cen'));
  await page.evaluate(() => window.atlas.learn['stopTour']());
  await page.waitForTimeout(600);
  const t3 = await page.evaluate(() => window.atlas.sky.info.open);
  check(t1.open && Math.abs(t1.lat + 24.6) < 0.1 && t2 && !t3, `A night under the Southern sky: from Paranal (${t1.lat.toFixed(1)}°), on to Omega Centauri; closing the tour closes the sky`);

  // Search: a constellation, a star and an element.
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'Orion');
  await page.waitForTimeout(300);
  const hits = await page.$$eval('.search-item', (r) => r.map((x) => x.textContent));
  await page.fill('.search-field', 'Sirius');
  await page.waitForTimeout(300);
  const hits2 = await page.$$eval('.search-item', (r) => r.map((x) => x.textContent));
  await page.click('.search-item');
  await page.waitForTimeout(1800);
  const after = await page.evaluate(() => ({ open: window.atlas.sky.info.open, card: document.querySelector('.country-card:not([hidden])')?.innerText ?? '' }));
  check(hits.some((x) => /Orion.*Constellation/.test(x)) && hits2.some((x) => /Sirius.*Star/.test(x)) && after.open && /Sirius/.test(after.card), `search finds Orion (constellation) and Sirius (star); picking Sirius opens the sky at it with its card`);
  check(!errors.length, `no page errors among the stars${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 18. Narrated tours and your own data. With a stand-in for the device's voices (headless browsers have none): a
// tour read aloud in Spanish by a Mexican voice rather than a Spanish one, the sentence being read marked, auto-play
// moving on when the voice is done; a story that waits for the voice; the screensaver's playlists (a view, its
// caption read aloud, the next view, the map put back) and a shared playlist link; your data: the panel, a sample
// with years (totals set aside, a year picked), a pasted table with decimal commas, regions, points with a card,
// Compare offered your numbers, the tables still there after a reload, and deleting one.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {}
    window.__spoken = [];
    const voices = [
      { name: 'Monica', lang: 'es-ES', voiceURI: 'es-es', localService: true },
      { name: 'Paulina', lang: 'es-MX', voiceURI: 'es-mx', localService: true },
      { name: 'Samantha', lang: 'en-US', voiceURI: 'en-us', localService: true },
    ];
    let speaking = false, cur = null, timer = 0;
    const synth = {
      getVoices: () => voices, get speaking() { return speaking; }, get pending() { return false; },
      speak(u) { speaking = true; cur = u; window.__spoken.push({ text: u.text, voice: u.voice && u.voice.name, at: Date.now() }); setTimeout(() => u.onstart && u.onstart(), 10); timer = setTimeout(() => { speaking = false; cur = null; u.onend && u.onend(); }, Math.min(1000, 20 * u.text.length)); },
      cancel() { clearTimeout(timer); speaking = false; const u = cur; cur = null; if (u && u.onend) u.onend(); },
      addEventListener() {}, pause() {}, resume() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.lang = ''; this.voice = null; this.rate = 1; } };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async (hash) => {
    await page.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(800);
  };
  await boot('#p=globe&l=political&c=-60,0,1&lang=es');

  // A tour read aloud: the Mexican voice, the sentence marked, and auto-play going on after the voice.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(600);
  await page.click('[data-tour="Born in the stars"]');
  await page.waitForTimeout(1200);
  await page.click('.tour-voice');
  // The sentence is marked while the voice reads it: watched from the page on every frame (a fixed wait can miss
  // it on a busy machine, where the stand-in voice finishes both short sentences first).
  const marked = await page.waitForFunction(() => window.__spoken.length >= 1 && document.querySelectorAll('.tour-s.reading').length === 1, null, { timeout: 5000, polling: 'raf' }).then(() => 1, () => 0);
  const v1 = await page.evaluate(() => ({ spoken: window.__spoken.slice() }));
  v1.marked = marked;
  // (A tour plays by itself from the start: no need to press ▶.)
  await page.waitForFunction(() => window.atlas.learn['tour']?.i >= 1, null, { timeout: 30000 }).catch(() => {});
  const v2 = await page.evaluate(() => ({ i: window.atlas.learn['tour']?.i, n: window.__spoken.length, first: window.__spoken.findIndex((s) => /átomos/i.test(s.text)) }));
  check(v1.spoken[0]?.voice === 'Paulina' && /Los primeros átomos/.test(v1.spoken[0]?.text) && v1.marked === 1 && v2.i === 1 && v2.n >= 3,
    `a tour read aloud in Spanish by a Mexican voice (${v1.spoken[0]?.voice}: "${v1.spoken[0]?.text}"), its sentence marked, auto-play on to stop ${(v2.i ?? 0) + 1} after the voice`);
  await page.evaluate(() => window.atlas.learn['stopTour']());
  await page.waitForTimeout(300);
  const quiet = await page.evaluate(() => window.speechSynthesis.speaking);
  check(!quiet, 'closing the tour stops the voice');

  // A story playing waits for the voice: the step changes only after its last sentence.
  await page.evaluate(() => { window.__spoken.length = 0; });
  await page.evaluate(() => window.atlas.time.stories.eras.open('scientific-revolution'));
  await page.waitForFunction(() => window.atlas.time.stories.eras.step >= 1, null, { timeout: 40000 }).catch(() => {});
  const st = await page.evaluate(() => ({ step: window.atlas.time.stories.eras.step, spoken: window.__spoken.map((x) => x.text) }));
  const firstNext = st.spoken.findIndex((x, i) => i > 0 && /^1543\.$/.test(x));
  check(st.step === 1 && firstNext > 2, `a story read aloud moves on when the voice is done (${firstNext} sentences of the first step read before "1543.")`);
  await page.evaluate(() => window.atlas.time.stories.eras.exit());
  await page.waitForTimeout(800);

  // The screensaver: the panel's playlists, my playlist, and a playlist playing with its captions read aloud.
  await page.evaluate(() => window.atlas.app.setLang('en'));
  await page.evaluate(() => window.atlas.shell.openScreensaver());
  await page.waitForTimeout(500);
  const pls = await page.$$eval('[data-playlist]', (b) => b.map((x) => x.getAttribute('data-playlist')));
  await page.click('.ss .settings-actions .pill.primary');
  await page.waitForTimeout(300);
  const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-playlist') || '[]'));
  check(['', 'planet', 'night', 'restless', 'water', 'life', 'wild', 'green', 'people', 'latam', 'space'].every((k) => pls.includes(k)) && mine.length === 1 && mine[0].stack.includes('political'),
    `ambient mode offers 9 playlists, Planets and moons and my own (${pls.length} cards); "Add this view" adds the map to my playlist`);
  await page.evaluate(() => { window.__spoken.length = 0; window.atlas.app.ambient.secs = 4; window.atlas.app.ambient.narrate = true; });
  await page.click('[data-playlist="restless"]');
  // The view's filters load, the map arrives, then the voice reads its line.
  await page.waitForFunction(() => window.__spoken.some((x) => /tectonic plates/.test(x.text)), null, { timeout: 20000 }).catch(() => {});
  const a1 = await page.evaluate(() => ({ ...window.atlas.shell.ambient.info, on: window.atlas.app.ambient.on, layers: window.atlas.app.layers.map((l) => l.def.id), cap: document.querySelector('.amb-caption')?.innerText, spoken: window.__spoken.map((x) => x.text).join(' ') }));
  await page.waitForFunction(() => window.atlas.shell.ambient.info.views >= 2, null, { timeout: 30000 }).catch(() => {});
  const a2 = await page.evaluate(() => ({ ...window.atlas.shell.ambient.info, layers: window.atlas.app.layers.map((l) => l.def.id) }));
  check(a1.on && a1.playlist === 'restless' && a1.layers.join() === 'relief,plates' && /tectonic plates/.test(a1.cap) && /tectonic plates/.test(a1.spoken) && a2.index === 1 && a2.layers.includes('volcanoes'),
    `Restless Earth plays: the plates (caption and voice), then the volcanoes (${a2.layers.join(', ')})${a1.on && a1.layers.join() === 'relief,plates' && /tectonic plates/.test(a1.cap ?? '') && /tectonic plates/.test(a1.spoken) ? '' : ` [${JSON.stringify(a1).slice(0, 300)}]`}`);
  // Read aloud or not (v0.33.2): a tap shows the exit hint and a button for the voice; the button does not exit, turns
  // the voice off (and on again, reading the view on screen), and Settings has the same switch.
  await page.click('.amb-overlay', { position: { x: 120, y: 320 } });
  await page.waitForTimeout(300);
  const vo1 = await page.evaluate(() => ({ shown: !!document.querySelector('.amb-tools.show'), pressed: document.querySelector('[data-amb="voice"]')?.getAttribute('aria-pressed') }));
  // Here the globe draws three or four frames a second (relief, plates and volcanoes in software), and waiting for the
  // button to hold still outlasts the 4 s it stays on screen: the taps go straight to it (a real tap, which would leave
  // ambient mode if the button were gone).
  await page.click('[data-amb="voice"]', { force: true });
  await page.waitForTimeout(700); // (the settings are saved 400 ms after a change)
  const vo2 = await page.evaluate(() => ({ on: window.atlas.app.ambient.on, narrate: window.atlas.app.ambient.narrate, pressed: document.querySelector('[data-amb="voice"]')?.getAttribute('aria-pressed'), saved: JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}').ambient?.voice }));
  const shown2 = await page.evaluate(() => { window.__spoken.length = 0; return !!document.querySelector('.amb-tools.show'); });
  await page.click('[data-amb="voice"]', { force: true });
  await page.waitForTimeout(600);
  const vo3 = await page.evaluate(() => ({ on: window.atlas.app.ambient.on, narrate: window.atlas.app.ambient.narrate, spoke: window.__spoken.map((x) => x.text).join(' ').slice(0, 60), words: window.atlas.shell.ambient.info.words.slice(0, 30) }));
  check(vo1.shown && vo1.pressed === 'true' && vo2.on && !vo2.narrate && vo2.pressed === 'false' && vo2.saved === false && shown2 && vo3.on && vo3.narrate && vo3.spoke.startsWith(vo3.words.slice(0, 20)),
    `ambient mode: a tap shows the voice button (on); a tap on it turns the voice off without leaving (saved: ${vo2.saved}), and on again reads the view on screen ("${vo3.spoke.slice(0, 40)}…")`);
  await page.evaluate(() => window.atlas.shell.ambient.stop());
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.atlas.shell.openSettings(true));
  await page.waitForTimeout(400);
  const setSwitch = await page.evaluate(() => [...document.querySelectorAll('.sheet label, .sheet .toggle')].some((x) => /Read each ambient view aloud/.test(x.textContent)));
  await page.evaluate(() => { window.atlas.shell.sheet.close(); window.atlas.app.ambient.narrate = false; window.atlas.app.save(); });
  check(setSwitch, 'Settings → Ambient mode has the switch to read each view aloud');
  const back = await page.evaluate(() => window.atlas.app.layers.map((l) => l.def.id).join());
  check(back === 'political', `stopping the screensaver puts the map back (${back})`);

  // Your data: the Filters list has its section and button; a sample with years.
  await page.click('[data-dock="map"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="filters"]');
  await page.waitForTimeout(600);
  const sec = await page.evaluate(() => !!document.querySelector('.cat-mine .fcard-add'));
  await page.click('.cat-mine .fcard-add');
  await page.waitForSelector('[data-sample="life-expectancy.csv"]', { timeout: 15000 });
  await page.click('[data-sample="life-expectancy.csv"]');
  await page.waitForSelector('.md-card', { timeout: 30000 });
  const pv = await page.evaluate(() => document.querySelector('.md-found')?.innerText ?? '');
  check(sec && /230 countries/.test(pv) && /1950–2023/.test(pv) && /totals set aside \(Africa/.test(pv) && /French Guiana|GUF/.test(pv),
    `"Your data" in the Filters list opens its panel; the life-expectancy sample: ${pv.split('\n').slice(0, 2).join(' · ')}`);
  await page.click('.md-add');
  await page.waitForTimeout(1500);
  const le = await page.evaluate(() => {
    const a = window.atlas, s = a.myData.sets[a.myData.sets.length - 1], id = `my-${s.id}`, inst = a.app.instance(id);
    const jp = inst?.def.info?.('JPN', inst, 'en')?.[0]?.value;
    a.app.setOption(id, 'year', '1950');
    const jp50 = inst?.def.info?.('JPN', inst, 'en')?.[0]?.value;
    return { id, on: !!inst, jp, jp50, legend: (inst?.def.legend?.(inst, 'en')?.actions ?? []).map((x) => x.label).join() };
  });
  check(le.on && parseFloat(le.jp) > 80 && parseFloat(le.jp50) < 70 && /Play the years/.test(le.legend), `on the map: Japan ${le.jp} in 2023, ${le.jp50} in 1950; the legend plays the years${/Play the years/.test(le.legend) ? '' : ` [legend: ${le.legend.slice(0, 120)}]`}`);

  // A pasted table with semicolons and decimal commas; a name it cannot find.
  await page.evaluate(() => window.atlas.app.emit('mydata'));
  await page.waitForTimeout(500);
  await page.click('.md-paste-box summary');
  await page.fill('.md-paste', 'País;Café (kg por persona)\nBrasil;6,2\nFinlandia;12\nAtlantis;3');
  await page.click('.md-paste-box .pill');
  await page.waitForSelector('.md-card', { timeout: 15000 });
  const pp = await page.evaluate(() => document.querySelector('.md-found')?.innerText ?? '');
  await page.click('.md-add');
  await page.waitForTimeout(1000);
  const bra = await page.evaluate(() => { const a = window.atlas, s = a.myData.sets[a.myData.sets.length - 1], inst = a.app.instance(`my-${s.id}`); return inst?.def.valueLabel?.('BRA', inst); });
  check(/2 countries/.test(pp) && /Not found \(1\): Atlantis/.test(pp) && bra === '6.2', `a pasted table with decimal commas: Brazil ${bra}; "Atlantis" reported as not found`);

  // Regions and points.
  for (const f of ['mexico-world-heritage.csv', 'latin-america-cities.csv']) {
    await page.evaluate(() => window.atlas.app.emit('mydata'));
    await page.waitForTimeout(400);
    await page.click(`[data-sample="${f}"]`);
    await page.waitForSelector('.md-card', { timeout: 30000 });
    await page.click('.md-add');
    await page.waitForTimeout(1500);
  }
  const rg = await page.evaluate(async () => {
    const a = window.atlas, s = a.myData.sets.find((x) => x.geo === 'region'), inst = a.app.instance(`my-${s.id}`);
    await new Promise((r) => setTimeout(r, 1500));
    return { ready: inst?.ready, rows: inst?.def.pick?.(-89.2, 20.6, inst, 'en') };
  });
  check(rg.ready && /Yucat/.test(rg.rows?.[0]?.value ?? '') && rg.rows?.length === 2, `regions: a point in Yucatán finds its state and value (${(rg.rows ?? []).map((r) => r.value).join(', ')})`);
  await page.evaluate(() => { window.atlas.shell.sheet.close(); window.atlas.app.flyTo(-46.6, -23.6, 4); });
  await page.waitForTimeout(3000);
  const sp = await page.evaluate(() => window.atlas.app.renderer.view.project(-46.627, -23.557)) ?? [0, 0];
  await page.mouse.click(sp[0], sp[1]);
  await page.waitForTimeout(1000);
  const card = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(/São Paulo/.test(card) && /Population/.test(card), `points: a tap on São Paulo opens its card (${card.split('\n').slice(0, 2).join(' · ')})`);

  // Compare two filters offers your numbers.
  await page.evaluate(() => window.atlas.shell.card.hide());
  await page.evaluate(() => window.atlas.app.emit('compare'));
  await page.waitForSelector('[data-pick="a"]', { timeout: 30000 }).catch(() => {});
  const cmp = await page.evaluate(() => [...(document.querySelector('[data-pick="a"]')?.options ?? [])].map((o) => o.value).filter((v) => v.startsWith('my:')));
  const leId = await page.evaluate(() => { const s = window.atlas.myData.sets.find((x) => x.years.length > 1); return `my:${s.id}:${s.columns[0].key}`; });
  check(cmp.includes(leId), `Compare two filters offers your numbers by country (${cmp.length}: life expectancy; a table of two countries is too small to compare)`);
  await page.evaluate(() => window.atlas.compare['stop']?.());

  // After a reload the tables are still there (and still on the map); deleting one takes its filter away.
  const before = await page.evaluate(() => window.atlas.myData.sets.length);
  await boot('');
  await page.waitForFunction(() => window.atlas.myData.sets.length > 0, null, { timeout: 15000 }).catch(() => {});
  const kept = await page.evaluate(() => ({ n: window.atlas.myData.sets.length, on: window.atlas.app.layers.filter((l) => l.def.id.startsWith('my-')).length }));
  const del = await page.evaluate(async () => { const a = window.atlas, s = a.myData.sets[0]; await a.myData.remove(s.id); return { left: a.myData.sets.length, reg: a.app.registry.has(`my-${s.id}`) }; });
  check(kept.n === before && kept.on >= 1 && del.left === before - 1 && !del.reg, `after a reload ${kept.n} tables are still here (${kept.on} on the map); deleting one removes its filter`);
  // A shared playlist: the link carries its views, and opens the screensaver with them.
  const link = Buffer.from(JSON.stringify([{ stack: ['koppen'] }, { stack: ['popdensity'], fly: [-58.4, -34.6, 3] }])).toString('base64url');
  await page.goto(url + `#ambient=1&mine=${link}&lang=en`).catch(() => {});
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForFunction(() => window.atlas.shell.ambient.info.views >= 1, null, { timeout: 15000 }).catch(() => {});
  const sh = await page.evaluate(() => ({ ...window.atlas.shell.ambient.info, layers: window.atlas.app.layers.map((l) => l.def.id), saved: JSON.parse(localStorage.getItem('atlas-playlist') || '[]').length }));
  await page.evaluate(() => window.atlas.shell.ambient.stop());
  check(sh.playlist === 'mine' && sh.layers.join() === 'koppen' && sh.saved === 2, `a shared playlist link opens the screensaver with its views (${sh.layers.join()}, ${sh.saved} views kept)`);
  check(!errors.length, `no page errors in v0.22.0's features${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 19. v0.23.0: fixes from the phone test, and Spain's Spanish. Tapping "Only on Wi-Fi" in Settings leaves the sheet
// where it was; Russia keeps its colour on Time detective's 1880 map as the map moves over the Middle East; a guided
// tour that shows a story has one set of controls (the story's own play, steps and count are hidden) and the story
// gets them back when the tour ends; an element's sky view has a button back to its card; the rumba has no clip
// (the recording was a narrator); with "Español (España)" the texts use Spain's words (and go back), the map's
// canvas measures Spain's words, and a voice from Spain comes first.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {}
    const voices = [
      { name: 'Paulina', lang: 'es-MX', voiceURI: 'es-mx', localService: true },
      { name: 'Monica', lang: 'es-ES', voiceURI: 'es-es', localService: true },
      { name: 'Samantha', lang: 'en-US', voiceURI: 'en-us', localService: true },
    ];
    const synth = { getVoices: () => voices, speaking: false, pending: false, speak(u) { setTimeout(() => u.onend && u.onend(), 50); }, cancel() {}, addEventListener() {}, pause() {}, resume() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.lang = ''; this.voice = null; this.rate = 1; } };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async (hash) => {
    // A new address that differs only in its hash does not load the page again: reload it.
    await page.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(800);
  };
  await boot('#p=globe&l=political&c=100,45,3&lang=en');

  // Settings: the Wi-Fi switch near the bottom of the sheet; a tap turns it on and nothing moves.
  await page.evaluate(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(800);
  await page.evaluate(() => { const b = document.querySelector('.sheet-body'), w = [...document.querySelectorAll('.switch')].find((x) => /Wi-Fi/.test(x.textContent)); b.scrollTop += w.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + 20; });
  await page.waitForTimeout(400);
  const where = () => page.evaluate(() => ({ head: Math.round(document.querySelector('.sheet-head').getBoundingClientRect().top), sheet: document.querySelector('.sheet').scrollTop, on: [...document.querySelectorAll('.switch')].find((x) => /Wi-Fi/.test(x.textContent)).querySelector('input').checked }));
  const w0 = await where();
  const box = await page.evaluate(() => { const r = [...document.querySelectorAll('.switch')].find((x) => /Wi-Fi/.test(x.textContent)).querySelector('.switch-track').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.touchscreen.tap(box[0], box[1]);
  await page.waitForTimeout(800);
  const w1 = await where();
  check(w1.on !== w0.on && w1.head === w0.head && w1.sheet === 0, `Settings: tapping "Only on Wi-Fi" switches it and the sheet stays put (head at ${w0.head} → ${w1.head}px, sheet scrolled ${w1.sheet}px)`);
  await page.touchscreen.tap(box[0], box[1]);
  await page.evaluate(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(500);

  // Time detective's 1880 map: Russia still coloured after the map moves over the Middle East.
  const shown = await page.evaluate(() => window.atlas.time.history.quizMap(1880));
  await page.evaluate(() => window.atlas.app.flyTo(55, 35, 3));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.atlas.app.flyTo(62, 38, 3.2));
  await page.waitForTimeout(2500);
  const ru = await page.evaluate(() => {
    const ren = window.atlas.app.renderer, g = document.getElementById('fg').getContext('2d');
    const px = (lon, lat) => { const p = ren.view.project(lon, lat); return p ? [...g.getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data] : null; };
    return { volga: px(46, 48), urals: px(60, 52), caspian: px(51, 41.5) };
  });
  await page.evaluate(() => window.atlas.time.history.quizMap(null));
  const near = (a, b) => a && b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 30;
  check(shown && ru.volga?.[3] === 255 && ru.urals?.[3] === 255 && near(ru.volga, ru.urals), `Time detective 1880: Russia keeps its colour over the Middle East (lower Volga ${ru.volga?.slice(0, 3)}, southern Urals ${ru.urals?.slice(0, 3)})`);

  // A guided tour stopping at a story: one set of controls.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(700);
  await page.click('[data-tour="Paris through time"]');
  await page.waitForFunction(() => document.querySelector('.warbar.guided'), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const vis = (sel) => [...document.querySelectorAll(sel)].some((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none');
  const g1 = await page.evaluate((v) => { const vis = new Function(`return (${v})`)(); return { guided: !!document.querySelector('.warbar.guided'), play: vis('.warbar .tb-play'), nav: vis('.warbar .wb-nav'), count: vis('.warbar .wb-count'), tourPlay: vis('.tour-card button, .learn-card button') }; }, vis.toString());
  await page.evaluate(() => window.atlas.learn['stopTour']());
  await page.waitForTimeout(1200);
  const g2 = await page.evaluate(() => ({ bar: !!document.querySelector('.warbar'), guided: !!document.querySelector('.warbar.guided') }));
  check(g1.guided && !g1.play && !g1.nav && !g1.count && !g2.guided, `a tour at a story step shows only the tour's controls (story play ${g1.play}, steps ${g1.nav}, count ${g1.count}); after the tour the story is unguided (${g2.bar ? 'bar kept' : 'bar closed'})`);
  await page.evaluate(() => { for (const s of Object.values(window.atlas.time.stories)) if (s.active) s.exit(); });
  await page.waitForTimeout(1200);

  // An element's sky view, and back to its card.
  await page.evaluate(() => window.atlas.elements.open());
  await page.waitForSelector('.elm-cell[data-z="79"]', { timeout: 15000 }).catch(() => {});
  await page.click('.elm-cell[data-z="79"]');
  await page.waitForTimeout(900);
  await page.evaluate(() => [...document.querySelectorAll('.country-card a, .country-card button')].find((b) => /in the sky/i.test(b.textContent))?.click());
  await page.waitForTimeout(2000);
  const sk = await page.evaluate(() => ({ sky: window.atlas.sky.info.open, back: document.querySelector('.sky-back:not([hidden])')?.textContent ?? '' }));
  await page.click('.sky-back');
  await page.waitForTimeout(1500);
  const bk = await page.evaluate(() => ({ sky: window.atlas.sky.info.open, table: window.atlas.elements.info.open, card: document.querySelector('.country-card:not([hidden])')?.innerText.split('\n').filter(Boolean).slice(0, 2).join(' ') ?? '' }));
  check(sk.sky && /Au/.test(sk.back) && !bk.sky && bk.table && /Gold/.test(bk.card), `from gold's card to the sky ("${sk.back}") and back to the table with gold's card (${bk.card})`);
  await page.evaluate(() => window.atlas.elements.close());
  await page.waitForTimeout(500);

  // The rumba: no clip (the recording only had a narrator).
  const rumba = await page.evaluate(async () => { const j = await (await fetch('data/music/latin-rhythms.json')).json(); const it = j.items.find((i) => i.id === 'rumba'); return it ? { audio: !!it.audio } : null; });
  check(rumba && !rumba.audio, `the Cuban rumba has no clip (${JSON.stringify(rumba)})`);

  // Spain's Spanish: a share link with lang=es-ES, a story's texts with Spain's words, the canvas, the voices.
  await boot('#p=globe&l=political&c=-60,0,1&lang=es-ES');
  await page.evaluate(() => window.atlas.time.stories.inventions.open('who-really-invented-it', 13));
  await page.waitForTimeout(2500);
  const words = () => page.evaluate(() => { const t = document.body.innerText; return { ord: (t.match(/ordenador/g) ?? []).length, comp: (t.match(/computadora/g) ?? []).length, lang: document.documentElement.lang }; });
  const es1 = await words();
  const cv = await page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.font = '16px sans-serif'; return [c.measureText('papas fritas').width, c.measureText('patatas fritas').width]; });
  await page.evaluate(() => window.atlas.app.setLang('es', 'latam'));
  await page.waitForTimeout(800);
  const es2 = await words();
  await page.evaluate(() => window.atlas.app.setLang('es', 'spain'));
  await page.waitForTimeout(800);
  const es3 = await words();
  check(es1.ord > 0 && es1.comp === 0 && es1.lang === 'es-ES' && es2.comp > 0 && es2.ord === 0 && es3.ord > 0 && es3.comp === 0, `Español (España): "ordenador" ×${es1.ord}, no "computadora"; Latin American Spanish brings back "computadora" ×${es2.comp}; and Spain's again`);
  check(Math.abs(cv[0] - cv[1]) < 0.01, `the map's canvas measures Spain's words ("papas fritas" as "patatas fritas": ${cv.map((x) => x.toFixed(1)).join(' = ')})`);
  await page.evaluate(() => window.atlas.time.stories.inventions.exit());
  await page.waitForTimeout(800);
  await page.evaluate(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => ({ seg: [...document.querySelectorAll('.seg-wrap .seg-btn')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')), voice: document.querySelector('.voice-settings select option')?.textContent ?? '' }));
  await page.evaluate(() => [...document.querySelectorAll('.seg-wrap .seg-btn')].find((b) => /Latinoam/.test(b.textContent))?.click());
  await page.waitForTimeout(800);
  const st2 = await page.evaluate(() => ({ spanish: window.atlas.app.spanish, voice: document.querySelector('.voice-settings select option')?.textContent ?? '', share: window.atlas.app.shareUrl() }));
  check(st.seg.join() === '📱 Como mi teléfono,English,Español (Latinoamérica),Español (España)*,Português (Brasil),Français,Deutsch' && /España/.test(st.voice) && st2.spanish === 'latam' && /México/.test(st2.voice) && /lang=es(&|$)/.test(st2.share), `Settings: ${st.seg.join(' | ')}; first voice ${st.voice}, and ${st2.voice} for Latin America`);
  check(!errors.length, `no page errors in v0.23.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 20. Map games: Border hop (v0.24.0). The menu (today's route, four goals, eight knowledge rounds, Blitz); a round
// played with taps on the map (names hidden, a country that does not border refused, the Kaliningrad note, par met
// for three stars and the best route of each goal); hints that cost points and stars; a knowledge round refusing
// Brazil; a challenge link; the daily route kept in your progress; the map and filters put back after a game, and a
// quiz closing it. And the dark-blue story areas lightened against the sea (Persia in Alexander's conquests).
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async (hash) => {
    await page.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(800);
  };
  await boot('#p=globe&l=political&c=10,40,1.2&lang=en');
  const info = () => page.evaluate(() => window.atlas.hop.info);

  // The menu.
  await page.evaluate(() => window.atlas.hop.openMenu());
  await page.waitForSelector('[data-play="daily"]', { timeout: 15000 }).catch(() => {});
  const menu = await page.evaluate(() => ({ daily: document.querySelector('[data-play="daily"]')?.textContent ?? '', goals: document.querySelectorAll('[data-goal]').length, rules: document.querySelectorAll('[data-rule]').length, blitz: !!document.querySelector('[data-play="blitz"]') }));
  check(/Daily route #\d+ · .+ → .+/.test(menu.daily) && menu.goals === 4 && menu.rules === 8 && menu.blitz, `Map games: ${menu.daily.split('·').slice(0, 2).join('·').trim()}; ${menu.goals} goals, ${menu.rules} knowledge rounds and Blitz`);

  // A round with taps: Spain → China, fewest people.
  await page.evaluate(() => window.atlas.hop.start({ from: 'ESP', to: 'CHN', goal: 'people', rule: null, overseas: false }, 'practice'));
  await page.waitForTimeout(2500);
  const hidden = await page.evaluate(() => ({ names: window.atlas.app.renderer.settings.labels.countries, layers: window.atlas.app.layers.map((l) => l.def.id).join(), sheet: !!document.querySelector('.sheet.open') }));
  const tapAt = async (lon, lat) => { const p = await page.evaluate(([a, b]) => window.atlas.app.renderer.view.project(a, b), [lon, lat]); if (p) await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(500); };
  await tapAt(2.5, 46.5);
  const t1 = await info();
  await tapAt(30, 27);
  const t2 = await info();
  const refused = await page.evaluate(() => document.querySelector('.play-card .quiz-fb')?.textContent ?? '');
  check(!hidden.names && hidden.layers === 'political' && t1.path.join() === 'ESP,FRA' && t2.path.join() === 'ESP,FRA' && /does not border/.test(refused), `a tap on France adds it (names hidden); a tap on Egypt is refused: "${refused}"`);
  for (const id of ['CHE', 'AUT', 'SVK', 'POL', 'RUS']) await page.evaluate((x) => window.atlas.hop.step(x), id);
  const note = await page.evaluate(() => document.querySelector('.play-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.hop.step('CHN'));
  await page.waitForTimeout(800);
  const d1 = await info();
  await page.evaluate(() => document.querySelector('[data-hop="others"]')?.getAttribute('aria-expanded') === 'false' && document.querySelector('[data-hop="others"]').click());
  await page.waitForTimeout(300);
  const card1 = await page.evaluate(() => ({ others: document.querySelectorAll('.hop-other').length, text: document.querySelector('.play-card')?.innerText ?? '' }));
  check(/Kaliningrad/.test(note) && d1.done?.score === 1000 && d1.done.stars === 3 && card1.others === 4 && /Fewest countries: 4 countries in between/.test(card1.text) && d1.done.badges.includes('play-1'),
    `Spain → China with the fewest people: 1000 ★★★ (par 272 M); the best route of each goal (${card1.others}); the Kaliningrad note; badges ${d1.done?.badges.join(', ')}`);

  // Hints: names, the population map and the next step; stars capped.
  await page.evaluate(() => window.atlas.hop.start({ from: 'NOR', to: 'IND', goal: 'people', rule: null, overseas: false }, 'practice'));
  await page.waitForTimeout(1500);
  await page.click('[data-hop="hints"]');
  await page.click('[data-hint="names"]');
  await page.click('[data-hint="filter"]');
  await page.waitForTimeout(1500);
  const h1 = await page.evaluate(() => ({ names: window.atlas.app.renderer.settings.labels.countries, layers: window.atlas.app.layers.map((l) => l.def.id).join() }));
  await page.click('[data-hint="step"]');
  const h2 = await info();
  for (let i = 0; i < 10 && !(await info()).done; i++) await page.evaluate(() => window.atlas.hop.hint('step'));
  const h3 = await info();
  check(h1.names && /fact-population/.test(h1.layers) && h2.path.length === 2 && h3.done && h3.done.stars === 1 && h3.done.score < 1000, `hints: names on, the population map on, the next step (${h2.path.join(' › ')}); finished with hints: ${h3.done?.score} points, ${h3.done?.stars} star`);

  // A knowledge round: only Spanish-speaking countries; Brazil refused.
  await page.evaluate(() => window.atlas.hop.start({ from: 'MEX', to: 'PRY', goal: 'count', rule: 'spa', overseas: false }, 'practice'));
  await page.waitForTimeout(1000);
  for (const id of ['GTM', 'HND', 'NIC', 'CRI', 'PAN', 'COL', 'BRA']) await page.evaluate((x) => window.atlas.hop.step(x), id);
  const k = await page.evaluate(() => ({ path: window.atlas.hop.info.path, fb: document.querySelector('.play-card .quiz-fb')?.textContent ?? '' }));
  check(!k.path.includes('BRA') && /not a Spanish-speaking country/.test(k.fb), `only Spanish-speaking countries: "${k.fb}"`);

  // The map and filters come back after a game; a quiz closes a game.
  await page.evaluate(() => window.atlas.hop.stop());
  await page.waitForTimeout(1200);
  const back = await page.evaluate(() => ({ names: window.atlas.app.renderer.settings.labels.countries, layers: window.atlas.app.layers.map((l) => l.def.id).join(), card: !document.querySelector('.play-card')?.hidden }));
  await page.evaluate(() => window.atlas.hop.start({ from: 'FRA', to: 'POL', goal: 'count', rule: null, overseas: false }, 'practice'));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.atlas.learn['startQuiz']('find', 'world'));
  await page.waitForTimeout(1200);
  const q = await page.evaluate(() => ({ hop: window.atlas.hop.active, quiz: !document.querySelector('.learn-card:not(.play-card)')?.hidden }));
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  check(back.names && back.layers === 'political' && !back.card && !q.hop && q.quiz, `after a game the names and filters are back (${back.layers}); starting a quiz closes the game`);

  // A challenge link, and the daily route.
  await boot('#hop=ESP-CHN&goal=people&beat=870');
  await page.waitForFunction(() => window.atlas.hop.active, null, { timeout: 10000 }).catch(() => {});
  const ch = await page.evaluate(() => ({ info: window.atlas.hop.info, text: document.querySelector('.play-card')?.innerText ?? '' }));
  check(ch.info?.mode === 'challenge' && ch.info.from === 'ESP' && ch.info.goal === 'people' && /A friend scored 870/.test(ch.text), `a challenge link opens the same round with the score to beat (${ch.info?.from} → ${ch.info?.to})`);
  await page.evaluate(() => window.atlas.hop.stop());
  await page.evaluate(() => window.atlas.hop.openMenu());
  await page.waitForSelector('[data-play="daily"]', { timeout: 10000 }).catch(() => {});
  await page.click('[data-play="daily"]');
  await page.waitForTimeout(1200);
  for (let i = 0; i < 16 && !(await info())?.done; i++) await page.evaluate(() => window.atlas.hop.hint('step'));
  const dd = await info();
  await page.evaluate(() => window.atlas.hop.stop());
  await page.evaluate(() => window.atlas.hop.openMenu());
  await page.waitForTimeout(800);
  const dm = await page.evaluate(() => ({ text: document.querySelector('[data-play="daily"]')?.textContent ?? '', saved: Object.keys(JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').play?.daily?.results ?? {}).length }));
  check(dd?.mode === 'daily' && !!dd.done && /Done/.test(dm.text) && dm.saved === 1, `the daily route (${dd?.from} → ${dd?.to}, ${dd?.goal}) is kept: "${dm.text.split('·').slice(-2).join('·').trim()}"`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Dark-blue story areas against the sea: Persia, in Alexander's conquests, stands out from the sea next to it.
  await page.evaluate(() => window.atlas.time.stories.wars.open('alexander', 3));
  await page.waitForTimeout(4500);
  const blue = await page.evaluate(() => {
    const ren = window.atlas.app.renderer, g = document.getElementById('fg').getContext('2d');
    const px = (lon, lat) => { const p = ren.view.project(lon, lat); return p ? [...g.getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data] : null; };
    const bg = (lon, lat) => { const p = ren.view.project(lon, lat); if (!p) return null; const c = document.createElement('canvas'); c.width = ren.view.w * ren.view.dpr; c.height = ren.view.h * ren.view.dpr; const x = c.getContext('2d'); x.drawImage(document.getElementById('bg') ?? document.querySelector('canvas'), 0, 0); x.drawImage(document.getElementById('fg'), 0, 0); return [...x.getImageData(Math.round(p[0] * ren.view.dpr), Math.round(p[1] * ren.view.dpr), 1, 1).data]; };
    return { persia: px(44.4, 32.5), sea: bg(51, 27) };
  });
  const lum = (c) => (c ? 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] : 0);
    // (The old dark blue, #2e6f9e, was about 42 brighter than the Gulf; the lightened one about 88.)
  check(blue.persia && blue.persia[2] > blue.persia[0] + 30 && lum(blue.persia) > lum(blue.sea) + 65, `Persia's blue stands out from the Persian Gulf (${blue.persia?.slice(0, 3)} against ${blue.sea?.slice(0, 3)})`);
  await page.evaluate(() => window.atlas.time.stories.wars.exit());
  check(!errors.length, `no page errors in v0.24.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 21. More map games (v0.25.0). The Map games panel (today's puzzles and the games: twelve since v0.29.0, fourteen with Fill the map and Put it on the map since v0.37.0); Pin it (a real tap,
// then pins on the spot: five rounds, the Sharpshooter badge; hard mode hides the seas' names); Higher or lower (the
// fact's map shown, the run ending at a miss); Grand tour (a tap on a city, the best order for three stars, land and
// history tours); Name them all (Spanish names typed in the English app, capitals without accents); Border chain (a
// tap on a neighbour, refusals); Outline (the shape drawn, a wrong guess showing a neighbour); the daily puzzles the
// same in a second browser and kept in the panel; the map put back, a quiz closing a game and a game closing a
// quiz; and "Which country in between?" in the quiz.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async (p, hash) => {
    await p.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForFunction(() => window.atlas?.play && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  await boot(page, '#p=globe&l=political&c=10,30,1.2&lang=en');
  const info = (g) => page.evaluate((x) => window.atlas.play[x].info, g);
  const tapAt = async (lon, lat) => { const p = await page.evaluate(([a, b]) => window.atlas.app.renderer.view.project(a, b), [lon, lat]); if (p) await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(400); return !!p; };
  const mapState = () => page.evaluate(() => ({ names: window.atlas.app.renderer.settings.labels.countries, seas: window.atlas.app.renderer.settings.labels.seas, layers: window.atlas.app.layers.map((l) => l.def.id).join(), game: document.documentElement.classList.contains('has-game'), card: !document.querySelector('.play-card')?.hidden }));

  // The panel.
  await page.evaluate(() => window.atlas.play.openMenu());
  await page.waitForSelector('[data-daily]', { timeout: 15000 }).catch(() => {});
  const panel = await page.evaluate(() => ({ daily: [...document.querySelectorAll('[data-daily]')].map((b) => b.dataset.daily), games: [...document.querySelectorAll('[data-game-open]')].map((b) => b.dataset.gameOpen), head: [...document.querySelectorAll('.sheet .sec-title')].map((x) => x.textContent).join(' | ') }));
  check(panel.daily.length === 13 && panel.games.join() === 'hop,pin,hilo,tour,names,chain,outline,museum,climate,explorer,sunrise,lives,when,fill,where,onmap' && /Today · 0\/13/.test(panel.head) && /Games · 16/.test(panel.head), `Map games: ${panel.head}; ${panel.games.join(', ')}`);

  // Pin it: its own panel, then a real tap and four pins on the spot.
  await page.click('[data-game-open="pin"]');
  await page.waitForSelector('[data-play="start"]', { timeout: 5000 }).catch(() => {});
  const pinPanel = await page.evaluate(() => ({ packs: document.querySelectorAll('.sheet .chip-row [data-v]').length, back: !!document.querySelector('[data-play="back"]') }));
  await page.click('.sheet .chip-row [data-v="capitals"]');
  await page.click('[data-play="start"]');
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const pinMap = await mapState();
  const p0 = await info('pin');
  // A player turns the globe to the place first (Pin it doesn't): it may be on the far side after the earlier sections.
  await page.evaluate(([a, b]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: a, lat: b }, 0); r.requestRender(); }, [p0.place[2], p0.place[3]]);
  await page.waitForTimeout(600);
  await tapAt(p0.place[2], p0.place[3]);
  const tapped = await info('pin');
  await page.click('[data-game="confirm"]').catch(() => {});
  await page.waitForTimeout(600);
  const r1 = await info('pin');
  const pinCard = await page.evaluate(() => document.querySelector('.play-card')?.innerText ?? '');
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => window.atlas.play.pin.next());
    await page.evaluate(() => { const g = window.atlas.play.pin, p = g.info.place; g.tap([p[2], p[3]]); g.confirm(); });
  }
  await page.evaluate(() => window.atlas.play.pin.next());
  const pd = await info('pin');
  check(pinPanel.packs === 16 && pinPanel.back && !pinMap.names && pinMap.game && pinMap.card && tapped.pin && r1.results?.[0]?.km < 400 && /\d+ km/.test(pinCard) && pd.done && pd.done.score > 20000 && pd.done.stars === 3 && pd.done.badges.includes('play-sharp'),
    `Pin it: ${pinPanel.packs} packs; names hidden; a tap on ${p0.place[0]} lands ${Math.round(r1.results?.[0]?.km)} km off; five rounds ${pd.done?.score} ${'★'.repeat(pd.done?.stars ?? 0)}; badges ${pd.done?.badges.join(', ')}`);
  await page.evaluate(() => window.atlas.play.pin.start({ pack: 'heritage', hard: true }));
  await page.waitForTimeout(600);
  const hard = await mapState();
  check(hard.seas === false && hard.names === false && (await info('pin')).pack === 'heritage', 'Pin it hard mode: no names at all, not even the seas');

  // Higher or lower: the fact's map comes out with the answer; a miss ends the run.
  await page.evaluate(() => window.atlas.play.hilo.start());
  await page.waitForTimeout(800);
  const h0 = await info('hilo');
  const rightOf = (q) => (q.va >= q.vb ? q.a : q.b), wrongOf = (q) => (q.va >= q.vb ? q.b : q.a);
  await page.click(`[data-hilo="${rightOf(h0.q)}"]`).catch(() => {});
  await page.waitForTimeout(1500);
  const h1 = await info('hilo');
  const hiloMap = await mapState();
  const hiloVal = await page.evaluate(() => document.querySelectorAll('.play-card .hilo-val').length);
  await page.evaluate(() => window.atlas.play.hilo.next());
  await page.waitForTimeout(400);
  const h2 = await info('hilo');
  await page.evaluate((id) => window.atlas.play.hilo.answer(id), wrongOf(h2.q));
  await page.evaluate(() => window.atlas.play.hilo.next());
  await page.waitForTimeout(400);
  const hd = await info('hilo');
  check(h1.ok && h1.run === 1 && hiloMap.layers.includes(`fact-${h0.q.fact}`) && hiloVal === 2 && hd.done && hd.done.run === 1 && hd.done.score > 0,
    `Higher or lower: ${h0.q.fact} of ${h0.q.a} and ${h0.q.b}, right (its map shown, both values); a miss ends the run at ${hd.done?.run} with ${hd.done?.score} points`);

  // Grand tour: a tap on a city; the best order gets three stars. (A fixed day that is not today: the same stops twice,
  // without playing today's puzzle. That day's tour is by land: once, a second start picked other cities.)
  await page.evaluate(() => window.atlas.play.tour.start({ mode: 'air', day: '2030-01-01' }));
  await page.waitForTimeout(2500);
  const t0 = await info('tour');
  const city = await page.evaluate(() => { const s = window.atlas.play.tour['st']; return s.stops[1].at; });
  await tapAt(city[0], city[1]);
  const t1 = await info('tour');
  for (let i = 2; i < 6; i++) await page.evaluate((x) => window.atlas.play.tour.visit(x), i);
  const td = await info('tour');
  await page.evaluate(() => window.atlas.play.tour.start({ mode: 'air', day: '2030-01-01' }));
  await page.waitForTimeout(800);
  const t2 = await info('tour');
  for (const i of td.done.best.slice(1)) await page.evaluate((x) => window.atlas.play.tour.visit(x), i);
  const tp = await info('tour');
  check(t0.stops.length === 6 && t1.order.join() === '0,1' && td.done && td.done.score <= 1000 && JSON.stringify(t2.stops) === JSON.stringify(t0.stops) && tp.done?.score === 1000 && tp.done.stars === 3 && tp.done.badges.includes('play-tour'),
    `Grand tour (${t0.mode}, the same cities twice): ${t0.stops.join(', ')}; a tap visits ${t0.stops[1]}; in order ${td.done?.score}, in the best order ${tp.done?.score} ${'★'.repeat(tp.done?.stars ?? 0)}`);
  await page.evaluate(() => window.atlas.play.tour.start({ mode: 'land' }));
  await page.waitForTimeout(1500);
  const tl = await info('tour');
  await page.evaluate(() => window.atlas.play.tour.start({ mode: 'history' }));
  await page.waitForTimeout(2500);
  const th = await info('tour');
  const thText = await page.evaluate(() => document.querySelector('.play-card')?.innerText ?? '');
  await page.evaluate(() => window.atlas.play.tour.giveUp());
  const tg = await info('tour');
  check(tl?.mode === 'land' && tl.stops.length === 6 && th?.mode === 'history' && th.stops.length === 6 && tg.done?.gaveUp, `Grand tour by land (${tl?.stops.slice(0, 3).join(', ')}…) and a historical journey (${thText.split('\n')[0].slice(0, 60)}); giving up shows the best order`);

  // Name them all: South America, Spanish names count in the English app; capitals without accents.
  await page.evaluate(() => window.atlas.play.names.start({ list: 'countries', area: 'SA' }));
  await page.waitForTimeout(800);
  const n0 = await info('names');
  await page.fill('.play-card .names-input', 'Brasil');
  await page.waitForTimeout(200);
  const n1 = await info('names');
  const typed = await page.evaluate((ids) => { const g = window.atlas.play.names; for (const id of ids) g.try(window.atlas.app.data.name(id, 'en')); return g.info; }, n0.ids);
  const nd = typed;
  await page.evaluate(() => window.atlas.play.names.start({ list: 'capitals', area: 'SA' }));
  await page.waitForTimeout(500);
  const caps = await page.evaluate(() => { const g = window.atlas.play.names; return ['Bogota', 'asuncion', 'BRASÍLIA', 'Paris'].map((x) => g.try(x)); });
  check(n0.ids.length >= 12 && n1.found.includes('BRA') && nd.done && nd.done.stars === 3 && nd.done.badges.includes('play-names') && caps.join() === 'true,true,true,false',
    `Name them all: ${n0.ids.length} South American countries ("Brasil" counts), all named ${nd.done?.score} ★★★; capitals typed without accents (Bogota, asuncion, BRASÍLIA; not Paris)`);

  // Border chain: a tap on a neighbour, then refusals.
  await page.evaluate(() => window.atlas.play.chain.start({ day: '2030-01-01' }));
  await page.waitForTimeout(2000);
  const c0 = await page.evaluate(() => window.atlas.play.chain.info);
  const nb = await page.evaluate(async (first) => { const d = await window.atlas.play.hop.borders(); const n = d.land.filter((x) => x[0] === first || x[1] === first).map((x) => (x[0] === first ? x[1] : x[0])); const all = Object.keys(d.countries); return { n, far: all.find((x) => !n.includes(x) && x !== first && window.atlas.app.data.meta[x]) }; }, c0.chain[0]);
  const target = await page.evaluate((ids) => { const m = window.atlas.app.data.meta; return ids.map((id) => [id, m[id]?.area ?? 0]).sort((a, b) => b[1] - a[1])[0][0]; }, nb.n);
  const tm = await page.evaluate((id) => { const m = window.atlas.app.data.meta[id]; return [m.lx, m.ly]; }, target);
  await tapAt(tm[0], tm[1]);
  const c1 = await page.evaluate(() => window.atlas.play.chain.info);
  await page.evaluate((id) => window.atlas.play.chain.add(id), nb.far);
  const refuse1 = await page.evaluate(() => document.querySelector('.play-card .quiz-fb')?.textContent ?? '');
  await page.evaluate((id) => window.atlas.play.chain.add(id), c0.chain[0]);
  const refuse2 = await page.evaluate(() => document.querySelector('.play-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.play.chain.finish('stop'));
  const cd = await page.evaluate(() => window.atlas.play.chain.info);
  check(c1.chain.length === 2 && c1.chain[1] === target && /does not border/.test(refuse1) && /already in the chain/.test(refuse2) && cd.done && cd.done.score >= 100,
    `Border chain from ${c0.chain[0]}: a tap on ${target} adds it; "${refuse1}"; "${refuse2}"; stopped at ${cd.done?.score} points`);

  // Outline: the shape drawn alone; a wrong guess shows a neighbour or a clue; then right at the second try.
  await page.evaluate(() => window.atlas.play.outline.start());
  await page.waitForTimeout(1000);
  const o0 = await info('outline');
  const ink = await page.evaluate(() => { const c = document.querySelector('.play-card .outline-canvas'); if (!c) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n / (c.width * c.height); });
  const wrong = await page.evaluate((id) => (id === 'FRA' ? 'Germany' : 'France'), o0.ids[0]);
  await page.fill('.play-card .names-input', wrong);
  await page.press('.play-card .names-input', 'Enter');
  await page.waitForTimeout(300);
  const o1 = await info('outline');
  const miss = await page.evaluate(() => document.querySelector('.play-card')?.innerText ?? '');
  await page.evaluate((id) => window.atlas.play.outline.guess(window.atlas.app.data.name(id, 'en')), o0.ids[0]);
  const o2 = await info('outline');
  check(o0.ids.length === 5 && ink > 0.02 && o1.tries === 1 && (o1.shown.length === 1 || /It is in|begins with/.test(miss)) && /Not /.test(miss) && o2.results[0]?.pts === 700,
    `Outline: ${o0.ids.join(', ')}; the shape covers ${(ink * 100).toFixed(0)} % of its box; "${wrong}" is wrong (${o1.shown.length ? `${o1.shown[0]} shown around it` : 'a clue'}), right at the second try: ${o2.results[0]?.pts}`);

  // A quiz closes a game, a game closes a quiz, and the map comes back.
  await page.evaluate(() => window.atlas.learn['startQuiz']('flag', 'world'));
  await page.waitForTimeout(800);
  const q1 = await page.evaluate(() => ({ outline: !!window.atlas.play.outline.info, quiz: !!window.atlas.learn.quiz }));
  await page.evaluate(() => window.atlas.play.chain.start());
  await page.waitForTimeout(800);
  const q2 = await page.evaluate(() => ({ chain: !!window.atlas.play.chain.info, quiz: !!window.atlas.learn.quiz }));
  await page.evaluate(() => window.atlas.play.host.close());
  await page.waitForTimeout(1000);
  const back = await mapState();
  check(!q1.outline && q1.quiz && q2.chain && !q2.quiz && back.names && back.seas !== false && back.layers === 'political' && !back.game && !back.card, `a quiz closes a game and a game closes a quiz; afterwards the names and filters are back (${back.layers})`);

  // Today's puzzles: the same in a second browser, and kept in the panel once played.
  const firstOf = async (p) => {
    await p.evaluate(() => window.atlas.play.daily('pin'));
    await p.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 });
    const pin = await p.evaluate(() => window.atlas.play.pin.info.place[0]);
    await p.evaluate(() => window.atlas.play.daily('hilo'));
    await p.waitForFunction(() => !!window.atlas.play.hilo.info, null, { timeout: 15000 });
    const hilo = await p.evaluate(() => { const q = window.atlas.play.hilo.info.q; return `${q.fact}:${q.a}-${q.b}`; });
    await p.evaluate(() => window.atlas.play.daily('outline'));
    await p.waitForFunction(() => !!window.atlas.play.outline.info, null, { timeout: 15000 });
    const outline = await p.evaluate(() => window.atlas.play.outline.info.ids.join());
    await p.evaluate(() => window.atlas.play.host.close());
    return { pin, hilo, outline };
  };
  const day1 = await firstOf(page);
  const other = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const op = await other.newPage();
  await boot(op, '#p=globe&l=political&c=10,30,1.2&lang=en');
  const day2 = await firstOf(op);
  await other.close();
  await page.evaluate(() => window.atlas.play.daily('chain'));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.atlas.play.chain.finish('stop'));
  await page.evaluate(() => window.atlas.play.host.close());
  await page.evaluate(() => window.atlas.play.openMenu());
  await page.waitForTimeout(600);
  const kept = await page.evaluate(() => ({ chain: document.querySelector('[data-daily="chain"]')?.className ?? '', text: document.querySelector('[data-daily="chain"]')?.textContent ?? '', head: [...document.querySelectorAll('.sheet .sec-title')][0]?.textContent ?? '', p: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').play }));
  check(JSON.stringify(day1) === JSON.stringify(day2) && /done/.test(kept.chain) && /Done: \d+/.test(kept.text) && /Today · 1\/13/.test(kept.head) && kept.p.games.pin >= 1 && kept.p.games.chain >= 2,
    `today's puzzles are the same in a second browser (pin ${day1.pin}; ${day1.hilo}; outlines ${day1.outline}); the daily chain is kept: "${kept.text.slice(0, 50)}", ${kept.head}`);

  // The panel and the progress in Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.play.openMenu());
  await page.waitForTimeout(500);
  const esPanel = await page.evaluate(() => ({ title: document.querySelector('.sheet .sheet-title, .sheet h2')?.textContent ?? '', games: [...document.querySelectorAll('[data-game-open] .mode-title')].map((x) => x.textContent) }));
  check(/Juegos en el mapa/.test(esPanel.title) && esPanel.games.join() === 'Salto de fronteras,Pon el pin,Más o menos,Gran vuelta,Nómbralos todos,Cadena de fronteras,Silueta,De museo en museo,Detective del clima,Bitácora del explorador,Carrera del amanecer,¿De quién es esta vida?,Adivina la fecha,Llena el mapa,¿De dónde es?,Ponlo en el mapa', `en español: ${esPanel.games.join(', ')}`);
  await page.evaluate(() => window.atlas.app.setLang('en'));
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Which country in between? in the quiz: two countries filled on the map, four choices, the way across.
  await page.evaluate(() => window.atlas.learn['startQuiz']('hop', 'SA'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'hop', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1800);
  const hq = await page.evaluate(() => { const q = window.atlas.learn.quiz, cur = q.qs[q.i], m = window.atlas.app.data.meta; return { n: q.qs.length, cur, sa: m[cur.hop.a].ct === 'SA' || m[cur.hop.b].ct === 'SA', text: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: document.querySelectorAll('.learn-card .quiz-opt').length, names: window.atlas.app.renderer.settings.labels.countries }; });
  const hb = await page.evaluate(async (cur) => { const d = await window.atlas.play.hop.borders(); const nb = (x) => d.land.filter((e) => e[0] === x || e[1] === x).map((e) => (e[0] === x ? e[1] : e[0])); return { a: nb(cur.hop.a).includes(cur.id), b: nb(cur.hop.b).includes(cur.id), touch: nb(cur.hop.a).includes(cur.hop.b), wrongBoth: cur.options.filter((o) => o !== cur.id && nb(cur.hop.a).includes(o) && nb(cur.hop.b).includes(o)).length }; }, hq.cur);
  // Green pixels around the first country's centre (its name is drawn on the centre itself).
  const fill = await page.evaluate((cur) => {
    const ren = window.atlas.app.renderer, g = document.getElementById('fg').getContext('2d'), m = window.atlas.app.data.meta[cur.hop.a];
    const p = ren.view.project(m.lx, m.ly);
    if (!p) return 0;
    const r = Math.round(30 * ren.view.dpr), d = g.getImageData(Math.round(p[0] * ren.view.dpr) - r, Math.round(p[1] * ren.view.dpr) - r, 2 * r, 2 * r).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 60 && d[i + 1] > d[i + 2] + 30) n++;
    return n / (d.length / 4);
  }, hq.cur);
  await page.evaluate(() => { const q = window.atlas.learn.quiz, cur = q.qs[q.i]; const b = [...document.querySelectorAll('.learn-card .quiz-opt')]; b[cur.options.indexOf(cur.id)].click(); });
  await page.waitForTimeout(500);
  const hfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  check(hq.n === 10 && hq.sa && /^Which country do you cross from .+ to .+\?$/.test(hq.text) && hq.opts === 4 && !hq.names && hb.a && hb.b && !hb.touch && hb.wrongBoth === 0 && fill > 0.05 && /^Correct! .+ → .+ → .+/.test(hfb),
    `Which country in between? (South America first): "${hq.text}" (four choices, names hidden, the first country in green: ${(fill * 100).toFixed(0)} % of the pixels around it); "${hfb}"`);

  check(!errors.length, `no page errors in v0.25.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 22. Travel guide (v0.26.0). The panel and its search (Cusco found by its other name); a trip built with +; a city's
// guide, tab by tab: what to eat (a dish opens its story; Wikivoyage's Eat section, from a recorded answer since this
// machine cannot reach it), what to see (the city's tour, a World Heritage site shown with a pin), museums (the Prado),
// the practical facts and the weather by month, History here, Read more; the best order; the trip drawn on the map;
// the share link and a city link (#guide=) in a new browser; the printable page; Plan a trip on a country's card;
// the Want to go list; Spanish; and a city's guide again offline, from the service worker's cache.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  // Wikivoyage, as recorded: a section list with Eat, and its text (prose, then a listing the guide leaves out).
  await ctx.route(/wikivoyage\.org\/w\/api\.php/, (route) => {
    const u = new URL(route.request().url());
    const body = u.searchParams.get('prop') === 'sections'
      ? { parse: { sections: [{ line: 'Understand', index: '1', anchor: 'Understand' }, { line: 'Eat', index: '5', anchor: 'Eat' }] } }
      : { parse: { text: { '*': '<div class="mw-parser-output"><p>Lima is famous for its food, and ceviche is the dish every visitor should try, with fish fresh from the Pacific.</p><ul><li><b>A restaurant</b> listing the guide does not show</li></ul></div>' } } };
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async (p, hash) => {
    await p.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForFunction(() => window.atlas?.guide && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  await boot(page, '#p=globe&l=political&c=-70,-10,1.3&lang=en');
  const g = () => page.evaluate(() => window.atlas.guide.info);
  const tabText = () => page.evaluate(() => document.querySelector('.guide-tab')?.innerText ?? '');
  const openCity = async (id, tab, wait = 900) => { await page.evaluate(([i, t]) => window.atlas.guide.openCity(i, t), [id, tab]); await page.waitForTimeout(wait); };

  // The panel, its search, and a trip built with +.
  await page.evaluate(() => window.atlas.guide.open());
  await page.waitForSelector('.guide-search', { timeout: 10000 }).catch(() => {});
  await page.fill('.guide-search', 'cusco');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => [...document.querySelectorAll('.guide-results [data-guide-city]')].map((x) => x.dataset.guideCity));
  await page.click('.guide-results [data-add="cuzco"]');
  await page.fill('.guide-search', 'lima');
  await page.waitForTimeout(300);
  await page.click('.guide-results [data-add="lima"]');
  await page.waitForTimeout(300);
  const t1 = await g();
  const legs = await page.evaluate(() => [...document.querySelectorAll('.guide-leg')].map((x) => x.textContent));
  check(found[0] === 'cuzco' && t1.trip.join() === 'cuzco,lima' && /^✈️ 5\d\d km · about 1 h/.test(legs[0] ?? ''), `the guide: "cusco" finds Cuzco; a trip of ${t1.trip.join(' → ')}, ${legs[0]}`);

  // Lima: what to eat, a dish's story, Wikivoyage's overview.
  await openCity('lima', 'eat', 2500);
  const eat = await page.evaluate(() => ({ tabs: document.querySelectorAll('.guide-tabs [data-tab]').length, dishes: [...document.querySelectorAll('[data-dish]')].map((x) => x.dataset.dish), text: document.querySelector('.guide-tab')?.innerText ?? '', wv: document.querySelector('[data-wv="eat"]')?.innerText ?? '' }));
  check(eat.tabs === 9 && eat.dishes.some((d) => /ceviche/.test(d)) && /national dish: Ceviche/.test(eat.text) && /From Wikivoyage/.test(eat.wv) && /ceviche is the dish every visitor/.test(eat.wv) && !/A restaurant/.test(eat.wv) && /CC BY-SA/.test(eat.wv),
    `Lima, what to eat: ${eat.dishes.length} dishes (${eat.dishes.slice(0, 3).join(', ')}…), the national dish, and Wikivoyage's overview without its listings, credited`);
  await page.click('[data-dish="pisco-sour"], [data-dish]');
  await page.waitForFunction(() => !!window.atlas.app.mode, null, { timeout: 15000 }).catch(() => {});
  const story = await page.evaluate(() => ({ mode: window.atlas.app.mode, sheet: document.querySelector('.sheet:not([hidden])') ? 'open' : 'closed' }));
  check(!!story.mode && story.sheet === 'closed', `a dish opens its story (${story.mode}) and the guide steps aside`);
  await page.evaluate(() => window.atlas.time.modes.find((m) => m.id === window.atlas.app.mode)?.exit());
  await page.waitForTimeout(800);

  // Cuzco: what to see, with the city's tour; a site shown with a pin.
  await openCity('cuzco', 'see');
  const see = await page.evaluate(() => ({ tour: document.querySelector('[data-guide="tour"]')?.textContent ?? '', whs: [...document.querySelectorAll('[data-whs]')].map((x) => x.textContent), text: document.querySelector('.guide-tab')?.innerText ?? '' }));
  await page.click('[data-whs]');
  await page.waitForTimeout(1200);
  const pin = await g();
  check(/Cusco through time/.test(see.tour) && see.whs.some((x) => /City of Cuzco/.test(x)) && see.whs.some((x) => /Machu Picchu/.test(x)) && /Sacsayhuamán/.test(see.text) && pin.pin && /Cuzco/.test(pin.pin.text),
    `Cuzco, what to see: the tour "${see.tour.trim()}", ${see.whs.length} World Heritage sites (Machu Picchu a day trip away), Sacsayhuamán; a tap shows "${pin.pin?.text}" on the map`);

  // Madrid: museums, facts and the weather by month.
  await openCity('madrid', 'museums');
  const mus = await page.evaluate(() => ({ ids: [...document.querySelectorAll('[data-museum]')].map((x) => x.dataset.museum), heads: [...document.querySelectorAll('.guide-tab .sec-title')].map((x) => x.textContent), text: document.querySelector('.guide-tab')?.innerText ?? '' }));
  check(mus.ids.includes('Q160112') && mus.ids.includes('Q460889') && mus.heads.includes('Art') && /visitors a year/.test(mus.text), `Madrid's museums: ${mus.ids.length}, the Prado and the Reina Sofía under ${mus.heads.join(', ')}, with visitors a year`);
  await openCity('madrid', 'facts');
  const facts = await tabText();
  const chart = await page.evaluate(() => ({ months: document.querySelectorAll('.guide-chart .gc-month').length, best: document.querySelectorAll('.guide-chart .gc-best').length }));
  check(/Spanish/.test(facts) && /euro \(EUR\)/i.test(facts) && /type C, F · 230 V · 50 Hz/.test(facts) && /\+34/.test(facts) && /on the right/.test(facts) && /Sunrise and sunset today\s+\d\d:\d\d · \d\d:\d\d/.test(facts) && chart.months === 12 && chart.best >= 3 && /Best months to go: May–June, September–October/.test(facts),
    `Madrid's facts: Spanish, the euro, plugs C and F at 230 V, +34, sunrise and sunset; the weather chart with ${chart.best} best months: "${(/Best months to go: [^.]+/.exec(facts) ?? [''])[0]}"`);
  await openCity('lima', 'history');
  const hist = await page.evaluate(() => [...document.querySelectorAll('[data-history]')].map((x) => x.dataset.history));
  await openCity('lima', 'more');
  const more = await page.evaluate(() => [...document.querySelectorAll('.guide-more a')].map((a) => a.href));
  check(hist.length >= 5 && new Set(hist.map((x) => x.split('/')[0])).size >= 3 && more.some((h) => /en\.wikivoyage\.org\/wiki\/Lima/.test(h)) && more.some((h) => /es\.wikipedia\.org/.test(h)),
    `Lima, History here: ${hist.length} story items from ${new Set(hist.map((x) => x.split('/')[0])).size} collections; Read more: ${more.length} links (Wikivoyage, Wikipedia)`);

  // The best order, the map, the share link and the printable page.
  await page.evaluate(() => { const gd = window.atlas.guide; gd.trip = []; for (const id of ['lima', 'kyoto', 'madrid', 'mexico-city']) gd.add(id); });
  await page.evaluate(() => window.atlas.guide.open());
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => document.querySelector('[data-guide="total"]')?.textContent ?? '');
  await page.click('[data-guide="best"]');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ trip: window.atlas.guide.info.trip, total: document.querySelector('[data-guide="total"]')?.textContent ?? '' }));
  check(after.trip.join() === 'lima,mexico-city,madrid,kyoto' && parseInt(after.total.replace(/\D/g, ''), 10) < parseInt(before.replace(/\D/g, ''), 10), `Best order: ${after.trip.join(' → ')} (${before.trim()} before, ${after.total.trim()} after)`);
  await page.click('[data-guide="map"]');
  await page.waitForTimeout(2500);
  const onMap = await page.evaluate(() => {
    const ren = window.atlas.app.renderer, c = document.getElementById('fg').getContext('2d');
    const p = ren.view.project(-77.04, -12.05);
    if (!p) return null;
    // Orange pixels of Lima's numbered marker (#e8590c) around its centre.
    const r = Math.round(12 * ren.view.dpr), d = c.getImageData(Math.round(p[0] * ren.view.dpr) - r, Math.round(p[1] * ren.view.dpr) - r, 2 * r, 2 * r).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 140 && d[i] > 1.8 * d[i + 1] && d[i + 1] > 35 && d[i + 2] < 60) n++;
    return { orange: n, onMap: window.atlas.guide.info.onMap, sheet: !document.querySelector('.sheet:not([hidden])') };
  });
  check(onMap && onMap.onMap && onMap.sheet && onMap.orange > 40, `the trip on the map: the guide closes and Lima's numbered marker is drawn (${onMap?.orange} orange pixels)`);
  const share = await page.evaluate(() => window.atlas.guide.shareUrl());
  const printed = await page.evaluate(async () => (await window.atlas.guide.printView()).innerText);
  check(/#trip=lima,mexico-city,madrid,kyoto$/.test(share) && /1\. Lima, Peru/.test(printed) && /4\. Kyoto, Japan/.test(printed) && /Best months/.test(printed) && /Museums: .*Prado/.test(printed), `the share link (${share.split('#')[1]}) and the printable page (${printed.split('\n').length} lines, a section a city)`);
  const other = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await other.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  // A link opened in a new page loads once (the app then writes its own state to the address).
  const fresh = async (hash) => {
    const p = await other.newPage();
    await p.goto(url + hash, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForFunction(() => window.atlas?.guide && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    return p;
  };
  const op = await fresh(`#${share.split('#')[1]}`);
  await op.waitForFunction(() => window.atlas.guide.info.trip.length === 4 && !!document.querySelector('.guide-trip'), null, { timeout: 10000 }).catch(() => {});
  const shared = await op.evaluate(() => ({ trip: window.atlas.guide.info.trip, saved: JSON.parse(localStorage.getItem('atlas-globe:trip') || '[]'), panel: !!document.querySelector('.guide-trip') }));
  const op2 = await fresh('#guide=kyoto');
  await op2.waitForFunction(() => window.atlas.guide.info.city === 'kyoto' && !!document.querySelector('.guide-title'), null, { timeout: 10000 }).catch(() => {});
  const cityLink = await op2.evaluate(() => document.querySelector('.guide-title')?.textContent ?? '');
  await other.close();
  check(shared.trip.join() === 'lima,mexico-city,madrid,kyoto' && shared.saved.length === 4 && shared.panel && cityLink === 'Kyoto', `the shared link opens the same trip in another browser (kept there); #guide=kyoto opens ${cityLink}'s guide`);

  // Plan a trip on a country's card; the Want to go list; a tap on a city's dot.
  await page.evaluate(() => window.atlas.app.select('PER'));
  await page.waitForSelector('[data-guide="plan"]', { timeout: 5000 }).catch(() => {});
  await page.click('[data-guide="plan"]');
  await page.waitForTimeout(800);
  const plan = await page.evaluate(() => ({ q: document.querySelector('.guide-search')?.value, res: [...document.querySelectorAll('.guide-results [data-guide-city]')].map((x) => x.dataset.guideCity) }));
  await page.evaluate(() => { localStorage.setItem('atlas-globe:personal', JSON.stringify({ visited: [], wish: ['JPN', 'ITA'], notes: {} })); window.atlas.guide.trip = []; });
  await page.evaluate(() => window.atlas.guide.open());
  await page.waitForTimeout(400);
  await page.click('[data-guide="wish"]');
  await page.waitForTimeout(400);
  const wish = await g();
  const tapped = await page.evaluate(() => { const gd = window.atlas.guide, ren = window.atlas.app.renderer; ren.view.flyTo({ lon: 12.5, lat: 41.9, zoom: 5 }, 0); ren.requestRender(); const p = ren.view.project(12.496, 41.903); return p ? gd['tap'](p[0], p[1]) : null; });
  await page.waitForTimeout(800);
  const afterTap = await g();
  check(plan.q === 'Peru' && plan.res.includes('lima') && plan.res.includes('cuzco') && wish.trip.includes('tokyo') && wish.trip.includes('rome') && tapped && afterTap.city === 'rome',
    `Plan a trip on Peru's card searches its cities (${plan.res.slice(0, 4).join(', ')}…); the Want to go list adds ${wish.trip.join(' and ')}; a tap on Rome's dot opens its guide`);

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await openCity('lima', 'facts');
  const esText = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.guide-tabs [data-tab]')].map((x) => x.textContent.replace(/^\S+\s/, '')).join(', '), facts: document.querySelector('.guide-tab')?.innerText ?? '' }));
  check(/Comer, Ver, Museos, Arte, Edificios, Personas, Datos, Historia aquí, Más/.test(esText.tabs) && /Idiomas\s+Español, Quechua, Aimara/i.test(esText.facts) && /sol peruano/i.test(esText.facts) && /Mejores meses para ir/.test(esText.facts), `en español: ${esText.tabs}; "${(/Idiomas[^\n]*\n?[^\n]*/.exec(esText.facts) ?? [''])[0].replace(/\s+/g, ' ')}"`);
  await page.evaluate(() => window.atlas.app.setLang('en'));

  // Offline: a city's guide comes from the service worker's cache once it has been opened.
  await page.evaluate(async () => { await navigator.serviceWorker?.ready; });
  await boot(page, '#p=globe&l=political&c=0,30,1.2&lang=en');
  const controlled = await page.evaluate(() => !!navigator.serviceWorker?.controller);
  await openCity('kyoto', 'see', 1500);
  const cached = await page.evaluate(async () => (await (await caches.open('atlas-data')).keys()).some((r) => /guide\/c\/kyoto\.json/.test(r.url)));
  await ctx.setOffline(true);
  await page.evaluate(() => { window.atlas.guide['guides'].delete('kyoto'); });
  await openCity('kyoto', 'museums', 1500);
  const off = await tabText();
  await ctx.setOffline(false);
  check(controlled && cached && /Kyoto National Museum|museum/i.test(off) && !/could not be loaded/.test(off), `offline, Kyoto's guide opens again from the device (${off.split('\n').filter(Boolean).length} lines)`);

  check(!errors.length, `no page errors in v0.26.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 23. Art and architecture (v0.27.0). The panel (the three map filters, artists and architects, search); Velázquez's
// trail (the Prado among his museums, drawn on the map, Plan a trip into the travel guide); Gaudí's buildings and a
// building's card; Madrid's Art tab, filtered to Velázquez's paintings of 1600–1800 (Las Meninas), with a work's card
// and its picture's licence (from a recorded Commons answer); Barcelona's Buildings tab by style; the three filters,
// with a tap on the Louvre; Now in on the Mona Lisa's story card, opening Paris's art guide; "Which museum is it
// in?"; Pin it's masterpieces; and Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  // Commons, as recorded: a file's licence and author; pictures as a small grey square.
  await ctx.route(/commons\.wikimedia\.org\/w\/api\.php/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ query: { pages: { 1: { imageinfo: [{ extmetadata: { LicenseShortName: { value: 'Public domain' }, Artist: { value: '<a href="#">Diego Velázquez</a>' } } }] } } } }) }));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await ctx.route(/Special:FilePath|upload\.wikimedia\.org/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=0,40,1.3&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.art && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const cardText = () => page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');

  // The panel.
  await page.evaluate(() => window.atlas.art.open());
  await page.waitForSelector('[data-artist]', { timeout: 15000 }).catch(() => {});
  const panel = await page.evaluate(() => ({ filters: [...document.querySelectorAll('[data-art-filter]')].map((b) => b.dataset.artFilter), artists: document.querySelectorAll('[data-artist]').length, architects: document.querySelectorAll('[data-architect]').length, text: document.querySelector('.art-menu')?.innerText ?? '' }));
  await page.fill('.art-menu .guide-search', 'gaud');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => [...document.querySelectorAll('[data-architect] .guide-item-title')].map((b) => b.textContent));
  check(panel.filters.join() === 'art-museums,masterpieces,architecture' && panel.artists >= 20 && panel.architects >= 15 && /\d+ best-known works in \d+ museums/.test(panel.text) && found[0] === 'Antoni Gaudí',
    `Art and architecture: three filters, ${panel.artists} artists and ${panel.architects} architects; "gaud" finds ${found[0]}`);

  // Velázquez's trail: on the map, then into the travel guide.
  const velazquez = await page.evaluate(async () => { const r = await fetch('data/artguide/collections.json').then((x) => x.json()); return r.artists.find((a) => a[1] === 'Diego Velázquez')[0]; });
  await page.evaluate((id) => window.atlas.art.openArtist(id), velazquez);
  await page.waitForTimeout(800);
  const trail = await page.evaluate(() => ({ museums: [...document.querySelectorAll('[data-trail-museum]')].map((b) => b.dataset.trailMuseum), works: document.querySelectorAll('.art-trail [data-work]').length }));
  await page.click('[data-art="map"]');
  await page.waitForTimeout(2500);
  const drawn = await page.evaluate(() => {
    const ren = window.atlas.app.renderer, c = document.getElementById('fg').getContext('2d');
    const p = ren.view.project(-3.692, 40.414);
    if (!p) return -1;
    const r = Math.round(12 * ren.view.dpr), d = c.getImageData(Math.round(p[0] * ren.view.dpr) - r, Math.round(p[1] * ren.view.dpr) - r, 2 * r, 2 * r).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 180 && d[i] > 90 && d[i] < 160 && d[i + 1] < 120) n++;
    return n;
  });
  await page.evaluate((id) => window.atlas.art.openArtist(id), velazquez);
  await page.waitForTimeout(600);
  await page.click('[data-art="plan"]');
  await page.waitForTimeout(800);
  const planned = await page.evaluate(() => ({ trip: window.atlas.guide.info.trip, panel: !!document.querySelector('.guide-trip') }));
  check(trail.museums.includes('Q160112') && trail.works >= 10 && drawn > 30 && planned.trip.includes('madrid') && planned.trip.length >= 5 && planned.panel,
    `Velázquez's trail: ${trail.works} works in ${trail.museums.length} museums, the Prado among them, drawn on the map (${drawn} purple pixels at the Prado); Plan a trip makes a trip of ${planned.trip.length} cities (${planned.trip.slice(0, 4).join(', ')}…)`);

  // Gaudí's buildings, and a building's card.
  const gaudi = await page.evaluate(async () => { const r = await fetch('data/artguide/architecture.json').then((x) => x.json()); return r.architects.find((a) => a[1] === 'Antoni Gaudí')[0]; });
  await page.evaluate((id) => window.atlas.art.openArchitect(id), gaudi);
  await page.waitForTimeout(800);
  const gb = await page.evaluate(() => [...document.querySelectorAll('.art-trail [data-building] .guide-item-title')].map((b) => b.textContent));
  await page.click('.art-trail [data-building="Q48435"]');
  await page.waitForTimeout(1200);
  const sagrada = await cardText();
  check(gb.length >= 8 && gb.some((x) => /Casa Milà/.test(x)) && /Architect\s+Antoni Gaudí/.test(sagrada) && /Style\s+Art Nouveau/.test(sagrada) && /City\s+Barcelona/.test(sagrada),
    `Gaudí's trail: ${gb.length} buildings (${gb.slice(0, 3).join(', ')}…); the Sagrada Família's card names him, Art Nouveau and Barcelona`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // Madrid's Art tab, filtered; a work's card with its picture's licence.
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'art'));
  await page.waitForSelector('.guide-tab [data-work]', { timeout: 15000 }).catch(() => {});
  const all = await page.evaluate(() => ({ text: document.querySelector('.guide-tab')?.innerText ?? '', works: document.querySelectorAll('.guide-tab [data-work]').length, museums: [...document.querySelectorAll('[data-art-museum]')].map((b) => b.dataset.artMuseum) }));
  await page.click('.guide-tab [data-kind="painting"]');
  await page.waitForTimeout(400);
  await page.click('.guide-tab [data-period="baroque"]');
  await page.waitForTimeout(400);
  await page.selectOption('.guide-tab .art-artist-select', velazquez);
  await page.waitForTimeout(500);
  const filtered = await page.evaluate(() => [...document.querySelectorAll('.guide-tab [data-work] .guide-item-title')].map((b) => b.textContent));
  await page.click('.guide-tab [data-work="Q208758"]');
  await page.waitForTimeout(1500);
  const meninas = await page.evaluate(() => ({ text: document.querySelector('.country-card:not([hidden])')?.innerText ?? '', credit: document.querySelector('.country-card .art-credit')?.textContent ?? '', pin: window.atlas.guide.info.pin }));
  check(/In Madrid you can see \d+ of the world’s best-known works, in \d+ museums/.test(all.text) && all.museums.includes('Q160112') && filtered.includes('Las Meninas') && filtered.length >= 3 && filtered.length < all.works
    && /By\s+Diego Velázquez/.test(meninas.text) && /Now in\s+Museo del Prado, Madrid/.test(meninas.text) && /Public domain · Diego Velázquez · Wikimedia Commons/.test(meninas.credit) && /Prado/.test(meninas.pin?.text ?? ''),
    `Madrid's Art tab: ${all.works} works in ${all.museums.length} museums; Velázquez's paintings of 1600–1800: ${filtered.length} (${filtered.slice(0, 3).join(', ')}…); Las Meninas' card with "${meninas.credit}"`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // Barcelona's buildings by style.
  await page.evaluate(() => window.atlas.guide.openCity('barcelona', 'buildings'));
  await page.waitForSelector('.guide-tab [data-building]', { timeout: 15000 }).catch(() => {});
  const bAll = await page.evaluate(() => document.querySelectorAll('.guide-tab [data-building]').length);
  await page.click('.guide-tab [data-style="nouveau"]');
  await page.waitForTimeout(400);
  const bNouveau = await page.evaluate(() => [...document.querySelectorAll('.guide-tab [data-building]')].map((b) => b.innerText.replace(/\s+/g, ' ')));
  check(bAll >= 20 && bNouveau.length >= 5 && bNouveau.length < bAll && bNouveau.every((x) => /Art Nouveau/.test(x)) && bNouveau.some((x) => /Holy Family/.test(x)), `Barcelona's Buildings tab: ${bAll} buildings, ${bNouveau.length} Art Nouveau (the Sagrada Família among them)`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // The three filters; a tap on the Louvre.
  const legend = async (id, opts) => {
    await page.evaluate(([i, o]) => { const a = window.atlas.app; return a.activate(i).then(() => { if (o) { const inst = a.instance(i); Object.assign(inst.options, o); inst.def.onOptionsChanged?.(inst); a.emit('legend'); } }); }, [id, opts]);
    await page.waitForTimeout(1200);
    // The legend's title and items (the phone's legend starts folded).
    return page.evaluate((i) => { const inst = window.atlas.app.instance(i); const l = inst?.def.legend?.(inst); return l ? [l.title, ...(l.items ?? []).map((x) => x.label)].join('\n') : ''; }, id);
  };
  const lm = await legend('art-museums');
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: 2.336, lat: 48.861, zoom: 30 }, 0));
  await page.waitForTimeout(1500);
  // Close up, Paris's museums move apart (each with a line to its place): the tap is on the Louvre's dot as drawn.
  const lp = await page.evaluate(() => { const p = window.atlas.app.instance('art-museums').state.crowd?.placed.find((x) => /^Louvre/.test(x.it.name[0])); return p ? [p.x, p.y] : window.atlas.app.renderer.view.project(2.3376, 48.8611); });
  if (lp) await page.touchscreen.tap(lp[0], lp[1]);
  await page.waitForTimeout(1200);
  const louvre = await cardText();
  await page.evaluate(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('art-museums'); });
  const lmp = await legend('masterpieces', { kind: 'sculpture' });
  await page.evaluate(() => window.atlas.app.deactivate('masterpieces'));
  const la = await legend('architecture', { style: 'gothic' });
  await page.evaluate(() => window.atlas.app.deactivate('architecture'));
  const line = (t, re) => (re.exec(t) ?? [''])[0];
  check(/\d{3} art museums/.test(lm) && /Louvre/.test(louvre) && /Mona Lisa/.test(louvre) && /Visitors/.test(louvre) && /\d+ masterpieces/.test(lmp) && /\d+ buildings by style/.test(la) && /Gothic/.test(la),
    `filters: "${line(lm, /\d+ art museums/)}", a tap on the Louvre opens its card (Mona Lisa among its works); "${line(lmp, /\d+ masterpieces/)}" (sculpture); "${line(la, /\d+ buildings by style/)}" (Gothic)`);

  // Crowded museums (v0.28.0, from the v0.27.0 phone test): at full zoom over Washington the Smithsonian's
  // museums, which overlap at their places, move apart, each with a line to its place, and a tap on each opens
  // its own card.
  await page.evaluate(() => window.atlas.app.activate('art-museums'));
  await page.evaluate(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: -77.025, lat: 38.892, zoom: r.view.maxZoom }, 0); r.requestRender(); });
  await page.waitForTimeout(1500);
  const dc = await page.evaluate(() => {
    const v = window.atlas.app.renderer.view, c = window.atlas.app.instance('art-museums').state.crowd;
    const on = c.placed.filter((p) => p.x > 0 && p.x < v.w && p.y > 0 && p.y < v.h);
    let gap = Infinity;
    for (const a of on) for (const b of on) if (a !== b) gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r);
    return { gap, moved: on.filter((p) => Math.hypot(p.x - p.ax, p.y - p.ay) > p.r).length, dots: on.map((p) => ({ name: p.it.name[0], x: p.x, y: p.y })) };
  });
  const dcTaps = [];
  for (const d of dc.dots) {
    await page.touchscreen.tap(d.x, d.y);
    await page.waitForTimeout(600);
    dcTaps.push([d.name, await page.evaluate(() => document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '')]);
    await page.evaluate(() => window.atlas.shell.card.hide());
  }
  await page.evaluate(() => window.atlas.app.deactivate('art-museums'));
  check(dc.dots.length >= 4 && dc.gap >= 2 && dc.moved >= 3 && dcTaps.every(([a, b]) => a === b),
    `crowded museums: at full zoom over Washington ${dc.dots.length} museums are apart (${dc.gap.toFixed(1)} px between the closest), ${dc.moved} with a line to their place, and a tap on each opens its own card${dcTaps.every(([a, b]) => a === b) ? '' : ` (not: ${dcTaps.filter(([a, b]) => a !== b).map(([a, b]) => `${a} → "${b}"`).join('; ')})`}`);


  // Now in, on the Mona Lisa's story card.
  await page.evaluate(async () => { const it = (await fetch('data/art/items.json').then((r) => r.json())).items.find((x) => x.id === 'mona-lisa'); window.atlas.time.stories.art.itemCard(it); });
  await page.waitForTimeout(800);
  const mona = await cardText();
  await page.evaluate(() => [...document.querySelectorAll('.country-card a, .country-card button')].find((b) => /art guide/.test(b.textContent))?.click());
  await page.waitForTimeout(1500);
  const paris = await page.evaluate(() => ({ city: window.atlas.guide.info.city, tab: window.atlas.guide.info.tab }));
  check(/Now in\s+Louvre Museum, Paris/.test(mona) && paris.city === 'paris' && paris.tab === 'art', `the Mona Lisa's story card: "Now in Louvre Museum, Paris", and its link opens Paris's art guide`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Which museum is it in?; Pin it's masterpieces.
  await page.evaluate(() => window.atlas.learn['startQuiz']('museum', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'museum', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const q = await page.evaluate(() => ({ n: window.atlas.learn.quiz.qs.length, text: document.querySelector('.learn-card .quiz-q')?.textContent, img: document.querySelector('.learn-card .quiz-img')?.getAttribute('src') ?? '', opts: document.querySelectorAll('.learn-card .quiz-opt').length }));
  await page.evaluate(() => { const qq = window.atlas.learn.quiz, cur = qq.qs[qq.i]; [...document.querySelectorAll('.learn-card .quiz-opt')][cur.options.indexOf(cur.id)].click(); });
  await page.waitForTimeout(500);
  const qfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.evaluate(() => window.atlas.play.pin.start({ pack: 'masterpieces' }));
  await page.waitForTimeout(800);
  const pin = await page.evaluate(() => window.atlas.play.pin.info);
  await page.evaluate(() => window.atlas.play.host.close());
  check(q.n === 10 && q.text === 'Which museum is it in?' && /Special:FilePath/.test(q.img) && q.opts === 4 && /^Correct! It is in .+, .+\.$/.test(qfb) && pin?.pack === 'masterpieces' && /, /.test(pin.place[5]),
    `"Which museum is it in?": ten works with their pictures, four museums each ("${qfb}"); Pin it's masterpieces (${pin?.place[0]}, ${pin?.place[5]})`);

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'art'));
  await page.waitForSelector('.guide-tab [data-work]', { timeout: 15000 }).catch(() => {});
  const esText = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.guide-tabs [data-tab]')].map((x) => x.textContent.replace(/^\S+\s/, '')).join(', '), text: document.querySelector('.guide-tab')?.innerText ?? '' }));
  await page.evaluate(() => window.atlas.app.setLang('en'));
  check(/Arte, Edificios/.test(esText.tabs) && /En Madrid puedes ver \d+ de las obras más conocidas del mundo/.test(esText.text) && /Las meninas|Las Meninas/.test(esText.text), `en español: ${esText.tabs}; "${(/En Madrid[^.]+/.exec(esText.text) ?? [''])[0]}"`);

  check(!errors.length, `no page errors in v0.27.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 24. Lives on the map (v0.28.0). The list of lives (fields, the search box, the pairs); a life step by step (Frida
// Kahlo: the place and her age, the route from the last place, the details with her Wikipedia article and where her
// works are now); a step dated by its year only ("aged 42–43"); the places to visit today and a place's card with
// its city's guide; two lives side by side (Frida Kahlo and Diego Rivera: both lives' steps, a handshake at their
// wedding, and the same pair from a shared link); Who was born here? (Salzburg lists Mozart first, his card with a
// portrait's licence from recorded answers, by field); a city's People tab; search finds a life; On this day; Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  // Wikidata and Commons, as recorded: a person's portrait, its licence and author; pictures as a small grey square.
  await ctx.route(/wikidata\.org\/w\/api\.php/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ claims: { P18: [{ mainsnak: { datavalue: { value: 'Wolfgang-amadeus-mozart 1.jpg' } } }] } }) }));
  await ctx.route(/commons\.wikimedia\.org\/w\/api\.php/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ query: { pages: { 1: { imageinfo: [{ extmetadata: { LicenseShortName: { value: 'Public domain' }, Artist: { value: '<a href="#">Barbara Krafft</a>' } } }] } } } }) }));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await ctx.route(/Special:FilePath|upload\.wikimedia\.org/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=-60,20,1.3&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.lives && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const cardText = () => page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const bar = () => page.evaluate(() => ({ date: document.querySelector('.wb-date')?.textContent ?? '', title: document.querySelector('.wb-title')?.textContent ?? '', meta: [...document.querySelectorAll('.wb-meta > *')].map((x) => x.textContent), name: document.querySelector('.wb-title-short')?.textContent ?? '' }));
  const goStep = (k) => page.evaluate((n) => { const m = window.atlas.time.stories.lives; m['playing'] = false; m['go'](n, { user: true }); }, k);

  // The list: every life, the fields, the pairs; the search box finds a life by its birthplace.
  await page.evaluate(() => window.atlas.time.enter('lives'));
  await page.waitForSelector('.lives-cards [data-war]', { timeout: 15000 }).catch(() => {});
  const all = await page.evaluate(async () => (await fetch('data/lives/index.json').then((r) => r.json())).stories.length);
  const list = await page.evaluate(() => ({ cards: document.querySelectorAll('.lives-cards [data-war]').length, fields: [...document.querySelectorAll('.lives-fields [data-field]')].map((b) => b.dataset.field), pairs: [...document.querySelectorAll('[data-pair]')].map((b) => b.dataset.pair), frida: document.querySelector('.lives-cards [data-war="frida-kahlo"]')?.innerText ?? '' }));
  await page.fill('.lives-search', 'coyoac');
  await page.waitForTimeout(300);
  const found = await page.evaluate(() => [...document.querySelectorAll('.lives-cards [data-war]')].map((b) => b.dataset.war));
  await page.fill('.lives-search', '');
  await page.click('.lives-fields [data-field="arts"]');
  await page.waitForTimeout(300);
  const arts = await page.evaluate(() => [...document.querySelectorAll('.lives-cards [data-war]')].map((b) => b.dataset.war));
  await page.click('.lives-fields [data-field="all"]');
  check(list.cards === all && all >= 3 && list.fields[0] === 'all' && list.fields.includes('arts') && list.pairs.includes('frida-kahlo~diego-rivera') && /1907–1954 · Mexican painter/.test(list.frida) && /Coyoacán/.test(list.frida)
    && found.join() === 'frida-kahlo' && arts.includes('frida-kahlo') && arts.includes('diego-rivera') && arts.length < all,
  `Lives on the map: ${list.cards} lives in ${list.fields.length - 1} fields, ${list.pairs.length} pairs; "coyoac" finds ${found.join()}; ${arts.length} in Art`);

  // A life, step by step: the place and her age, the route from the last place.
  await page.click('.lives-cards [data-war="frida-kahlo"]');
  await page.waitForFunction(() => window.atlas.time.stories.lives.story?.id === 'frida-kahlo', null, { timeout: 15000 }).catch(() => {});
  await goStep(4);
  await page.waitForTimeout(2500);
  const b5 = await bar();
  const s5 = await page.evaluate(() => { const c = window.atlas.time.stories.lives.story, st = c.steps[4]; const v = window.atlas.app.renderer.view; return { moves: st.moves?.map((m) => [m.side, m.path.length, m.path[0], m.path[m.path.length - 1]]), trail: c.trail, sides: c.sides.length, on: !!v.project(st.at[0], st.at[1]), hash: location.hash }; });
  check(/November 1930/.test(b5.date) && b5.title === 'San Francisco' && b5.meta.some((x) => /📍 San Francisco · aged 23/.test(x)) && !b5.meta.some((x) => /Frida Kahlo/.test(x)) && s5.trail && s5.sides === 1 && s5.on
    && s5.moves?.length === 1 && Math.abs(s5.moves[0][2][0] + 99.16) < 0.01 && Math.abs(s5.moves[0][3][0] + 122.42) < 0.01 && /#lives=frida-kahlo&step=5/.test(s5.hash),
  `Frida Kahlo, step 5: ${b5.date}, "${b5.meta[0]}", the route from Coyoacán to San Francisco, ${s5.hash.split('&p=')[0]}`);
  await page.click('.wb-more');
  await page.waitForSelector('.war-details', { timeout: 5000 }).catch(() => {});
  await page.waitForSelector('[data-lives="works"]', { timeout: 8000 }).catch(() => {});
  const det = await page.evaluate(() => ({ where: document.querySelector('.story-where')?.textContent ?? '', wiki: document.querySelector('.lives-actions a')?.getAttribute('href') ?? '', works: !!document.querySelector('[data-lives="works"]'), buildings: !!document.querySelector('[data-lives="buildings"]'), beside: !!document.querySelector('[data-lives="beside"]'), rows: document.querySelectorAll('.war-details .story-item, .war-details [class*="item"]').length }));
  await page.evaluate(() => window.atlas.shell.sheet.close());
  check(/San Francisco, United States · aged 23/.test(det.where) && /en\.wikipedia\.org\/wiki\/Frida_Kahlo/.test(det.wiki) && det.works && !det.buildings && det.beside,
    `her details: "${det.where}", her Wikipedia article, Where their works are now, Beside another life`);

  // The places to visit today, and a place's card with its city's guide.
  const last = await page.evaluate(() => window.atlas.time.stories.lives.story.steps.length - 1);
  await goStep(last);
  await page.waitForTimeout(2200);
  const bt = await bar();
  await page.evaluate(() => { const m = window.atlas.time.stories.lives, c = m.story; m.itemCard(c.items[c.steps[c.steps.length - 1].show[0]]); });
  await page.waitForTimeout(600);
  const visit = await cardText();
  check(/Today/i.test(bt.title) && /In their footsteps today/.test(bt.title) && /Frida Kahlo Museum/.test(visit) && /To visit today/.test(visit) && !/\bWhen\b/.test(visit) && /Mexico City: the guide/.test(visit),
    `today: "${bt.title.replace(/\s+/g, ' ').trim()}"; the Blue House's card (no date) links to "${(/[^\n]*: the guide/.exec(visit) ?? [''])[0]}"`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // A step dated by its year only: his age is one of two.
  await page.evaluate(() => window.atlas.time.stories.lives.open('diego-rivera'));
  await page.waitForFunction(() => window.atlas.time.stories.lives.story?.id === 'diego-rivera', null, { timeout: 15000 }).catch(() => {});
  const yk = await page.evaluate(() => window.atlas.time.stories.lives.story.steps.findIndex((s) => s.age0 != null && s.age0 !== s.age));
  await goStep(yk);
  await page.waitForTimeout(1200);
  const by = await bar();
  check(yk > 0 && by.meta.some((x) => /aged \d+–\d+/.test(x)), `Diego Rivera, a step dated by its year (${by.date}): "${by.meta[0]}"`);

  // Two lives side by side.
  await page.evaluate(() => window.atlas.time.stories.lives.pick());
  await page.waitForSelector('[data-pair="frida-kahlo~diego-rivera"]', { timeout: 10000 }).catch(() => {});
  await page.click('[data-pair="frida-kahlo~diego-rivera"]');
  await page.waitForFunction(() => window.atlas.time.stories.lives.story?.id === 'frida-kahlo~diego-rivera', null, { timeout: 15000 }).catch(() => {});
  const wed = await page.evaluate(() => { const m = window.atlas.time.stories.lives; m['playing'] = false; const k = m.story.steps.findIndex((s) => s.who === 'a' && s.date === '1929-08-21'); m['go'](k, { user: true }); return k; });
  await page.waitForTimeout(2200);
  const bp = await bar();
  const pair = await page.evaluate(() => { const c = window.atlas.time.stories.lives.story; return { n: c.steps.length, sides: c.sides.map((s) => s.color), sorted: c.steps.every((s, i) => i === 0 || s.t >= c.steps[i - 1].t), who: [...new Set(c.steps.map((s) => s.who))].sort().join(), events: c.steps.flatMap((s) => (s.events ?? []).map((e) => e.text.en)), hash: location.hash }; });
  check(/Frida Kahlo and Diego Rivera/.test(bp.name) && pair.n >= 25 && pair.sides.length === 2 && pair.sides[0] !== pair.sides[1] && pair.sorted && pair.who === 'a,b'
    && bp.meta.some((x) => /Their paths cross/.test(x)) && bp.meta.some((x) => x === 'Frida Kahlo') && pair.events.some((e) => /Both in Coyoacán, 1929/.test(e)) && new RegExp(`#lives=frida-kahlo~diego-rivera&step=${wed + 1}`).test(pair.hash),
  `two lives side by side: ${bp.name.trim()}, ${pair.n} steps in date order in two colours; at their wedding "${bp.meta.filter((x) => /cross|Kahlo/.test(x)).join('", "')}" ("${pair.events.find((e) => /1929/.test(e))}")`);
  // The same pair from a shared link, in another browser.
  const page2 = await ctx.newPage();
  await page2.goto(url + `#lives=frida-kahlo~diego-rivera&step=${wed + 1}&lang=en`, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page2.waitForFunction(() => window.atlas?.time?.stories.lives.story?.id === 'frida-kahlo~diego-rivera', null, { timeout: 30000 }).catch(() => {});
  await page2.waitForTimeout(1500);
  const shared = await page2.evaluate(() => ({ id: window.atlas.time.stories.lives.story?.id, title: document.querySelector('.wb-title')?.textContent ?? '' }));
  await page2.close();
  check(shared.id === 'frida-kahlo~diego-rivera' && /She marries Diego Rivera/.test(shared.title), `a shared link opens the two lives at that step ("${shared.title}")`);
  await page.evaluate(() => window.atlas.time.stories.lives.exit());
  await page.waitForTimeout(600);

  // Who was born here?
  await page.evaluate(() => window.atlas.app.activate('born-here'));
  await page.waitForFunction(() => /people were born/.test(document.body.innerText) || window.atlas.app.instance('born-here')?.ready, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const legend = await page.evaluate(() => { const l = window.atlas.app.instance('born-here'); const g = l.def.legend(l); return { title: g.title, items: g.items.map((i) => i.label) }; });
  await page.evaluate(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: 13.045, lat: 47.8, zoom: 7 }, 0); r.requestRender(); });
  await page.waitForTimeout(1500);
  const sp = await page.evaluate(() => window.atlas.app.renderer.view.project(13.045, 47.8));
  await page.touchscreen.tap(sp[0], sp[1]);
  await page.waitForSelector('.born-panel [data-person]', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  const salz = await page.evaluate(() => ({ open: window.atlas.shell.sheet.isOpen('born-here'), place: document.querySelector('.born-panel')?.dataset.place, people: [...document.querySelectorAll('.born-panel [data-person] .guide-item-title')].map((x) => x.textContent), sub: document.querySelector('.born-panel [data-person] .guide-item-sub')?.textContent ?? '' }));
  await page.click('.born-panel [data-person="Q254"]');
  await page.waitForSelector('.country-card:not([hidden]) [data-credit]', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  const mozart = await cardText();
  check(/Where [\d.,]+\s?[kK]? people were born|Where 12/.test(legend.title) && legend.items.length >= 8 && legend.items.some((x) => /Music/.test(x)) && salz.open && salz.place === 'Salzburg' && salz.people[0] === 'Wolfgang Amadeus Mozart' && /1756–1791 · Austrian composer/.test(salz.sub)
    && /Born\s+1756 · Salzburg/.test(mozart) && /Died\s+1791 · Vienna/.test(mozart) && /Picture: Public domain · Barbara Krafft/.test(mozart),
  `Who was born here?: "${legend.title}" in ${legend.items.length} fields; Salzburg lists ${salz.people.slice(0, 3).join(', ')}…; Mozart's card with his portrait's licence`);
  await page.evaluate(() => window.atlas.shell.card.hide());
  await page.evaluate(() => window.atlas.app.setOption('born-here', 'field', 'sport'));
  await page.waitForTimeout(400);
  const sport = await page.evaluate(() => { const l = window.atlas.app.instance('born-here'); const g = l.def.legend(l); return g.items.map((i) => i.label); });
  await page.evaluate(() => { window.atlas.app.setOption('born-here', 'field', 'all'); window.atlas.app.deactivate('born-here'); });
  check(sport.length === 1 && /Sport/.test(sport[0]), `by field: ${sport.join()}`);

  // A city's People tab: the lives that pass through, who was born there, who died there.
  await page.evaluate(() => window.atlas.guide.openCity('mexico-city', 'people'));
  await page.waitForSelector('.guide-tab [data-person]', { timeout: 15000 }).catch(() => {});
  const ppl = await page.evaluate(() => ({ lives: [...document.querySelectorAll('.guide-tab [data-life]')].map((b) => b.dataset.life), born: document.querySelectorAll('.guide-tab [data-people="born"] [data-person]').length, first: document.querySelector('.guide-tab [data-people="born"] .guide-item-title')?.textContent, died: document.querySelectorAll('.guide-tab [data-people="died"] [data-person]').length, text: document.querySelector('.guide-tab')?.innerText ?? '' }));
  await page.click('.guide-tab [data-life="frida-kahlo"]');
  await page.waitForFunction(() => window.atlas.time.stories.lives.story?.id === 'frida-kahlo', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const fromGuide = await page.evaluate(() => { const m = window.atlas.time.stories.lives; return { id: m.story?.id, place: document.querySelector('.wb-place')?.textContent ?? '' }; });
  check(ppl.lives.includes('frida-kahlo') && ppl.lives.includes('diego-rivera') && ppl.born >= 10 && ppl.died >= 3 && /Born in Mexico City \(\d+\)/i.test(ppl.text) && fromGuide.id === 'frida-kahlo' && /Mexico City|Coyoacán/.test(fromGuide.place),
    `Mexico City's People tab: ${ppl.lives.length} lives pass through, ${ppl.born} born here (${ppl.first} first), ${ppl.died} died here; a life opens at its first step here ("${fromGuide.place}")`);
  await page.evaluate(() => window.atlas.time.stories.lives.exit());
  await page.waitForTimeout(500);

  // Search finds a life; On this day has her birthday.
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'frida');
  await page.waitForTimeout(500);
  await page.fill('.search-field', 'frida k');
  await page.waitForTimeout(400);
  const hit = await page.evaluate(() => [...document.querySelectorAll('.search-item')].map((x) => x.innerText.replace(/\n/g, ' · ')).find((x) => /Lives on the map/.test(x)) ?? '');
  await page.evaluate(() => [...document.querySelectorAll('.search-item')].find((x) => /Lives on the map/.test(x.innerText))?.click());
  await page.waitForFunction(() => window.atlas.time.stories.lives.story?.id === 'frida-kahlo', null, { timeout: 15000 }).catch(() => {});
  const otd = await page.evaluate(async () => { const m = await fetch('data/onthisday/07.json').then((r) => r.json()); return (m.days['6'] ?? []).filter((e) => e[0] === 'lives/frida-kahlo').map((e) => e[4]); });
  check(/Frida Kahlo/.test(hit) && /1907–1954/.test(hit) && (await page.evaluate(() => window.atlas.time.stories.lives.story?.id)) === 'frida-kahlo' && otd.includes('Born in the Blue House'),
    `search: "${hit}" opens her life; On this day, 6 July: "${otd.join()}"`);

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await goStep(4);
  await page.waitForTimeout(1200);
  const es5 = await bar();
  await page.evaluate(() => window.atlas.time.stories.lives.pick());
  await page.waitForSelector('.lives-cards [data-war]', { timeout: 10000 }).catch(() => {});
  const esList = await page.evaluate(() => ({ title: document.querySelector('.sheet-title, .sheet-head h2')?.textContent ?? document.querySelector('.sheet')?.innerText.split('\n')[0] ?? '', frida: document.querySelector('.lives-cards [data-war="frida-kahlo"]')?.innerText ?? '', pairs: document.querySelector('.lives-pairs')?.innerText ?? '' }));
  await page.evaluate(() => { window.atlas.shell.sheet.close(); window.atlas.app.setLang('en'); });
  await page.evaluate(() => window.atlas.time.stories.lives.exit());
  check(es5.meta.some((x) => /a los 23 años/.test(x)) && /noviembre de 1930/.test(es5.date) && /Vidas en el mapa/.test(esList.title) && /Pintora mexicana/.test(esList.frida) && /Dos vidas lado a lado/i.test(esList.pairs),
    `en español: ${esList.title.trim()}; "${es5.date}", "${es5.meta[0]}"; ${esList.frida.split('\n')[1] ?? ''}`);

  check(!errors.length, `no page errors in v0.28.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 25. Map view (v0.28.5). States and provinces, on by default: their lines and names over the US from country zoom (Texas
// named), with a filter on (Who was born here?, whose names give way to the states'); a tap on Texas says "State: Texas"
// on the card; Salzburg's born-here panel names its state and country. Map → Map style and states: the Map
// style (one light land colour, the Political map's colours gone and its legend saying so), Satellite (NASA's picture
// under the filters, the deeper zoom), the names and the states switched off, all kept after a reload and in the link;
// Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org/, (route) => route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political,born-here&c=-98,38,1.4&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.app && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  const at = (lon, lat, wz) => page.evaluate(([lon, lat, wz]) => { const r = window.atlas.app.renderer, v = r.view; v.flyTo({ lon, lat, zoom: v.zoom * Math.pow(2, wz - v.webZoom) }, 0); r.requestRender(); }, [lon, lat, wz]);
  const drawn = () => page.evaluate(() => window.atlas.app.renderer.labels.drawn.map((l) => l.text));
  // How many pixels of the map change when the states are switched on (the same frame drawn twice).
  const linesPx = () => page.evaluate(() => {
    const app = window.atlas.app, r = app.renderer, fg = document.getElementById('fg');
    const grab = () => { r['draw'](performance.now()); return fg.getContext('2d').getImageData(0, 0, fg.width, fg.height).data; };
    app.setMapView({ regions: false }); const a = grab();
    app.setMapView({ regions: true }); const b = grab();
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
    return n;
  });

  // States and provinces, on by default, over the US with Who was born here? on.
  await page.waitForFunction(() => window.atlas.app.instance('born-here')?.ready, null, { timeout: 30000 }).catch(() => {});
  await at(-98, 38, 4.4);
  await page.waitForTimeout(2500);
  const on = await page.evaluate(() => ({ regions: window.atlas.app.renderer.labels.drawn.length > 0 }));
  const usPx = await linesPx();
  await page.waitForTimeout(800);
  const usNames = await drawn();
  const states = usNames.filter((t) => /^(TEXAS|KANSAS|NEBRASKA|OKLAHOMA|COLORADO|MONTANA|WYOMING|IOWA|MISSOURI|NEW MEXICO|SOUTH DAKOTA|NORTH DAKOTA)$/.test(t));
  check(on.regions && usPx > 2000 && states.includes('TEXAS') && states.length >= 4,
    `states and provinces, on by default: over the US with Who was born here? on, the lines (${usPx} pixels) and ${states.length} state names (${states.slice(0, 4).join(', ')}…)`);

  // Salzburg's born-here panel names its state and country.
  await page.evaluate(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: 13.045, lat: 47.8, zoom: 7 }, 0); r.requestRender(); });
  await page.waitForTimeout(1500);
  const sp = await page.evaluate(() => window.atlas.app.renderer.view.project(13.045, 47.8));
  await page.touchscreen.tap(sp[0], sp[1]);
  await page.waitForSelector('.born-panel .born-where', { timeout: 8000 }).catch(() => {});
  const where = await page.evaluate(() => document.querySelector('.born-panel .born-where')?.textContent ?? '');
  await page.evaluate(() => { window.atlas.shell.sheet.close(); window.atlas.shell.card.hide(); });
  check(/Salzburg/.test(where) && /Austria/.test(where), `Salzburg's born-here panel: "${where}"`);

  // A tap on Texas: the card names the state.
  await page.evaluate(() => window.atlas.app.deactivate('born-here'));
  await at(-99.5, 31.3, 5);
  await page.waitForTimeout(1500);
  const tp = await page.evaluate(() => window.atlas.app.renderer.view.project(-99.5, 31.3));
  await page.touchscreen.tap(tp[0], tp[1]);
  await page.waitForTimeout(900);
  const card = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  await page.evaluate(() => window.atlas.shell.card.hide());
  check(/United States/.test(card) && /State\s*\n?\s*Texas/.test(card), `a tap on Texas: the card says "${(/State[^\n]*\n?[^\n]*Texas/.exec(card) ?? [''])[0].replace(/\s+/g, ' ')}"`);

  // The style button: the Map style.
  await at(-98, 38, 4.4);
  await page.click('[data-dock="map"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="mapstyle"]');
  await page.waitForSelector('.mapstyle:not([hidden]) [data-style="map"]', { timeout: 5000 }).catch(() => {});
  const tiles = await page.evaluate(() => [...document.querySelectorAll('.mapstyle [data-style]')].map((b) => `${b.dataset.style}${b.getAttribute('aria-checked') === 'true' ? '*' : ''}`));
  await page.click('.mapstyle [data-style="map"]');
  await page.waitForTimeout(1500);
  const mp = await page.evaluate(() => {
    const r = window.atlas.app.renderer, fg = document.getElementById('fg');
    r['draw'](performance.now());
    // The land in the Great Plains at eight points: most are the Map style's light grey land (a name or a line may
    // cover a few), none the Political map's colour.
    const d = r.view.dpr, g = fg.getContext('2d');
    const pts = [[-100.5, 39.3], [-101, 41.5], [-99, 37.5], [-103, 39], [-97.5, 40.2], [-104.5, 41], [-98, 35.6], [-102, 36.6]];
    const px = pts.map(([lon, lat]) => { const p = r.view.project(lon, lat); return [...g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data].slice(0, 3); });
    const land = px.filter(([R, G, B]) => R > 200 && Math.abs(R - G) < 14 && Math.abs(G - B) < 16).length;
    const pol = window.atlas.app.instance('political');
    return { land: r.theme.land, landPx: land, light: document.documentElement.classList.contains('map-light'), note: pol.def.legend(pol, 'en')?.note ?? '' };
  });
  check(tiles.join() === 'atlas*,map,satellite' && mp.land === '#f2f0e9' && mp.landPx >= 5 && mp.light && /countries are in one colour/.test(mp.note),
    `the style button: ${tiles.join(', ')}; Map: the land ${mp.land} (${mp.landPx} of 8 points in the Great Plains), the Political map's legend: "${mp.note.split('.')[0]}"`);

  // Satellite: NASA's picture under the filters, and the deeper zoom.
  await page.click('.mapstyle [data-style="satellite"]');
  await page.waitForFunction(() => window.atlas.app.renderer.baseImagery?.ready, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const sat = await page.evaluate(() => ({ ready: !!window.atlas.app.renderer.baseImagery?.ready, max: window.atlas.app.renderer.view.maxZoom, chips: [...document.querySelectorAll('.chips .fchip-name')].map((c) => c.textContent).join(', ') }));
  check(sat.ready && sat.max > 400 && /Political map/.test(sat.chips) && !/Satellite/.test(sat.chips), `Satellite: NASA's picture under the filters (${sat.chips}), and the deeper zoom (${sat.max})`);

  // The names off, then the states off; kept after a reload and in the address.
  await page.click('.mapstyle [data-ms="names"]');
  await page.waitForTimeout(800);
  const noNames = await drawn();
  await page.click('.mapstyle [data-ms="regions"]');
  await page.waitForTimeout(1200);
  const hash = await page.evaluate(() => location.hash);
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.app && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  const kept = await page.evaluate(() => { const r = window.atlas.app.renderer; return { style: r.theme.region === 'rgba(255,255,255,0.5)' && r.theme.label === '#ffffff', hash: location.hash }; });
  check(!noNames.includes('TEXAS') && /[#&]m=satellite/.test(hash) && /[&]st=0/.test(hash) && kept.style && /m=satellite/.test(kept.hash),
    `the names off (no "TEXAS"), then the states off; after a reload still Satellite and no states (${hash.split('&').filter((x) => /^(m|st|sn)=/.test(x)).join('&')})`);

  // Spanish: the panel, and the card's row.
  await page.evaluate(() => { window.atlas.app.setLang('es'); window.atlas.app.setMapView({ style: 'atlas', regions: true }); window.atlas.app.deactivate('born-here'); });
  await page.click('[data-dock="map"]'); await page.waitForTimeout(250); await page.click('.menu [data-menu="mapstyle"]');
  await page.waitForTimeout(400);
  const esPanel = await page.evaluate(() => document.querySelector('.mapstyle')?.innerText ?? '');
  await page.keyboard.press('Escape');
  await page.evaluate(async () => { const { app } = window.atlas; app.renderer.requestRender(); });
  await at(-99.5, 31.3, 5);
  await page.waitForTimeout(2000);
  const tp2 = await page.evaluate(() => window.atlas.app.renderer.view.project(-99.5, 31.3));
  await page.touchscreen.tap(tp2[0], tp2[1]);
  await page.waitForTimeout(900);
  const esCard = await page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  await page.evaluate(() => { window.atlas.shell.card.hide(); window.atlas.app.setLang('en'); });
  check(/Estilo del mapa/.test(esPanel) && /Estados y provincias/.test(esPanel) && /Satélite/.test(esPanel) && /Estado\s*\n?\s*Texas/.test(esCard),
    `en español: "Estilo del mapa", "Estados y provincias"; the card: "${(/Estado[^\n]*\n?[^\n]*Texas/.exec(esCard) ?? [''])[0].replace(/\s+/g, ' ')}"`);

  check(!errors.length, `no page errors in v0.28.5's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 26. Search (v0.29.0). With Who was born here? on, "rafa nadal", "Nadal Rafael" and "rafael nadl" find Rafael Nadal
// first, from that filter; choosing him flies close to Manacor, rings his dot and opens his card. With Masterpieces off,
// "las meninas" finds the painting (the filter turns on, its card opens). "texas" finds the state; Languages'
// "Portuguese" highlights its countries; "40.4, -3.7" goes there. An empty box shows the recent searches; Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org/, (route) => route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political,born-here&c=0,30,1.4&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.app?.instance('born-here')?.ready && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  const find = async (text, wait = 600) => {
    await page.evaluate(() => window.atlas.shell.search.open());
    await page.fill('.search-field', text);
    await page.waitForTimeout(wait);
    return page.evaluate(() => [...document.querySelectorAll('.search-item')].map((x) => ({ label: x.querySelector('.si-label')?.textContent ?? '', tag: x.querySelector('.si-tag')?.textContent ?? '', sub: x.querySelector('.si-sub')?.textContent ?? '' })));
  };
  const choose = async (i = 0) => { await page.evaluate((k) => document.querySelectorAll('.search-item')[k]?.click(), i); await page.waitForTimeout(3000); };
  const cardTitle = () => page.evaluate(() => document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '');

  // Rafael Nadal, however he is typed.
  const ways = [];
  for (const q of ['rafa nadal', 'Nadal Rafael', 'rafael nadl']) ways.push([q, (await find(q))[0]]);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3500);
  const at = await page.evaluate(() => { const v = window.atlas.app.renderer.view; return { wz: v.webZoom, cam: v.camera(), ring: window.atlas.app.renderer.overlays.size }; });
  const nadal = await cardTitle();
  await page.evaluate(() => window.atlas.shell.card.hide());
  check(ways.every(([, r]) => r?.label === 'Rafael Nadal' && /Who was born here/.test(r.tag)) && at.wz >= 8.5 && Math.abs(at.cam.lon - 3.21) < 0.3 && Math.abs(at.cam.lat - 39.57) < 0.3 && nadal === 'Rafael Nadal',
    `"${ways.map(([q]) => q).join('", "')}" find Rafael Nadal first (${ways[0][1]?.tag}); choosing him flies to Manacor (web zoom ${at.wz.toFixed(1)}), rings his dot and opens his card`);

  // A filter that is off: Masterpieces.
  const men = await find('las meninas', 2500);
  await choose(0);
  const menOn = await page.evaluate(() => window.atlas.app.isActive('masterpieces'));
  const menCard = await cardTitle();
  await page.evaluate(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('masterpieces'); });
  check(men[0]?.label === 'Las Meninas' && /Masterpieces · turns it on/.test(men[0].tag) && /Velázquez/.test(men[0].sub) && menOn && menCard === 'Las Meninas',
    `with Masterpieces off, "las meninas" finds it (${men[0]?.tag}); choosing it turns the filter on and opens its card`);

  // A state, a legend entry, coordinates.
  const tx = await find('texas', 1500);
  await choose(0);
  const txAt = await page.evaluate(() => ({ cam: window.atlas.app.renderer.view.camera(), sel: window.atlas.app.selection }));
  await page.evaluate(() => window.atlas.app.activate('languages'));
  await page.waitForFunction(() => window.atlas.app.instance('languages')?.ready, null, { timeout: 20000 }).catch(() => {});
  const pt = await find('portuguese');
  await choose(0);
  const hl = await page.evaluate(() => [...(window.atlas.app.renderer.highlight ?? [])]);
  await page.evaluate(() => { window.atlas.shell.legend.clearHighlight(); window.atlas.app.deactivate('languages'); });
  const co = await find('40.4, -3.7');
  await choose(0);
  const coAt = await page.evaluate(() => window.atlas.app.renderer.view.camera());
  check(tx[0]?.label === 'Texas' && /State, United States/.test(tx[0].sub) && Math.abs(txAt.cam.lon + 99.3) < 3 && txAt.sel === 'USA'
    && pt[0]?.label === 'Portuguese' && /Languages/.test(pt[0].tag) && hl.includes('BRA') && hl.includes('PRT')
    && /40.40° N, 3.70° W/.test(co[0]?.label ?? '') && Math.abs(coAt.lat - 40.4) < 0.05 && Math.abs(coAt.lon + 3.7) < 0.05,
    `"texas": ${tx[0]?.label} (${tx[0]?.sub}); "portuguese" with Languages on: ${hl.length} countries highlighted; "40.4, -3.7": ${co[0]?.label}`);

  // The empty box: the recent searches. Spanish.
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.waitForTimeout(400);
  const recent = await page.evaluate(() => [...document.querySelectorAll('.search-item.recent')].map((x) => x.textContent));
  await page.evaluate(() => { window.atlas.shell.search.close(); window.atlas.app.setLang('es'); });
  const esHits = await find('rafa nadal');
  const esHint = await page.evaluate(() => document.querySelector('.search-field').placeholder);
  await page.evaluate(() => { window.atlas.shell.search.close(); window.atlas.app.setLang('en'); });
  check(recent.includes('Rafael Nadal') && recent.includes('Las Meninas') && /¿Quién nació aquí\?/.test(esHits[0]?.tag ?? '') && /tenista español/i.test(esHits[0]?.sub ?? '') && /personas nacidas allí/.test(esHint),
    `an empty box: the recent searches (${recent.join(" | ")}); en español: ${esHits[0]?.sub} · "${esHint}", ${esHits[0]?.label} (${esHits[0]?.tag})`);

  check(!errors.length, `no page errors in v0.29.0's search checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 27. Games with the guide, the journeys, the sun and the lives (v0.29.0): today's Museum hop, Climate detective,
// Explorer's log, Sunrise race and Whose life is this?, each played to the end through its card (a pin on each answer
// scores near the most, and earns the game's badge), the same puzzles in a second browser, the progress panel's new
// badges (Around the app: a masterpiece opened counts), and Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); localStorage.removeItem('atlas-globe:progress'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org/, (route) => route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const bootGames = async (p) => {
    await p.goto(url + '#p=globe&l=political&c=0,30,1.4&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForFunction(() => window.atlas?.play && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await p.waitForTimeout(1000);
  };
  await bootGames(page);
  const info = (g) => page.evaluate((g) => window.atlas.play[g].info, g);
  const card = () => page.evaluate(() => document.querySelector('.play-card')?.innerText ?? '');
  const firsts = async (p) => {
    const out = {};
    for (const g of ['museum', 'climate', 'explorer', 'lives']) {
      await p.evaluate((g) => window.atlas.play.daily(g), g);
      await p.waitForFunction((g) => !!window.atlas.play[g].info, g, { timeout: 20000 }).catch(() => {});
      const i = await p.evaluate((g) => window.atlas.play[g].info, g);
      out[g] = g === 'museum' ? i?.stops.join(' / ') : g === 'lives' ? i?.round?.who : i?.name;
      await p.evaluate(() => window.atlas.play.host.close());
    }
    return out;
  };
  const day1 = await firsts(page);

  // Museum hop: five masterpieces, visited in the order they were given.
  await page.evaluate(() => window.atlas.play.daily('museum'));
  await page.waitForFunction(() => !!window.atlas.play.museum.info, null, { timeout: 20000 }).catch(() => {});
  const mh = await info('museum');
  const mhCard = await card();
  for (let i = 1; i < (mh?.stops.length ?? 0); i++) await page.evaluate((i) => window.atlas.play.museum.visit(i), i);
  const mhDone = await info('museum');
  check(mh?.stops.length === 5 && /Museum hop/.test(mhCard) && /masterpiece/.test(mhCard) && mhDone?.done?.score > 0 && mhDone.done.par > 0,
    `Museum hop: ${mh?.stops.slice(0, 2).join(', ')}…; in the given order ${mhDone?.done?.score} points (${Math.round(mhDone?.done?.yours)} km, best ${Math.round(mhDone?.done?.par)} km)`);
  await page.evaluate(() => window.atlas.play.host.close());

  // The three games of pins: each pin on the answer.
  const pinAll = async (g) => {
    await page.evaluate((g) => window.atlas.play.daily(g), g);
    await page.waitForFunction((g) => !!window.atlas.play[g].info, g, { timeout: 20000 }).catch(() => {});
    const first = await info(g);
    const firstCard = await card();
    const chart = await page.evaluate(() => !!document.querySelector('.play-card .climate-chart rect'));
    for (let k = 0; k < (first?.n ?? 0); k++) {
      await page.evaluate((g) => { const p = window.atlas.play[g]; const at = p.info.at; p.tap(at[Math.floor(at.length / 2)]); p.confirm(); }, g);
      await page.waitForTimeout(250);
      await page.evaluate((g) => window.atlas.play[g].next(), g);
    }
    const done = await info(g);
    await page.evaluate(() => window.atlas.play.host.close());
    return { first, firstCard, chart, done };
  };
  const cl = await pinAll('climate');
  check(cl.first?.n === 5 && cl.chart && /Which city has this year of weather/.test(cl.firstCard) && cl.done?.done?.score >= 5 * 5000 + 4 * 1000 && cl.done.done.stars === 3 && cl.done.done.badges.includes('play-climate'),
    `Climate detective: 5 cities, each with its year's chart (${cl.first?.name} first); a pin on each: ${cl.done?.done?.score} points with the climate zones, ${cl.done?.done?.badges.join(', ')}`);
  const ex = await pinAll('explorer');
  check(ex.first?.n >= 4 && /Where did they go next/.test(ex.firstCard) && /· from /.test(ex.firstCard) && ex.done?.results.every((r) => r.km < 1) && ex.done?.done?.stars === 3 && ex.done.done.badges.includes('play-explorer'),
    `Explorer's log: "${ex.firstCard.split('\n').find((l) => / from /.test(l)) ?? ''}", ${ex.first?.n} stops; a pin on each: ${ex.done?.done?.score} points, ${ex.done?.done?.badges.join(', ')}`);
  const sr = await pinAll('sunrise');
  check(sr.first?.n === 5 && /sun rising right now/.test(sr.firstCard) && sr.first.at.length > 100 && sr.done?.results.every((r) => r.km < 1) && sr.done.done.badges.includes('play-sunrise'),
    `Sunrise race: 5 questions (the sunrise line has ${sr.first?.at.length} points); a pin on each: ${sr.done?.done?.score} points, ${sr.done?.done?.badges.join(', ')}`);

  // Whose life is this?: the right name at the first place, five times.
  await page.evaluate(() => window.atlas.play.daily('lives'));
  await page.waitForFunction(() => !!window.atlas.play.lives.info, null, { timeout: 20000 }).catch(() => {});
  const lv = await info('lives');
  const names = await page.evaluate(() => [...document.querySelectorAll('.play-card [data-life]')].map((b) => b.textContent.trim()));
  for (let k = 0; k < 5; k++) {
    await page.evaluate(() => { const p = window.atlas.play.lives; p.guess(p.info.round.who); });
    await page.evaluate(() => window.atlas.play.lives.next());
  }
  const lvDone = await info('lives');
  check(lv?.round?.choices.length === 4 && lv.round.choices.includes(lv.round.who) && names.length === 4 && names.every((n) => n.length > 3) && lvDone?.done?.score === 5000 && lvDone.done.badges.includes('play-lives'),
    `Whose life is this?: four names (${names.join(', ')}); right at the first place five times: ${lvDone?.done?.score} points, ${lvDone?.done?.badges.join(', ')}`);
  await page.evaluate(() => window.atlas.play.host.close());

  // The same puzzles in another browser.
  const other = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const op = await other.newPage();
  await bootGames(op);
  const day2 = await firsts(op);
  await other.close();
  check(JSON.stringify(day1) === JSON.stringify(day2) && Object.values(day1).every(Boolean), `today's puzzles are the same in a second browser (${day1.climate}; ${day1.explorer}; ${day1.lives})`);

  // The progress panel: the new badges, and around the app (a masterpiece opened counts).
  // A masterpiece opened from the search (Masterpieces turns on, its card opens).
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'las meninas');
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelector('.search-item')?.click());
  await page.waitForTimeout(2500);
  await page.evaluate(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('masterpieces'); });
  await page.evaluate(() => window.atlas.learn['openProgress']());
  await page.waitForTimeout(600);
  const prog = await page.evaluate(() => ({ text: document.querySelector('.progress')?.innerText ?? '', badges: [...document.querySelectorAll('.badge-chip.got')].map((b) => b.dataset.badge), all: [...document.querySelectorAll('.badge-chip')].map((b) => b.dataset.badge), seen: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').seen }));
  await page.evaluate(() => window.atlas.shell.sheet.close());
  check(['play-climate', 'play-explorer', 'play-sunrise', 'play-lives'].every((b) => prog.badges.includes(b)) && ['play-museum', 'play-cartographer', 'app-trip', 'app-curator', 'app-biographer'].every((b) => prog.all.includes(b)) && /Around the app/i.test(prog.text) && /1 masterpieces opened/.test(prog.text) && prog.seen?.works?.length === 1,
    `the progress panel: ${prog.badges.length} badges earned (${prog.badges.filter((b) => /climate|explorer|sunrise|lives/.test(b)).join(", ")}); "${(/[\d,]+ masterpieces opened[^\n]*/.exec(prog.text) ?? [""])[0]}" (${JSON.stringify(prog.seen)}); Around the app with Curator and Biographer (${prog.all.filter((b) => /^app-/.test(b)).join(", ")})`);

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.play.climate.start());
  await page.waitForFunction(() => !!window.atlas.play.climate.info, null, { timeout: 20000 }).catch(() => {});
  const esCard = await card();
  await page.evaluate(() => { window.atlas.play.host.close(); window.atlas.app.setLang('en'); });
  check(/Detective del clima/.test(esCard) && /¿Qué ciudad tiene este clima/.test(esCard) && /temperatura/.test(esCard), `en español: "${esCard.split('\n').slice(0, 2).join(' · ')}"`);

  check(!errors.length, `no page errors in v0.29.0's games${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 28. Wild world (v0.30.0), on a phone, with GBIF and iNaturalist answered from fixtures. Animals of the world over
// the Serengeti: a varied carpet; a tap opens an animal's card (Red List badge, countries, the Naturalist count);
// "Show where it lives" shows its squares and its best parks as numbered stars; "Best places to see it" lists parks and
// a park's card; Endangered and Gone; the search finds the jaguar; More → Nature: the finder (ours, and any other
// species from GBIF's live map with its months), What lives here?; Wildlife parks and Zoos and aquariums; Great
// migrations by month; the two quizzes; a tour stop with an animal's range; the guide's Wildlife nearby; Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); localStorage.removeItem('atlas-globe:progress'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org/, (route) => route.abort());
  await ctx.route(/api\.gbif\.org\/v1\/species\/search/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [{ key: 5229380, nubKey: 5229380, canonicalName: 'Puffinus puffinus', scientificName: 'Puffinus puffinus (Brünnich, 1764)', class: 'Aves', family: 'Procellariidae', vernacularNames: [{ vernacularName: 'Manx shearwater', language: 'eng' }, { vernacularName: 'Pardela pichoneta', language: 'spa' }] }] }) }));
  await ctx.route(/api\.gbif\.org\/v2\/map\/occurrence\/density\/0\/(\d)\/0\.mvt/, (route) => {
    const x = /density\/0\/(\d)\/0/.exec(route.request().url())[1];
    route.fulfill({ contentType: 'application/x-protobuf', body: fs.readFileSync(new URL(`./fixtures/gbif-manx-shearwater-0-${x}-0.mvt`, import.meta.url)) });
  });
  await ctx.route(/api\.inaturalist\.org\/v1\/taxa\?/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [{ id: 4567, name: 'Puffinus puffinus' }, { id: 41964, name: 'Panthera leo' }] }) }));
  await ctx.route(/api\.inaturalist\.org\/v1\/observations\/histogram/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: { month_of_year: { 1: 2, 2: 3, 3: 40, 4: 120, 5: 300, 6: 420, 7: 380, 8: 210, 9: 60, 10: 8, 11: 2, 12: 1 } } }) }));
  await ctx.route(/api\.inaturalist\.org\/v1\/observations\/species_counts/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [
    { count: 900, taxon: { id: 41964, name: 'Panthera leo', preferred_common_name: 'lion', iconic_taxon_name: 'Mammalia' } },
    { count: 700, taxon: { id: 133061, name: 'Connochaetes taurinus', preferred_common_name: 'blue wildebeest', iconic_taxon_name: 'Mammalia' } },
    { count: 50, taxon: { id: 1, name: 'Bucorvus leadbeateri', preferred_common_name: 'southern ground hornbill', iconic_taxon_name: 'Aves' } },
  ] }) }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political,wild&c=35,-2.5,7&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.app?.instance('wild')?.ready && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  // (On a phone the legend starts folded: open it to read it.)
  const legend = () => page.evaluate(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click(); return document.querySelector('.legend')?.innerText ?? ''; });
  const cardText = () => page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const drawn = () => page.evaluate(() => (window.atlas.app.instance('wild').state.drawn ?? []).map((d) => ({ id: d.a.id, e: d.a.e, x: d.x, y: d.y })));

  // The carpet: many animals, many kinds, and the savanna's own.
  let d = await drawn();
  const kinds = new Set(d.map((x) => x.e));
  check(d.length >= 20 && kinds.size >= 8 && d.some((x) => ['panthera-leo', 'loxodonta-africana', 'giraffa-camelopardalis', 'connochaetes-taurinus', 'equus-quagga'].includes(x.id)),
    `Animals of the world over the Serengeti: ${d.length} animals, ${kinds.size} different emoji, among them the savanna's own`);

  // An animal's card.
  const W = await page.evaluate(() => [innerWidth, innerHeight]);
  const pickOne = (list) => list.find((x) => x.id === 'panthera-leo' && x.x > 50 && x.x < W[0] - 50 && x.y > 120 && x.y < W[1] * 0.55) ?? list.find((x) => x.x > 50 && x.x < W[0] - 50 && x.y > 120 && x.y < W[1] * 0.55);
  const one = pickOne(d);
  await page.mouse.click(one.x, one.y);
  await page.waitForTimeout(900);
  let card = await cardText();
  const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').seen?.animals ?? []);
  check(/Group/.test(card) && /Lives in/.test(card) && /Show where it lives/.test(card) && /Its relatives/.test(card) && (/Red List/.test(card) || !/LC|NT|VU|EN|CR/.test(card)) && seen.includes(one.id),
    `a tap opens ${one.id}'s card (group, Red List, where it lives, its buttons) and counts it for the Naturalist badge`);

  // Where the lion lives, and its best parks.
  await page.evaluate(() => window.atlas.app.instance('wild').def.searchLoad());
  await page.evaluate(() => { const b = [...document.querySelectorAll('.country-card button, .country-card a')].find((x) => /Show where it lives/.test(x.textContent)); b?.click(); });
  await page.waitForTimeout(2500);
  const lg = await legend();
  const focus = await page.evaluate(() => window.atlas.wild.info.focus);
  const stars = await page.evaluate(() => (window.atlas.app.instance('wild').state.stars ?? []).length);
  d = await drawn();
  check(focus === one.id && /where it lives/i.test(lg) && /All animals/.test(lg) && d.every((x) => x.id === one.id),
    `"Show where it lives": its squares, the carpet shows only it (${d.length} times), ${stars} best parks as stars; the legend offers all animals again`);
  // Best places to see it: a list of parks; one opens its card.
  // (Open the card again from the carpet, then its "Best places to see it".)
  d = await drawn();
  const again = d.find((x) => x.x > 30 && x.x < W[0] - 30 && x.y > 100 && x.y < W[1] * 0.6) ?? d[0];
  await page.mouse.click(again.x, again.y);
  await page.waitForTimeout(800);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.country-card button, .country-card a')].find((x) => /Best places to see it/.test(x.textContent)); b?.click(); });
  await page.waitForTimeout(2500);
  const parks = await page.evaluate(() => [...document.querySelectorAll('[data-wild="best"] [data-park]')].map((x) => x.textContent));
  await page.evaluate(() => document.querySelector('[data-wild="best"] [data-park]')?.click());
  await page.waitForTimeout(1500);
  card = await cardText();
  check(parks.length >= 3 && /(National park|Nature reserve)/.test(card) && /Plan a trip/.test(card),
    `"Best places to see it": ${parks.length} parks (${parks.slice(0, 2).join('; ').slice(0, 80)}); a park's card with Plan a trip`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // Endangered and Gone.
  await page.evaluate(() => window.atlas.app.setOption('wild', 'status', 'endangered'));
  await page.waitForTimeout(800);
  const en = await legend();
  await page.evaluate(() => window.atlas.app.setOption('wild', 'status', 'gone'));
  await page.waitForTimeout(800);
  const gone = await legend();
  check(/threatened animals/.test(en) && /Critically endangered/.test(en) && /gone since 1500/.test(gone) && /Dodo · 1662/.test(gone) && /Thylacine · 1936/.test(gone),
    'Status: Endangered rings the threatened animals by Red List category; Gone lists the dodo (1662), the thylacine (1936)…');
  await page.evaluate(() => window.atlas.app.setOption('wild', 'status', 'all'));

  // The search finds the jaguar and shows where it lives.
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'jaguar');
  await page.waitForTimeout(800);
  const hits = await page.evaluate(() => [...document.querySelectorAll('.search-item')].map((x) => x.querySelector('.si-label')?.textContent ?? ''));
  await page.evaluate(() => [...document.querySelectorAll('.search-item')].find((x) => /^Jaguar$/.test(x.querySelector('.si-label')?.textContent ?? ''))?.click());
  await page.waitForTimeout(3000);
  const jf = await page.evaluate(() => ({ focus: window.atlas.wild.info.focus, title: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '' }));
  check(hits.includes('Jaguar') && jf.focus === 'panthera-onca' && jf.title === 'Jaguar', `the search finds the jaguar (${hits.slice(0, 3).join(', ')}): its range and its card`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // More → Nature: the finder, ours and GBIF's.
  await page.evaluate(() => window.atlas.wild.open());
  await page.waitForTimeout(800);
  await page.fill('[data-wild="find"]', 'puffin');
  await page.waitForTimeout(1500);
  const finder = await page.evaluate(() => ({ ours: [...document.querySelectorAll('[data-wild="ours"] [data-animal]')].map((x) => x.getAttribute('data-animal')), live: [...document.querySelectorAll('[data-wild="live"] [data-gbif]')].map((x) => x.textContent) }));
  await page.evaluate(() => document.querySelector('[data-wild="live"] [data-gbif]')?.click());
  await page.waitForTimeout(3000);
  const live = await page.evaluate(() => ({ focus: window.atlas.wild.info.focus, months: document.querySelectorAll('.wild-month').length, best: document.querySelectorAll('[data-wild="best"] [data-park]').length, head: document.querySelector('.wild-page-head')?.textContent ?? '' }));
  check(finder.ours.includes('fratercula-arctica') && finder.live.some((t) => /Manx shearwater/.test(t)) && live.focus === 'gbif:5229380' && live.months === 12,
    `the finder: our Atlantic puffin, and GBIF's Manx shearwater with its live map (${live.best} parks) and 12 months of sightings`);

  // What lives here?
  await page.evaluate(() => window.atlas.wild.whatLivesHere([34.83, -2.33]));
  await page.waitForTimeout(1500);
  const here = await page.evaluate(() => [...document.querySelectorAll('[data-wild="here-list"] .guide-item-title')].map((x) => x.textContent));
  check(here.length === 3 && /🦁/.test(here[0]) && /Blue wildebeest/i.test(here[1]),
    `What lives here?: iNaturalist's most-seen animals within 50 km, ours with their emoji (${here.join(', ')})`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Wildlife parks, and zoos and aquariums.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'wild-parks', 'wild-zoos']));
  await page.waitForFunction(() => window.atlas.app.instance('wild-parks')?.ready && window.atlas.app.instance('wild-zoos')?.ready, null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const places = await legend();
  check(/National parks \(\d/.test(places) && /Aquariums \(\d/.test(places), 'Wildlife parks and Zoos and aquariums: their kinds in the legend');

  // Great migrations by month.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'migrations']));
  await page.waitForFunction(() => window.atlas.app.instance('migrations')?.ready, null, { timeout: 20000 });
  await page.evaluate(() => window.atlas.app.setOption('migrations', 'month', '3'));
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: 0, lat: 20, zoom: 1 }, 0));
  await page.waitForTimeout(1200);
  const mg = await legend();
  const travellers = await page.evaluate(() => (window.atlas.app.instance('migrations').state.drawn ?? []).length);
  check(/Migrations · March/.test(mg) && travellers >= 8 && /Play the year/.test(mg), `Great migrations in March: ${travellers} travellers on this side of the globe, the month's moments, ◀ ▶ and Play the year`);

  // The quizzes: tap where an animal lives; which animal lives here.
  await page.evaluate(() => window.atlas.app.setStack(['political']));
  await page.evaluate(() => window.atlas.learn['startQuiz']('habitat', 'world'));
  await page.waitForTimeout(2000);
  const hq = await page.evaluate(() => ({ q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', at: window.atlas.learn.quiz?.qs[0]?.item?.at }));
  await page.evaluate((at) => window.atlas.app.renderer.view.flyTo({ lon: at[0], lat: at[1], zoom: 3 }, 0), hq.at);
  await page.waitForTimeout(800);
  const xy = await page.evaluate((at) => window.atlas.app.renderer.view.project(at[0], at[1]), hq.at);
  await page.mouse.click(xy[0], xy[1]);
  await page.waitForTimeout(800);
  const hfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.evaluate(() => window.atlas.learn['startQuiz']('lives', 'world'));
  await page.waitForTimeout(2500);
  const lq = await page.evaluate(() => ({ q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((x) => x.textContent), id: window.atlas.learn.quiz?.qs[0]?.id }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt')?.click());
  await page.waitForTimeout(800);
  const lfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  check(/Where does this animal live/.test(hq.q) && /Correct!/.test(hfb) && /Which of these animals lives here/.test(lq.q) && lq.opts.length === 4 && /lives here/.test(lfb),
    `Where does it live?: a tap where it lives scores ("${hfb.slice(0, 50)}"); Who lives here?: four animals, then "${lfb.slice(0, 50)}"`);

  // A tour stop shows an animal's range.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-tour="The Big Five safari"]')?.click());
  await page.waitForTimeout(3500);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card button')].find((x) => x.getAttribute('aria-label') === 'Next')?.click());
  await page.waitForTimeout(3500);
  const tour = await page.evaluate(() => ({ focus: window.atlas.wild.info.focus, wild: window.atlas.app.isActive('wild') }));
  check(tour.wild && tour.focus === 'panthera-leo', `The Big Five safari: its lion stop shows where lions live (${tour.focus})`);
  await page.evaluate(() => window.atlas.learn['stopTour']());

  // The travel guide's Wildlife nearby.
  await page.evaluate(() => window.atlas.guide.openCity('nairobi', 'see'));
  await page.waitForTimeout(2500);
  const nearby = await page.evaluate(() => ({ parks: [...document.querySelectorAll('[data-guide="wildlife"] [data-park]')].map((x) => x.textContent), animals: document.querySelectorAll('[data-guide="wildlife"] [data-animal]').length }));
  check(nearby.parks.length >= 1 && nearby.parks.some((t) => /Nairobi National Park/.test(t)) && nearby.animals >= 3,
    `Nairobi's See tab: Wildlife nearby (${nearby.parks.length} parks, Nairobi National Park among them; ${nearby.animals} animals)`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.app.setStack(['political', 'wild']));
  await page.waitForFunction(() => window.atlas.app.instance('wild')?.ready, null, { timeout: 20000 });
  await page.waitForTimeout(1000);
  const es = await legend();
  check(/animales donde viven/.test(es) && /Mamíferos/.test(es), 'Spanish: "animales donde viven", Mamíferos…');
  check(!errors.length, `no page errors in Wild world${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 29. Green planet (v0.31.0), on a phone, with GBIF and iNaturalist answered from fixtures. Plants of the world over
// the Sonoran desert: a varied carpet; a tap opens a plant's card (when it flowers, the Botanist count); "Show where it
// grows" in green, with its best parks and gardens; the search finds the saguaro; More → Nature → Plants: the finder
// (ours, and any plant from GBIF's live map with when it flowers), What grows here?; Famous trees, Botanical gardens,
// Ecoregions (a tap: biome, realm, our plants and animals), the breathing planet by month, Nature's calendar and What's
// on this month, Where our food first grew; the two quizzes; a tour stop with a tree's range; Kyoto's Facts tab; Spanish.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); localStorage.removeItem('atlas-globe:progress'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org/, (route) => route.abort());
  await ctx.route(/api\.gbif\.org\/v1\/species\/search/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [{ key: 2878688, nubKey: 2878688, canonicalName: 'Quercus lobata', scientificName: 'Quercus lobata Née', class: 'Magnoliopsida', family: 'Fagaceae', vernacularNames: [{ vernacularName: 'valley oak', language: 'eng' }, { vernacularName: 'roble del valle', language: 'spa' }] }] }) }));
  await ctx.route(/api\.gbif\.org\/v2\/map\/occurrence\/density\/0\/(\d)\/0\.mvt/, (route) => {
    const x = /density\/0\/(\d)\/0/.exec(route.request().url())[1];
    route.fulfill({ contentType: 'application/x-protobuf', body: fs.readFileSync(new URL(`./fixtures/gbif-manx-shearwater-0-${x}-0.mvt`, import.meta.url)) });
  });
  await ctx.route(/api\.inaturalist\.org\/v1\/taxa\?/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [{ id: 50220, name: 'Carnegiea gigantea' }] }) }));
  // Flowering (term 12, value 13): the saguaro's spring; anything else, a year of sightings.
  await ctx.route(/api\.inaturalist\.org\/v1\/observations\/histogram/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: { month_of_year: /term_value_id=13/.test(route.request().url()) ? { 1: 0, 2: 0, 3: 4, 4: 90, 5: 400, 6: 260, 7: 30, 8: 2, 9: 0, 10: 0, 11: 0, 12: 0 } : { 1: 20, 2: 30, 3: 60, 4: 200, 5: 500, 6: 400, 7: 120, 8: 60, 9: 40, 10: 30, 11: 20, 12: 20 } } }) }));
  await ctx.route(/api\.inaturalist\.org\/v1\/observations\/species_counts/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ results: [
    { count: 900, taxon: { id: 50220, name: 'Carnegiea gigantea', preferred_common_name: 'saguaro', iconic_taxon_name: 'Plantae' } },
    { count: 600, taxon: { id: 2, name: 'Parkinsonia microphylla', preferred_common_name: 'yellow paloverde', iconic_taxon_name: 'Plantae' } },
  ] }) }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political,plants&c=-111.5,31.5,7&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas?.app?.instance('plants')?.ready && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const legend = () => page.evaluate(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click(); return document.querySelector('.legend')?.innerText ?? ''; });
  const cardText = () => page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const drawn = () => page.evaluate(() => (window.atlas.app.instance('plants').state.drawn ?? []).map((d) => ({ id: d.a.id, e: d.a.e, x: d.x, y: d.y })));

  let d = await drawn();
  const kinds = new Set(d.map((x) => x.e));
  check(d.length >= 15 && kinds.size >= 6 && d.some((x) => ['carnegiea-gigantea', 'opuntia-ficus-indica', 'agave-americana', 'ferocactus-wislizeni', 'cylindropuntia-fulgida', 'stenocereus-thurberi', 'opuntia-engelmannii'].includes(x.id)),
    `Plants of the world over the Sonoran desert: ${d.length} plants, ${kinds.size} different emoji, its cacti among them`);

  // A plant's card, with when it flowers.
  const W = await page.evaluate(() => [innerWidth, innerHeight]);
  const one = d.find((x) => x.id === 'carnegiea-gigantea' && x.x > 50 && x.x < W[0] - 50 && x.y > 120 && x.y < W[1] * 0.55) ?? d.find((x) => x.x > 50 && x.x < W[0] - 50 && x.y > 120 && x.y < W[1] * 0.55);
  await page.mouse.click(one.x, one.y);
  await page.waitForTimeout(1500);
  let card = await cardText();
  const months = await page.evaluate(() => document.querySelectorAll('.country-card:not([hidden]) [data-green="flowering"] .wild-month').length);
  const seen = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').seen?.plants ?? []);
  check(/Group/.test(card) && /Grows wild in/.test(card) && /When it flowers/.test(card) && /Show where it grows/.test(card) && months === 12 && seen.includes(one.id),
    `a tap opens ${one.id}'s card (group, where it grows, when it flowers: 12 months from iNaturalist) and counts it for the Botanist badge`);

  // Where it grows, and its best parks and gardens.
  await page.evaluate(() => { const b = [...document.querySelectorAll('.country-card button, .country-card a')].find((x) => /Show where it grows/.test(x.textContent)); b?.click(); });
  await page.waitForTimeout(2500);
  const lg = await legend();
  const focus = await page.evaluate(() => window.atlas.plants.info.focus);
  d = await drawn();
  check(focus === one.id && /where it grows/i.test(lg) && /All plants/.test(lg) && d.every((x) => x.id === one.id),
    `"Show where it grows": its squares in green, the carpet shows only it (${d.length} times); the legend offers all plants again`);
  d = await drawn();
  const again = d.find((x) => x.x > 30 && x.x < W[0] - 30 && x.y > 100 && x.y < W[1] * 0.6) ?? d[0];
  await page.mouse.click(again.x, again.y);
  await page.waitForTimeout(800);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.country-card button, .country-card a')].find((x) => /Best places to see it/.test(x.textContent)); b?.click(); });
  await page.waitForTimeout(2500);
  const best = await page.evaluate(() => [...document.querySelectorAll('[data-green="best"] .guide-item')].map((x) => x.getAttribute('data-park') ? 'park' : x.getAttribute('data-garden') ? 'garden' : '?'));
  check(best.length >= 3 && best.includes('park'), `"Best places to see it": ${best.length} places (${best.join(', ')})`);
  await page.evaluate(() => { window.atlas.shell.sheet.close(); window.atlas.shell.card.hide(); });

  // The search finds the saguaro.
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'saguaro');
  await page.waitForTimeout(800);
  const hits = await page.evaluate(() => [...document.querySelectorAll('.search-item')].map((x) => x.querySelector('.si-label')?.textContent ?? ''));
  await page.evaluate(() => [...document.querySelectorAll('.search-item')].find((x) => /^Saguaro$/.test(x.querySelector('.si-label')?.textContent ?? ''))?.click());
  await page.waitForTimeout(3000);
  const sf = await page.evaluate(() => ({ focus: window.atlas.plants.info.focus, title: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '' }));
  check(hits.includes('Saguaro') && sf.focus === 'carnegiea-gigantea' && sf.title === 'Saguaro', `the search finds the saguaro (${hits.slice(0, 3).join(', ')}): its range and its card`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // More → Nature → Plants: the finder, ours and GBIF's.
  await page.evaluate(() => window.atlas.wild.open());
  await page.waitForTimeout(800);
  await page.click('[data-nature-tab="plants"]');
  await page.waitForTimeout(800);
  await page.fill('[data-green="find"]', 'oak');
  await page.waitForTimeout(1500);
  const finder = await page.evaluate(() => ({ ours: [...document.querySelectorAll('[data-green="ours"] [data-plant]')].map((x) => x.getAttribute('data-plant')), live: [...document.querySelectorAll('[data-green="live"] [data-gbif]')].map((x) => x.textContent) }));
  await page.evaluate(() => document.querySelector('[data-green="live"] [data-gbif]')?.click());
  await page.waitForTimeout(3000);
  const live = await page.evaluate(() => ({ focus: window.atlas.plants.info.focus, months: document.querySelectorAll('[data-green="when"] .wild-month').length, head: document.querySelector('.wild-page-head')?.textContent ?? '' }));
  check(finder.ours.includes('quercus-robur') && finder.live.some((t) => /Valley oak/.test(t)) && live.focus === 'gbif:2878688' && live.months === 12,
    `the plant finder: our English oak, and GBIF's valley oak with its live map and when it flowers (${live.months} months)`);

  // What grows here?
  await page.evaluate(() => window.atlas.plants.whatGrowsHere([-111.0, 32.3]));
  await page.waitForTimeout(1500);
  const here = await page.evaluate(() => [...document.querySelectorAll('[data-green="here-list"] .guide-item-title')].map((x) => x.textContent));
  check(here.length === 2 && /🌵/.test(here[0]), `What grows here?: iNaturalist's most-seen plants within 50 km, ours with their emoji (${here.join(', ')})`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Famous trees and Botanical gardens.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'trees', 'gardens']));
  await page.waitForFunction(() => window.atlas.app.instance('trees')?.ready && window.atlas.app.instance('gardens')?.ready, null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const tg = await legend();
  check(/Record holders \(\d/.test(tg) && /Arboretums \(\d/.test(tg), 'Famous trees (record holders) and Botanical gardens (arboretums) in the legend');

  // Ecoregions: a tap in the Serengeti.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'ecoregions']));
  await page.waitForFunction(() => window.atlas.app.instance('ecoregions')?.ready, null, { timeout: 20000 });
  await page.evaluate(() => (window.atlas.app.renderer.view.flyTo({ lon: 34.8, lat: -2.4, zoom: 5 }, 0), window.atlas.app.renderer.requestRender()));
  await page.waitForFunction(() => { const v = window.atlas.app.renderer.view; if (!v.project(34.8, -2.4)) { v.flyTo({ lon: 34.8, lat: -2.4, zoom: 5 }, 0); window.atlas.app.renderer.requestRender(); } return !!v.project(34.8, -2.4); }, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const exy = await page.evaluate(() => window.atlas.app.renderer.view.project(34.8, -2.4));
  // (A tap on the point; should the globe not have turned there, the filter's own tap at that point.)
  if (exy) await page.mouse.click(exy[0], exy[1]);
  else await page.evaluate(() => { const inst = window.atlas.app.instance('ecoregions'); const sh = window.atlas.shell; inst.def.tap(34.8, -2.4, inst, { card: (...a) => sh.card.showCustom(...a), project: () => null, x: 0, y: 0 }); });
  await page.waitForTimeout(2500);
  card = await cardText();
  const eco = await page.evaluate(() => ({ plants: document.querySelectorAll('.country-card:not([hidden]) [data-eco] [data-plant]').length, animals: document.querySelectorAll('.country-card:not([hidden]) [data-eco] [data-animal-sci]').length }));
  check(/Biome/.test(card) && /Afrotropic/.test(card) && /savanna/i.test(card) && eco.animals >= 3,
    `Ecoregions: a tap in the Serengeti opens its card (biome, realm; ${eco.plants} of our plants, ${eco.animals} of our animals)`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // The breathing planet in April.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'greenness']));
  await page.waitForFunction(() => window.atlas.app.instance('greenness')?.ready || window.atlas.app.instance('greenness')?.error, null, { timeout: 30000 });
  await page.evaluate(() => window.atlas.app.setOption('greenness', 'month', '4'));
  await page.waitForTimeout(1000);
  const gr = await legend();
  const grOk = await page.evaluate(() => ({ ready: window.atlas.app.instance('greenness')?.ready, error: window.atlas.app.instance('greenness')?.error ?? null }));
  check(grOk.ready && /The breathing planet · April/.test(gr) && /Play the year/.test(gr), `The breathing planet: April's greenness from NASA (${grOk.error ?? 'drawn by the GPU'}), ◀ ▶ and Play the year`);

  // Nature's calendar in April, and What's on.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'calendar']));
  await page.waitForFunction(() => window.atlas.app.instance('calendar')?.ready, null, { timeout: 20000 });
  await page.evaluate(() => { window.atlas.app.setOption('calendar', 'month', '4'); (window.atlas.app.renderer.view.flyTo({ lon: 135.8, lat: 35, zoom: 3 }, 0), window.atlas.app.renderer.requestRender()); });
  await page.waitForTimeout(1000);
  const cal = await legend();
  await page.evaluate(() => [...document.querySelectorAll('.legend button')].find((b) => /What’s on this month/.test(b.textContent))?.click());
  await page.waitForTimeout(1500);
  const on = await page.evaluate(() => [...document.querySelectorAll('[data-green="whats-on"] [data-spectacle]')].map((x) => x.getAttribute('data-spectacle')));
  check(/Nature’s calendar · April/.test(cal) && on.length >= 10 && on.slice(0, 6).some((id) => /sakura|cherry|wisteria|nemophila/.test(id)),
    `Nature's calendar in April: ${on.length} spectacles, the nearest to Japan first (${on.slice(0, 3).join(', ')})`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Where our food first grew: maize's journey.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'crops']));
  await page.waitForFunction(() => window.atlas.app.instance('crops')?.ready, null, { timeout: 20000 });
  await page.evaluate(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'maize');
  await page.waitForTimeout(800);
  await page.evaluate(() => [...document.querySelectorAll('.search-item')].find((x) => /Maize/.test(x.querySelector('.si-label')?.textContent ?? ''))?.click());
  await page.waitForTimeout(2500);
  card = await cardText();
  await page.evaluate(() => { const b = [...document.querySelectorAll('.country-card button, .country-card a')].find((x) => /Show its journey/.test(x.textContent)); b?.click(); });
  await page.waitForTimeout(1500);
  const cr = await legend();
  check(/First grown/.test(card) && /BC/.test(card) && /its journey/.test(cr), `Where our food first grew: maize's card (first grown, BC) and its journey in the legend`);

  // The quizzes: tap where a plant grows; pick the month.
  await page.evaluate(() => window.atlas.app.setStack(['political']));
  await page.evaluate(() => window.atlas.learn['startQuiz']('grows', 'world'));
  await page.waitForTimeout(2000);
  const gq = await page.evaluate(() => ({ q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', at: window.atlas.learn.quiz?.qs[0]?.item?.at }));
  await page.evaluate((at) => (window.atlas.app.renderer.view.flyTo({ lon: at[0], lat: at[1], zoom: 3 }, 0), window.atlas.app.renderer.requestRender()), gq.at);
  await page.waitForTimeout(800);
  const gxy = await page.evaluate((at) => window.atlas.app.renderer.view.project(at[0], at[1]), gq.at);
  await page.mouse.click(gxy[0], gxy[1]);
  await page.waitForTimeout(800);
  const gfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.evaluate(() => window.atlas.learn['startQuiz']('season', 'world'));
  await page.waitForTimeout(2500);
  const sq = await page.evaluate(() => ({ q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((x) => x.textContent), id: window.atlas.learn.quiz?.qs[0]?.id }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt')?.click());
  await page.waitForTimeout(800);
  const sfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  check(/Where does this plant grow wild/.test(gq.q) && /Correct!/.test(gfb) && /best month/.test(sq.q) && sq.opts.length === 4 && sq.opts.every((o) => /^[A-Z][a-z]+$/.test(o)) && sfb.length > 20,
    `Where does it grow?: a tap where it grows scores ("${gfb.slice(0, 45)}"); When is it?: four months (${sq.opts.join(', ')}), then "${sfb.slice(0, 40)}"`);

  // A tour stop shows a tree's range.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-tour="Giants and ancients: the great trees"]')?.click());
  await page.waitForTimeout(3500);
  await page.evaluate(() => [...document.querySelectorAll('.learn-card button')].find((x) => x.getAttribute('aria-label') === 'Next')?.click());
  await page.waitForTimeout(3500);
  const tour = await page.evaluate(() => ({ focus: window.atlas.plants.info.focus, plants: window.atlas.app.isActive('plants'), trees: window.atlas.app.isActive('trees') }));
  check(tour.plants && tour.trees && tour.focus === 'sequoia-sempervirens', `Giants and ancients: its Hyperion stop shows where coast redwoods grow (${tour.focus})`);
  await page.evaluate(() => window.atlas.learn['stopTour']());

  // The travel guide's Facts tab: nature's calendar near Kyoto.
  await page.evaluate(() => window.atlas.guide.openCity('kyoto', 'facts'));
  await page.waitForTimeout(2500);
  const kyoto = await page.evaluate(() => [...document.querySelectorAll('[data-guide="spectacles"] [data-spectacle]')].map((x) => x.getAttribute('data-spectacle')));
  check(kyoto.includes('sakura-kyoto') && kyoto.includes('autumn-kyoto'), `Kyoto's Facts tab: nature's calendar nearby (${kyoto.slice(0, 4).join(', ')})`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Spanish.
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.app.setStack(['political', 'plants']));
  await page.waitForFunction(() => window.atlas.app.instance('plants')?.ready, null, { timeout: 20000 });
  await page.waitForTimeout(1000);
  const es = await legend();
  check(/plantas donde crecen/.test(es) && /Árboles/.test(es) && /Cactus y suculentas/.test(es), 'Spanish: "plantas donde crecen", Árboles, Cactus y suculentas…');
  check(!errors.length, `no page errors in Green planet${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 30. Fixes from the phone test (v0.31.1), on a phone. A see-through picture (the Maya Long Count's glyphs) sits on
// paper on a dark card and full screen; the Long Count's card says 36 BC, as its story does, and "Open its story"
// opens the story paused with all its controls, its X going back to the inventions map; World Heritage's "Watch the
// list grow" has play and pause, a year slider (that stays put while the legend is redrawn) and a speed slider; a
// story opened from On this day has its controls, and its X comes back to the day; a quiz and the daily challenge
// put the filters away (no site names on "Where is…?") and bring them back after. A guided tour plays by itself
// and stops at its last stop; the screen stays on while a tour or a story plays. The travel guide leaves "← Montreal"
// after showing an animal or a park; an animal's call plays Commons' MP3 copy, and goes on in the small player when
// its card closes. An architect's trail: its dots open their cards, and a card's Show on the map flies there.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political,inventions&c=-93,16.7,6&lang=en&theme=dark');
  await page.evaluate(() => window.atlas.app.setTheme('dark'));
  await page.waitForFunction(() => /\d+ inventions/.test(document.querySelector('.legend')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});

  // Pictures: a see-through PNG on paper, a JPEG as it is.
  // (A black ring on nothing, drawn by the page: a PNG keeps what is see-through, a JPEG fills it in.)
  const drawn = (type) => page.evaluate((type) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 20, 0, 7); g.stroke(); return c.toDataURL(type); }, type);
  const png = await drawn('image/png');
  const pic = async (src) => {
    await page.evaluate((src) => window.atlas.shell.card.showCustom('🖼️', 'Picture', '', [], [], [], Promise.resolve(src)), src);
    await page.waitForFunction(() => { const i = document.querySelector('.country-card:not([hidden]) .card-img'); return i && !i.hidden; }, null, { timeout: 5000 }).catch(() => {});
    return page.evaluate(() => { const i = document.querySelector('.country-card:not([hidden]) .card-img'); return i ? { cls: i.className, bg: getComputedStyle(i).backgroundColor } : null; });
  };
  const p1 = await pic(png);
  await page.evaluate(() => document.querySelector('.country-card:not([hidden]) .card-img')?.click());
  await page.waitForTimeout(500);
  const z = await page.evaluate(() => { const i = document.querySelector('.zoom-img'); return i ? { cls: i.className, bg: getComputedStyle(i).backgroundColor } : null; });
  await page.keyboard.press('Escape');
  const jpg = await drawn('image/jpeg');
  const p2 = await pic(jpg);
  check(/see-through/.test(p1?.cls ?? '') && p1.bg === 'rgb(247, 244, 236)' && /see-through/.test(z?.cls ?? '') && z.bg === 'rgb(247, 244, 236)' && !/see-through/.test(p2?.cls ?? 'see-through'),
    `a see-through picture sits on paper on a dark card (${p1?.bg}) and full screen (${z?.bg}); a JPEG does not (${p2?.cls})`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // The Long Count: 36 BC on its card, and its story opened with all its controls.
  await page.evaluate(() => { window.atlas.app.renderer.view.flyTo({ lon: -93.004, lat: 16.7028, zoom: 7 }, 0); window.atlas.app.renderer.requestRender(); });
  await page.waitForTimeout(1200);
  const xy = await page.evaluate(() => window.atlas.app.renderer.view.project(-93.004, 16.7028));
  if (xy) await page.touchscreen.tap(xy[0], xy[1]);
  await page.waitForFunction(() => /Long Count/.test(document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
  const card = await page.evaluate(() => document.querySelector('.country-card:not([hidden]) .rows')?.textContent ?? '');
  check(/When\s*36 BC/.test(card), `the Long Count's card says 36 BC, as its story does (${/When[^W]*/.exec(card)?.[0] ?? card.slice(0, 40)})`);
  await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /Open its story/.test(b.textContent))?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const bar = await page.evaluate(() => {
    const vis = (sel) => { const e = document.querySelector(sel); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
    return { mode: window.atlas.app.mode, guided: !!document.querySelector('.warbar.guided'), exit: vis('.warbar .wb-exit'), play: vis('.warbar .tb-play'), nav: vis('.warbar .wb-nav'), paused: document.querySelector('.warbar .tb-play')?.getAttribute('aria-label'), title: document.querySelector('.warbar .wb-title')?.textContent ?? '' };
  });
  check(bar.mode === 'inventions' && !bar.guided && bar.exit && bar.play && bar.nav && bar.paused === 'Play', `"Open its story" opens the story paused with its play, steps and X (${bar.mode}: ${bar.title}; guided ${bar.guided}, X ${bar.exit}, play ${bar.play} "${bar.paused}", steps ${bar.nav})`);
  await page.evaluate(() => document.querySelector('.warbar .wb-exit')?.click());
  await page.waitForTimeout(1500);
  await page.evaluate(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click(); });
  const back = await page.evaluate(() => ({ mode: window.atlas.app.mode, bar: !!document.querySelector('.warbar'), stack: window.atlas.app.layers.map((l) => l.def.id).join(','), legend: document.querySelector('.legend')?.textContent ?? '' }));
  check(!back.mode && !back.bar && /inventions/.test(back.stack) && /\d+ inventions/.test(back.legend), `its X goes back to the inventions map (${back.stack}; ${/\d+ inventions/.exec(back.legend)?.[0]})`);

  // On this day: a story opened from the list has its controls, and its X comes back to the same day.
  await page.evaluate(() => window.atlas.learn['openOnThisDay'](new Date(2026, 10, 14)));
  await page.waitForSelector('.otd-story', { timeout: 30000 }).catch(() => {});
  const otdStory = await page.evaluate(() => document.querySelector('.otd-story')?.dataset.story ?? '');
  await page.evaluate(() => document.querySelector('.otd-story')?.click());
  await page.waitForSelector('.warbar', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const ob = await page.evaluate(() => {
    const x = document.querySelector('.warbar .wb-exit');
    return { mode: window.atlas.app.mode, guided: !!document.querySelector('.warbar.guided'), x: !!x && getComputedStyle(x).display !== 'none', label: x?.getAttribute('aria-label') ?? '' };
  });
  await page.evaluate(() => document.querySelector('.warbar .wb-exit')?.click());
  await page.waitForTimeout(2000);
  const od = await page.evaluate(() => ({ mode: window.atlas.app.mode, date: document.querySelector('.otd-date')?.textContent ?? '', open: !!document.querySelector('.otd-stories') }));
  check(!!otdStory && ob.mode === otdStory.split('/')[0] && !ob.guided && ob.x && /back to the list/.test(ob.label) && !od.mode && od.open && /14 November|November 14/.test(od.date),
    `On this day, 14 November: ${otdStory} opens with its controls, and its X ("${ob.label}") comes back to the list (${od.date})`);
  await page.evaluate(() => window.atlas.shell.sheet.close());
  await page.evaluate(() => window.atlas.app.setStack(['political', 'inventions']));

  // World Heritage: play, pause, the year and speed sliders, back to today's list.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'heritage']));
  await page.waitForFunction(() => /World Heritage sites/.test(document.querySelector('.legend')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click(); });
  await page.evaluate(() => [...document.querySelectorAll('.legend button')].find((b) => /Watch the list grow/.test(b.textContent))?.click());
  await page.waitForTimeout(1500);
  const seek0 = await page.$('.lg-seek');
  const y = () => page.evaluate(() => Number(/(\d{4}): [\d,]+ sites/.exec(document.querySelector('.legend')?.textContent ?? '')?.[1] ?? 0));
  const y1 = await y();
  await page.waitForTimeout(1500);
  const y2 = await y();
  const same = await page.evaluate((el) => el === document.querySelector('.lg-seek') && el.isConnected, seek0);
  check(y1 >= 1978 && y2 > y1 && same, `"Watch the list grow" plays (${y1} → ${y2}) under a year slider that stays put as the legend is redrawn (${same})`);
  await page.evaluate(() => document.querySelector('.lg-play')?.click());
  const p0 = await y();
  await page.waitForTimeout(1500);
  const p1y = await y();
  const play = await page.evaluate(() => document.querySelector('.lg-play')?.getAttribute('aria-label'));
  check(p0 === p1y && play === 'Play', `⏸ pauses it (${p0} → ${p1y}; the button now says ${play})`);
  await page.evaluate(() => { const s = document.querySelector('.lg-seek'); s.value = '2000'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(500);
  const at2000 = await page.evaluate(() => /2000: ([\d,]+) sites/.exec(document.querySelector('.legend')?.textContent ?? '')?.[1] ?? '');
  await page.evaluate(() => { const s = document.querySelector('.lg-speed'); s.value = '0'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  const slow = await page.evaluate(() => document.querySelector('.lg-pace')?.textContent ?? '');
  await page.evaluate(() => document.querySelector('.lg-play')?.click());
  await page.waitForTimeout(2600);
  const s1 = await y();
  await page.evaluate(() => { const s = document.querySelector('.lg-speed'); s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  const fast = await page.evaluate(() => document.querySelector('.lg-pace')?.textContent ?? '');
  await page.waitForTimeout(1500);
  const s2 = await y();
  check(Number(at2000.replace(/,/g, '')) > 500 && /0\.5 years a second/.test(slow) && s1 - 2000 <= 2 && /8 years a second/.test(fast) && s2 - s1 >= 6,
    `the year slider goes to 2000 (${at2000} sites); slowest ${slow} (2000 → ${s1} in 2.6 s), fastest ${fast} (→ ${s2} in 1.5 s)`);
  await page.evaluate(() => [...document.querySelectorAll('.legend button')].find((b) => /Back to today’s list/.test(b.textContent))?.click());
  await page.waitForTimeout(600);
  const today = await page.evaluate(() => ({ leg: document.querySelector('.legend')?.textContent ?? '', player: !!document.querySelector('.lg-player') }));
  check(/[\d,]+ World Heritage sites/.test(today.leg) && /Watch the list grow/.test(today.leg) && !today.player, `"Back to today’s list" ends the timeline (${/[\d,]+ World Heritage sites/.exec(today.leg)?.[0]})`);

  // A quiz puts the filters away and brings them back; so does the daily challenge.
  await page.evaluate(() => window.atlas.learn['startQuiz']('find', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'find', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(800);
  const inQuiz = await page.evaluate(() => window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(','));
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(','));
  check(inQuiz === 'political' && after === 'political,heritage', `"Where is…?" puts the World Heritage filter away (${inQuiz}) and brings it back after (${after})`);
  await page.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/daily/.test(k)) localStorage.removeItem(k); } catch {} });
  await page.evaluate(() => window.atlas.learn['startQuiz']('daily', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'daily', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800);
  const daily = await page.evaluate(() => ({ kind: window.atlas.learn.quiz?.kind, stack: window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(',') }));
  await page.evaluate(() => document.querySelector('.learn-card .tool-head button[aria-label="Close"]')?.click());
  await page.waitForTimeout(1500);
  const after2 = await page.evaluate(() => window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(','));
  check(daily.kind === 'daily' && daily.stack === 'political' && after2 === 'political,heritage', `the daily challenge puts the filters away too (${daily.stack}) and its X brings them back (${after2})`);
  check(!errors.length, `no page errors in the phone-test fixes${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
{
  // A guided tour plays by itself from its first stop and stops at its last (↺ plays it again); the screen is kept
  // on while a tour or a story plays (the Screen Wake Lock, answered here by a stand-in that records each lock).
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {}
    window.__wake = { held: 0, asked: 0 };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
      window.__wake.asked++; window.__wake.held++;
      let gone = false;
      return { release: async () => { if (!gone) { gone = true; window.__wake.held--; } }, addEventListener() {} };
    } } });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=0,20,1.2&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-tour="Giants and ancients: the great trees"]')?.click());
  await page.waitForSelector('.learn-card:not([hidden]) .tour-auto', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const t0 = await page.evaluate(() => ({ auto: window.atlas.learn['tour']?.auto, state: document.querySelector('.tour-auto')?.dataset.state, n: window.atlas.learn['tour']?.steps.length, wake: { ...window.__wake } }));
  check(t0.auto === true && t0.state === 'playing' && t0.wake.held === 1, `a guided tour plays by itself from its first stop (${t0.state}) and keeps the screen on (${t0.wake.held} lock held)`);
  // To the last stop; it plays on to its end and stops there.
  await page.evaluate(() => { const tr = window.atlas.learn['tour']; tr.i = tr.steps.length - 2; document.querySelector('.learn-card [aria-label="Next"]')?.click(); });
  await page.waitForFunction(() => document.querySelector('.tour-auto')?.dataset.state === 'again', null, { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const t1 = await page.evaluate(() => ({ i: window.atlas.learn['tour']?.i, auto: window.atlas.learn['tour']?.auto, state: document.querySelector('.tour-auto')?.dataset.state, title: document.querySelector('.tour-auto')?.getAttribute('title'), wake: { ...window.__wake } }));
  check(t1.i === t0.n - 1 && t1.auto === false && t1.state === 'again' && t1.wake.held === 0, `at its end it stays on its last stop (${(t1.i ?? 0) + 1}/${t0.n}, "${t1.title}") instead of starting over, and lets the screen sleep (${t1.wake.held} held)`);
  await page.evaluate(() => document.querySelector('.tour-auto')?.click());
  await page.waitForTimeout(2500);
  const t2 = await page.evaluate(() => ({ i: window.atlas.learn['tour']?.i, auto: window.atlas.learn['tour']?.auto, held: window.__wake.held }));
  await page.evaluate(() => window.atlas.learn['stopTour']());
  await page.waitForTimeout(500);
  const t3 = await page.evaluate(() => window.__wake.held);
  check(t2.i === 0 && t2.auto === true && t2.held === 1 && t3 === 0, `↺ plays it again from its first stop (${(t2.i ?? 0) + 1}, held ${t2.held}); closing the tour lets go of the screen (${t3})`);
  // A Time travel story playing keeps the screen on; paused, it does not.
  await page.evaluate(() => window.atlas.time.stories.eras.open('scientific-revolution'));
  await page.waitForSelector('.warbar', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const s1 = await page.evaluate(() => ({ playing: document.querySelector('.warbar .tb-play')?.getAttribute('aria-label') === 'Pause', held: window.__wake.held }));
  await page.evaluate(() => document.querySelector('.warbar .tb-play')?.click());
  await page.waitForTimeout(500);
  const s2 = await page.evaluate(() => window.__wake.held);
  await page.evaluate(() => document.querySelector('.warbar .wb-exit')?.click());
  await page.waitForTimeout(800);
  check(s1.playing && s1.held === 1 && s2 === 0, `a story playing keeps the screen on (${s1.held} held); paused, it lets it sleep (${s2})`);
  check(!errors.length, `no page errors in the tour and wake checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
{
  // The travel guide: an animal or a park opened from Montreal's See tab leaves "← Montreal", back to the same tab. An
  // animal's call plays Commons' MP3 copy (answered here by a stand-in tone) with the app's player; closed, its card
  // leaves the small player in the top bar, whose ■ stops it.
  const n = 8000 * 20, wav = Buffer.alloc(44 + n);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) wav[44 + i] = 128 + Math.round(60 * Math.sin((2 * Math.PI * 330 * i) / 8000));
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-73.6,45.5,5&lang=en');
  const asked = [];
  await ctx.route('https://upload.wikimedia.org/**', (route) => {
    const u = route.request().url();
    if (!/\/transcoded\/|\.(ogg|oga|opus|mp3|flac|wav)$/i.test(u)) return route.continue();
    asked.push(u);
    const m = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    if (!m) return route.fulfill({ status: 200, body: wav, contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes' } });
    const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), wav.length - 1) : wav.length - 1;
    return route.fulfill({ status: 206, body: wav.subarray(a, b + 1), contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${wav.length}` } });
  });
  await page.evaluate(() => window.atlas.guide.openCity('montreal', 'see'));
  await page.waitForSelector('[data-guide="wildlife"] [data-animal]', { timeout: 30000 }).catch(() => {});
  // An animal with a call (the moose, if it is one of Montreal's).
  const pick = await page.evaluate(async () => {
    const ids = [...document.querySelectorAll('[data-guide="wildlife"] [data-animal]')].map((b) => b.dataset.animal);
    const d = await (await fetch('data/wild/animals.json')).json();
    const withCall = ids.filter((id) => d.animals.find((a) => a.id === id)?.snd);
    return withCall.includes('alces-alces') ? 'alces-alces' : withCall[0] ?? ids[0];
  });
  await page.evaluate((id) => document.querySelector(`[data-guide="wildlife"] [data-animal="${id}"]`)?.click(), pick);
  await page.waitForTimeout(1200);
  const g1 = await page.evaluate(() => ({ card: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '', back: document.querySelector('.guide-back')?.textContent ?? '', sheet: !!document.querySelector('.sheet:not([hidden])') }));
  // Its call.
  await page.evaluate(() => document.querySelector('.country-card:not([hidden]) .wild-sound .clip-play')?.click());
  await page.waitForFunction(() => /playing/.test(document.querySelector('.country-card:not([hidden]) .wild-sound .item-clip')?.className ?? ''), null, { timeout: 10000 }).catch(() => {});
  const call = await page.evaluate(() => ({ cls: document.querySelector('.country-card:not([hidden]) .wild-sound .item-clip')?.className ?? '', native: !!document.querySelector('.country-card audio') }));
  check(!!g1.card && /Montreal/.test(g1.back) && /playing/.test(call.cls) && !call.native && asked.some((u) => /\/transcoded\/.+\.mp3$/.test(u)),
    `an animal from Montreal's See tab (${g1.card}) leaves "${g1.back.trim()}"; its call plays Commons' MP3 copy in the app's player (${asked.length} asked: ${(asked[0] ?? '').replace(/^.*\//, '')})`);
  // Its card closed: the call goes on, in the small player; its ■ stops it.
  await page.evaluate(() => document.querySelector('.country-card:not([hidden]) .card-close')?.click());
  await page.waitForFunction(() => { const m = document.querySelector('.clip-mini'); return m && !m.hidden; }, null, { timeout: 5000 }).catch(() => {});
  const mini = await page.evaluate(() => ({ shown: !document.querySelector('.clip-mini')?.hidden, name: document.querySelector('.clip-mini-name')?.textContent ?? '', playing: !document.querySelector('audio') || true }));
  await page.evaluate(() => document.querySelector('.clip-mini-stop')?.click());
  await page.waitForTimeout(600);
  const stopped = await page.evaluate(() => !!document.querySelector('.clip-mini')?.hidden);
  check(mini.shown && !!mini.name && stopped, `with its card closed the call goes on in the small player ("${mini.name}"), and its ■ stops it (${stopped ? 'gone' : 'still there'})`);
  // Back to Montreal, on its See tab; then a park, and back again.
  await page.evaluate(() => document.querySelector('.guide-back-go')?.click());
  await page.waitForTimeout(1200);
  const g2 = await page.evaluate(() => ({ city: document.querySelector('.guide-city')?.dataset.city, tab: document.querySelector('.guide-tabs .chip.on')?.dataset.tab, chip: !!document.querySelector('.guide-back') }));
  // A sight in Paris opens its story; "← Paris" leaves the story and comes back.
  await page.evaluate(() => window.atlas.guide.openCity('paris', 'see'));
  await page.waitForSelector('.guide-city [data-sight]', { timeout: 20000 }).catch(() => {});
  const park = await page.evaluate(() => { const b = document.querySelector('.guide-city [data-sight]'); b?.click(); return b?.querySelector('.guide-item-title')?.textContent ?? ''; });
  await page.waitForTimeout(2500);
  const g3 = await page.evaluate(() => ({ back: /Paris/.test(document.querySelector('.guide-back')?.textContent ?? ''), mode: window.atlas.app.mode }));
  await page.evaluate(() => document.querySelector('.guide-back-go')?.click());
  await page.waitForTimeout(1200);
  const g4 = await page.evaluate(() => (window.atlas.app.mode ? `still in ${window.atlas.app.mode}` : document.querySelector('.guide-city')?.dataset.city));
  // Its X closes the guide without leaving a way back.
  await page.evaluate(() => window.atlas.shell.sheet.isOpen('guide-city') && document.querySelector('.sheet-head .icon-btn')?.click());
  await page.waitForTimeout(600);
  const g5 = await page.evaluate(() => !!document.querySelector('.guide-back'));
  check(g2.city === 'montreal' && g2.tab === 'see' && !g2.chip && !!park && g3.back && !!g3.mode && g4 === 'paris' && !g5,
    `"← Montreal" reopens its See tab (${g2.city}, ${g2.tab}); a sight in Paris (${park}) opens its story (${g3.mode}) and "← Paris" leaves it for the guide (${g4}); the guide's own X leaves no way back`);
  check(!errors.length, `no page errors in the travel guide's way back and the calls${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
{
  // An architect's trail on the map: a tap on a dot opens its building's card, whose "Show on the map" flies there;
  // the trail's chip takes it off the map. A building opened from a city's guide goes on the map as a dot of its own.
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=2.17,41.4,5&lang=en');
  await page.evaluate(() => window.atlas.guide.load());
  const gaudi = await page.evaluate(async () => { const r = await fetch('data/artguide/architecture.json').then((x) => x.json()); return r.architects.find((a) => a[1] === 'Antoni Gaudí')[0]; });
  await page.evaluate((id) => window.atlas.art.openArchitect(id), gaudi);
  await page.waitForSelector('[data-art="map"]', { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('[data-art="map"]')?.click());
  await page.waitForTimeout(2500);
  // Close in on Barcelona, where his buildings are, and tap the Sagrada Família's dot.
  const pt = await page.evaluate(() => window.atlas.art['trail']?.pts.find((p) => /Sagrada|Holy Family/.test(p.label)) ?? null);
  await page.evaluate((at) => { window.atlas.app.renderer.view.flyTo({ lon: at[0], lat: at[1], zoom: 14 }, 0); window.atlas.app.renderer.requestRender(); }, pt?.at ?? [2.17, 41.4]);
  await page.waitForTimeout(1500);
  const chip = await page.evaluate(() => document.querySelector('.art-trail-chip')?.textContent ?? '');
  const xy = await page.evaluate((at) => window.atlas.app.renderer.view.project(at[0], at[1]), pt?.at ?? [0, 0]);
  if (xy) await page.touchscreen.tap(xy[0], xy[1]);
  await page.waitForTimeout(1200);
  const card = await page.evaluate(() => ({ title: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '', links: [...document.querySelectorAll('.country-card:not([hidden]) .card-actions .pill')].map((b) => b.textContent) }));
  check(!!pt && /Antoni Gaudí/.test(chip) && /Sagrada|Holy Family/.test(card.title) && card.links.includes('Show on the map'), `Gaudí's trail on the map ("${chip.trim()}"): a tap on a dot opens ${card.title}, with Show on the map (${card.links.join(', ')})`);
  // Show on the map: the card goes, the map stays on the trail at the place.
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: 0, lat: 20, zoom: 3 }, 0));
  await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) .card-actions .pill')].find((b) => b.textContent === 'Show on the map')?.click());
  await page.waitForTimeout(2500);
  const there = await page.evaluate((at) => { const v = window.atlas.app.renderer.view; return { card: !!document.querySelector('.country-card:not([hidden])'), near: Math.abs(v.lon - at[0]) < 0.05 && Math.abs(v.lat - at[1]) < 0.05, zoom: v.zoom, n: window.atlas.art['trail']?.pts.length }; }, pt?.at ?? [0, 0]);
  check(!there.card && there.near && there.zoom >= 13 && there.n > 1, `Show on the map flies to it (zoom ${Math.round(there.zoom)}) with the card put away, the trail kept (${there.n} dots)`);
  await page.evaluate(() => document.querySelector('.art-trail-x')?.click());
  await page.waitForTimeout(400);
  const off = await page.evaluate(() => ({ trail: window.atlas.art['trail'], chip: !!document.querySelector('.art-trail-chip') }));
  // A building from Barcelona's Buildings tab: Show on the map puts it on the map as its own dot.
  await page.evaluate(() => window.atlas.guide.openCity('barcelona', 'buildings'));
  await page.waitForSelector('.guide-tab [data-building]', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('.guide-tab [data-building]')?.click());
  await page.waitForTimeout(1500);
  await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) .card-actions .pill')].find((b) => b.textContent === 'Show on the map')?.click());
  await page.waitForTimeout(2500);
  const one = await page.evaluate(() => ({ n: window.atlas.art['trail']?.pts.length, chip: document.querySelector('.art-trail-chip')?.textContent ?? '' }));
  check(off.trail === null && !off.chip && one.n === 1 && !!one.chip, `the chip's ✕ takes the trail off the map; a building from Barcelona's guide goes on the map as its own dot ("${one.chip.trim()}")`);
  check(!errors.length, `no page errors on the art trails${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 31. Trip planner and your data on another device (v0.31.2), on a phone. ☆ in Madrid's guide puts the Prado, Las
// Meninas (in the Prado), a World Heritage site and a dish into the trip; a building's card does the same; the trip
// panel lists each city's places, which move and go; Van Gogh's trail brings his museums with the works in each;
// the trip's details; the plan copied for an AI assistant and downloaded as JSON; the share link carries the places;
// the printed trip lists them. A backup brings everything to another device; one edited by hand brings the trip but
// not the badges.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'], permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=-3.7,40.4,5&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  const places = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('atlas-globe:trip-places') || '{}').places ?? {}; } catch { return {}; } });
  const star = (sel) => page.evaluate((sel) => { const b = document.querySelector(sel); b?.click(); return !!b; }, sel);
  // Madrid: the Prado (Museums), Las Meninas (Art), a World Heritage site (See), a dish (Eat).
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'museums'));
  await page.waitForSelector('[data-plan="museum:Q160112"]', { timeout: 20000 }).catch(() => {});
  await star('[data-plan="museum:Q160112"]');
  await page.waitForTimeout(400);
  const on1 = await page.evaluate(() => document.querySelector('[data-plan="museum:Q160112"]')?.getAttribute('aria-pressed'));
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'art'));
  await page.waitForSelector('.guide-tab [data-work]', { timeout: 20000 }).catch(() => {});
  const meninas = await page.evaluate(() => { const r = [...document.querySelectorAll('.guide-tab .guide-item-wrap')].find((w) => /Las Meninas/.test(w.textContent)); const b = r?.querySelector('.plan-star'); b?.click(); return b?.dataset.plan ?? ''; });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'see'));
  await page.waitForSelector('.guide-tab [data-plan^="whs:"]', { timeout: 20000 }).catch(() => {});
  await star('.guide-tab [data-plan^="whs:"]');
  await page.evaluate(() => window.atlas.guide.openCity('madrid', 'eat'));
  await page.waitForSelector('.guide-tab [data-plan^="dish:"]', { timeout: 20000 }).catch(() => {});
  await star('.guide-tab [data-plan^="dish:"]');
  await page.waitForTimeout(400);
  let pl = await places();
  const prado = (pl.madrid ?? []).find((p) => p.id === 'museum:Q160112');
  check(on1 === 'true' && !!meninas && prado?.why?.some((w) => /Las Meninas/.test(w.t[0])) && (pl.madrid ?? []).some((p) => p.kind === 'whs') && (pl.madrid ?? []).some((p) => p.kind === 'dish'),
    `☆ in Madrid's guide: the Prado, Las Meninas in it (${(prado?.why ?? []).map((w) => w.t[0]).join(', ')}), a World Heritage site and a dish (${(pl.madrid ?? []).map((p) => p.id).join(', ')})`);
  // A building's card: ☆ Add to my trip, under its city (Barcelona joins the trip).
  await page.evaluate(() => window.atlas.guide.openCity('barcelona', 'buildings'));
  await page.waitForSelector('.guide-tab [data-building]', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('.guide-tab [data-building]')?.click());
  await page.waitForTimeout(1200);
  await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) .card-actions .pill')].find((b) => /Add to my trip/.test(b.textContent))?.click());
  await page.waitForTimeout(600);
  const cardBtn = await page.evaluate(() => [...document.querySelectorAll('.country-card:not([hidden]) .card-actions .pill')].map((b) => b.textContent).find((t) => /my trip/.test(t)) ?? '');
  pl = await places();
  const trip1 = await page.evaluate(() => window.atlas.guide.info.trip);
  check(/In my trip/.test(cardBtn) && (pl.barcelona ?? []).some((p) => p.kind === 'building') && trip1.includes('madrid') && trip1.includes('barcelona'), `a building's card: "${cardBtn}", under Barcelona, which joins the trip (${trip1.join(', ')})`);
  await page.evaluate(() => window.atlas.shell.card.hide());
  // The trip panel: each city's places; one moves down, one goes.
  await page.evaluate(() => window.atlas.guide.open());
  await page.waitForSelector('[data-trip-places="madrid"]', { timeout: 15000 }).catch(() => {});
  const listed = await page.evaluate(() => [...document.querySelectorAll('[data-trip-places="madrid"] [data-trip-place]')].map((b) => b.dataset.tripPlace));
  await page.evaluate(() => document.querySelector('[data-trip-places="madrid"] .guide-place-row [aria-label="Later"]')?.click());
  await page.waitForTimeout(500);
  const moved = await page.evaluate(() => [...document.querySelectorAll('[data-trip-places="madrid"] [data-trip-place]')].map((b) => b.dataset.tripPlace));
  await page.evaluate(() => [...document.querySelectorAll('[data-trip-places="madrid"] .guide-place-row')].find((r) => /dish:/.test(r.querySelector('[data-trip-place]')?.dataset.tripPlace ?? ''))?.querySelector('[aria-label="Take it out"]')?.click());
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => [...document.querySelectorAll('[data-trip-places="madrid"] [data-trip-place]')].map((b) => b.dataset.tripPlace));
  check(listed.length === 3 && moved[0] === listed[1] && moved[1] === listed[0] && after.length === 2 && !after.some((x) => /^dish:/.test(x)), `the trip panel lists Madrid's places (${listed.join(', ')}); one moves down, the dish goes (${after.join(', ')})`);
  // The trip's details.
  await page.evaluate(() => { const d = document.querySelector('[data-guide="details"]'); if (d) d.open = true; });
  const fill = async (sel, v) => { await page.fill(sel, v); await page.dispatchEvent(sel, 'change'); };
  await fill('[data-trip-detail="start"]', '2027-04-10');
  await fill('[data-trip-detail="passport"]', 'Mexico');
  await fill('[data-trip-days="madrid"]', '3');
  await page.selectOption('[data-trip-detail="pace"]', 'relaxed');
  const det = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-globe:trip-details') || '{}'));
  check(det.start === '2027-04-10' && det.passport === 'Mexico' && det.days?.madrid === 3 && det.pace === 'relaxed', `the trip's details are kept (${JSON.stringify(det)})`);
  // The plan for an AI assistant, copied; and as JSON.
  await page.evaluate(() => document.querySelector('[data-export="copy"]')?.click());
  await page.waitForTimeout(600);
  const md = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  const dl = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('[data-export="json"]')?.click());
  const d1 = await dl;
  const js = d1 ? JSON.parse(fs.readFileSync(await d1.path(), 'utf8')) : null;
  check(/^# My trip: Madrid → Barcelona/.test(md) && /Museo del Prado/.test(md) && /Las Meninas/.test(md) && /Passport: Mexico/.test(md) && /\(3 days\)/.test(md) && /What I would like from you/.test(md) && /visa/.test(md)
    && js?.cities?.[0]?.id === 'madrid' && js.cities[0].places.some((p) => p.id === 'museum:Q160112') && js.details?.passport === 'Mexico',
    `the plan copied for an AI assistant (${md.split('\n').length} lines: the Prado with Las Meninas, the passport, the request) and as JSON (${js?.cities?.length} cities)`);
  // The share link carries the places: opened on another phone, the same trip and places.
  const link = await page.evaluate(() => window.atlas.guide.shareUrlWithPlaces());
  const other = await browser.newContext({ ...devices['Pixel 7'] });
  await other.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
  const p2 = await other.newPage();
  await p2.goto(link.replace(/^https?:\/\/[^/]+\/(globe\/)?/, url), { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await p2.waitForFunction(() => window.atlas, null, { timeout: 60000 });
  await p2.waitForTimeout(3000);
  const shared = await p2.evaluate(() => ({ trip: window.atlas.guide.info.trip, places: Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('atlas-globe:trip-places') || '{}').places ?? {}).map(([k, v]) => [k, v.map((p) => p.id)])) }));
  await other.close();
  check(/&tp=z/.test(link) && shared.trip.join() === 'madrid,barcelona' && shared.places.madrid?.includes('museum:Q160112') && shared.places.barcelona?.length === 1, `the share link carries the places (${link.length} characters): opened elsewhere, ${JSON.stringify(shared.places)}`);
  // The printed trip lists them.
  const printed = await page.evaluate(async () => (await window.atlas.guide.printView()).textContent);
  check(/My places/.test(printed) && /Museo del Prado \(Las Meninas/.test(printed) && /3 days/.test(printed), `the printed trip lists each city's places (${/My places[^·]*/.exec(printed)?.[0].slice(0, 70)})`);
  // Van Gogh's trail: Plan a trip brings his museums, with his works in each.
  // (From an empty trip: Clear takes the cities and their places.)
  await page.evaluate(() => window.atlas.guide.open());
  await page.waitForSelector('[data-guide="clear"]', { timeout: 10000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('[data-guide="clear"]')?.click());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.atlas.art.openArtist('Q5582'));
  await page.waitForSelector('[data-art="plan"]', { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('[data-art="plan"]')?.click());
  await page.waitForTimeout(2500);
  pl = await places();
  const vg = Object.values(pl).flat();
  const best = vg.sort((a, b) => (b.why?.length ?? 0) - (a.why?.length ?? 0))[0];
  check(vg.length >= 10 && vg.every((p) => p.kind === 'museum') && (best?.why?.length ?? 0) >= 5 && Object.keys(pl).includes('amsterdam'), `Van Gogh's trail: ${vg.length} museums in ${Object.keys(pl).length} cities, ${best?.n?.[0]} with ${best?.why?.length} of his works (${(best?.why ?? []).slice(0, 2).map((w) => w.t[0]).join(', ')}…)`);
  // A backup, brought to another device.
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}'); p.badges = { ...(p.badges ?? {}), 'test-badge': '2026-11-16' }; localStorage.setItem('atlas-globe:progress', JSON.stringify(p)); });
  await page.evaluate(() => window.atlas.shell.openSettings());
  await page.waitForSelector('[data-backup="save"]', { timeout: 10000 }).catch(() => {});
  const dl2 = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('[data-backup="save"]')?.click());
  const d2 = await dl2;
  const file = d2 ? await d2.path() : null;
  const backup = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  const restore = async (path) => {
    const c = await browser.newContext({ ...devices['Pixel 7'] });
    await c.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
    const q = await c.newPage();
    await q.goto(url + '#p=globe&l=political&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await q.waitForFunction(() => window.atlas, null, { timeout: 60000 });
    await q.waitForTimeout(800);
    await q.evaluate(() => window.atlas.shell.openSettings());
    await q.waitForSelector('[data-backup="file"]', { state: 'attached', timeout: 10000 }).catch(() => {});
    await q.setInputFiles('[data-backup="file"]', path);
    await q.waitForSelector('[data-backup="replace"]', { timeout: 10000 }).catch(() => {});
    const shown = await q.evaluate(() => ({ text: document.querySelector('.backup-status')?.textContent ?? '', unsealed: !!document.querySelector('[data-backup="unsealed"]') }));
    await Promise.all([q.waitForEvent('load', { timeout: 15000 }).catch(() => {}), q.evaluate(() => document.querySelector('[data-backup="replace"]')?.click())]);
    await q.waitForFunction(() => window.atlas, null, { timeout: 60000 });
    await q.waitForTimeout(1500);
    const got = await q.evaluate(() => ({ trip: window.atlas.guide.info.trip.length, places: Object.values(JSON.parse(localStorage.getItem('atlas-globe:trip-places') || '{}').places ?? {}).flat().length, badge: !!JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').badges?.['test-badge'] }));
    await c.close();
    return { shown, got };
  };
  const r1 = file ? await restore(file) : null;
  check(!!backup?.seal && backup.data?.['atlas-globe:trip-places'] && r1 && !r1.shown.unsealed && /badge/.test(r1.shown.text) && r1.got.trip >= 5 && r1.got.places >= 10 && r1.got.badge,
    `a backup (${Object.keys(backup?.data ?? {}).length} items, sealed) brought to another device: "${(r1?.shown.text ?? '').slice(0, 80)}"; its trip (${r1?.got.trip} cities, ${r1?.got.places} places) and badges are there`);
  // Edited by hand to add a badge: the trip comes over, the badges don't.
  let r2 = null;
  if (backup) {
    const t = JSON.parse(JSON.stringify(backup));
    const p = JSON.parse(t.data['atlas-globe:progress']); p.badges['made-up'] = '2026-11-16'; t.data['atlas-globe:progress'] = JSON.stringify(p);
    const tampered = file + '-edited.json';
    fs.writeFileSync(tampered, JSON.stringify(t));
    r2 = await restore(tampered);
  }
  check(r2 && r2.shown.unsealed && r2.got.trip >= 5 && !r2.got.badge, `a backup edited by hand: it says so; the trip comes over (${r2?.got.trip} cities), the badges don't (${r2?.got.badge ? 'there' : 'not there'})`);
  // Mundora everywhere (v0.43.5): the file is Mundora's; one made before, by the app as Atlas Globe, still opens whole.
  let r3 = null;
  if (backup) {
    const old = file + '-atlas.json';
    fs.writeFileSync(old, JSON.stringify({ ...backup, app: 'Atlas Globe' }));
    r3 = await restore(old);
  }
  check(backup?.app === 'Mundora' && /^mundora-backup-\d{4}-\d{2}-\d{2}\.json$/.test(d2?.suggestedFilename() ?? '') && r3 && !r3.shown.unsealed && r3.got.trip >= 5 && r3.got.badge,
    `the backup is Mundora's (${d2?.suggestedFilename()}); one made before the new name (Atlas Globe) still opens, sealed, with its trip and badges`);
  check(!errors.length, `no page errors in the trip planner and the backup${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 32. Ambient Green planet and steady names (v0.31.3), on a phone. While the globe turns, no name is cut off for a
// frame and back (a simulated 60 fps clock: names lost to a neighbour fade out instead), and the map stops drawing
// once the names have faded in. Ambient mode shows only the view's own names by default (a little smaller), all or
// none as chosen in Settings or the screensaver's panel, and puts the map's names back afterwards, saved or not. The
// Green planet's deserts and strange plants play over ecoregions with captions that say what is where. The legend's
// selects are the same width. The Outline game frames a country's main body (the Netherlands without the Caribbean).
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=10,46,3&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  // Turning the globe, 150 frames at 60 fps (the clock is simulated: this browser draws slower than a phone).
  const turn = await page.evaluate(async () => {
    const app = window.atlas.app, v = app.renderer.view, L = app.renderer.labels;
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
    const realNow = performance.now.bind(performance);
    let virt = realNow();
    performance.now = () => virt;
    const full = [], seen = [], cands = [];
    try {
      v.lon = 0; v.lat = 46; v.zoom = 3; app.renderer.requestRender();
      for (let i = 0; i < 10; i++) { virt += 16.7; await raf(); }
      for (let i = 0; i < 150; i++) {
        v.lon += 0.35; virt += 16.7; app.renderer.requestRender();
        await raf();
        full.push(new Set(L.drawn.map((d) => d.text)));
        seen.push(new Set([...L.drawn.map((d) => d.text), ...L.ghosts]));
        cands.push(new Set(L.items.map((l) => (l.caps ? l.text.toUpperCase() : l.text))));
      }
    } finally { performance.now = realNow; }
    // A cut: a name drawn in full, then gone without fading while still on the map, and back within 10 frames.
    let cuts = 0, fades = 0;
    for (let i = 1; i < seen.length - 1; i++) for (const n of full[i - 1]) {
      if (!full[i].has(n) && seen[i].has(n)) fades++;
      if (seen[i].has(n) || !cands[i].has(n)) continue;
      for (let j = i + 1; j < Math.min(seen.length, i + 11); j++) if (seen[j].has(n)) { cuts++; break; }
    }
    return { cuts, fades, avg: Math.round(full.reduce((a, f) => a + f.size, 0) / full.length) };
  });
  await page.waitForTimeout(1500);
  const still = await page.evaluate(() => window.atlas.app.renderer.labels.fading);
  check(turn.cuts === 0 && turn.avg >= 40 && !still,
    `turning the globe: no name cut off and back (${turn.cuts} cuts in 150 frames, ${turn.avg} names a frame, ${turn.fades} faded out instead); still, the names stop fading`);

  // Ambient mode, the view's own names (the default): the map's countries, cities and seas go, the filter's stay, a
  // little smaller; after it, the names are back, and what was saved meanwhile kept them.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'plants']));
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: -105, lat: 28, zoom: 3.4 }, 10));
  await page.waitForTimeout(2500);
  const before = await page.evaluate(() => { const r = window.atlas.app.renderer; return { scale: r.settings.labelScale, labels: { ...r.settings.labels }, names: r.labels.drawn.map((d) => d.text) }; });
  const amb = async (names) => {
    await page.evaluate((names) => { window.atlas.app.ambient.names = names; return window.atlas.shell.ambient.start(''); }, names);
    await page.waitForTimeout(1800);
    await page.evaluate(() => window.atlas.app.save());
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => { const r = window.atlas.app.renderer; const saved = JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}'); return { scale: r.settings.labelScale, countries: r.settings.labels.countries, cities: r.settings.labels.cities, layer: r.layerLabels, names: r.labels.drawn.map((d) => d.text), saved: saved.labels?.countries, savedScale: saved.labelScale }; });
    await page.evaluate(() => window.atlas.shell.ambient.stop());
    await page.waitForTimeout(800);
    return r;
  };
  const plantName = (names) => names.some((n) => /Saguaro|cholla|Agave|Peyote|Prickly pear|cardón|Organ pipe|barrel/i.test(n));
  const countryName = (names) => names.some((n) => /^(MEXICO|UNITED STATES)$/.test(n));
  const v1 = await amb('view');
  const after = await page.evaluate(() => { const r = window.atlas.app.renderer; return { scale: r.settings.labelScale, countries: r.settings.labels.countries, layer: r.layerLabels }; });
  check(countryName(before.names) && !v1.countries && !v1.cities && v1.layer && Math.abs(v1.scale - before.scale * 0.85) < 0.01 && !countryName(v1.names) && !v1.names.some((n) => /^[A-Z ]{4,}$/.test(n))
    && v1.saved !== false && Math.abs((v1.savedScale ?? 1) - before.scale) < 0.01 && after.countries === before.labels.countries && after.scale === before.scale && after.layer,
    `ambient mode with the view's names: no country, state or sea names (${v1.names.length} names: ${v1.names.slice(0, 4).join(', ')}), at ${v1.scale.toFixed(2)}×; afterwards the names are back (saved meanwhile: countries ${v1.saved}, ${v1.savedScale}×)`);
  const v2 = await amb('none');
  const v3 = await amb('all');
  // (Names keep off the clock too, so which countries are named depends on where the clock is: any will do.)
  check(v2.names.length === 0 && !v2.layer && v3.names.some((n) => /^[A-Z][A-Z .'-]{3,}$/.test(n)),
    `ambient names: None shows none (${v2.names.length}); All shows the map's (${v3.names.length}: ${v3.names.slice(0, 4).join(', ')})`);

  // The setting is in Settings (and in the screensaver's panel), in Spanish too, and is kept.
  await page.evaluate(() => window.atlas.shell.openSettings(true));
  await page.waitForTimeout(500);
  const segs = await page.$$eval('.ambient-names .seg-btn', (b) => b.map((x) => x.textContent));
  await page.evaluate(() => [...document.querySelectorAll('.ambient-names .seg-btn')].find((b) => /None/.test(b.textContent))?.click());
  await page.waitForTimeout(700);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}').ambient?.names);
  await page.evaluate(() => window.atlas.app.setLang('es'));
  await page.evaluate(() => window.atlas.shell.openScreensaver());
  await page.waitForTimeout(500);
  const esSeg = await page.evaluate(() => document.querySelector('.ambient-names')?.textContent ?? '');
  await page.evaluate(() => { window.atlas.app.setLang('en'); window.atlas.app.ambient.names = 'view'; window.atlas.shell.sheet?.close?.(); });
  check(segs.join('|') === 'Only the view’s|All|None' && kept === 'none' && /Nombres en el mapa/.test(esSeg) && /Solo los de la vista/.test(esSeg),
    `"Names on the map" in Settings (${segs.join(', ')}); None is kept; in Spanish in the screensaver's panel ("${esSeg.slice(0, 50)}")`);

  // The Green planet: the deserts of North America and Borneo's strange plants over the ecoregions, with captions.
  await page.evaluate(() => { const a = window.atlas.app.ambient; a.secs = 60; a.narrate = false; a.names = 'view'; });
  await page.evaluate(() => window.atlas.shell.ambient.start('green'));
  await page.waitForTimeout(800);
  const view = async (k) => {
    await page.evaluate((k) => { const a = window.atlas.shell.ambient; a.idx = k - 1; void a.next(); }, k);
    await page.waitForFunction((k) => window.atlas.shell.ambient.info.index === k, k, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(4000);
    return page.evaluate(() => {
      const app = window.atlas.app;
      return { ...window.atlas.shell.ambient.info, layers: app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id), opts: Object.fromEntries(app.layers.map((l) => [l.def.id, l.options])), cap: document.querySelector('.amb-caption')?.innerText ?? '', names: app.renderer.labels.drawn.map((d) => d.text), cam: app.renderer.view.camera() };
    });
  };
  const desert = await view(2);
  await page.evaluate(() => window.atlas.app.save());
  await page.waitForTimeout(700);
  const savedDuring = await page.evaluate(() => (JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}').active ?? []).map((a) => a.id).join());
  const borneo = await view(3);
  await page.evaluate(() => window.atlas.shell.ambient.stop());
  await page.waitForTimeout(2500);
  const back = await page.evaluate(() => ({ layers: window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(), plants: { ...window.atlas.app.instance('plants')?.options }, saved: (JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}').active ?? []).map((a) => a.id).join() }));
  const deserts = ['Sonoran desert', 'Chihuahuan desert', 'Mojave desert', 'Baja California desert'];
  check(desert.layers.join() === 'ecoregions,plants' && desert.opts.ecoregions?.only === '13' && desert.opts.plants?.pick && /deserts of North America/.test(desert.cap) && /Sonoran/.test(desert.cap) && /saguaro/.test(desert.cap)
    && Math.abs(desert.cam.lon + 110) < 3 && plantName(desert.names) && desert.names.filter((n) => deserts.includes(n)).length >= 3
    && desert.names.every((n) => deserts.includes(n) || /Saguaro|Organ pipe|cardón|cholla|barrel|Engelmann|Claret|Parry|Peyote/i.test(n)),
    `Green planet, the deserts lit up (the other biomes dimmed); "${desert.cap.replace(/\s+/g, ' ').slice(0, 90)}…"; named on the map, only the deserts and their cacti: ${desert.names.join(', ')}`);
  check(borneo.layers.join() === 'ecoregions,plants' && borneo.opts.ecoregions?.only === '1' && /Borneo and Sumatra/.test(borneo.cap) && /corpse lily/.test(borneo.cap) && Math.abs(borneo.cam.lon - 108) < 3
    && borneo.names.some((n) => /^Borneo/.test(n)) && !borneo.names.some((n) => /Luzon|Java|Annamites/.test(n)) && borneo.names.some((n) => /Corpse lily|Titan arum|pitcher|rafflesia|bat flower/i.test(n)),
    `Green planet, strange plants over Borneo and Sumatra's rainforests: ${borneo.names.join(', ')}`);
  check(savedDuring === 'political,plants' && back.layers === 'political,plants' && !back.plants.pick && back.plants.show === 'all' && back.saved === 'political,plants',
    `while a playlist plays, the map from before it is what is saved (${savedDuring}); afterwards it is back as it was (${back.layers}, plants: ${back.plants.show}${back.plants.pick ? ', still picked' : ''})`);

  // The legend's selects, Show and Status of Animals of the world: the same width, inside the row.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'wild']));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.atlas.app.setOption('wild', 'status', 'endangered'));
  await page.evaluate(() => window.atlas.shell.openFilters(true));
  await page.waitForTimeout(800);
  const sel = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.arow')].find((r) => r.querySelectorAll('.arow-opt .select').length >= 2);
    if (!row) return null;
    const rb = row.getBoundingClientRect();
    const ss = [...row.querySelectorAll('.arow-opt .select')].map((x) => x.getBoundingClientRect());
    return { n: ss.length, widths: ss.map((b) => Math.round(b.width)), rights: ss.map((b) => Math.round(b.right)), lefts: ss.map((b) => Math.round(b.left)), row: [Math.round(rb.left), Math.round(rb.right)], text: [...row.querySelectorAll('.arow-opt .select')].map((x) => x.selectedOptions[0]?.textContent) };
  });
  check(sel && Math.max(...sel.widths) - Math.min(...sel.widths) <= 1 && Math.max(...sel.lefts) - Math.min(...sel.lefts) <= 1 && Math.max(...sel.rights) <= sel.row[1],
    `Animals of the world's selects line up: ${sel?.n} selects ${sel?.widths.join(' / ')} px wide (${(sel?.text ?? []).join(', ')}), inside the row`);

  // The Outline game frames a country's main body.
  const ink = await page.evaluate(() => Object.fromEntries(['NLD', 'FRA', 'PRT', 'NZL'].map((id) => {
    const c = window.atlas.play.outline.shape(id, [], 0, 300);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return [id, Math.round((n / (c.width * c.height)) * 100)];
  })));
  check(Object.values(ink).every((x) => x >= 8),
    `Outline frames the main body: ${Object.entries(ink).map(([k, v]) => `${k} ${v} %`).join(', ')} of the box (the Netherlands' Caribbean, France's overseas departments and the Azores left out of the frame)`);
  check(!errors.length, `no page errors in v0.31.3's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 33. Journey to the centre of the Earth (v0.32.0), on a phone, with Macrostrat answered from a fixture. The Earth
// cut open (its layers to scale, names on the cut, none of the map's over the opening, peeled to the inner core);
// dig down from Madrid (its crust from CRUST1.0, the rocks under it, real things at their depths, the readout, the
// other side); seismic waves; earthquakes by depth and a slice across Tonga; the Smithsonian's volcanoes (search
// too); plates that say how fast a place moves; hotspots; where a compass points; underground wonders; the quizzes
// How deep? and Down to the core; Verne's tour, which cuts the Earth open on its way down; ambient views with their
// context (the cut, the Serengeti's own animals, Latin America's Indigenous languages); names that settle on slow
// frames.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
  await ctx.route(/macrostrat\.org\/api/, (route) => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ success: { data: [{ name: 'Granite, Variscan', lith: 'granite', best_int_name: 'Carboniferous', t_age: 299, b_age: 359, scale: 'medium' }] } }) }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=10,30,1&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);

  // The Earth cut open, from More → Inside the Earth.
  await page.evaluate(() => window.atlas.shell['menuItems'].find((m) => m.id === 'inside').onClick());
  await page.waitForTimeout(2500);
  const cut = await page.evaluate(() => {
    const L = window.atlas.app.renderer.labels, v = window.atlas.app.renderer.view, lon1 = window.atlas.inside.info.lon1;
    // No name of the map over the opening: none drawn whose place is between the cut's meridians, north of the equator.
    const over = L.drawn.filter((d) => { const g = v.invert(d.x, d.y + 4); if (!g) return false; const k = ((((g[0] - lon1) % 360) + 360) % 360); return g[1] > 2 && k > 2 && k < 88; }).map((d) => d.text);
    return { info: window.atlas.inside.info, names: L.drawn.map((d) => d.text), over, rows: [...document.querySelectorAll('.inside-layer')].map((b) => b.dataset.layer) };
  });
  check(cut.info.active && cut.info.open && cut.rows.length === 6 && cut.names.includes('Inner core (solid)') && cut.names.includes('Outer core (liquid)') && cut.over.filter((n) => !/core|mantle|crust|zone/i.test(n)).length === 0,
    `More → Inside the Earth cuts the globe open: six layers in the panel, ${cut.names.filter((n) => /core|mantle/.test(n)).join(', ')} on the cut, no map names over the opening (${cut.over.join(', ') || 'none'})`);
  await page.evaluate(() => document.querySelector('[data-layer="outer-core"]')?.click());
  await page.waitForTimeout(500);
  const facts = await page.evaluate(() => ({ focus: window.atlas.inside.info.focus, text: document.querySelector('.inside-facts')?.textContent ?? '' }));
  await page.evaluate(() => window.atlas.inside.setPeel(5));
  await page.waitForFunction(() => window.atlas.inside.info.peel >= 4.95, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(800);
  const peeled = await page.evaluate(() => ({ peel: window.atlas.inside.info.peel, names: window.atlas.app.renderer.labels.drawn.map((d) => d.text) }));
  check(facts.focus === 'outer-core' && /How we know/.test(facts.text) && /°C/.test(facts.text) && peeled.peel >= 4.95 && peeled.names.every((n) => /core/i.test(n)),
    `a layer's facts (${facts.focus}: "${facts.text.slice(0, 70)}…"); peeled to the inner core (${peeled.peel.toFixed(2)} of 5), only its names left (${peeled.names.join(', ')})`);
  await page.evaluate(() => { window.atlas.inside.setPeel(0); window.atlas.inside.setFocus(null); });

  // Dig down from Madrid.
  await page.evaluate(() => window.atlas.inside.digAt(-3.7, 40.4));
  await page.waitForTimeout(2500);
  const dig = await page.evaluate(() => ({ tab: window.atlas.inside.info.tab, head: document.querySelector('.inside .small b')?.textContent ?? '', body: document.querySelector('.inside')?.textContent ?? '', marks: document.querySelectorAll('.dig-mark').length, rocks: document.querySelector('.inside-rocks')?.textContent ?? '' }));
  // A touch deep in the column (it scrolls into view first): the readout says what it is like down there.
  await page.evaluate(() => document.querySelector('.dig-svg').scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const r = document.querySelector('.dig-svg').getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.9]; });
  await page.touchscreen.tap(box[0], box[1]);
  await page.waitForTimeout(300);
  const read = await page.evaluate(() => document.querySelector('.dig-read')?.textContent ?? '');
  check(dig.tab === 'dig' && /Spain/.test(dig.head) && /crust here is about 3\d km thick/.test(dig.body) && dig.marks >= 20 && /Granite, Variscan/.test(dig.rocks) && /New Zealand/.test(dig.body) && /core/i.test(read) && /°C/.test(read) && /GPa/.test(read),
    `dig down from Madrid: ${dig.head}; crust ${/about (\d+) km thick/.exec(dig.body)?.[1]} km; ${dig.marks} things at their depths; "${dig.rocks.slice(0, 60)}…"; deep down: "${read.slice(0, 60)}"; the other side: New Zealand`);

  // The panel on a phone (v0.33.0, from a phone test): the readout is readable in the light theme, a swipe on the
  // column scrolls the panel (it used to read the depth instead), and dragging the grip makes the panel taller (the
  // globe centres above it, and the panel remembers it); dragged to the bottom, it closes.
  await page.evaluate(() => { window.atlas.app.setTheme('light'); document.querySelector('.sheet-body').scrollTop = 0; });
  await page.waitForTimeout(400);
  const startH = await page.evaluate(() => Math.round(document.querySelector('.sheet').getBoundingClientRect().height / innerHeight * 100));
  const contrast = await page.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const cs = getComputedStyle(document.querySelector('.dig-read')), a = lum(rgb(cs.backgroundColor)), b = lum(rgb(cs.color));
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10;
  });
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (x, y0, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / 10 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
  };
  const colAt = await page.evaluate(() => { const r = document.querySelector('.dig-svg').getBoundingClientRect(), b = document.querySelector('.sheet-body').getBoundingClientRect(); return [Math.round(r.left + r.width * 0.3), Math.round(Math.min(b.bottom - 30, r.top + 120))]; });
  await swipe(colAt[0], colAt[1], colAt[1] - 220);
  const scrolled = await page.evaluate(() => document.querySelector('.sheet-body').scrollTop);
  const grip = await page.locator('.sheet-grip').boundingBox();
  const gx = grip.x + grip.width / 2, gy = grip.y + grip.height / 2;
  await page.mouse.move(gx, gy); await page.mouse.down(); await page.mouse.move(gx, gy - 100, { steps: 5 }); await page.mouse.move(gx, gy - 200, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(600);
  const taller = await page.evaluate(() => ({ h: Math.round(document.querySelector('.sheet').getBoundingClientRect().height / innerHeight * 100), inset: window.atlas.app.renderer.view.insetBottom, sheet: Math.round(document.querySelector('.sheet').getBoundingClientRect().height), kept: JSON.parse(localStorage.getItem('atlas-globe:sheet-heights') || '{}').inside }));
  await page.evaluate(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(500);
  await page.evaluate(() => window.atlas.inside.open('dig'));
  await page.waitForTimeout(800);
  const again = await page.evaluate(() => Math.round(document.querySelector('.sheet').getBoundingClientRect().height / innerHeight * 100));
  const g2 = await page.locator('.sheet-grip').boundingBox();
  await page.mouse.move(g2.x + g2.width / 2, g2.y + 5); await page.mouse.down(); await page.mouse.move(g2.x + g2.width / 2, 700, { steps: 8 }); await page.mouse.move(g2.x + g2.width / 2, 820, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(700);
  const closed = await page.evaluate(() => !window.atlas.inside.info.open);
  await page.evaluate(() => { window.atlas.app.setTheme('dark'); try { localStorage.removeItem('atlas-globe:sheet-heights'); } catch {} });
  check(contrast >= 4.5 && startH >= 50 && startH <= 60 && scrolled > 100 && taller.h >= startH + 15 && Math.abs(taller.inset - taller.sheet) <= 2 && taller.kept > 0.6 && Math.abs(again - taller.h) <= 1 && closed,
    `the panel on a phone: readout contrast ${contrast}:1 in the light theme; opens at ${startH}% of the screen; a swipe on the column scrolls it ${scrolled} px; the grip drags it to ${taller.h}% (globe centred above it, kept: ${taller.kept}), ${again}% when opened again; dragged down, it ${closed ? 'closes' : 'stays open'}`);

  // Seismic waves.
  await page.evaluate(() => window.atlas.inside.open('waves'));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-waves="play"]')?.click());
  await page.waitForTimeout(5000);
  const waves = await page.evaluate(() => document.querySelector('.waves-clock')?.textContent ?? '');
  check(/minutes after the quake/.test(waves) && /P waves have reached [1-9]/.test(waves), `seismic waves play: "${waves.slice(0, 90)}"`);
  await page.evaluate(() => window.atlas.inside.stop());
  await page.waitForTimeout(500);

  // Earthquakes by depth: the legend, a deep one's card, and a slice across Tonga.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'quake-depths']));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: -178, lat: -20, zoom: 3 }, 10));
  await page.waitForTimeout(1500);
  const leg = await page.evaluate(() => { const app = window.atlas.app; return app.registry.get('quake-depths').legend(app.instance('quake-depths'), 'en')?.items?.map((i) => i.label).join(' | ') ?? ''; });
  const deepN = Number((/Deep \(300–700 km\) · ([\d,]+)/.exec(leg)?.[1] ?? '0').replace(/,/g, ''));
  // Draw a slice (the legend's action: on a phone the legend starts folded), then two taps on the map across the
  // Tonga trench.
  await page.evaluate(() => { const app = window.atlas.app; app.registry.get('quake-depths').legend(app.instance('quake-depths'), 'en').actions.find((a) => /Draw a slice/.test(a.label)).onClick(); });
  await page.waitForTimeout(400);
  for (const g of [[-179.5, -17.5], [-172, -21]]) {
    const pt = await page.evaluate((g) => window.atlas.app.renderer.view.project(g[0], g[1]), g);
    if (pt) await page.touchscreen.tap(pt[0], pt[1]);
    await page.waitForTimeout(600);
  }
  await page.waitForTimeout(800);
  const sl = await page.evaluate(() => ({ dots: document.querySelectorAll('.slice-svg circle').length, text: document.querySelector('.slice')?.textContent ?? '' }));
  check(deepN >= 1000 && sl.dots >= 100 && /deeper than 300 km/.test(sl.text),
    `earthquakes by depth: ${deepN} deeper than 300 km since 1970; a slice across Tonga shows ${sl.dots} quakes from the side ("${sl.text.slice(0, 80)}…")`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Volcanoes, plates that move, hotspots, the compass, underground wonders.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'plates', 'volcanoes', 'hotspots-mantle', 'underground']));
  await page.waitForTimeout(3000);
  const geo = await page.evaluate(async () => {
    const app = window.atlas.app;
    const volc = app.registry.get('volcanoes'), plates = app.registry.get('plates');
    const pv = volc.pick(14.999, 37.751, app.instance('volcanoes'), 'en') ?? [];
    const pp = plates.pick(-3.7, 40.4, app.instance('plates'), 'en') ?? [];
    await volc.searchLoad?.();
    const sv = volc.search((t) => (/krakat/i.test(t ?? '') ? 90 : 0), app.instance('volcanoes'), 'en').map((x) => x.label);
    const ug = app.registry.get('underground');
    await ug.searchLoad?.();
    const su = ug.search((t) => (/mammoth/i.test(t ?? '') ? 90 : 0), app.instance('underground'), 'en').map((x) => x.label);
    const legV = volc.legend(app.instance('volcanoes'), 'en')?.items?.map((i) => i.label) ?? [];
    return { pv: pv.map((r) => `${r.label}: ${r.value}`), pp: pp.map((r) => `${r.label}: ${r.value}`), sv, su, legV };
  });
  const total = geo.legV.reduce((a, l) => a + Number((/· ([\d,]+)$/.exec(l)?.[1] ?? '0').replace(/,/g, '')), 0);
  check(geo.pv.some((r) => /Etna/.test(r)) && geo.pv.some((r) => /Type/.test(r)) && total === 1214 && geo.sv.some((x) => /Krakat/.test(x)) && geo.pp.some((r) => /moves: 2\.\d cm a year to the north-east/.test(r)) && geo.su.some((x) => /Mammoth/.test(x)),
    `volcanoes: Etna's card (${geo.pv.slice(0, 3).join('; ')}), ${total} by their last eruption, "Krakat…" found (${geo.sv[0]}); Madrid's plate: ${geo.pp.find((r) => /moves/.test(r))}; "Mammoth" found (${geo.su[0]})`);
  await page.evaluate(() => window.atlas.app.renderer.view.flyTo({ lon: -160, lat: 19, zoom: 3.6 }, 10));
  await page.waitForTimeout(2500);
  const hot = await page.evaluate(() => window.atlas.app.renderer.labels.drawn.map((d) => d.text).filter((t) => /hotspot|Ma$/.test(t)));
  await page.evaluate(() => window.atlas.app.setStack(['political', 'magnetic']));
  await page.waitForTimeout(2500);
  const mag = await page.evaluate(() => {
    const L = window.atlas.app.registry.get('magnetic');
    let card = null;
    L.tap(-3.7, 40.4, window.atlas.app.instance('magnetic'), { card: (i, t, s, rows) => { card = rows.map((r) => r.value).join(' '); }, project: () => null, x: 0, y: 0 });
    return card ?? '';
  });
  check(hot.includes('Hawaiian hotspot') && hot.some((t) => /· \d+(\.\d)? Ma$/.test(t)) && /^\d+(\.\d)?° (east|west) of true north$/.test(mag) && Number(/^[\d.]+/.exec(mag)?.[0]) < 5,
    `hotspots: ${hot.slice(0, 3).join(', ')}; a compass in Madrid points ${mag}`);

  // How deep? and Down to the core.
  await page.evaluate(() => window.atlas.learn['startQuiz']('deep', 'world'));
  await page.waitForTimeout(1500);
  const dq = await page.evaluate(() => ({ n: window.atlas.learn.quiz?.qs.length, q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  await page.evaluate(() => document.querySelector('.learn-card .quiz-opt')?.click());
  await page.waitForTimeout(600);
  const dfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  await page.evaluate(() => window.atlas.learn['startQuiz']('layers', 'world'));
  await page.waitForTimeout(1500);
  const lq = await page.evaluate(() => { const q = window.atlas.learn.quiz, cur = q.qs[0]; return { n: q.qs.length, ids: cur.down.slice().sort((a, b) => a.m - b.m).map((x) => x.id) }; });
  for (const id of lq.ids.slice(0, 3)) { await page.evaluate((id) => document.querySelector(`[data-down="${id}"]`)?.click(), id); await page.waitForTimeout(200); }
  await page.evaluate(() => document.querySelector('.learn-card [data-check]')?.click());
  await page.waitForTimeout(500);
  const lfb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
  await page.evaluate(() => window.atlas.learn['stopQuiz']());
  check(dq.n === 10 && /deeper/.test(dq.q) && dq.opts.length === 2 && /\d m|km/.test(dfb) && lq.n === 8 && /Correct! All four in order/.test(lfb),
    `How deep?: ${dq.n} pairs ("${dq.q}": "${dq.opts.join('" or "')}" → "${dfb.slice(0, 70)}"); Down to the core: ${lq.n} rounds, the first put in order ("${lfb}")`);

  // Verne's tour cuts the Earth open on the way down and closes it at Kola.
  await page.evaluate(() => window.atlas.learn['openTours']());
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-tour="Journey to the centre of the Earth"]')?.click());
  await page.waitForTimeout(2500);
  const stepTo = async (k) => { await page.evaluate((k) => { const tr = window.atlas.learn['tour']; tr.i = k - 1; document.querySelector('.learn-card [aria-label="Next"]')?.click(); }, k); await page.waitForTimeout(2500); };
  const v0 = await page.evaluate(() => ({ n: window.atlas.learn['tour']?.steps.length, active: window.atlas.inside.info.active }));
  await stepTo(4);
  const v4 = await page.evaluate(() => ({ active: window.atlas.inside.info.active, focus: window.atlas.inside.info.focus }));
  await stepTo(6);
  const v6 = await page.evaluate(() => ({ active: window.atlas.inside.info.active, ug: window.atlas.app.isActive('underground') }));
  await stepTo(8);
  const v8 = await page.evaluate(() => ({ active: window.atlas.inside.info.active, peel: window.atlas.inside.info.peel }));
  await page.evaluate(() => window.atlas.learn['stopTour']());
  await page.waitForTimeout(400);
  const vEnd = await page.evaluate(() => window.atlas.inside.info.active);
  check(v0.n === 9 && !v0.active && v4.active && v4.focus === 'upper-mantle' && !v6.active && v6.ug && v8.active && !vEnd,
    `Journey to the centre of the Earth: ${v0.n} stops; under the Atlantic the Earth is cut open (${v4.focus}), at Kola it closes (underground wonders on), at the real centre it opens again; the tour's end closes it`);

  // Ambient views with their context.
  await page.evaluate(() => { const a = window.atlas.app.ambient; a.secs = 300; a.narrate = false; a.names = 'view'; });
  const ambient = async (pl, k) => {
    await page.evaluate((pl) => window.atlas.shell.ambient.start(pl), pl);
    await page.waitForTimeout(600);
    await page.evaluate((k) => { const a = window.atlas.shell.ambient; a.idx = k - 1; void a.next(); }, k);
    await page.waitForFunction((k) => window.atlas.shell.ambient.info.index === k, k, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(4500);
    const r = await page.evaluate(() => ({ names: window.atlas.app.renderer.labels.drawn.map((d) => d.text), cut: window.atlas.inside.info.active, cap: document.querySelector('.amb-caption')?.innerText ?? '', on: window.atlas.app.ambient.on, index: window.atlas.shell.ambient.info.index, layers: window.atlas.app.layers.map((l) => l.def.id).join() }));
    await page.evaluate(() => window.atlas.shell.ambient.stop());
    await page.waitForTimeout(2500);
    return r;
  };
  const aCut = await ambient('restless', 7);
  const afterCut = await page.evaluate(() => window.atlas.inside.info.active);
  const aSer = await ambient('wild', 1);
  const aLang = await ambient('latam', 4);
  check(aCut.cut && /Inside the Earth/.test(aCut.cap) && !afterCut && aSer.names.some((n) => /^Lion$/.test(n)) && aSer.names.every((n) => !/^[A-Z][A-Z ]+$/.test(n) && !/Polar bear|Kangaroo/.test(n)) && aLang.names.includes('Quechua') && aLang.names.every((n) => /Quechua|Guaraní|Nahuatl|Aymara|Maya|Mapudungun|Zapotec|Tzotzil|Tzeltal|Wayuu|Otomi/.test(n)),
    `ambient: Restless Earth cuts the Earth open (${aCut.cut}, "${aCut.cap.replace(/\s+/g, ' ').slice(0, 40)}…"; after it ${afterCut ? 'still open' : 'closed'}); the Serengeti (view ${aSer.index}, ${aSer.on ? 'playing' : 'stopped'}, ${aSer.layers}) shows its own animals: ${aSer.names.join(', ')}; Latin America lights up ${[...new Set(aLang.names)].join(', ')}`);

  // Names settle even on slow frames: once still, nothing is fading, and the records stay few.
  await page.evaluate(() => window.atlas.app.setStack(['political']));
  await page.waitForTimeout(2500);
  const settle = await page.evaluate(() => { const L = window.atlas.app.renderer.labels; return { fading: L.fading, records: [...L.seen.values()].flat().length, drawn: L.drawn.length }; });
  check(!settle.fading && settle.records < 400 && settle.drawn > 10, `names settle: nothing fading once still, ${settle.records} records for ${settle.drawn} names`);
  check(!errors.length, `no page errors in v0.32.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 34. Into the deep (v0.33.0), on a phone, with OBIS answered from a fixture. The sea floor by depth zone, a tap on
// the sea for its depth; drain the oceans (the Ice Age land bridges at −120 m) and the sea rising (cities under
// water); GEBCO's undersea names and the famous ones; hydrothermal vents; shipwrecks (search, the deepest); the living
// ocean by month; mangroves and kelp; the garbage patches; Dive from here at the Challenger Deep (the animals at their
// depths, the readout, what lives near there, the Diver badge); the two sea quizzes and How deep? with sea animals
// and wrecks; the Into the deep playlist.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(() => { try { localStorage.setItem('atlas-globe:hinted', '1'); } catch {} });
  await ctx.route(/wikidata\.org|wikimedia\.org|wikipedia\.org|wikivoyage\.org/, (r) => r.abort());
  await ctx.route(/api\.obis\.org/, (route) => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ total: 2, results: [{ scientificName: 'Hirondellea gigas', taxonRank: 'Species', records: 37, class: 'Malacostraca' }, { scientificName: 'Pseudoliparis swirei', taxonRank: 'Species', records: 12, class: 'Teleostei' }] }) }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&c=142,12,1.5&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1000);
  const cam = (lon, lat, zoom) => page.evaluate(([a, b, c]) => window.atlas.app.renderer.view.flyTo({ lon: a, lat: b, zoom: c }, 0), [lon, lat, zoom]);
  const tapAt = async (lon, lat) => { const p = await page.evaluate(([a, b]) => window.atlas.app.renderer.view.project(a, b), [lon, lat]); if (p) await page.touchscreen.tap(p[0], p[1]); await page.waitForTimeout(600); return !!p; };
  const cardText = () => page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const legendOf = (id) => page.evaluate((id) => { const a = window.atlas.app, inst = a.instance(id), l = inst?.def.legend?.(inst, 'en'); return l ? [l.title ?? '', ...(l.items ?? []).map((x) => x.label), l.note ?? ''].join(' | ') : ''; }, id);

  // The sea floor by zone: five zones; a tap on the Philippine Sea gives its depth and zone.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'seafloor']));
  await page.waitForFunction(() => window.atlas.app.instance('seafloor')?.ready, null, { timeout: 30000 }).catch(() => {});
  await cam(132, 18, 2.5);
  await page.waitForTimeout(1500);
  const floorLeg = await legendOf('seafloor');
  await tapAt(132, 18);
  const floorCard = await cardText();
  await page.evaluate(() => window.atlas.shell.card.hide());
  check(/Sunlit zone/.test(floorLeg) && /Hadal zone/.test(floorLeg) && /Seabed 2030/.test(floorLeg) && /m deep/.test(floorCard) && /(Abyss|Midnight)/.test(floorCard) && /Dive here/.test(floorCard),
    `the sea floor by zone (${floorLeg.split(' | ').length - 2} zones); the Philippine Sea: "${floorCard.replace(/\s+/g, ' ').slice(0, 80)}"`);

  // Drain the oceans: at −120 m Sundaland and Sahul are named; at +70 m low cities are under the sea.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'sealevel']));
  await page.waitForFunction(() => window.atlas.app.instance('sealevel')?.ready, null, { timeout: 30000 }).catch(() => {});
  await cam(120, 0, 1.6);
  await page.waitForTimeout(2500);
  const drain = await page.evaluate(() => ({ names: window.atlas.app.renderer.labels.drawn.map((d) => d.text), level: window.atlas.app.instance('sealevel').state.level }));
  const drainLeg = await legendOf('sealevel');
  await page.evaluate(() => window.atlas.app.setOption('sealevel', 'level', '70'));
  await cam(105, 15, 1.8);
  await page.waitForTimeout(2500);
  const rise = await page.evaluate(() => ({ names: window.atlas.app.renderer.labels.drawn.map((d) => d.text).filter((t) => t.startsWith('🌊')), level: window.atlas.app.instance('sealevel').state.level }));
  const riseLeg = await legendOf('sealevel');
  check(Math.round(drain.level) === -120 && drain.names.includes('Sundaland') && /Ice Age/.test(drainLeg) && Math.round(rise.level) === 70 && rise.names.length >= 3 && /not a flood forecast/.test(riseLeg) && /big cities/.test(riseLeg),
    `drain the oceans to −120 m: ${drain.names.filter((n) => /Sundaland|Sahul|Beringia|Doggerland/.test(n)).join(', ')}; the sea +70 m: ${rise.names.slice(0, 4).join(', ')}… ("${riseLeg.split(' | ')[1]}")`);

  // Undersea names: the famous ones from afar, GEBCO's close up; search; a famous one's card.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'sea-features']));
  await page.waitForFunction(() => window.atlas.app.instance('sea-features')?.ready, null, { timeout: 30000 }).catch(() => {});
  await cam(150, 20, 1.6);
  await page.waitForTimeout(2000);
  const far = await page.evaluate(() => window.atlas.app.renderer.labels.drawn.map((d) => d.text));
  await cam(141, 33, 9);
  await page.waitForTimeout(2000);
  const near = await page.evaluate(() => window.atlas.app.renderer.labels.drawn.map((d) => d.text).filter((t) => /Seamount|Knoll|Canyon|Trough|Basin|Ridge|Bank|Spur|Hill|Hole|Valley|Plateau/.test(t) && !/Trench/.test(t)));
  const featHits = await page.evaluate(async () => { const d = window.atlas.app.registry.get('sea-features'); await d.searchLoad(); return d.search((t) => (/mariana/i.test(t ?? '') ? 90 : 0), window.atlas.app.instance('sea-features'), 'en').map((x) => x.label); });
  const mar = await page.evaluate(async () => (await (await fetch('data/ocean/features.json')).json()).famous.find((f) => /^Mariana Trench$/.test(f.name.en)) ?? null);
  if (mar) { await cam(mar.lon, mar.lat, 2.5); await page.waitForTimeout(1500); await tapAt(mar.lon, mar.lat); }
  const marCard = await cardText();
  check(far.some((n) => /Mariana Trench/.test(n)) && near.length >= 5 && featHits.some((x) => /Mariana Trench/.test(x)) && /Mariana Trench/.test(marCard) && /Undersea feature/.test(marCard),
    `undersea names: from afar ${far.filter((n) => /Trench|Ridge|Rise/.test(n)).slice(0, 4).join(', ')}; close to Japan ${near.length} of GEBCO's (${near.slice(0, 3).join(', ')}); "mariana" finds ${featHits[0]}; its card: "${marCard.replace(/\s+/g, ' ').slice(0, 60)}…"`);
  await page.evaluate(() => window.atlas.shell.card.hide());

  // Vents and wrecks.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'vents', 'wrecks']));
  await page.waitForFunction(() => window.atlas.app.instance('wrecks')?.ready && window.atlas.app.instance('vents')?.ready, null, { timeout: 30000 }).catch(() => {});
  const ventLeg = await legendOf('vents');
  const wreckLeg = await legendOf('wrecks');
  const wreckHits = await page.evaluate(async () => { const d = window.atlas.app.registry.get('wrecks'); return d.search((t) => (/titanic/i.test(t ?? '') ? 90 : 0), window.atlas.app.instance('wrecks'), 'en').map((x) => x.label); });
  await page.evaluate(() => { const a = window.atlas.app; a.registry.get('wrecks').legend(a.instance('wrecks'), 'en').actions[0].onClick(); });
  await page.waitForTimeout(1200);
  const deepest = await cardText();
  await page.evaluate(() => window.atlas.shell.card.hide());
  const ventN = Number(/(\d+) vent fields/.exec(ventLeg)?.[1] ?? 0), famousN = Number(/(\d+) famous wrecks/.exec(wreckLeg)?.[1] ?? 0), moreN = Number((/and ([\d,]+) more/.exec(wreckLeg)?.[1] ?? '0').replace(/,/g, ''));
  check(ventN >= 20 && famousN >= 40 && moreN >= 500 && wreckHits.some((x) => /Titanic/.test(x)) && /Samuel B\. Roberts/.test(deepest) && /6,865 m/.test(deepest),
    `${ventN} vent fields; ${famousN} famous wrecks and ${moreN} more; "titanic" finds ${wreckHits[0]}; the deepest: "${deepest.replace(/\s+/g, ' ').slice(0, 70)}"`);
  // Searching "deepest" (v0.33.2) finds the deepest wrecks first, then the deepest place in the ocean.
  const deepQ = async (q) => { await page.evaluate((q) => window.atlas.shell.search.search(q), q); await page.waitForTimeout(1500); return page.evaluate((q) => window.atlas.shell.search.search(q).slice(0, 4).map((h) => h.label), q); };
  const dq1 = await deepQ('deepest');
  check(dq1[0] === 'USS Samuel B. Roberts' && dq1.includes('Mariana Trench'), `search "deepest": ${dq1.join(', ')}`);

  // The living ocean, mangroves and kelp, the garbage patches.
  await page.evaluate(() => window.atlas.app.setStack(['political', 'living-ocean', 'coastal-forests', 'garbage-patches']));
  await page.evaluate(() => window.atlas.app.setOptions('living-ocean', { show: 'plankton', month: '5' }));
  await page.waitForFunction(() => ['living-ocean', 'coastal-forests', 'garbage-patches'].every((id) => window.atlas.app.instance(id)?.ready), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const plank = await legendOf('living-ocean');
  await page.evaluate(() => window.atlas.app.setOption('living-ocean', 'show', 'ice'));
  await page.waitForTimeout(800);
  const ice = await legendOf('living-ocean');
  const coast = await legendOf('coastal-forests');
  await cam(-140, 32, 2.2);
  await page.waitForTimeout(1200);
  await tapAt(-140, 32);
  const patch = await cardText();
  await page.evaluate(() => window.atlas.shell.card.hide());
  const mang = Number(/Mangroves · (\d+)/.exec(coast)?.[1] ?? 0), kelp = Number(/Kelp forests · (\d+)/.exec(coast)?.[1] ?? 0);
  check(/Plankton · May/.test(plank) && /Sea ice/.test(ice) && mang >= 10 && kelp >= 12 && /Garbage patch/.test(patch) && /approximate/i.test(patch),
    `the living ocean: "${plank.split(' | ')[0]}", "${ice.split(' | ')[0]}"; ${mang} mangrove ecoregions and ${kelp} kelp forests; a tap in the North Pacific: "${patch.replace(/\s+/g, ' ').slice(0, 60)}…"`);

  // Dive from here at the Challenger Deep.
  await page.evaluate(() => window.atlas.app.setStack(['political']));
  await page.evaluate(() => window.atlas.deep.diveAt(142.2, 11.35));
  await page.waitForTimeout(3500);
  const dive = await page.evaluate(() => ({ info: window.atlas.deep.info, text: document.querySelector('.deep')?.innerText ?? '', animals: [...document.querySelectorAll('.dive-animal')].map((g) => g.dataset.animal), recs: document.querySelectorAll('.dive-svg .dive-rec').length, obis: document.querySelector('.deep-obis')?.innerText ?? '', feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? null }));
  await page.evaluate(() => document.querySelector('.dive-svg').scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const r = document.querySelector('.dive-svg').getBoundingClientRect(); return [r.left + r.width * 0.42, r.top + r.height * 0.88]; });
  await page.touchscreen.tap(box[0], box[1]);
  await page.waitForTimeout(300);
  const read = await page.evaluate(() => document.querySelector('.dive-read')?.textContent ?? '');
  const badge = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' '));
  check(dive.info.floor > 9000 && /hadal zone/i.test(dive.text) && dive.animals.length >= 10 && dive.recs >= 8 && /Hirondellea gigas|Challenger Deep amphipod/.test(dive.obis) && /Hadal/.test(read) && /times the air/.test(read),
    `dive at the Challenger Deep: the floor ${dive.info.floor} m; ${dive.animals.length} animals at their depths, ${dive.recs} records; "${read.slice(0, 70)}…"; seen near there: ${dive.obis.split('\n')[1] ?? ''}${badge ? `; ${badge.trim().slice(0, 40)}` : ''}`);
  // An animal tapped in the column (v0.33.2): its card shows just above the panel (not behind it, nor over it), with no thick
  // ring around the animal; in the light theme the records on the left read on the white panel.
  await page.evaluate(() => document.querySelector('.dive-animal')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const ab = await page.evaluate(() => { const r = document.querySelector('.dive-animal').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; });
  await page.touchscreen.tap(ab[0], ab[1]);
  await page.waitForTimeout(600);
  const acard = await page.evaluate(() => {
    const c = document.querySelector('.country-card:not([hidden])'), r = c?.getBoundingClientRect(), s = document.querySelector('.sheet').getBoundingClientRect();
    const hit = r && document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(40, r.height / 2));
    const g = document.activeElement?.closest?.('.dive-animal') ?? document.querySelector('.dive-animal');
    return { shown: !!c, title: c?.querySelector('h2, .card-title')?.textContent ?? '', onTop: !!(c && c.contains(hit)), top: r ? Math.round(r.top) : -1, bottom: r ? Math.round(r.bottom) : 9999, sheetTop: Math.round(s.top), ring: getComputedStyle(g).outlineStyle + ' ' + getComputedStyle(g).outlineWidth };
  });
  await page.evaluate(() => window.atlas.app.setTheme('light'));
  await page.waitForTimeout(300);
  const recC = await page.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const a = lum(rgb(getComputedStyle(document.querySelector('.dive-rec')).fill)), b = lum(rgb(getComputedStyle(document.querySelector('.sheet')).backgroundColor));
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10;
  });
  await page.evaluate(() => { window.atlas.app.setTheme('dark'); window.atlas.shell.card.hide(); });
  check(acard.shown && acard.onTop && acard.bottom <= acard.sheetTop + 2 && !/solid/.test(acard.ring) && recC >= 3,
    `an animal tapped in the dive column: its card (${acard.title}) shows just above the panel, not over it (${acard.top}–${acard.bottom} px; the panel from ${acard.sheetTop}), no ring (${acard.ring}); the records read in the light theme (${recC}:1)`);
  await page.evaluate(() => window.atlas.shell.sheet.close());

  // Name the sea feature, Which ocean zone?, and How deep? with the sea.
  const quiz = async (kind) => {
    await page.evaluate((k) => window.atlas.learn['startQuiz'](k, 'world'), kind);
    await page.waitForTimeout(2000);
    const r = await page.evaluate(() => ({ n: window.atlas.learn.quiz?.qs.length, q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent), pin: window.atlas.learn['pin'] }));
    await page.evaluate(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await page.waitForTimeout(600);
    r.fb = await page.evaluate(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    await page.evaluate(() => window.atlas.learn['stopQuiz']());
    await page.waitForTimeout(400);
    return r;
  };
  const qf = await quiz('seafeature');
  const qz = await quiz('zone');
  const seaPool = await page.evaluate(async () => (await window.atlas.learn['loadDeep']()).filter((x) => /^(sea|wreck)-/.test(x.id)).length);
  check(qf.n === 10 && qf.opts.length === 4 && qf.pin?.text === '?' && qf.fb.length > 20 && qz.n === 10 && qz.opts.length === 4 && /m/.test(qz.fb) && seaPool >= 100,
    `Name the sea feature: ${qf.n} pins ("${qf.opts.join('", "')}" → "${qf.fb.slice(0, 50)}…"); Which ocean zone?: ${qz.n} animals ("${qz.q}", → "${qz.fb.slice(0, 50)}…"); How deep? adds ${seaPool} sea animals and wrecks`);

  // The Into the deep playlist: the Ice Age seas.
  await page.evaluate(() => { const a = window.atlas.app.ambient; a.secs = 300; a.narrate = false; a.names = 'view'; });
  await page.evaluate(() => window.atlas.shell.ambient.start('deep'));
  await page.waitForTimeout(600);
  await page.evaluate(() => { const a = window.atlas.shell.ambient; a.idx = 0; void a.next(); });
  await page.waitForFunction(() => window.atlas.shell.ambient.info.index === 1, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(4000);
  const amb = await page.evaluate(() => ({ info: window.atlas.shell.ambient.info, level: window.atlas.app.instance('sealevel')?.options.level, names: window.atlas.app.renderer.labels.drawn.map((d) => d.text) }));
  await page.evaluate(() => window.atlas.shell.ambient.stop());
  await page.waitForTimeout(1500);
  check(amb.info.title === 'The Ice Age seas' && amb.level === '-120' && amb.names.includes('Sundaland'), `the Into the deep playlist: "${amb.info.title}" (the sea at ${amb.level} m; ${amb.names.join(', ')})`);
  check(!errors.length, `no page errors in v0.33.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 35. One way around (v0.41.1), on a phone: five tabs (Map · Explore · Today · Learn · Play, Today in the middle), each
// opening its list above itself; the button for you, top right (Settings, your data, Add-ons, Share, About); every entry within
// reach; the same tab, Escape or a tap on the globe closes a list; an entry opens its panel and lights its tab; zoom
// and locate only; one bar above the map (the folded legend is the ⌃ on its filter's chip); a short screen scrolls
// the longest list; in Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const tabs = await F(() => [...document.querySelectorAll('.dock [data-dock]')].map((b) => ({ id: b.dataset.dock, label: b.querySelector('.dock-label')?.textContent ?? '' })));
  const list = () => F(() => ({ open: !document.querySelector('.menu').hidden, tab: document.querySelector('.menu').dataset.tab,
    rows: [...document.querySelectorAll('.menu [data-menu]')].map((b) => b.dataset.menu), seps: [...document.querySelectorAll('.menu .menu-sep')].map((x) => x.textContent),
    tiles: [...document.querySelectorAll('.menu [data-menu]')].every((b) => b.querySelector('.ftile')),
    fits: (() => { const r = document.querySelector('.menu').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; })(),
    above: (() => { const m = document.querySelector('.menu').getBoundingClientRect(), d = document.querySelector('.dock').getBoundingClientRect(); return m.bottom <= d.top + 1; })(),
    lit: [...document.querySelectorAll('.dock .dock-btn.on')].map((b) => b.dataset.dock) }));
  const seen = {};
  for (const t of ['map', 'explore', 'learn', 'play']) {
    await page.tap(`[data-dock="${t}"]`);
    await page.waitForTimeout(250);
    seen[t] = await list();
    await page.tap(`[data-dock="${t}"]`);
    await page.waitForTimeout(200);
    seen[t].closedAgain = !(await list()).open;
  }
  await page.tap('[data-tab="me"]');
  await page.waitForTimeout(250);
  seen.me = await list();
  seen.me.under = await F(() => document.querySelector('.menu').getBoundingClientRect().top >= document.querySelector('[data-tab="me"]').getBoundingClientRect().bottom);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  const escClosed = !(await list()).open;
  const reach = await F(() => { const sh = window.atlas.shell, ids = sh['menuItems'].map((m) => m.id), seen = new Set();
    for (const g of ['map', 'explore', 'learn', 'play', 'me']) { sh.openTab(g); document.querySelectorAll('.menu [data-menu]').forEach((b) => seen.add(b.dataset.menu)); sh.closeMenu(); }
    return { n: ids.length, missing: ids.filter((id) => !seen.has(id)) }; });
  await page.tap('[data-dock="learn"]');
  await page.waitForTimeout(250);
  await page.touchscreen.tap(60, 300);
  await page.waitForTimeout(300);
  const outsideClosed = !(await list()).open;
  // Explore → Into the deep opens its panel, closes the list and lights Explore.
  await page.tap('[data-dock="explore"]');
  await page.waitForTimeout(250);
  await page.tap('.menu [data-menu="deep"]');
  await page.waitForTimeout(900);
  const deep = await F(() => ({ open: window.atlas.deep.info.open, menu: !document.querySelector('.menu').hidden, lit: [...document.querySelectorAll('.dock .dock-btn.on')].map((b) => b.dataset.dock) }));
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(400);
  const zoom = await F(() => [...document.querySelectorAll('.zoombar .icon-btn')].filter((b) => b.getBoundingClientRect().width > 0).length);
  const L = (id) => seen[id].rows.join(',');
  check(tabs.map((t) => t.id).join() === 'map,explore,today,learn,play' && tabs.map((t) => t.label).join() === 'Map,Explore,Today,Learn,Play'
    && ['map', 'explore', 'learn', 'play'].every((t) => seen[t].open && seen[t].tab === t && seen[t].fits && seen[t].above && seen[t].tiles && seen[t].lit.join() === t && seen[t].closedAgain)
    && L('map') === 'filters,projection,mapstyle,terrain3d,search,ruler,compare,truesize,compare-filters,mydata,export4k' && seen.map.seps.join() === 'Tools'
    && L('explore') === 'time,deeptime,bigbang,legacy,space,tonight,guide,art,nature,inside,deep,ambient' && L('learn') === 'master,quiz,tours,onthisday,progress' && L('play') === 'play,fill,onmap'
    && seen.me.open && seen.me.under && seen.me.fits && /^settings,backup,addons,share,export,exportphone,(fullscreen,)?(donate,)?about$/.test(L('me')),
    `five tabs (${tabs.map((t) => t.label).join(' · ')}), each list above its tab and on screen: Map ${L('map')} (${seen.map.seps}); Explore ${L('explore')}; Learn ${L('learn')}; Play ${L('play')}; top right ${L('me')}`);
  check(escClosed && reach.missing.length === 0 && outsideClosed && deep.open && !deep.menu && deep.lit.join() === 'explore' && zoom === 3,
    `every one of ${reach.n} entries in a list${reach.missing.length ? ` (missing: ${reach.missing.join(', ')})` : ''}; Escape and a tap on the globe close a list; Into the deep opens and lights Explore (${deep.lit}); zoom and locate only (${zoom} buttons)`);
  // One bar above the map: the folded legend is the ⌃ on the political map's chip.
  const bar = () => F(() => ({ header: (() => { const t = document.querySelector('.legend-toggle'); return !!t && t.getBoundingClientRect().height > 0; })(),
    chip: !!document.querySelector('.chips [data-legend]'), exp: document.querySelector('.chips [data-legend]')?.getAttribute('aria-expanded'),
    body: !document.querySelector('.legend-body')?.hidden && (document.querySelector('.legend-body')?.getBoundingClientRect().height ?? 0) > 0 }));
  const folded = await bar();
  await page.tap('.chips [data-legend]');
  await page.waitForTimeout(300);
  const opened = await bar();
  await page.tap('.legend-toggle');
  await page.waitForTimeout(300);
  const refolded = await bar();
  check(!folded.header && folded.chip && folded.exp === 'false' && !folded.body && opened.body && opened.header && opened.exp === 'true' && !refolded.body && !refolded.header,
    `one bar above the map: the folded legend is its chip's ⌃ (no bar of its own); the chip opens it (${opened.exp}) and its header folds it again`);
  // A short screen (the phone on its side): the longest list stays on screen and scrolls.
  await page.setViewportSize({ width: 851, height: 393 });
  await page.waitForTimeout(600);
  await page.tap('[data-dock="map"]');
  await page.waitForTimeout(300);
  const short = await F(() => { const m = document.querySelector('.menu'), r = m.getBoundingClientRect(); m.scrollTop = 9999; return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: innerHeight, scrolls: m.scrollHeight > m.clientHeight + 2, moved: m.scrollTop > 0 }; });
  await page.keyboard.press('Escape');
  check(short.top >= 0 && short.bottom <= short.h && (!short.scrolls || short.moved), `a short screen (851×393): the Map list stays on screen (${short.top}–${short.bottom} of ${short.h} px)${short.scrolls ? ' and scrolls' : ''}`);
  // In Spanish.
  await page.setViewportSize({ width: 412, height: 839 });
  await page.goto(url + '?r=35#p=globe&l=political&lang=es', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  const es = await F(() => [...document.querySelectorAll('.dock .dock-label')].map((x) => x.textContent).join(' · '));
  await page.tap('[data-tab="me"]');
  await page.waitForTimeout(250);
  const esMe = await F(() => [...document.querySelectorAll('.menu [data-menu] .menu-text > span')].map((x) => x.textContent).join(', '));
  check(es === 'Mapa · Explorar · Hoy · Aprender · Jugar' && /^Ajustes, Tus datos en otro dispositivo/.test(esMe), `en español: ${es}; arriba a la derecha: ${esMe}`);
  check(!errors.length, `no page errors in the tabs' checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 35b. The welcome (v0.41.1): a first visit with no link shows three cards in the phone's language (changeable there),
// Next and Back; "Games" opens the Play list; it never shows again on that device, nor for a link to somewhere.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'], locale: 'es-MX' }, '');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const card = () => F(() => ({ on: !!document.querySelector('[data-welcome] .welcome-card'), title: document.querySelector('.welcome-title')?.textContent ?? '',
    dots: document.querySelectorAll('.welcome-dots span').length, lang: document.querySelector('[data-welcome="lang"]')?.selectedOptions?.[0]?.textContent ?? '' }));
  const first = await card();
  await page.tap('[data-welcome="next"]');
  await page.waitForTimeout(200);
  const second = await card();
  await page.tap('[data-welcome="back"]');
  await page.waitForTimeout(200);
  const back = await card();
  await page.tap('[data-welcome="next"]');
  await page.tap('[data-welcome="next"]');
  await page.waitForTimeout(200);
  const third = await F(() => [...document.querySelectorAll('.welcome-card .mode-card')].map((b) => b.dataset.welcome).join());
  await page.tap('[data-welcome="games"]');
  await page.waitForTimeout(500);
  const after = await F(() => ({ gone: !document.querySelector('.welcome'), list: !document.querySelector('.menu').hidden && document.querySelector('.menu').dataset.tab }));
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const again = await F(() => !!document.querySelector('.welcome'));
  check(first.on && first.title === 'Te damos la bienvenida a Mundora' && first.dots === 3 && /Como mi teléfono \(Español\)/.test(first.lang) && second.title === 'Algo nuevo cada día'
    && back.title === first.title && third === 'games,stories,map,today' && after.gone && after.list === 'play' && !again,
    `the welcome: "${first.title}" (${first.lang}), "${second.title}", Back, then ${third}; Games opens the ${after.list} list; not again after a reload (${again})`);
  check(!errors.length, `no page errors in the welcome${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 36. Master the world (v0.34.0), on a phone. Learn → Master the world opens its panel: today's goal,
// the three decks, progress by level and continent. Learn asks the countries due today first, then new ones: a known
// capital is tapped on the map among four dots with no names, a well known one typed (accents and a typo forgiven), a
// new one picked from four; Bolivia's answer is Sucre and La Paz is explained, never offered. A miss comes back three
// questions later; the answer stays while the card is held; a right answer moves on by itself. A flag missed for its
// look-alike shows the two side by side and how to tell them; a country is tapped on a map with no state names. The
// last capital of Oceania mastered earns its badge. A run ends when the hearts do, a marathon on its first miss; 20
// answers reach the daily goal and keep the Daily challenge's streak; Your world paints what is known; the Daily
// challenge adds a capital to review; the Capitals quiz says Astana; sharing makes a picture; in Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  // What is known already: Oceania's capitals but Tuvalu's mastered; Brazil's capital right yesterday, Colombia's on
  // two days; Romania's flag and Brazil and Chile on the map right yesterday.
  await page.evaluate(() => {
    const day = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
    const card = (days, due, mastered) => ({ seen: days.length + 1, right: days.length, wrong: 0, days, ivl: days.length, due, lapses: 0, ...(mastered ? { mastered: true } : {}) });
    const caps = {};
    for (const id of ['AUS', 'FJI', 'KIR', 'MHL', 'FSM', 'NRU', 'NZL', 'PLW', 'PNG', 'WSM', 'SLB', 'TON', 'VUT']) caps[id] = card([day(-9), day(-5), day(-2)], day(6), true);
    caps.TUV = card([day(-3), day(-1)], day(0));
    caps.BRA = card([day(-1)], day(0));
    caps.COL = card([day(-3), day(-1)], day(0));
    localStorage.setItem('atlas-globe:master', JSON.stringify({
      cards: { capitals: caps, flags: { ROU: card([day(-1)], day(0)) }, countries: { BRA: card([day(-1)], day(0)), CHL: card([day(-1)], day(0)) } },
      settings: { deck: 'capitals', scope: 'world', order: 'fixed', speed: 'normal', typing: true, territories: false, sound: false },
    }));
  });
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const M = (fn, arg) => page.evaluate(fn, arg);
  const info = () => M(() => window.atlas.master.info);
  // The panel, from the menu.
  await page.tap('[data-dock="learn"]');
  await page.waitForTimeout(300);
  const inMenu = await M(() => !!document.querySelector('.menu [data-menu="master"]'));
  await page.tap('.menu [data-menu="master"]');
  await page.waitForTimeout(1200);
  const panel = await M(() => ({
    open: !!document.querySelector('.mw-panel'), today: document.querySelector('[data-master="today"]')?.textContent ?? '',
    legend: document.querySelector('.mw-legend')?.textContent ?? '', page: document.querySelector('.mw-panel')?.dataset.page,
    conts: [...document.querySelectorAll('.mw-cont')].map((r) => r.textContent), modes: [...document.querySelectorAll('[data-master^="mode-"]')].map((b) => b.dataset.master),
    decks: window.__decks(),
  }));
  check(inMenu && panel.open && panel.page === 'deck' && /0 of 20/.test(panel.today) && panel.decks.length === 8 && /13 mastered/.test(panel.legend) && panel.conts.length === 6 && panel.conts.some((c) => /Oceania.*13\/14/.test(c)) && panel.modes.length === 3,
    `Master the world from More → Learn: the panel (${panel.today.trim()}; ${panel.decks.join(' / ')}; ${panel.legend}; ${panel.conts.find((c) => /Oceania/.test(c))}; ${panel.modes.join(', ')})`);
  // Learn, South America: Brazil (known: tapped), Argentina (new), Colombia (well known: typed), Bolivia (new)…
  await M(() => window.atlas.master.start('learn', { scope: 'SA', reverse: false }));
  await page.waitForTimeout(2200);
  let i = await info();
  const q1 = i.q;
  const dot = await M(() => { const m = window.atlas.master.info, v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const at = m.q.places[0].at; const p = v.project(at[0], at[1]); return p && [r.left + p[0], r.top + p[1]]; });
  const noStates = await M(() => window.atlas.app.renderer.regionLabels === false);
  if (dot) await page.touchscreen.tap(dot[0], dot[1]);
  await page.waitForTimeout(400);
  i = await info();
  const fb1 = await M(() => document.querySelector('[data-master="feedback"]')?.textContent ?? '');
  const tapped = { ok: i.ok, days: i.card?.days.length };
  await page.waitForTimeout(3000);
  i = await info();
  check(q1.id === 'BRA' && q1.step === 'tap' && !q1.reverse && dot && tapped.ok === true && tapped.days === 2 && /Brasília/.test(fb1) && i.q.id === 'ARG' && !i.answered && noStates,
    `a known capital is tapped among four dots with no names (Brazil, ${q1.step}: ${fb1}); the next question comes by itself (${i.q.id}); no state names on the map`);
  // A miss: the right one marked, back three questions later; held, the answer stays.
  const n0 = i.n;
  const wrong = i.q.order.map(String).find((v) => v !== i.right);
  await page.tap(`[data-master="opt"][data-value="${wrong}"]`);
  await page.waitForTimeout(300);
  i = await info();
  const marks = await M(() => ({ ok: document.querySelector('.quiz-opt.ok')?.textContent, bad: document.querySelector('.quiz-opt.bad')?.textContent }));
  const queue = await M(() => window.atlas.master['s'].queue.slice());
  await M(() => document.querySelector('.play-card').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForTimeout(5800);
  const held = await info();
  await M(() => document.querySelector('.play-card').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
  const resumed = (await info()).paused === false;
  check(i.ok === false && marks.ok === 'Buenos Aires' && marks.bad && i.n === n0 + 1 && queue.lastIndexOf('ARG') === 1 + 1 + 3 && held.answered && held.paused && resumed,
    `a miss marks the right answer (${marks.ok}) and comes back three questions later (${queue.join(' ')}); held, the answer stays (${held.answered}), let go, it goes on`);
  await page.tap('[data-master="next"]');
  await page.waitForTimeout(1800);
  // Colombia, typed without its accent.
  i = await info();
  const typedQ = i.q;
  await page.fill('[data-master="type"]', 'bogota');
  await page.press('[data-master="type"]', 'Enter');
  await page.waitForTimeout(300);
  i = await info();
  check(typedQ.id === 'COL' && typedQ.step === 'type' && i.ok === true, `a well known capital is typed: "bogota" for Bogotá (${typedQ.id}, ${typedQ.step}, ${i.ok})`);
  await M(() => window.atlas.master.next());
  await page.waitForTimeout(1500);
  // Bolivia: Sucre, La Paz explained but not among the four.
  i = await info();
  const bol = i.q;
  await page.tap(`[data-master="opt"][data-value="0"]`);
  await page.waitForTimeout(300);
  const note = await M(() => document.querySelector('[data-master="note"]')?.textContent ?? '');
  const optsText = await M(() => [...document.querySelectorAll('.quiz-opt')].map((b) => b.textContent));
  check(bol.id === 'BOL' && bol.places[0].en === 'Sucre' && !optsText.includes('La Paz') && /La Paz/.test(note),
    `two seats: Bolivia's answer is Sucre (${optsText.join(', ')}); ${note}`);
  // Tuvalu, the last capital of Oceania: mastered, and the badge.
  await M(() => window.atlas.master.start('learn', { scope: 'OC', reverse: false }));
  await page.waitForTimeout(1500);
  i = await info();
  const tuv = i.q?.id;
  await M(() => window.atlas.master.choose('0'));
  await page.waitForTimeout(300);
  const mastered = await M(() => ({ text: [...document.querySelectorAll('.play-card .hop-stats')].map((x) => x.textContent).join(' '), feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [] }));
  check(tuv === 'TUV' && /Mastered/.test(mastered.text) && mastered.feats.includes('master-cap-OC'), `right on a third day: Tuvalu mastered, and the Capitals of Oceania badge (${mastered.feats.filter((f) => f.startsWith('master')).join(', ')})`);
  // A flag missed for its look-alike: the two side by side, and how to tell them apart.
  await M(() => window.atlas.master.start('learn', { deck: 'flags', scope: 'world', reverse: false }));
  await page.waitForTimeout(1500);
  i = await info();
  const fq = i.q;
  const flagImgs = await M(() => document.querySelectorAll('[data-master="opt"] img.mw-flag').length);
  await page.tap('[data-master="opt"][data-value="TCD"]').catch(() => {});
  await page.waitForTimeout(300);
  const pair = await M(() => ({ n: document.querySelectorAll('[data-master="pair"] figure').length, caps: [...document.querySelectorAll('[data-master="pair"] figcaption')].map((x) => x.textContent), note: document.querySelector('[data-master="pair"] + .mw-note')?.textContent ?? '' }));
  check(fq.id === 'ROU' && fq.options.includes('TCD') && flagImgs === 4 && pair.n === 2 && /indigo/.test(pair.note),
    `a known flag among its look-alikes (${fq.options.join(', ')}): Chad picked for Romania, the two side by side (${pair.caps.join(' / ')}): ${pair.note}`);
  // Countries: Brazil tapped on a map with no names; Chile missed by tapping Argentina.
  await M(() => window.atlas.master.start('learn', { deck: 'countries', scope: 'SA' }));
  await page.waitForTimeout(2200);
  const tapCountry = async (id) => { const pt = await M((id) => { const m = window.atlas.app.data.meta[id], v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(m.lx, m.ly); return p && [r.left + p[0], r.top + p[1]]; }, id); if (pt) await page.touchscreen.tap(pt[0], pt[1]); return !!pt; };
  i = await info();
  const cq = i.q;
  const names = await M(() => window.atlas.app.renderer.settings.labels.countries);
  await tapCountry('BRA');
  await page.waitForTimeout(300);
  const braOk = (await info()).ok;
  await M(() => window.atlas.master.next());
  await page.waitForTimeout(1600);
  await M(() => window.atlas.master.choose(window.atlas.master.info.right));
  await M(() => window.atlas.master.next());
  await page.waitForTimeout(2200);
  i = await info();
  const chl = i.q;
  await tapCountry('ARG');
  await page.waitForTimeout(300);
  const missFb = await M(() => document.querySelector('[data-master="feedback"]')?.textContent ?? '');
  check(cq.id === 'BRA' && cq.step === 'tap' && !names && braOk === true && chl.id === 'CHL' && /That is Argentina/.test(missFb),
    `a country tapped on a map with no names (Brazil: ${braOk}); Chile missed: "${missFb}"`);
  // Your world: what is known, painted.
  await M(() => window.atlas.master.showWorld('capitals'));
  await page.waitForTimeout(900);
  const world = await M(() => { const inst = window.atlas.app.layers.find((l) => l.def.id === 'master-world'); if (!inst) return null; const lg = inst.def.legend(inst, 'en'); return { items: lg.items.map((x) => x.label), tuv: inst.def.countryColor('TUV', inst), col: inst.def.countryColor('COL', inst), bra: inst.def.countryColor('BRA', inst), nor: inst.def.countryColor('NOR', inst), game: !!window.atlas.master.info }; });
  check(world && world.items.some((x) => /Mastered.*: 15$/.test(x)) && world.tuv === '#27ae60' && world.col === '#27ae60' && world.bra === '#f2c94c' && world.nor === '#4a5262' && world.items.some((x) => /Still to meet: \d+/.test(x)) && !world.game,
    `Your world: ${world?.items.join(' · ')} (Tuvalu and Colombia ${world?.tuv}, Brazil ${world?.bra}, Norway not met: ${world?.nor})`);
  // Run: ten in a row win a power-up; it ends when the hearts run out.
  await M(() => window.atlas.master.start('run', { deck: 'capitals', scope: 'world' }));
  await page.waitForTimeout(800);
  const run10 = await M(() => { const m = window.atlas.master; for (let k = 0; k < 10; k++) { m.choose(m.info.right); m.next(); } return m.info.run; });
  const over = await M(() => { const m = window.atlas.master; for (let k = 0; k < 6 && !m.info.done; k++) { const i = m.info; const v = (i.q.order ?? i.q.options ?? []).map(String).find((x) => x !== i.right); if (v != null) m.choose(v); else m.giveUp(); m.next(); } return { done: m.info.done, text: document.querySelector('[data-master="done"]')?.textContent ?? '', best: JSON.parse(localStorage.getItem('atlas-globe:master')).runs.capitals.best }; });
  check(run10.combo === 10 && run10.score >= 150 && (run10.powers.length + run10.hearts) === 4 && over.done === 'over' && /Out of hearts/.test(over.text) && over.best === run10.score,
    `Run: ten in a row score ${run10.score} and win a power-up (${run10.powers.join(', ') || `a heart: ${run10.hearts}`}); "${over.text}"; best kept (${over.best})`);
  // Marathon: two right, then a miss starts it over.
  await M(() => window.atlas.master.start('marathon', { deck: 'countries', scope: 'OC' }));
  await page.waitForTimeout(800);
  const mar = await M(() => { const m = window.atlas.master; m.choose(m.info.right); m.next(); m.choose(m.info.right); m.next(); const i = m.info; m.choose((i.q.options ?? []).find((x) => x !== i.right) ?? ''); m.next(); return { done: m.info.done, text: document.querySelector('[data-master="done"]')?.textContent ?? '', record: JSON.parse(localStorage.getItem('atlas-globe:master')).marathon.countries.record }; });
  check(mar.done === 'miss' && /2 in a row/.test(mar.text) && mar.record === 2, `Marathon: "${mar.text}" (record ${mar.record})`);
  // The daily goal: 20 answers today, and the Daily challenge's streak kept by it.
  const goal = await M(() => { const st = JSON.parse(localStorage.getItem('atlas-globe:master')), p = JSON.parse(localStorage.getItem('atlas-globe:progress')); return { n: st.goal.n, days: st.days, daily: p.daily?.last, master: p.master }; });
  const today = await M(() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; });
  check(goal.n >= 20 && goal.days.streak === 1 && goal.days.last === today && goal.daily === today && goal.master?.days === 1,
    `the daily goal: ${goal.n} answers today, a streak of ${goal.days.streak}, and the Daily challenge's streak kept (${goal.daily})`);
  // The Daily challenge: one capital to review, outside the shared score; the Capitals quiz names Astana.
  await M(() => window.atlas.learn['startQuiz']('daily', 'world'));
  await page.waitForTimeout(2500);
  const daily = await M(() => { const q = window.atlas.learn['quiz']; return q ? { n: q.qs.length, last: q.qs[q.qs.length - 1], shared: q.qs.filter((x) => !x.review).length } : null; });
  const astana = await M(() => [window.atlas.learn['capital']('KAZ'), window.atlas.learn['capital']('TZA')]);
  await M(() => window.atlas.learn.closeAll?.());
  check(daily && daily.last.review === true && daily.last.kind === 'capital' && daily.last.options.includes(daily.last.id) && daily.shared === daily.n - 1 && astana[0] === 'Astana' && astana[1] === 'Dodoma',
    `the Daily challenge adds your review (${daily?.last.id}, ${daily?.shared} shared questions + 1); the Capitals quiz says ${astana.join(' and ')}`);
  // Sharing: a picture of your progress.
  const shared = await M(async () => {
    let got = null;
    navigator.canShare = () => true;
    navigator.share = async (d) => { got = { text: d.text, files: (d.files ?? []).map((f) => ({ name: f.name, type: f.type, size: f.size })) }; };
    await window.atlas.master.share();
    return got;
  });
  check(shared && /Master the world/.test(shared.text) && /Capitals: \d+\/194/.test(shared.text) && shared.files[0]?.type === 'image/png' && shared.files[0].size > 20000,
    `share: a picture (${shared?.files[0]?.size} bytes) and "${shared?.text.split('\n').slice(0, 2).join(' / ')}"`);
  // In Spanish.
  await page.goto(url + '?r=36#p=globe&l=political&lang=es', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await M(() => window.atlas.master.openPanel());
  await page.waitForTimeout(800);
  const esPanel = await M(() => ({ title: document.querySelector('.sheet:not([hidden]) h2, .sheet:not([hidden]) .sheet-title')?.textContent ?? '', learn: document.querySelector('[data-master="mode-learn"] .mode-title')?.textContent, decks: window.__decks().join(' / ') }));
  await M(() => window.atlas.master.start('learn', { deck: 'capitals', scope: 'world' }));
  await page.waitForTimeout(1500);
  const esQ = await M(() => document.querySelector('[data-master="question"]')?.textContent ?? '');
  const fits = await M(() => { const r = document.querySelector('.play-card').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight * 0.75; });
  check(/Domina el mundo/.test(esPanel.title) && esPanel.decks.includes('Capitales') && esPanel.learn === 'Aprender' && /^(¿|Toca|Escribe|.+ es la capital de)/.test(esQ) && fits,
    `en español: ${esPanel.title} (${esPanel.decks}; ${esPanel.learn}); "${esQ}"; the card leaves room for the globe`);
  await M(() => window.atlas.master.stop());
  check(!errors.length, `no page errors in v0.34.0's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 37. Like the phone (v0.35.0): the app speaks the phone's language (English, Latin America's Spanish or Spain's) and
// writes numbers, dates and times its way (es-MX 10,935.5 and 5:30 p.m.; es-ES 10.935,5 and 17:30); a phone in a
// language the app does not speak (Italian, since v0.42.0 brought French) gets English; a language picked in Settings
// stays after a reload; "Like my phone" goes back to the phone's.
{
  const seen = {};
  for (const locale of ['es-MX', 'es-ES', 'it-IT']) {
    const { page, errors, ctx } = await open({ locale, viewport: { width: 420, height: 800 } }, '');
    seen[locale] = await page.evaluate(() => ({ lang: window.atlas.app.lang, es: window.atlas.app.spanish, picked: window.atlas.app.langPicked, fmt: '' }));
    await page.evaluate(() => window.__menu('Settings|Ajustes'));
    await page.waitForTimeout(400);
    seen[locale].fmt = await page.evaluate(() => document.querySelector('[data-settings="formats"]')?.textContent ?? '');
    if (locale === 'es-MX') {
      // English picked in Settings: kept after a reload (with no link); "Like my phone" goes back to Spanish.
      await page.evaluate(() => window.atlas.app.setLang('en'));
      await page.waitForTimeout(600);
      await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
      await page.waitForFunction(() => window.atlas, null, { timeout: 60000 });
      seen.kept = await page.evaluate(() => ({ lang: window.atlas.app.lang, picked: window.atlas.app.langPicked }));
      await page.evaluate(() => window.__menu('Settings|Ajustes'));
      await page.waitForTimeout(400);
      await page.evaluate(() => [...document.querySelectorAll('.settings .seg-btn')].find((b) => /phone|teléfono/.test(b.textContent))?.click());
      await page.waitForTimeout(400);
      seen.back = await page.evaluate(() => ({ lang: window.atlas.app.lang, picked: window.atlas.app.langPicked }));
    }
    check(!errors.length, `no page errors with a phone in ${locale}${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  check(seen['es-MX'].lang === 'es' && seen['es-MX'].es === 'latam' && !seen['es-MX'].picked && /10,935\.5/.test(seen['es-MX'].fmt) && /p\.\s?m\./.test(seen['es-MX'].fmt)
    && seen['es-ES'].lang === 'es' && seen['es-ES'].es === 'spain' && /10\.935,5/.test(seen['es-ES'].fmt) && /17:30/.test(seen['es-ES'].fmt)
    && seen['it-IT'].lang === 'en' && /^Numbers and dates: 10,935\.5 · 3 May/.test(seen['it-IT'].fmt),
    `like the phone: es-MX "${seen['es-MX'].fmt}"; es-ES "${seen['es-ES'].fmt}"; it-IT "${seen['it-IT'].fmt}"`);
  check(seen.kept?.lang === 'en' && seen.kept.picked && seen.back?.lang === 'es' && !seen.back.picked,
    `a language picked in Settings stays after a reload (${seen.kept?.lang}); "Like my phone" goes back to the phone's (${seen.back?.lang})`);
}

// 38. Fill the map (v0.35.0), on a phone. More → Play → Fill the map: seven categories, the world, each
// continent and its regions with how full each is. Capitals of South America: a country tapped right is painted in
// with three stars, kept, and counted toward Master the world (its daily goal and its capitals deck); a wrong tap
// says which country it was and gives a hint (its neighbours, then a circle), and after three it is shown in orange;
// a country already filled costs nothing; a tiny island is found by tapping near it. A region filled offers the next
// one and the ones shown again. Most people first starts with Brazil; Clues come hard to easy; Languages take any
// country that speaks it. The region of the day is in the Map games panel. A picture to share. In Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const info = () => F(() => window.atlas.fill.info);
  const tapAt = async (id) => { const pt = await F((id) => { const m = window.atlas.app.data.meta[id], v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(m.lx, m.ly); return p && [r.left + p[0], r.top + p[1]]; }, id); if (pt) await page.touchscreen.tap(pt[0], pt[1]); return !!pt; };
  await page.evaluate(() => window.__menu('Fill the map'));
  await page.waitForTimeout(1500);
  const panel = await F(() => ({ open: !!document.querySelector('.fill-panel'), cats: document.querySelectorAll('[data-fill="cats"] .chip').length, world: document.querySelector('[data-fill="world"]')?.textContent ?? '', conts: document.querySelectorAll('.fill-cont').length, regions: document.querySelectorAll('.fill-region').length, daily: document.querySelector('.fill-panel [data-fill="daily"]')?.textContent ?? '' }));
  check(panel.open && panel.cats === 7 && /0 of 195 filled/.test(panel.world) && panel.conts === 6 && panel.regions === 22 && /Region of the day/.test(panel.daily),
    `Fill the map from More → Play: ${panel.cats} categories, ${panel.world.trim()}, ${panel.conts} continents and ${panel.regions} regions; ${panel.daily.trim()}`);
  // Capitals of South America: one right with a real tap.
  await page.tap('[data-fill="cats"] [data-cat="capitals"]');
  await page.waitForTimeout(300);
  await page.tap('.fill-scope[data-scope="r:South America"]');
  await page.waitForTimeout(2600);
  let i = await info();
  const first = i.cur.id;
  const prompt = await F(() => document.querySelector('[data-fill="prompt"]')?.textContent ?? '');
  await tapAt(first);
  await page.waitForTimeout(400);
  i = await info();
  const saved = await F(() => ({ map: JSON.parse(localStorage.getItem('atlas-globe:fill')).maps.capitals, mw: JSON.parse(localStorage.getItem('atlas-globe:master') || '{}') }));
  const card = saved.mw.cards?.capitals?.[first];
  check(i.cat === 'capitals' && i.ids.length === 12 && /Tap the country whose capital is/.test(prompt) && i.ans?.ok && i.ans.stars === 3 && saved.map[first] === 3 && saved.mw.goal?.n === 1 && card?.days.length === 1,
    `a capital found with a tap: "${prompt}" → ${first} ★★★, kept, and counted in Master the world (goal ${saved.mw.goal?.n}, its capitals deck: right on ${card?.days.length} day)`);
  // Three misses: which country it was, the neighbours, the circle, then shown in orange; a filled one costs nothing.
  await page.waitForTimeout(1500);
  i = await info();
  const target = i.cur.id;
  const wrong = i.ids.find((x) => x !== target && x !== first);
  await F((id) => window.atlas.fill.answer(id), first);
  const free = await info();
  await F((id) => window.atlas.fill.answer(id), wrong);
  const m1 = await F(() => ({ miss: document.querySelector('[data-fill="miss"]')?.textContent ?? '', hint: document.querySelector('[data-fill="hint"]')?.textContent ?? '' }));
  await F((id) => window.atlas.fill.answer(id), wrong);
  const m2 = await F(() => document.querySelector('[data-fill="hint"]')?.textContent ?? '');
  await F((id) => window.atlas.fill.answer(id), wrong);
  await page.waitForTimeout(300);
  i = await info();
  const shownMap = await F(() => JSON.parse(localStorage.getItem('atlas-globe:fill')).maps.capitals);
  const fb = await F(() => document.querySelector('[data-fill="feedback"]')?.textContent ?? '');
  check(free.cur.misses === 0 && /already filled/.test(free.note) && /That is /.test(m1.miss) && /borders|It is in/.test(m1.hint) && /circle/.test(m2) && i.ans && !i.ans.ok && shownMap[target] === 0 && /It is /.test(fb),
    `a filled country costs nothing ("${free.note}"); misses: "${m1.miss}" "${m1.hint}", then "${m2}"; after three ${target} is shown in orange ("${fb}")`);
  // The rest right: the region is full, and the next region is offered, and the one shown again.
  await F(async () => { const f = window.atlas.fill; for (let k = 0; k < 40 && !f.info.done; k++) { if (f.info.ans) f.next(); else f.answer(f.info.cur.id); } });
  await page.waitForTimeout(400);
  const done = await F(() => ({ text: document.querySelector('[data-fill="done"]')?.textContent ?? '', next: document.querySelector('[data-fill="next-region"]')?.textContent ?? '', retry: document.querySelector('[data-fill="retry"]')?.textContent ?? '' }));
  check(/South America is filled in/.test(done.text) && /Next: (Caribbean|Central America)/.test(done.next) && /Try \S.* again/.test(done.retry) && !/the 1 shown/.test(done.retry), `"${done.text}"; ${done.next}; ${done.retry}`);
  // Trying the one shown again asks it again (it counted as filled, so the retry used to end at once), and a right
  // answer then keeps its stars.
  await page.tap('[data-fill="retry"]');
  await page.waitForTimeout(2600);
  i = await info();
  const again = i.cur?.id;
  await tapAt(target);
  await page.waitForTimeout(400);
  i = await info();
  const keptStars = await F((id) => JSON.parse(localStorage.getItem('atlas-globe:fill')).maps.capitals[id], target);
  check(again === target && i.ans?.ok && i.ans.id === target && keptStars === 3, `"Try ${target} again" asks it again; found with a tap: ${keptStars} stars kept`);
  // Vatican City, inside Rome: a tap on it is Vatican City, not Italy.
  await F(() => window.atlas.fill.start({ cat: 'countries', scope: 'r:Southern Europe' }));
  await page.waitForTimeout(2600);
  for (let k = 0; k < 17; k++) { i = await info(); if (i.cur?.id === 'VAT') break; await F(() => { const f = window.atlas.fill; f.answer(f.info.cur.id); f.next(); }); }
  i = await info();
  const vatAsked = i.cur?.id === 'VAT';
  await tapAt('VAT');
  await page.waitForTimeout(400);
  i = await info();
  check(vatAsked && i.ans?.ok && i.ans.id === 'VAT', `Vatican City tapped inside Rome counts as Vatican City (${i.ans?.id ?? i.cur?.id})`);
  // An island nation of Polynesia, from a tap in the sea beside it.
  await F(() => window.atlas.fill.start({ cat: 'countries', scope: 'r:Polynesia' }));
  await page.waitForTimeout(2600);
  const poly = ['TON', 'WSM', 'TUV'];
  for (let k = 0; k < 6; k++) { i = await info(); if (poly.includes(i.cur?.id)) break; await F(() => { const f = window.atlas.fill; f.answer(f.info.cur.id); f.next(); }); }
  // A long flight from Rome (slower on the live site): the tap waits until the map has stood still for half a second.
  await page.waitForFunction(() => { const v = window.atlas.app.renderer.view, k = `${v.lon.toFixed(3)}|${v.lat.toFixed(3)}|${v.zoom.toFixed(3)}|${v.animating}`, w = window;
    if (window.atlas.app.renderer.moving || w.__still?.k !== k) { w.__still = { k, t: performance.now() }; return false; }
    return performance.now() - w.__still.t > 500; }, null, { timeout: 20000, polling: 100 }).catch(() => {});
  i = await info();
  const isl = i.cur?.id;
  const near = await F((id) => { const m = window.atlas.app.data.meta[id], v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(m.lx, m.ly); return p && [r.left + p[0] + 14, r.top + p[1] + 12]; }, isl);
  if (near) await page.touchscreen.tap(near[0], near[1]);
  await page.waitForTimeout(400);
  i = await info();
  check(poly.includes(isl) && i.ans?.ok && i.ans.id === isl, `${isl} found with a tap in the sea beside it`);
  // A tiny island, found with a tap near it.
  await F(() => window.atlas.fill.start({ cat: 'countries', scope: 'r:Caribbean' }));
  await page.waitForTimeout(2600);
  const tiny = ['GRD', 'LCA', 'VCT', 'ATG', 'KNA', 'DMA', 'BRB'];
  for (let k = 0; k < 13; k++) { i = await info(); if (tiny.includes(i.cur.id)) break; await F(() => { const f = window.atlas.fill; f.answer(f.info.cur.id); f.next(); }); }
  i = await info();
  const island = i.cur.id;
  await tapAt(island);
  await page.waitForTimeout(400);
  i = await info();
  check(tiny.includes(island) && i.ans?.ok && i.ans.id === island, `a tiny island found by tapping near it (${island}: ${i.ans?.ok})`);
  // Most people first, clues and languages.
  await F(() => window.atlas.fill.start({ cat: 'people', scope: 'r:South America' }));
  await page.waitForTimeout(1500);
  const ppl = (await info()).cur.id;
  await F(() => window.atlas.fill.answer('BRA'));
  const pplFb = await F(() => document.querySelector('[data-fill="feedback"]')?.textContent ?? '');
  await F(() => window.atlas.fill.start({ cat: 'clues', scope: 'r:Western Europe', theme: 'all' }));
  await page.waitForTimeout(1500);
  const c0 = await F(() => document.querySelectorAll('[data-fill="clues"] li').length);
  await F(() => { const i = window.atlas.fill.info; window.atlas.fill.answer(i.ids.find((x) => x !== i.cur.id)); });
  const c1 = await F(() => document.querySelectorAll('[data-fill="clues"] li').length);
  await F(() => window.atlas.fill.start({ cat: 'languages', scope: 'r:South America' }));
  await page.waitForTimeout(1500);
  i = await info();
  const langPrompt = await F(() => document.querySelector('[data-fill="prompt"]')?.textContent ?? '');
  const other = i.cur.ids[i.cur.ids.length - 1];
  await F((id) => window.atlas.fill.answer(id), other);
  const langOk = (await info()).ans?.ok;
  check(ppl === 'BRA' && /million people/.test(pplFb) && c0 === 1 && c1 === 2 && /is spoken/.test(langPrompt) && langOk,
    `most people first: ${ppl} ("${pplFb}"); clues: ${c0}, then ${c1} after a miss; "${langPrompt}": ${other} is right too`);
  // The region of the day, from the Map games panel.
  await F(() => window.atlas.fill.stop());
  await F(() => window.atlas.play.openMenu());
  await page.waitForTimeout(1200);
  const inGames = await F(() => !!document.querySelector('.play-daily [data-fill="daily"]'));
  await page.tap('.play-daily [data-fill="daily"]');
  await page.waitForTimeout(2200);
  i = await info();
  await F(async () => { const f = window.atlas.fill; for (let k = 0; k < 60 && !f.info.done; k++) { if (f.info.ans) f.next(); else f.answer(f.info.cur.id); } });
  await page.waitForTimeout(300);
  const daily = await F(() => { const d = JSON.parse(localStorage.getItem('atlas-globe:fill')).dailies; const k = Object.keys(d)[0]; return { k, v: d[k] }; });
  check(inGames && i.daily && i.ids.length >= 5 && daily.v && daily.v.s === daily.v.n && daily.v.m.length === i.ids.length, `the region of the day from the Map games panel (${i.scope.slice(2)}, ${i.cat}): ★ ${daily.v?.s}/${daily.v?.n}`);
  // Share: a picture of the map.
  const shared = await F(async () => {
    let got = null;
    navigator.canShare = () => true;
    navigator.share = async (d) => { got = { text: d.text, files: (d.files ?? []).map((f) => ({ type: f.type, size: f.size })) }; };
    await window.atlas.fill.share('capitals');
    return got;
  });
  check(shared && /Fill the map/.test(shared.text) && /Capitals: \d+\/19\d/.test(shared.text) && shared.files[0]?.type === 'image/png' && shared.files[0].size > 15000, `share: a picture (${shared?.files[0]?.size} bytes) and "${shared?.text.split('\n')[0]}"`);
  await F(() => window.atlas.fill.stop());
  // In Spanish.
  await page.goto(url + '?r=38#p=globe&l=political&lang=es', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await F(() => window.atlas.fill.openPanel());
  await page.waitForTimeout(1200);
  const esPanel = await F(() => ({ title: document.querySelector('.sheet:not([hidden]) .sheet-title')?.textContent ?? '', cats: [...document.querySelectorAll('[data-fill="cats"] .chip')].map((b) => b.textContent).join(' / '), sa: document.querySelector('.fill-scope[data-scope="r:South America"]')?.textContent ?? '' }));
  await F(() => window.atlas.fill.start({ cat: 'capitals', scope: 'r:Central America' }));
  await page.waitForTimeout(1500);
  const esQ = await F(() => document.querySelector('[data-fill="prompt"]')?.textContent ?? '');
  check(/Llena el mapa/.test(esPanel.title) && /Capitales/.test(esPanel.cats) && /América del Sur|Sudamérica/.test(esPanel.sa) && /^Toca el país cuya capital es/.test(esQ), `en español: ${esPanel.title} (${esPanel.cats.slice(0, 40)}…; ${esPanel.sa}); "${esQ}"`);
  await F(() => window.atlas.fill.stop());
  check(!errors.length, `no page errors in Fill the map's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 39. Put it on the map (v0.36.0), on a phone. More → Play → Put it on the map: four mixes, the countries
// with enough for a puzzle (Mexico among them), the continents and regions, the puzzle of the day. Mexico: six
// names; on a phone the card shrinks to the name being placed; the grey places of its kind; one placed with a real
// tap; a check colours them (greens stay, the others show how far off); Check waits for a change; the second check
// solves it; the share grid; a badge. "Show me" gives the answers. The puzzle of the day from the Map games panel.
// No names under the pointer during a game. On a computer a name is dragged onto the map. In Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const info = () => F(() => window.atlas.onmap.info);
  const tapPlace = async (at) => { const pt = await F((at) => { const v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(at[0], at[1]); return p && [r.left + p[0], r.top + p[1]]; }, at); if (pt) await page.touchscreen.tap(pt[0], pt[1]); return pt; };
  await page.evaluate(() => window.__menu('Put it on the map'));
  await page.waitForTimeout(2500);
  const panel = await F(() => ({ open: !!document.querySelector('.onmap-panel'), mixes: document.querySelectorAll('[data-onmap="mixes"] .chip').length, countries: document.querySelectorAll('[data-onmap="country"] option').length, mex: !!document.querySelector('[data-onmap="country"] option[value="MEX"]'), lux: !!document.querySelector('[data-onmap="country"] option[value="LUX"]'), scopes: [...document.querySelectorAll('[data-onmap="regions"] .chip')].map((b) => b.textContent), daily: document.querySelector('.onmap-panel [data-onmap="daily"]')?.textContent ?? '' }));
  check(panel.open && panel.mixes === 4 && panel.countries >= 110 && panel.mex && !panel.lux && panel.scopes.length >= 24 && panel.scopes.filter((x) => x === 'South America').length === 1 && /today/.test(panel.daily),
    `Put it on the map from More → Play: ${panel.mixes} mixes, ${panel.countries} countries (Mexico yes, Luxembourg no), ${panel.scopes.length} continents and regions; "${panel.daily.trim()}"`);
  // Mexico, everything.
  await page.selectOption('[data-onmap="country"]', 'MEX');
  await page.tap('[data-onmap="play"]');
  await page.waitForTimeout(3000);
  let i = await info();
  const placing = await F(() => ({ one: !!document.querySelector('[data-onmap="placing"]'), list: !!document.querySelector('[data-onmap="items"]'), h: Math.round(window.atlas.play.host.card.getBoundingClientRect().height) }));
  // The name being placed is shown whole, even a long one (it used to be cut: "Lagunas de Monteb…").
  const longest = i.items.reduce((a, x, n) => (x.name.length > i.items[a].name.length ? n : a), 0);
  await F((n) => window.atlas.onmap.pick(n), longest);
  await page.waitForTimeout(300);
  const whole = await F(() => { const el = document.querySelector('[data-onmap="placing-name"]'); return el ? { text: el.textContent, cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, kind: document.querySelector('.onmap-placing-row')?.textContent ?? '' } : null; });
  check(whole && whole.text === i.items[longest].name && !whole.cut && /tap its place/.test(whole.kind), `the name being placed is shown whole: "${whole?.text}" (${whole?.kind.split('·')[0].trim()})`);
  await F(() => window.atlas.onmap.pick(0));
  await page.waitForTimeout(200);
  const kinds = new Set(i.items.map((x) => x.k));
  check(i.scope === 'MEX' && i.items.length === 6 && kinds.size >= 4 && i.items.every((x) => i.cands[x.k].length >= 3 && i.cands[x.k].some((c) => c.i === x.i)) && i.active === 0 && placing.one && !placing.list && placing.h < 260,
    `Mexico: ${i.items.map((x) => `${x.k} ${x.name}`).join(', ')}; each among ${Math.min(...i.items.map((x) => i.cands[x.k].length))}+ grey places of its kind; on a phone the card is one line (${placing.h}px) while placing`);
  // One with a real tap on its place: the first whose place is open map (not under the card or the zoom buttons).
  const reach = await F(() => {
    const o = window.atlas.onmap, inf = o.info, v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect();
    for (let n = 0; n < inf.items.length; n++) {
      o.pick(n);
      const p = v.project(inf.items[n].at[0], inf.items[n].at[1]);
      if (p && document.elementFromPoint(r.left + p[0], r.top + p[1]) instanceof HTMLCanvasElement) return n;
    }
    return 0;
  });
  await page.waitForTimeout(300);
  await tapPlace(i.items[reach].at);
  await page.waitForTimeout(500);
  i = await info();
  const firstOk = i.items[reach].given === i.items[reach].i && i.active !== reach;
  // The rest: two on another place of their kind, the others right.
  const wrongs = [0, 1, 2, 3, 4, 5].filter((n) => n !== reach).slice(1, 3);
  await F(([wrongs, reach]) => { const o = window.atlas.onmap, inf = o.info; inf.items.forEach((it, n) => { if (n === reach) return; o.pick(n); o.place(wrongs.includes(n) ? inf.cands[it.k].find((c) => c.i !== it.i && !inf.items.some((x) => x.i === c.i)).i : it.i); }); }, [wrongs, reach]);
  await page.waitForTimeout(400);
  const ready = await F(() => !document.querySelector('[data-onmap="check"]')?.disabled);
  await page.tap('[data-onmap="check"]');
  await page.waitForTimeout(600);
  i = await info();
  const chips = await F(() => [...document.querySelectorAll('[data-onmap="items"] .onmap-item')].map((b) => ({ cls: b.className, text: b.textContent })));
  const stillOff = await F(() => document.querySelector('[data-onmap="check"]')?.disabled);
  check(firstOk && ready && i.rows.length === 1 && i.rows[0].split('').filter((m) => m === 'g').length === 4 && wrongs.every((n) => i.items[n].mark !== 'g' && !i.items[n].locked) && i.items.filter((x) => x.locked).length === 4
    && chips.filter((c) => /\bg\b/.test(c.cls)).length === 4 && wrongs.every((n) => /\d+ km/.test(chips[n].text) && /\b[yor]\b/.test(chips[n].cls)) && stillOff,
    `a real tap places ${i.items[reach].name}; the first check: ${i.rows[0]} (${wrongs.map((n) => chips[n].text.trim()).join('; ')}); the greens stay; Check waits for a move`);
  // A green one cannot be moved; the two others put right; solved at the second check.
  await F(() => window.atlas.onmap.pick(0));
  const lockedStays = (await info()).active !== 0;
  await F((wrongs) => { const o = window.atlas.onmap, inf = o.info; for (const n of wrongs) { o.pick(n); o.place(inf.items[n].i); } o.check(); }, wrongs);
  await page.waitForTimeout(600);
  i = await info();
  const done = await F(() => ({ text: document.querySelector('[data-onmap="done"]')?.textContent ?? '', grid: document.querySelector('[data-onmap="grid"]')?.textContent ?? '', st: JSON.parse(localStorage.getItem('atlas-globe:onmap')), feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [] }));
  const line = await F(() => window.atlas.onmap.shareLine());
  check(lockedStays && i.done && i.solved && i.rows.length === 2 && /All six on the map in 2 checks/.test(done.text) && done.grid.split('\n').length === 2 && /🟩🟩🟩🟩🟩🟩$/.test(done.grid) && /Put it on the map · Mexico 2\/5\n/.test(line) && done.st.solved === 1 && done.feats.includes('onmap-solve'),
    `solved at the second check: "${done.text}"; the share: "${line.split('\n').slice(0, 3).join(' / ')}"; badge On the map`);
  // Cities of Mexico, and "Give up": it asks first (v0.43.0: one tap once ended the puzzle of the day), and Check says
  // it waits for all six.
  await F(() => window.atlas.onmap.start({ scope: 'MEX', mix: 'cities', seed: 4 }));
  await page.waitForTimeout(2000);
  i = await info();
  const allCities = i.items.every((x) => x.k === 'city');
  await page.tap('[data-onmap="list"]');
  await page.waitForTimeout(300);
  const toPlace = await F(() => document.querySelector('[data-onmap="to-place"]')?.textContent ?? '');
  await page.tap('[data-onmap="reveal"]');
  await page.waitForTimeout(300);
  const asked = await F(() => ({ text: document.querySelector('[data-onmap="asking"]')?.textContent ?? '', done: window.atlas.onmap.info.done }));
  await page.tap('[data-onmap="keep"]');
  await page.waitForTimeout(300);
  const kept = await F(() => ({ done: window.atlas.onmap.info.done, check: !!document.querySelector('[data-onmap="check"]'), asking: !!document.querySelector('[data-onmap="asking"]') }));
  await page.tap('[data-onmap="reveal"]');
  await page.waitForTimeout(300);
  await page.tap('[data-onmap="reveal-yes"]');
  await page.waitForTimeout(500);
  i = await info();
  const st = await F(() => JSON.parse(localStorage.getItem('atlas-globe:onmap')));
  check(allCities && /all six.*\(0\/6\)/.test(toPlace) && /Show the answers\?/.test(asked.text) && !asked.done && !kept.done && kept.check && !kept.asking && i.done && !i.solved && st.played === 2 && st.solved === 1,
    `Cities: six of Mexico's cities; "${toPlace}"; Give up asks first ("${asked.text}"), Keep playing goes back, then the answers (played ${st.played}, solved ${st.solved})`);
  // The puzzle of the day, from the Map games panel.
  await F(() => window.atlas.onmap.stop());
  await F(() => window.atlas.play.openMenu());
  await page.waitForTimeout(1500);
  const inGames = await F(() => !!document.querySelector('.play-daily [data-onmap="daily"]'));
  await page.tap('.play-daily [data-onmap="daily"]');
  await page.waitForTimeout(3000);
  i = await info();
  await F(() => window.atlas.onmap.reveal());
  const day = await F(() => { const d = JSON.parse(localStorage.getItem('atlas-globe:onmap')).dailies; const k = Object.keys(d)[0]; return { k, v: d[k] }; });
  check(inGames && i.day && i.items.length === 6 && day.v && day.v.scope === i.scope && day.v.tries === 0, `the puzzle of the day from the Map games panel: ${i.scope} (${i.items.map((x) => x.name).slice(0, 3).join(', ')}…), kept`);
  await F(() => window.atlas.onmap.stop());
  check(!errors.length, `no page errors on a phone${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();

  // On a computer: no names under the pointer during a game, and a name dragged onto the map.
  const d = await open({ viewport: { width: 1280, height: 800 } }, '#p=globe&l=political&lang=en');
  await d.page.evaluate(() => window.atlas.onmap.start({ scope: 'MEX', mix: 'all', seed: 3 }));
  await d.page.waitForTimeout(3000);
  const di = await d.page.evaluate(() => window.atlas.onmap.info);
  const target = di.items[1];
  const pts = await d.page.evaluate((at) => { const v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(at[0], at[1]); const b = document.querySelector('[data-item="1"]').getBoundingClientRect(); return { to: [r.left + p[0], r.top + p[1]], from: [b.left + b.width / 2, b.top + b.height / 2] }; }, target.at);
  await d.page.mouse.move(pts.to[0], pts.to[1]);
  await d.page.waitForTimeout(400);
  const tip = await d.page.evaluate(() => document.querySelector('.tooltip')?.hidden ?? true);
  await d.page.mouse.move(pts.from[0], pts.from[1]);
  await d.page.mouse.down();
  await d.page.mouse.move(pts.from[0] + 30, pts.from[1] + 20, { steps: 4 });
  await d.page.mouse.move(pts.to[0], pts.to[1], { steps: 8 });
  await d.page.mouse.up();
  await d.page.waitForTimeout(500);
  const dg = await d.page.evaluate(() => window.atlas.onmap.info);
  check(tip && dg.items[1].given === target.i, `on a computer: no name under the pointer during the game; ${target.name} dragged onto its place`);
  await d.page.evaluate(() => window.atlas.onmap.stop());
  await d.ctx.close();

  // In Spanish.
  const s = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es');
  await s.page.evaluate(() => window.atlas.onmap.openPanel());
  await s.page.waitForTimeout(1500);
  const esPanel = await s.page.evaluate(() => ({ title: document.querySelector('.sheet:not([hidden]) .sheet-title')?.textContent ?? '', mixes: [...document.querySelectorAll('[data-onmap="mixes"] .chip')].map((b) => b.textContent).join(' / ') }));
  await s.page.evaluate(() => window.atlas.onmap.start({ scope: 'MEX', mix: 'all', seed: 5 }));
  await s.page.waitForTimeout(2500);
  const esCard = await s.page.evaluate(() => ({ text: window.atlas.play.host.card.textContent, items: window.atlas.onmap.info.items.map((x) => x.name) }));
  await s.page.evaluate(() => window.atlas.onmap.stop());
  check(/Ponlo en el mapa/.test(esPanel.title) && /Naturaleza/.test(esPanel.mixes) && /toca su lugar entre los grises/i.test(esCard.text) && /México/.test(esCard.text), `en español: ${esPanel.title} (${esPanel.mixes}); "${esCard.text.slice(0, 90)}…"`);
  check(!s.errors.length && !d.errors.length, `no page errors on a computer or in Spanish${[...s.errors, ...d.errors].length ? ': ' + [...s.errors, ...d.errors].join(' | ') : ''}`);
  await s.ctx.close();
}

// 40. Today (v0.37.0), on a phone: every daily in one place. The bottom bar has Today (with a dot while something is
// left today) among Filters, Globe, Time, Space and More. Its panel: today's date, "0 of 18 done" (17 before v0.67.0, 16 before v0.38.0's
// country of the day), the Daily
// challenge, Master the world's goal, Fill the map's region of the day, Put it on the map's puzzle of the day, the 12
// map games' puzzles as tiles, On this day. A map game's puzzle played from its tile and the region of the day filled
// from its line are marked done; Share my day puts them in one message. The Map games panel lists all 16 games. In
// Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const dock = await F(() => [...document.querySelectorAll('.dock-btn')].map((b) => ({ id: b.dataset.dock, text: b.textContent.replace(/\d+$/, ''), dot: !!b.querySelector('.dock-dot') })));
  const fitsDock = await F(() => [...document.querySelectorAll('.dock-label')].every((l) => l.scrollWidth <= l.clientWidth + 1));
  check(dock.map((d) => d.text).join() === 'Map,Explore,Today,Learn,Play' && dock.find((d) => d.id === 'today')?.dot && fitsDock,
    `the bottom bar: ${dock.map((d) => d.text + (d.dot ? ' •' : '')).join(' · ')} (v0.41.1's five tabs fit on a phone; a dot on Today while something is left)`);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const read = () => F(() => ({
    open: window.atlas.shell.sheet.isOpen('today'),
    head: document.querySelector('[data-today="head"]')?.textContent ?? '',
    main: [...document.querySelectorAll('[data-today="main"] [data-today-item]')].map((x) => x.dataset.todayItem),
    tiles: [...document.querySelectorAll('[data-today="games"] .today-tile')].map((x) => ({ id: x.dataset.todayItem, done: x.classList.contains('done'), mark: x.querySelector('.today-tile-mark')?.textContent ?? '' })),
    read: !!document.querySelector('.today-panel [data-today-item="onthisday"]'),
    share: !document.querySelector('[data-today="share"]')?.disabled,
  }));
  let t = await read();
  check(t.open && /0 of 18 done/.test(t.head) && t.main.join() === 'daily,master,fill,states,onmap' && t.tiles.length === 13 && t.tiles.every((x) => !x.done) && t.read && !t.share,
    `Today: "${t.head.replace(/Share my day.*/, '').trim()}"; ${t.main.join(', ')}; ${t.tiles.length} map games; On this day; Share my day waits for something done`);
  // A map game's puzzle from its tile: Climate detective, a pin on each city.
  await page.tap('[data-today-item="game-climate"]');
  await page.waitForFunction(() => !!window.atlas.play.climate.info, null, { timeout: 20000 }).catch(() => {});
  const n = await F(() => window.atlas.play.climate.info?.n ?? 0);
  for (let k = 0; k < n; k++) {
    await F(() => { const p = window.atlas.play.climate; const at = p.info.at; p.tap(at[Math.floor(at.length / 2)]); p.confirm(); });
    await page.waitForTimeout(200);
    await F(() => window.atlas.play.climate.next());
  }
  const climateDay = await F(() => !!window.atlas.play.climate.info?.done);
  await F(() => window.atlas.play.host.close());
  // The region of the day, from its line.
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  await page.tap('[data-today-item="fill"]');
  await page.waitForTimeout(2500);
  await F(async () => { const f = window.atlas.fill; for (let k = 0; k < 40 && !f.info?.done; k++) { if (f.info.ans) f.next(); else f.answer(f.info.cur.id); } });
  await F(() => window.atlas.fill.stop());
  await page.waitForTimeout(400);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  t = await read();
  const climate = t.tiles.find((x) => x.id === 'game-climate');
  const fillDone = await F(() => document.querySelector('[data-today-item="fill"]')?.classList.contains('done'));
  const dot = await F(() => !!document.querySelector('[data-dock="today"] .dock-dot'));
  const text = await F(() => window.atlas.today.shareText());
  check(climateDay && climate?.done && /✓/.test(climate.mark) && fillDone && /2 of 18 done/.test(t.head) && t.share && dot
    && /2\/18/.test(text) && /Region of the day: ★ \d+\/\d+/.test(text) && /🎮 \S+ \d/.test(text),
    `played from Today${[climateDay, climate?.done, fillDone, t.share, dot].every(Boolean) ? '' : ` (${JSON.stringify({ climateDay, tile: climate?.done, fillDone, share: t.share, dot })})`}: Climate detective (${climate?.mark}) and the region of the day, both ticked; "${t.head.replace(/Share my day.*/, '').trim()}"; the dot stays (16 left); Share my day: "${text.split('\n').slice(0, 3).join(' / ')}"`);
  // On this day opens from its card; Your progress from the head.
  await page.tap('[data-today-item="onthisday"]');
  await page.waitForTimeout(1500);
  const otd = await F(() => window.atlas.shell.sheet.isOpen('onthisday'));
  // (On a phone a panel covers the bottom bar: it closes first.)
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(400);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(1500);
  await page.tap('[data-today="progress"]');
  await page.waitForTimeout(800);
  const prog = await F(() => window.atlas.shell.sheet.isOpen('progress'));
  // The Map games panel: all 16 games.
  await F(() => window.atlas.play.openMenu());
  await page.waitForTimeout(1500);
  const games = await F(() => [...document.querySelectorAll('[data-game-open]')].map((x) => x.dataset.gameOpen));
  check(otd && prog && games.length === 16 && games.includes('fill') && games.includes('where') && games.includes('onmap'), `On this day and Your progress open from Today; the Map games panel lists all ${games.length} games (with Fill the map and Put it on the map)`);
  check(!errors.length, `no page errors in Today's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  // In Spanish.
  await page.goto(url + '?r=40#p=globe&l=political&lang=es', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const es = await F(() => ({ title: document.querySelector('.sheet:not([hidden]) .sheet-title')?.textContent ?? '', head: document.querySelector('[data-today="head"]')?.textContent ?? '', secs: [...document.querySelectorAll('.today-panel .sec-title')].map((x) => x.textContent), dock: document.querySelector('[data-dock="today"]')?.textContent ?? '' }));
  check(es.title === 'Hoy' && es.dock === 'Hoy' && /2 de 18 hechos/.test(es.head) && /^[A-ZÁÉÍÓÚ]/.test(es.head) && !/ De /.test(es.head) && es.secs.some((x) => /Los retos de hoy/.test(x)) && es.secs.some((x) => /Juegos en el mapa · 1\/13/.test(x)),
    `en español: ${es.title}; "${es.head.replace(/Compartir mi día.*/, '').trim()}"; ${es.secs.join(' / ')}`);
  await ctx.close();
}

// 41. Reminders (v0.37.1), on a phone: a 🔔 switch in each daily game. The first one asks the time (19:00 at
// first, here 18:30); here (not an installed Android app) the reminder is a daily calendar event, downloaded as an
// .ics file. The next switch does not ask again. Today shows them; the service worker (imported into the app's)
// reads what the page leaves in Cache Storage and shows one quiet notification about one not done yet, then not
// again that day; a tap opens Today (#today=1, or a message to the open app). Settings turns them all off. In Spanish.
{
  // Notifications need the full Chromium (in its new headless mode): the headless shell has none.
  const full = await chromium.launch({ channel: 'chromium', args: ['--disable-accelerated-2d-canvas'] });
  { const plain = full.newContext.bind(full); full.newContext = (o = {}) => plain({ colorScheme: 'dark', ...o }); }
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en', full);
  const F = (fn, arg) => page.evaluate(fn, arg);
  const row = (id) => `[data-remind="${id}"]`;
  // Master the world: one switch per deck.
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1500);
  const m0 = await F(() => ({ cap: !!document.querySelector('[data-remind="master:capitals"]'), on: document.querySelector('[data-remind="master:capitals"] .switch-input')?.checked, label: document.querySelector('[data-remind="master:capitals"] .switch-label')?.textContent }));
  await page.tap(`${row('master:capitals')} .switch`);
  await page.waitForTimeout(400);
  const ask = await F(() => ({ q: document.querySelector('.remind-ask-q')?.textContent ?? '', time: document.querySelector('[data-remind="time"]')?.value }));
  await page.fill('[data-remind="time"]', '18:30');
  await page.tap('[data-remind="ok"]');
  await page.waitForTimeout(800);
  const m1 = await F(() => ({ on: document.querySelector('[data-remind="master:capitals"] .switch-input')?.checked, cal: document.querySelector('[data-remind="master:capitals"] [data-remind="calendar"]')?.textContent ?? '', route: window.atlas.reminders.route, st: JSON.parse(localStorage.getItem('atlas-globe:reminders') || '{}') }));
  check(m0.cap && !m0.on && /Remind me to practise capitals/.test(m0.label) && /At what time/.test(ask.q) && ask.time === '19:00' && m1.on && m1.route === 'cal' && /Add to my calendar \(6:30\sPM\)/.test(m1.cal) && m1.st.time === '18:30' && m1.st.chosen.join() === 'master:capitals',
    `Master the world: "${m0.label}"; the first one asks "${ask.q}" (${ask.time} at first); on at 18:30, and here it offers "${m1.cal}"`);
  // The calendar file.
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }).catch(() => null), page.tap('[data-remind="calendar"]')]);
  const icsText = dl ? fs.readFileSync(await dl.path(), 'utf8') : '';
  await page.waitForTimeout(400);
  const hint = await F(() => document.querySelector('[data-remind="master:capitals"] .remind-hint')?.textContent ?? '');
  const flat = icsText.replace(/\r\n /g, '');
  check(dl?.suggestedFilename() === 'mundora-reminder.ics' && /RRULE:FREQ=DAILY/.test(flat) && /DTSTART:\d{8}T183000\r\n/.test(flat) && /TRIGGER:PT0M/.test(flat) && /DESCRIPTION:Capitals\\n/.test(flat) && /URL:\S+#today=1/.test(flat) && /In your calendar, every day at 6:30\sPM/.test(hint),
    `the calendar reminder: ${dl?.suggestedFilename()}, every day at 18:30 with an alert and the link to Today; then "${hint.replace(/ · change$/, '')}"`);
  // The next switch, in Fill the map: no question this time.
  await F(() => window.atlas.fill.openPanel());
  await page.waitForTimeout(1500);
  await page.tap(`${row('fill')} .switch`);
  await page.waitForTimeout(800);
  const f1 = await F(() => ({ on: document.querySelector('[data-remind="fill"] .switch-input')?.checked, ask: !!document.querySelector('[data-remind="fill"] .remind-ask'), hint: document.querySelector('[data-remind="fill"] .remind-hint')?.textContent ?? '' }));
  const others = await F(async () => {
    const out = {};
    await window.atlas.onmap.openPanel(); await new Promise((r) => setTimeout(r, 800)); out.onmap = !!document.querySelector('[data-remind="onmap"]');
    await window.atlas.play.openMenu(); await new Promise((r) => setTimeout(r, 800)); out.games = !!document.querySelector('[data-remind="games"]');
    window.atlas.learn.openQuizMenu(); await new Promise((r) => setTimeout(r, 800)); out.daily = !!document.querySelector('[data-remind="daily"]');
    return out;
  });
  check(f1.on && !f1.ask && /In your calendar/.test(f1.hint) && others.onmap && others.games && others.daily,
    `Fill the map's switch turns on without asking again (${f1.hint.replace(/ · change$/, '')}); switches in Put it on the map, Map games and the Daily challenge too`);
  // Today.
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(300);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const line = await F(() => document.querySelector('[data-today="reminders"]')?.textContent ?? '');
  // What the service worker reads.
  await page.waitForTimeout(500);
  const snap = await F(async () => { await window.atlas.reminders.sync(); const c = await caches.open('atlas-reminders'); const r = await c.match('reminders.json'); return r ? r.json() : null; });
  const today = await F(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const days = Object.keys(snap?.days ?? {});
  check(/Capitals, Region of the day · 6:30\sPM/.test(line) && snap && snap.time === '18:30' && snap.chosen.join() === 'master:capitals,fill' && !snap.off && days.length === 8 && days[0] === today
    && /Fill the map/.test(snap.days[today]?.fill?.t ?? '') && /·/.test(snap.days[today]?.fill?.b ?? '') && /Capitals/.test(snap.days[today]?.['master:capitals']?.t ?? '') && /#today=1$/.test(snap.url),
    `Today: "${line}"; the worker's copy: ${snap?.chosen?.join(', ')} at ${snap?.time}, words for ${days.length} days ("${snap?.days?.[today]?.fill?.t}: ${snap?.days?.[today]?.fill?.b}")`);
  // The reminders' panel, from Today's line: every switch, and how they reach you said once (one calendar event).
  await page.tap('[data-today="reminders"]');
  await page.waitForTimeout(1200);
  const pnl = await F(() => ({ open: window.atlas.shell.sheet.isOpen('reminders'), rows: [...document.querySelectorAll('.remind-panel .remind-row')].map((r) => `${r.dataset.remind}${r.querySelector('.switch-input')?.checked ? '+' : ''}`), how: document.querySelectorAll('.remind-panel [data-remind="how"]').length, inRows: document.querySelectorAll('.remind-panel .remind-row .remind-hint').length, change: document.querySelectorAll('.remind-panel [data-remind="change"]').length, text: document.querySelector('.remind-panel [data-remind="how"]')?.textContent ?? '' }));
  check(pnl.open && pnl.rows.join() === 'daily,master:capitals+,master:flags,master:countries,master:states,master:outlines,master:cities,master:landmarks,master:nature,fill+,states,onmap,games' && pnl.how === 1 && pnl.inRows === 0 && pnl.change === 0 && /In your calendar, every day at 6:30\sPM$/.test(pnl.text),
    `the reminders' panel from Today: ${pnl.rows.join(', ')} (+ on); how they reach you said once: "${pnl.text}"`);
  await F(() => window.atlas.shell.sheet.close());
  // The service worker: one quiet notification, then none again today.
  await ctx.grantPermissions(['notifications']);
  await F(async () => { await navigator.serviceWorker?.ready; });
  const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 20000 }).catch(() => null);
  const shown = sw ? await sw.evaluate(async () => {
    const R = self.atlasReminders;
    if (!R) return { has: false };
    const d = new Date(); d.setHours(18, 40, 0, 0);
    const a = await R.remind(d), b = await R.remind(d);
    const list = await self.registration.getNotifications({ tag: R.TAG });
    return { has: true, a: a && { id: a.id, title: a.title, body: a.body }, b, n: list.length, title: list[0]?.title, silent: list[0]?.silent };
  }).catch((e) => ({ err: String(e) })) : { none: true };
  check(shown.has && shown.a?.id === 'master:capitals' && !shown.b && shown.n === 1 && shown.silent === true,
    `the service worker: "${shown.a?.title}: ${shown.a?.body}"; quiet; not a second one today${shown.has ? '' : ` (${JSON.stringify(shown)})`}`);
  // Played today: done for the worker too; then it picks one not done. (A third reminder, Put it on the map, stays
  // undone: the region of the day's answers can count for a Master the world deck too, as practising it.)
  await F(() => window.atlas.onmap.openPanel());
  await page.waitForTimeout(1200);
  await page.tap(`${row('onmap')} .switch`);
  await page.waitForTimeout(500);
  await F(() => window.atlas.shell.sheet.close());
  await F(() => window.atlas.fill.startDaily());
  await page.waitForTimeout(2500);
  await F(async () => { const f = window.atlas.fill; for (let k = 0; k < 40 && !f.info?.done; k++) { if (f.info.ans) f.next(); else f.answer(f.info.cur.id); } });
  await F(() => window.atlas.fill.stop());
  const after = await F(async () => { await window.atlas.reminders.sync(); const c = await caches.open('atlas-reminders'); return (await c.match('reminders.json')).json(); });
  const next = sw ? await sw.evaluate((st) => { const d = new Date(); d.setHours(19, 0, 0, 0); return self.atlasReminders.choose(st, d, null)?.id ?? null; }, after) : null;
  const left = (after.chosen ?? []).filter((id) => after.done?.[id] !== today);
  check(after.chosen?.join() === 'master:capitals,fill,onmap' && after.done?.fill === today && !after.done?.onmap && next === left[0] && next !== 'fill',
    `the region of the day played: done for the worker (${JSON.stringify(after.done)}); it reminds of ${next} instead (not done: ${left.join(', ')})`);
  // A tap: the open app is told to open Today; a link opens it too.
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(300);
  const told = sw ? await sw.evaluate(async () => { const all = await self.clients.matchAll({ type: 'window' }); all.forEach((c) => c.postMessage({ type: 'atlas-open-today' })); return all.length; }) : 0;
  await page.waitForTimeout(2500);
  const viaMsg = await F(() => window.atlas.shell.sheet.isOpen('today'));
  await page.goto(url + '?r=41#today=1&lang=en', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const viaLink = await F(() => window.atlas.shell.sheet.isOpen('today'));
  check(told > 0 && viaMsg && viaLink, `a tap on the notification opens Today: in the open app (${told} told) and from the link (#today=1)`);
  // Settings: one switch for all.
  await F(() => window.atlas.shell.openSettings(true));
  await page.waitForTimeout(800);
  const set0 = await F(() => document.querySelector('[data-settings="reminders"]')?.textContent ?? '');
  await page.tap('[data-settings="reminders"] .switch');
  await page.waitForTimeout(600);
  const offSnap = await F(async () => { const c = await caches.open('atlas-reminders'); return (await c.match('reminders.json')).json(); });
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(300);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const offLine = await F(() => document.querySelector('[data-today="reminders"]')?.textContent ?? '');
  const offChoice = sw ? await sw.evaluate((st) => { const d = new Date(); d.setHours(19, 0, 0, 0); return self.atlasReminders.choose(st, d, null); }, offSnap) : 'no worker';
  check(/Reminders \(🔔 in each game\)/.test(set0) && /Capitals, Region of the day, Put it on the map/.test(set0) && offSnap.off === true && offChoice === null && /Reminders are off/.test(offLine),
    `Settings: one switch (${set0.slice(0, 60)}…); off, the worker shows nothing and Today says "${offLine.replace(/change$/, '').trim()}"`);
  check(!errors.length, `no page errors in the reminders' checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // In Spanish, a new phone: the first switch asks, in Spanish.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es', full);
  await es.page.evaluate(() => window.atlas.master.openPanel());
  await es.page.waitForTimeout(1500);
  await es.page.tap('[data-remind^="master:"] .switch').catch(() => {});
  const lbl = await es.page.evaluate(() => ({ cap: document.querySelector('[data-remind^="master:"] .switch-label')?.textContent ?? '', q: document.querySelector('.remind-ask-q')?.textContent ?? '', ok: document.querySelector('[data-remind="ok"]')?.textContent ?? '' }));
  await es.page.tap('[data-remind="cancel"]').catch(() => {});
  await es.page.waitForTimeout(300);
  const stillOff = await es.page.evaluate(() => !document.querySelector('[data-remind^="master:"] .switch-input')?.checked && !JSON.parse(localStorage.getItem('atlas-globe:reminders') || '{"chosen":[]}').chosen.length);
  check(/Recuérdame practicar/.test(lbl.cap) && /¿A qué hora\?/.test(lbl.q) && lbl.ok === 'Recuérdamelo' && stillOff, `en español: "${lbl.cap}"; "${lbl.q}" · ${lbl.ok}; «Ahora no» leaves it off`);
  await es.ctx.close();
  await full.close();
}

// 42. Fill the states (v0.38.0), on a phone: Fill the map's panel has The world and States. Under States: the country
// of the day, a country (the twelve with capitals first), and what to fill it with (names; capitals and biggest
// first for the twelve: Mexico 32, 31 by capital; France by name only). Mexico by capital: the map's own state names
// hidden, a miss says which state it was and where in Mexico the one asked is, then a circle; a real tap on the
// next; filled to the end, the map kept, Next country, the badges. The country of the day from Today. In Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => window.atlas.fill.openPanel());
  await page.waitForTimeout(1500);
  await page.tap('[data-fill="mode"] .seg-btn:nth-child(2)');
  await page.waitForTimeout(1500);
  const p0 = await F(() => ({
    daily: !!document.querySelector('[data-states="daily"]'), bell: !!document.querySelector('[data-remind="states"]'),
    country: document.querySelector('[data-states="country"]')?.value, n: document.querySelectorAll('[data-states="country"] option').length,
    groups: [...document.querySelectorAll('[data-states="country"] optgroup')].map((g) => g.children.length),
    cats: [...document.querySelectorAll('[data-scat]')].map((b) => `${b.dataset.scat}:${b.querySelector('.mw-cont-n')?.textContent}`),
  }));
  await page.selectOption('[data-states="country"]', 'FRA');
  await page.waitForTimeout(1500);
  const fra = await F(() => [...document.querySelectorAll('[data-scat]')].map((b) => b.dataset.scat).join());
  await page.selectOption('[data-states="country"]', 'MEX');
  await page.waitForTimeout(1200);
  check(p0.daily && p0.bell && p0.country === 'MEX' && p0.n === 48 && p0.groups.join() === '12,36' && p0.cats.join() === 'names:0/32,capitals:0/31,people:0/32,area:0/32' && fra === 'names',
    `States in Fill the map: the country of the day (and its 🔔), ${p0.n} countries (${p0.groups.join(' with capitals, ')} by name), Mexico: ${p0.cats.join(', ')}; France: ${fra}`);
  // Mexico by capital.
  await page.tap('[data-scat="capitals"]');
  await page.waitForTimeout(2500);
  const g0 = await F(() => ({ info: window.atlas.fill.states.info, labels: window.atlas.app.renderer.regionLabels, title: document.querySelector('.play-card .tool-head strong')?.textContent ?? '' }));
  const cur = g0.info.cur.id;
  const wrong = g0.info.ids.filter((x) => x !== cur);
  await F((w) => window.atlas.fill.states.answer(w), wrong[0]);
  await page.waitForTimeout(300);
  const m1 = await F(() => ({ miss: document.querySelector('[data-states="miss"]')?.textContent ?? '', hint: document.querySelector('[data-states="hint"]')?.textContent ?? '' }));
  await F((w) => window.atlas.fill.states.answer(w), wrong[1]);
  await page.waitForTimeout(300);
  const m2 = await F(() => document.querySelector('[data-states="hint"]')?.textContent ?? '');
  await F((id) => window.atlas.fill.states.answer(id), cur);
  await page.waitForTimeout(300);
  const a1 = await F(() => ({ ans: window.atlas.fill.states.info.ans, fb: document.querySelector('[data-states="feedback"]')?.textContent ?? '' }));
  check(g0.info.cat === 'capitals' && g0.info.ids.length === 31 && /Tap the state whose capital is \S/.test(g0.info.prompt) && g0.labels === false && /Capitals · .*Mexico/.test(g0.title)
    && /^That is /.test(m1.miss) && /It is in (the (north|south|east|west|middle|north-east|north-west|south-east|south-west)) of Mexico/.test(m1.hint) && /inside the circle/.test(m2)
    && a1.ans?.ok && a1.ans.stars === 1 && /🏛️/.test(a1.fb),
    `Mexico by capital: "${g0.info.prompt}" (the map's own state names hidden); a miss: "${m1.miss}" ${m1.hint}; then ${m2.replace('💡 ', '')}; right at the third: "${a1.fb}"`);
  // A real tap on the next one.
  await F(() => window.atlas.fill.states.next());
  await page.waitForTimeout(1500);
  const n1 = await F(() => window.atlas.fill.states.info);
  const pt = await F((at) => window.atlas.app.renderer.view.project(at[0], at[1]), n1.at[n1.cur.id]);
  if (pt) await page.touchscreen.tap(pt[0], pt[1]);
  await page.waitForTimeout(500);
  const n2 = await F(() => window.atlas.fill.states.info);
  check(n2.ans?.id === n1.cur.id && n2.ans?.ok && n2.ans.stars === 3, `a real tap on ${n1.cur.name} fills it in, ★★★`);
  // To the end.
  await F(async () => { const g = window.atlas.fill.states; for (let k = 0; k < 400 && !g.info.done; k++) { if (g.info.ans) g.next(); else g.answer(g.info.cur.id); } });
  await page.waitForTimeout(1500);
  const d = await F(() => ({
    done: document.querySelector('[data-states="done"]')?.textContent ?? '', next: document.querySelector('[data-states="next-country"]')?.textContent ?? '',
    saved: Object.keys(JSON.parse(localStorage.getItem('atlas-globe:fill') || '{}').states?.['MEX:capitals'] ?? {}).length,
    feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [],
  }));
  await F(() => window.atlas.fill.states.stop());
  await page.waitForTimeout(500);
  const back = await F(() => window.atlas.app.renderer.regionLabels);
  check(/Mexico is filled in!/.test(d.done) && /Next: United States/.test(d.next) && d.saved === 31 && d.feats.includes('states-country') && d.feats.includes('states-capitals') && back === true,
    `filled to the end: "${d.done}", ${d.next}; the map kept (${d.saved} states); badges ${d.feats.filter((x) => x.startsWith('states')).join(', ')}; the map's state names back after`);
  // The country of the day, from Today.
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const line = await F(() => document.querySelector('[data-today-item="states"]')?.textContent ?? '');
  await page.tap('[data-today-item="states"]');
  await page.waitForTimeout(3000);
  const dy = await F(() => window.atlas.fill.states.info);
  await F(async () => { const g = window.atlas.fill.states; for (let k = 0; k < 400 && !g.info.done; k++) { if (g.info.ans) g.next(); else g.answer(g.info.cur.id); } });
  await page.waitForTimeout(800);
  const today = await F(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const rec = await F((t) => JSON.parse(localStorage.getItem('atlas-globe:fill') || '{}').stateDailies?.[t] ?? null, today);
  await F(() => window.atlas.fill.states.stop());
  await page.waitForTimeout(400);
  await page.tap('[data-dock="today"]');
  await page.waitForTimeout(2500);
  const doneLine = await F(() => document.querySelector('[data-today-item="states"]')?.classList.contains('done'));
  check(/Country of the day/.test(line) && dy?.daily === today && rec && rec.a3 === dy.a3 && rec.n === dy.ids.length * 3 && doneLine,
    `the country of the day from Today ("${line.replace(/\s+/g, ' ').trim()}"): ${dy?.a3} by ${dy?.cat}, ${dy?.ids.length} states, kept (★ ${rec?.s}/${rec?.n}) and ticked`);
  check(!errors.length, `no page errors in Fill the states${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // In Spanish: Argentina by capital.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es');
  await es.page.evaluate(() => window.atlas.fill.states.start({ a3: 'ARG', cat: 'capitals' }));
  await es.page.waitForTimeout(2500);
  const esq = await es.page.evaluate(() => ({ prompt: window.atlas.fill.states.info?.prompt ?? '', n: window.atlas.fill.states.info?.ids.length }));
  check(/^Toca la provincia cuya capital es \S/.test(esq.prompt) && esq.n === 23, `en español: "${esq.prompt}" (${esq.n} provincias: la Ciudad de Buenos Aires es una ciudad propia)`);
  await es.ctx.close();
}

// 43. State capitals (v0.38.1), on a phone: Master the world's fourth deck. Its panel: progress by country (the twelve),
// a country to play (or all twelve), its 🔔, no Your world or territories, "Country by country". Learn in Chile: the
// region outlined with its dots, its capital picked, the map's own state names hidden. Fill the states' capitals count
// in the deck. A known region's capital tapped on the map for real; one asked the other way round ("Valparaíso is the
// capital of…", four Chilean regions); the last of Chile's mastered: its badge. In Spanish, Argentina's provinces.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1200);
  await page.tap('[data-master-deck="states"]');
  await page.waitForTimeout(1500);
  const p0 = await F(() => ({
    decks: document.querySelector('[data-master="deck-title"]')?.textContent ?? '', hint: !!document.querySelector('[data-master="states-hint"]'),
    bell: !!document.querySelector('[data-remind="master:states"]'), rows: [...document.querySelectorAll('.mw-cont')].map((r) => `${r.dataset.scope}:${r.querySelector('.mw-cont-n')?.textContent}`),
    scope: document.querySelector('[data-master="sscope"]')?.value, n: document.querySelectorAll('[data-master="sscope"] option').length,
    world: /Your world/.test(document.querySelector('.mw-panel')?.textContent ?? ''), terr: /territories/.test(document.querySelector('.mw-panel')?.textContent ?? ''),
    order: [...document.querySelectorAll('[data-master="order"] option')].find((o) => o.value === 'continent')?.textContent,
    learn: document.querySelector('[data-master="mode-learn"] .mode-desc')?.textContent ?? '',
  }));
  check(/📍State capitals/.test(p0.decks) && p0.hint && p0.bell && p0.rows.length === 12 && p0.rows[0] === 'MEX:0/31' && p0.rows.includes('CHL:0/16') && p0.scope === 'MEX' && p0.n === 13 && !p0.world && !p0.terr && p0.order === 'Country by country' && /0 due today · 5 new/.test(p0.learn),
    `the State capitals deck: ${p0.decks}; progress by country (${p0.rows.slice(0, 3).join(', ')}…); Mexico of ${p0.n} choices; its 🔔; "${p0.order}"; no Your world or territories`);
  // Learn in Chile.
  await page.selectOption('[data-master="sscope"]', 'CHL');
  await page.waitForTimeout(600);
  await page.tap('[data-master="mode-learn"]');
  await page.waitForTimeout(2500);
  const q0 = await F(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '', opts: [...document.querySelectorAll('[data-master="opt"]')].map((b) => b.textContent), labels: window.atlas.app.renderer.regionLabels }));
  await F(() => window.atlas.master.choose('0'));
  await page.waitForTimeout(400);
  const a0 = await F(() => ({ fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '', card: window.atlas.master.info?.card, ok: window.atlas.master.info?.ok }));
  check(q0.info?.deck === 'states' && q0.info.scope === 'CHL' && q0.info.n === 5 && q0.info.q.id.startsWith('CHL|') && q0.info.q.step === 'pick' && /^What is the capital of \S/.test(q0.prompt) && q0.opts.includes(q0.info.q.places[0].en) && q0.labels === false
    && a0.ok && a0.card?.right === 1 && new RegExp(`^✅ ${q0.info.q.places[0].en} · the capital of `).test(a0.fb),
    `Learn in Chile: "${q0.prompt}" among ${q0.opts.join(', ')} (the map's state names hidden); right: "${a0.fb}"`);
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(400);
  // Fill the states' capitals count in the deck.
  await F(() => window.atlas.fill.states.start({ a3: 'CHL', cat: 'capitals' }));
  await page.waitForTimeout(2500);
  const fid = await F(() => window.atlas.fill.states.info.cur.id);
  await F((id) => window.atlas.fill.states.answer(id), fid);
  await page.waitForTimeout(1200);
  const fcard = await F((id) => JSON.parse(localStorage.getItem('atlas-globe:master') || '{}').cards?.states?.[`CHL|${id}`] ?? null, fid);
  await F(() => window.atlas.fill.states.stop());
  await page.waitForTimeout(400);
  check(fcard && fcard.right >= 1, `a capital found in Fill the states counts in the deck (CHL|${fid}: right ${fcard?.right})`);
  // Chile all but mastered: Biobío and Valparaíso right on two earlier days, the rest mastered.
  await F(() => {
    const day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const st = JSON.parse(localStorage.getItem('atlas-globe:master') || '{}');
    const ids = ['AI', 'AN', 'AP', 'AR', 'AT', 'BI', 'CO', 'LI', 'LL', 'LR', 'MA', 'ML', 'NB', 'RM', 'TA', 'VS'].map((x) => `CHL|CL-${x}`);
    st.cards.states = Object.fromEntries(ids.map((id) => [id, id === 'CHL|CL-BI' || id === 'CHL|CL-VS'
      ? { seen: 2, right: 2, wrong: 0, days: [day(-6), day(-3)], ivl: 3, due: id === 'CHL|CL-BI' ? day(-2) : day(-1), lapses: 0 }
      : { seen: 3, right: 3, wrong: 0, days: [day(-30), day(-20), day(-10)], ivl: 20, due: day(10), lapses: 0, mastered: true }]));
    localStorage.setItem('atlas-globe:master', JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  const known = await F(() => Object.keys(JSON.parse(localStorage.getItem('atlas-globe:master')).cards.states).length);
  // Biobío, known: its capital tapped on the map.
  await F(() => window.atlas.master.start('learn', { deck: 'states', scope: 'CHL', reverse: false }));
  await page.waitForTimeout(3000);
  const t0 = await F(() => window.atlas.master.info);
  const pt = await F((at) => window.atlas.app.renderer.view.project(at[0], at[1]), t0.q.places[0].at);
  if (pt) await page.touchscreen.tap(pt[0], pt[1]);
  await page.waitForTimeout(500);
  const t1 = await F(() => ({ ok: window.atlas.master.info?.ok, mastered: window.atlas.master.info?.card?.mastered, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '' }));
  check(known === 16 && t0.q.id === 'CHL|CL-BI' && t0.q.step === 'tap' && t0.n === 2 && t1.ok && t1.mastered && /Concepción/.test(t1.fb),
    `a known region asked on the map: "${t0.q.id}" (${t0.q.step}), its capital's dot tapped for real: "${t1.fb}", mastered`);
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(400);
  // Valparaíso the other way round: the last of Chile, and its badge.
  await F(() => window.atlas.master.start('learn', { deck: 'states', scope: 'CHL', reverse: true }));
  await page.waitForTimeout(3000);
  const r0 = await F(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '', opts: [...document.querySelectorAll('[data-master="opt"]')].map((b) => b.textContent) }));
  await F(() => window.atlas.master.choose('CHL|CL-VS'));
  await page.waitForTimeout(600);
  const r1 = await F(() => ({ fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '', feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [], toast: document.querySelector('.toast')?.textContent ?? '' }));
  check(r0.info?.q.id === 'CHL|CL-VS' && r0.info.q.reverse && /^Valparaíso is the capital of…/.test(r0.prompt) && r0.opts.length === 4 && r0.opts.includes('Valparaíso') && r0.info.q.options.every((o) => o.startsWith('CHL|'))
    && /^✅ Valparaíso · the capital of Valparaíso/.test(r1.fb) && r1.feats.includes('master-states-CHL'),
    `the other way round: "${r0.prompt}" (${r0.opts.join(', ')}); right: "${r1.fb}"; badge ${r1.feats.filter((f) => f.startsWith('master-states')).join()} ${r1.toast}`);
  check(!errors.length, `no page errors in State capitals${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // In Spanish: Argentina's provinces.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es');
  await es.page.evaluate(() => window.atlas.master.openPanel());
  await es.page.waitForTimeout(1200);
  await es.page.tap('[data-master-deck="states"]');
  await es.page.waitForTimeout(1200);
  const esd = await es.page.evaluate(() => document.querySelector('[data-master="deck-title"]')?.textContent ?? '');
  await es.page.evaluate(() => window.atlas.master.start('learn', { deck: 'states', scope: 'ARG' }));
  await es.page.waitForTimeout(2500);
  const esq = await es.page.evaluate(() => ({ prompt: document.querySelector('[data-master="question"]')?.textContent ?? '', id: window.atlas.master.info?.q.id ?? '', title: document.querySelector('.play-card .tool-head strong')?.textContent ?? '' }));
  check(/📍Capitales de estados/.test(esd) && /^¿Cuál es la capital de \S/.test(esq.prompt) && esq.id.startsWith('ARG|') && /Capitales de estados/.test(esq.title), `en español: ${esd}; "${esq.prompt}" (${esq.title})`);
  await es.ctx.close();
}

// 44. Four more decks (v0.39.0), on a phone: Outlines (a country's shape alone, then found on a map with no names),
// Big cities (a gold dot: which city? then "Tap Mexico City" among the dots of its nearest), Landmarks (a World Heritage
// picture: in which country?) and Rivers, mountains and seas (drawn in gold, then "Tap “Danube”" among the rivers near
// it, then typed: "Danubio"). The panel's eight decks, Your world for Outlines only, the seas' names hidden while the
// rivers deck plays, the whole of a deck mastered: its badge. In Spanish.
{
  const day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const known = (days) => ({ seen: days, right: days, wrong: 0, days: Array.from({ length: days }, (_, k) => day(-2 - 3 * k)), ivl: 1, due: day(-1), lapses: 0 });
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1200);
  const decks = await F(() => window.__decks());
  await page.tap('[data-master-deck="outlines"]');
  await page.waitForTimeout(1200);
  const po = await F(() => ({ hint: document.querySelector('[data-master="deck-hint"]')?.textContent ?? '', world: /Your world/.test(document.querySelector('.mw-panel')?.textContent ?? ''), bell: !!document.querySelector('[data-remind="master:outlines"]'), conts: document.querySelectorAll('.mw-cont').length }));
  await page.tap('[data-master="all-decks"]');
  await page.waitForTimeout(400);
  await page.tap('[data-master-deck="cities"]');
  await page.waitForTimeout(1500);
  const pc = await F(() => ({ hint: document.querySelector('[data-master="deck-hint"]')?.textContent ?? '', world: /Your world/.test(document.querySelector('.mw-panel')?.textContent ?? ''), terr: /territories/.test(document.querySelector('.mw-panel')?.textContent ?? ''), bell: !!document.querySelector('[data-remind="master:cities"]'), legend: document.querySelector('.mw-legend')?.textContent ?? '' }));
  check(decks.length === 8 && /Outlines/.test(decks[4]) && /Big cities/.test(decks[5]) && /Landmarks/.test(decks[6]) && /Rivers/.test(decks[7]) && /shape/.test(po.hint) && po.world && po.bell && po.conts === 6
    && /250 best-known cities/.test(pc.hint) && !pc.world && !pc.terr && pc.bell && /250 to meet/.test(pc.legend),
    `the panel's eight decks (${decks.join(' / ')}); Outlines with Your world and its 🔔; Big cities: "${pc.hint.slice(0, 60)}…", ${pc.legend.match(/\d+ to meet/)?.[0]}, no Your world`);
  // A question of each.
  const asked = {};
  for (const [deck, scope] of [['outlines', 'SA'], ['cities', 'SA'], ['landmarks', 'world'], ['nature', 'world']]) {
    await F(({ deck, scope }) => window.atlas.master.start('learn', { deck, scope }), { deck, scope });
    await page.waitForTimeout(3000);
    const q = await F(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '', opts: [...document.querySelectorAll('[data-master="opt"]')].map((b) => b.textContent), shape: !!document.querySelector('[data-master="shape"]'), photo: document.querySelector('[data-master="photo"]')?.getAttribute('src') ?? '', seas: window.atlas.app.renderer.settings.labels.seas }));
    const pick = deck === 'landmarks' ? q.info.q.options.find((o) => o !== q.info.right) : q.info.right;
    await F((v) => window.atlas.master.choose(v), pick);
    await page.waitForTimeout(500);
    const a = await F(() => ({ ok: window.atlas.master.info?.ok, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '', about: document.querySelector('[data-master="about"]')?.textContent ?? '', credit: !!document.querySelector('.mw-credit a') }));
    asked[deck] = { ...q, a };
    await F(() => window.atlas.master.stop());
    await page.waitForTimeout(400);
  }
  const seasBack = await F(() => window.atlas.app.renderer.settings.labels.seas);
  const { outlines: o, cities: c, landmarks: l, nature: n } = asked;
  check(o.info.deck === 'outlines' && o.shape && o.opts.length === 4 && /^Which country has this shape\?/.test(o.prompt) && o.a.ok && /^✅ /.test(o.a.fb),
    `Outlines: "${o.prompt}", the shape in the card, among ${o.opts.join(', ')}: "${o.a.fb}"`);
  check(c.info.deck === 'cities' && /^Which city is this\?/.test(c.prompt) && c.opts.length === 4 && c.a.ok && / · /.test(c.a.fb) && /people/.test(c.a.about),
    `Big cities: "${c.prompt}" among ${c.opts.join(', ')}: "${c.a.fb}" (${c.a.about})`);
  check(l.info.deck === 'landmarks' && /: in which country\?$/.test(l.prompt) && /commons\.wikimedia\.org/.test(l.photo) && l.opts.length === 4 && l.a.ok === false && /it is in /.test(l.a.fb) && /World Heritage site since \d{4}/.test(l.a.about) && l.a.credit,
    `Landmarks: "${l.prompt}" with its picture; a wrong country: "${l.a.fb}" (${l.a.about}); the picture's credit`);
  check(n.info.deck === 'nature' && /^Which [a-z ]+ is this\?/.test(n.prompt) && n.opts.length === 4 && n.a.ok && n.seas === false && seasBack === true,
    `Rivers, mountains and seas: "${n.prompt}" among ${n.opts.join(', ')}: "${n.a.fb}"; the seas' names hidden while it plays, back after`);
  // Known ones: Mexico City and the Danube tapped on the map for real.
  await F((c) => { const st = JSON.parse(localStorage.getItem('atlas-globe:master')); st.cards.cities = { 'mexico-city': c }; st.cards.nature = { n15: c }; st.settings.typing = false; localStorage.setItem('atlas-globe:master', JSON.stringify(st)); }, known(1));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await F(() => window.atlas.master.start('learn', { deck: 'cities', scope: 'world' }));
  await page.waitForTimeout(3500);
  const t0 = await F(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '' }));
  const ptc = await F(() => window.atlas.app.renderer.view.project(-99.13, 19.43));
  if (ptc) await page.touchscreen.tap(ptc[0], ptc[1]);
  await page.waitForTimeout(500);
  const t1 = await F(() => ({ ok: window.atlas.master.info?.ok, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '' }));
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(400);
  await F(() => window.atlas.master.start('learn', { deck: 'nature', scope: 'world' }));
  await page.waitForTimeout(3500);
  const r0 = await F(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '' }));
  const ptr = await F(() => window.atlas.app.renderer.view.project(19.05, 47.5));
  if (ptr) await page.touchscreen.tap(ptr[0], ptr[1]);
  await page.waitForTimeout(500);
  const r1 = await F(() => ({ ok: window.atlas.master.info?.ok, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '' }));
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(400);
  check(t0.info.q.id === 'mexico-city' && t0.info.q.step === 'tap' && t0.prompt === 'Tap Mexico City' && t0.info.q.cands.length >= 5 && t1.ok && /Mexico City · Mexico/.test(t1.fb)
    && r0.info.q.id === 'n15' && r0.info.q.step === 'tap' && r0.prompt === 'Tap “Danube”' && r0.info.q.cands.length >= 4 && r1.ok,
    `known ones tapped on the map for real: "${t0.prompt}" among ${t0.info.q.cands.length} dots: "${t1.fb}"; "${r0.prompt}" among ${r0.info.q.cands.length} rivers: "${r1.fb}"`);
  check(!errors.length, `no page errors in Outlines, Big cities, Landmarks and Rivers, mountains and seas${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
{
  // (A fresh page in Spanish with the seeded deck: the Danube is the last one left.)
  const day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(MENU_HELPER);
  const done = { seen: 3, right: 3, wrong: 0, days: [day(-30), day(-20), day(-10)], ivl: 20, due: day(20), lapses: 0, mastered: true };
  const last = { seen: 2, right: 2, wrong: 0, days: [day(-6), day(-3)], ivl: 3, due: day(-1), lapses: 0 };
  const items = JSON.parse(fs.readFileSync(new URL('../../public/data/master/nature.json', import.meta.url), 'utf8')).items.length;
  const seed = JSON.stringify({ cards: { capitals: {}, flags: {}, countries: {}, states: {}, outlines: {}, cities: {}, landmarks: {}, nature: Object.fromEntries(Array.from({ length: items }, (_, i) => [`n${i}`, i === 15 ? last : done])) }, settings: { deck: 'nature', scope: 'world', sscope: 'MEX', order: 'balanced', speed: 'normal', typing: true, territories: false, sound: false } });
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('atlas-globe:master', s); } }, seed);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#p=globe&l=political&lang=es', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.evaluate(() => window.atlas.master.start('learn', { deck: 'nature', scope: 'world' }));
  await page.waitForTimeout(3500);
  const q = await page.evaluate(() => ({ info: window.atlas.master.info, prompt: document.querySelector('[data-master="question"]')?.textContent ?? '', input: !!document.querySelector('[data-master="type"]') }));
  await page.fill('[data-master="type"]', 'Danubio');
  await page.tap('[data-master="check"]');
  await page.waitForTimeout(800);
  const a = await page.evaluate(() => ({ ok: window.atlas.master.info?.ok, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '', feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [] }));
  check(q.info.q.id === 'n15' && q.info.q.step === 'type' && q.input && /^¿Qué río es este\? Escribe su nombre\./.test(q.prompt) && a.ok && /Danubio/.test(a.fb) && a.feats.includes('master-nature-all'),
    `en español, escrito: "${q.prompt}" → «Danubio»: "${a.fb}"; the last of ${items} mastered: badge ${a.feats.filter((f) => f.startsWith('master-nature')).join()}`);
  check(!errors.length, `no page errors in the four new decks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 45. Hard mode (v0.39.1), on a phone: Big cities' switch takes in every city of a million or more (553) and
// Landmarks' every World Heritage site with a picture (1,112); the cards are the same (what is known stays known).
// The card says Hard; the last of the 553 mastered: the hard badge and the normal deck's.
{
  const day = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const legend = () => F(() => document.querySelector('.mw-legend')?.textContent ?? '');
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1200);
  await page.tap('[data-master-deck="cities"]');
  await page.waitForTimeout(1500);
  const c0 = { legend: await legend(), sw: await F(() => ({ has: !!document.querySelector('[data-master="hard"]'), on: document.querySelector('[data-master="hard"] .switch-input')?.checked, label: document.querySelector('[data-master="hard"] .switch-label')?.textContent ?? '' })) };
  await page.tap('[data-master="hard"] .switch');
  await page.waitForTimeout(2000);
  const c1 = await legend();
  await page.tap('[data-master="all-decks"]');
  await page.waitForTimeout(400);
  await page.tap('[data-master-deck="landmarks"]');
  await page.waitForTimeout(1500);
  const l0 = await legend();
  await page.tap('[data-master="hard"] .switch');
  await page.waitForTimeout(2500);
  const l1 = await legend();
  check(c0.sw.has && !c0.sw.on && /every city of a million/.test(c0.sw.label) && /250 to meet/.test(c0.legend) && /553 to meet/.test(c1) && /300 to meet/.test(l0) && /1112 to meet/.test(l1),
    `hard mode: "${c0.sw.label}": Big cities ${c0.legend.match(/\d+ to meet/)?.[0]} → ${c1.match(/\d+ to meet/)?.[0]}; Landmarks ${l0.match(/\d+ to meet/)?.[0]} → ${l1.match(/\d+ to meet/)?.[0]}`);
  // Every one of the 553 mastered but Tianjin (one of the hard deck's own): answered right, both badges.
  const hardIds = await F(() => fetch('data/master/cities-hard.json').then((r) => r.json()).then((d) => d.cities.map((c) => c[0])));
  await F(({ ids, done, last }) => {
    const st = JSON.parse(localStorage.getItem('atlas-globe:master'));
    st.cards.cities = Object.fromEntries(ids.map((id) => [id, id === 'tianjin' ? last : done]));
    localStorage.setItem('atlas-globe:master', JSON.stringify(st));
  }, { ids: hardIds, done: { seen: 3, right: 3, wrong: 0, days: [day(-30), day(-20), day(-10)], ivl: 20, due: day(20), lapses: 0, mastered: true }, last: { seen: 2, right: 2, wrong: 0, days: [day(-6), day(-3)], ivl: 3, due: day(-1), lapses: 0 } });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await F(() => window.atlas.master.start('learn', { deck: 'cities', scope: 'world' }));
  await page.waitForTimeout(3500);
  const q = await F(() => ({ info: window.atlas.master.info, title: document.querySelector('.play-card .tool-head strong')?.textContent ?? '' }));
  if (q.info?.q?.step === 'tap') { const pt = await F(() => window.atlas.app.renderer.view.project(117.2, 39.13)); if (pt) await page.touchscreen.tap(pt[0], pt[1]); }
  else await F((v) => window.atlas.master.choose(v), q.info?.right);
  await page.waitForTimeout(800);
  const a = await F(() => ({ ok: window.atlas.master.info?.ok, fb: document.querySelector('[data-master="feedback"]')?.textContent ?? '', feats: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').feats ?? [] }));
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(400);
  // Off again: the 250.
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1200);
  await page.tap('[data-master="hard"] .switch');
  await page.waitForTimeout(1500);
  const back = await legend();
  check(q.info?.hard && q.info.q.id === 'tianjin' && /Hard/.test(q.title) && a.ok && /Tianjin/.test(a.fb) && a.feats.includes('master-cities-hard') && a.feats.includes('master-cities-all') && /250 mastered/.test(back),
    `hard Big cities: "${q.title}", Tianjin (${q.info?.q.step}) right: "${a.fb}"; badges ${a.feats.filter((f) => f.startsWith('master-cities')).join(', ')}; off again: ${back.match(/\d+ mastered/)?.[0]} of the 250`);
  check(!errors.length, `no page errors in hard mode${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}


// 46. One look (v0.40.0), on a phone: every text in the main panels is one of the kit's six sizes; the features' tiles
// in the More menu, panel titles and Today (with ✓ or a chevron at the end of each line); the shared result card (Pin
// it to the end); the theme like the phone's, and following it; the hover label gone once a card opens; Master the
// world's deck grid with each emoji over its name.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=10,25,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const SIZES = [11, 12.5, 14, 16, 19, 26];
  const ICONS = [18, 24, 28, 34];
  // The sizes of every element with text of its own in the open panel.
  const sizes = () => F(() => {
    const out = new Map();
    for (const el of document.querySelectorAll('.sheet.open *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      out.set(fs, (out.get(fs) ?? 0) + 1);
    }
    return [...out];
  });
  const off = [];
  for (const [label, open_] of [['Today', () => document.querySelector('[data-dock="today"]').click()], ['Settings', () => window.atlas.shell.openSettings()],
    ['Map games', () => void window.atlas.play.openMenu()], ['Master the world', () => void window.atlas.master.openPanel()], ['Quiz', () => window.atlas.learn.openQuizMenu()]]) {
    await F(open_);
    await page.waitForTimeout(1200);
    for (const [fs, n] of await sizes()) if (!SIZES.includes(fs) && !ICONS.includes(fs)) off.push(`${label}: ${fs}px ×${n}`);
  }
  check(!off.length, `the kit's sizes only (11, 12.5, 14, 16, 19, 26 px; icons 18–34) in Today, Settings, Map games, Master the world and Quiz${off.length ? `: off the kit ${off.join(', ')}` : ''}`);
  // Tiles: every tab's list and the one for you (v0.41.1), a panel's title, Today's lines.
  await F(() => window.atlas.shell.sheet.close());
  const menu = await F(() => { const sh = window.atlas.shell, out = [];
    for (const g of ['map', 'explore', 'learn', 'play', 'me']) { sh.openTab(g); document.querySelectorAll('.menu [data-menu]').forEach((b) => out.push({ id: b.dataset.menu, tile: b.querySelector('.ftile')?.dataset.feature ?? (b.querySelector('.ftile') ? 'plain' : null) })); sh.closeMenu(); }
    return out; });
  await F(() => document.querySelector('[data-dock="today"]').click());
  await page.waitForTimeout(1200);
  const today = await F(() => ({
    title: document.querySelector('.sheet-title .ftile')?.dataset.feature ?? null,
    text: document.querySelector('.sheet-title')?.textContent ?? '',
    lines: [...document.querySelectorAll('[data-today="main"] > .mode-card')].map((c) => ({ id: c.dataset.todayItem, tile: c.querySelector(':scope > .ftile')?.dataset.feature ?? null, end: !!c.querySelector(':scope > .mode-end'), done: c.classList.contains('done') })),
  }));
  check(menu.length >= 30 && menu.every((m) => m.tile && m.tile !== 'plain') && menu.find((m) => m.id === 'master')?.tile === 'master' && menu.find((m) => m.id === 'settings')?.tile === 'settings'
    && today.title === 'today' && today.text === 'Today' && today.lines.length >= 5 && today.lines.every((l) => l.tile && l.end) && today.lines.find((l) => l.id === 'fill')?.tile === 'fill',
    `tiles: every list (${menu.map((m) => `${m.id}:${m.tile}`).join(' ')}); Today's title (${today.title}); its lines ${today.lines.map((l) => `${l.id}:${l.tile}${l.end ? '›' : ''}`).join(' ')}`);
  // The result card: Pin it to the end.
  await F(() => window.atlas.shell.sheet.close());
  await F(() => window.atlas.play.pin.start({ pack: 'capitals' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 });
  for (let i = 0; i < 5; i++) {
    await F((o) => { const g = window.atlas.play.pin, p = g.info.place; g.tap([p[2] + o, p[3]]); g.confirm(); }, [0, 3, 0, 12, 0][i]);
    await F(() => window.atlas.play.pin.next());
  }
  await page.waitForTimeout(600);
  const res = await F(() => {
    const r = document.querySelector('.play-card .result');
    const d = window.atlas.play.pin.info?.done;
    return r && { stars: r.querySelectorAll('.result-stars .on').length, want: d?.stars, score: r.querySelector('.result-score strong')?.textContent, rows: r.querySelectorAll('.result-row').length,
      marks: [...r.querySelectorAll('.result-row')].map((x) => x.classList.contains('ok') ? 'ok' : x.classList.contains('near') ? 'near' : x.classList.contains('miss') ? 'miss' : '?').join(','),
      again: !!r.querySelector('.result-actions [data-game="again"].primary'), share: !!r.querySelector('.result-actions [data-game="share"]'), h: Math.round(r.querySelector('.result-actions .pill')?.getBoundingClientRect().height ?? 0) };
  });
  check(res && res.stars === res.want && res.rows === 5 && /ok/.test(res.marks) && /near|miss/.test(res.marks) && res.again && res.share && res.h >= 44,
    `the result card: ${res?.stars}★ of ${res?.want}, ${res?.score} points, 5 rows (${res?.marks}), Share and Play again ${res?.h}px tall`);
  await F(() => window.atlas.play.pin.stop?.());
  // Master the world's decks (v0.63.0): eight cards, each emoji beside its name, each easy to tap, all inside the panel.
  await F(() => window.atlas.master.openPanel());
  await page.waitForTimeout(1200);
  await F(() => window.__decks());
  await page.waitForTimeout(300);
  const decks = await F(() => [...document.querySelectorAll('[data-master-deck]')].map((b) => { const r = b.getBoundingClientRect(), i = b.querySelector('.mode-icon')?.getBoundingClientRect(), l = b.querySelector('.mode-title')?.getBoundingClientRect(); return i && l ? { h: Math.round(r.height), gap: Math.round(l.left - i.right), w: r.right <= innerWidth + 1 && r.left >= -1 } : null; }));
  check(decks.length === 8 && decks.every((d) => d && d.h >= 44 && d.gap >= 0 && d.gap < 24 && d.w), `the eight decks as cards, each emoji beside its name (${decks.map((d) => d && `${d.h}px/${d.gap}`).join(', ')})`);
  await F(() => window.atlas.shell.sheet.close());
  // The hover label (a mouse over a country) goes when a card opens.
  await F(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: 2.5, lat: 46.5, zoom: 3 }, 0); r.requestRender(); });
  await page.waitForTimeout(800);
  await F(() => { const p = window.atlas.app.renderer.view.project(2.5, 46.5); window.atlas.app.emit('hover', p[0], p[1]); });
  await page.waitForTimeout(200);
  const tipBefore = await F(() => !document.querySelector('.tooltip')?.hidden);
  await F(() => window.atlas.app.select('FRA'));
  await page.waitForTimeout(300);
  const tipAfter = await F(() => !document.querySelector('.tooltip')?.hidden);
  check(tipBefore && !tipAfter, `the hover label hides when a country's card opens (shown before: ${tipBefore}, after: ${tipAfter})`);
  check(!errors.length, `no page errors in the design kit's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 46b. The theme like the phone: a phone in light mode opens light, follows it to dark, and a picked theme stays put.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'], colorScheme: 'light' }, '#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const theme = () => F(() => ({ t: document.documentElement.dataset.theme, auto: window.atlas.app.themeAuto }));
  const a = await theme();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  const b = await theme();
  await F(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(400);
  const seg = await F(() => [...document.querySelectorAll('.sheet .seg')].find((x) => /Like my phone/.test(x.textContent) && /Space|Atlas/.test(x.textContent))?.querySelector('.seg-btn.on')?.textContent ?? '');
  await F(() => window.atlas.app.setTheme('light'));
  await page.waitForTimeout(900); // the app saves its state a moment later
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  const c = await theme();
  check(a.t === 'light' && a.auto && b.t === 'dark' && /Like my phone/.test(seg) && c.t === 'light' && !c.auto,
    `the theme like the phone: light phone → ${a.t}; the phone turns dark → ${b.t}; Settings: "${seg}"; light picked, then a dark phone and a reload → ${c.t}`);
  check(!errors.length, `no page errors in the theme's checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 47. One voice (v0.41.0): in English and in Spanish, no text in the main panels shows a pattern's {0}; plurals agree
// (a day, two days); Settings is Ajustes; the About text; ?pseudo marks every text that goes through the language files.
{
  const PANELS = [
    ['Today', () => document.querySelector('[data-dock="today"]').click()], ['Settings', () => window.atlas.shell.openSettings()],
    ['About', () => window.atlas.shell.openAbout(true)], ['Filters', () => window.atlas.shell.openFilters(true)],
    ['Map games', () => void window.atlas.play.openMenu()], ['Border hop', () => void window.atlas.hop.openMenu()],
    ['Master the world', () => void window.atlas.master.openPanel()], ['Quiz', () => window.atlas.learn.openQuizMenu()],
  ];
  for (const lang of ['en', 'es']) {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, `#p=globe&l=political&c=10,25,1.1&lang=${lang}`);
    const F = (fn, arg) => page.evaluate(fn, arg);
    const raw = [], seen = {};
    for (const [label, open_] of PANELS) {
      await F(open_);
      await page.waitForTimeout(1200);
      const text = await F(() => document.querySelector('.sheet.open')?.innerText ?? '');
      seen[label] = text.length;
      const m = text.match(/\{\d[^}]{0,30}\}?|\{[a-z]+\}/g);
      if (m) raw.push(`${label}: ${m.slice(0, 3).join(' ')}`);
    }
    check(!raw.length && Object.values(seen).every((n) => n > 40), `${lang}: no pattern shows its {0} in ${PANELS.map((x) => x[0]).join(', ')}${raw.length ? ` (shown: ${raw.join('; ')})` : ''}`);
    const t = await F(() => {
      const L = (en, es, ...a) => window.atlas.i18n.L(en, es, ...a);
      const P = ['{0, plural, one {# day} other {# days}} in a row', '{0, plural, one {# día seguido} other {# días seguidos}}'];
      return { one: L(P[0], P[1], 1), two: L(P[0], P[1], 2), settings: window.atlas.i18n.t('settings') };
    });
    await F(() => window.atlas.shell.openAbout(true));
    await page.waitForTimeout(600);
    const about = await F(() => document.querySelector('.about .about-lead')?.textContent ?? '');
    const by = await F(() => document.querySelector('.about [data-about="by"]')?.textContent ?? '');
    const want = lang === 'es' ? { one: '1 día seguido', two: '2 días seguidos', settings: 'Ajustes', about: /^Mundora es el mundo en un solo globo/ }
      : { one: '1 day in a row', two: '2 days in a row', settings: 'Settings', about: /^Mundora is the world on one globe/ };
    check(t.one === want.one && t.two === want.two && t.settings === want.settings && want.about.test(about) && by === (lang === 'es' ? 'Hecho por Diego Valencia.' : 'Made by Diego Valencia.'), `${lang}: plurals "${t.one}", "${t.two}"; "${t.settings}"; About: "${about.slice(0, 50)}…"; ${by}`);
    check(!errors.length, `${lang}: no page errors in the text checks${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  // ?pseudo: the Explore list's labels and a panel's title come out accented and in brackets.
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '?pseudo#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => document.querySelector('[data-dock="explore"]').click());
  await page.waitForTimeout(400);
  const labels = await F(() => [...document.querySelectorAll('.menu .menu-item')].map((b) => b.textContent.trim()).filter(Boolean));
  await F(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(600);
  const title = await F(() => document.querySelector('.sheet-title-text')?.textContent ?? '');
  const marked = labels.filter((x) => /^\[.*\]$/.test(x)).length;
  check(labels.length >= 8 && marked === labels.length && /^\[Ŝéttíñgŝ\]$/.test(title), `?pseudo: ${marked} of ${labels.length} menu labels marked (${labels.slice(0, 3).join(', ')}…); the panel title "${title}"`);
  check(!errors.length, `no page errors with ?pseudo${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 48. More languages (v0.42.0): Portuguese (Brazil), French and German. A phone in Portuguese opens the app in
// Portuguese (its texts, numbers, the map's names); each language's panels show no pattern's {0}; a country card has
// the country's own name; Settings offers the five languages; stories, lives and guides say they are in English.
{
  const BAR = { pt: 'Mapa,Explorar,Hoje,Aprender,Jogar', fr: 'Carte,Explorer,Aujourd’hui,Apprendre,Jouer', de: 'Karte,Entdecken,Heute,Lernen,Spielen' };
  const NAME = { pt: 'Alemanha', fr: 'Allemagne', de: 'Deutschland' };
  const SETTINGS = { pt: 'Configurações', fr: 'Réglages', de: 'Einstellungen' };
  const PANELS = [
    ['Today', () => document.querySelector('[data-dock="today"]').click()], ['Settings', () => window.atlas.shell.openSettings()],
    ['About', () => window.atlas.shell.openAbout(true)], ['Filters', () => window.atlas.shell.openFilters(true)],
    ['Map games', () => void window.atlas.play.openMenu()], ['Master the world', () => void window.atlas.master.openPanel()],
    ['Quiz', () => window.atlas.learn.openQuizMenu()], ['Fill the map', () => void window.atlas.fill.openPanel?.()],
  ];
  // A phone in Brazilian Portuguese, no language picked: the app speaks Portuguese.
  {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'], locale: 'pt-BR' }, '');
    const F = (fn, arg) => page.evaluate(fn, arg);
    const s = await F(() => ({ lang: document.documentElement.lang, bar: [...document.querySelectorAll('[data-dock]')].map((b) => b.textContent.trim()).join(','), n: window.atlas.i18n.nm('Germany'), sea: window.atlas.i18n.nm('North Sea') }));
    await F(() => window.atlas.shell.openSettings());
    await page.waitForTimeout(700);
    const set = await F(() => ({ formats: document.querySelector('[data-settings="formats"]')?.textContent ?? '', langs: document.querySelector('.settings')?.innerText ?? '' }));
    check(s.lang === 'pt-BR' && s.bar === BAR.pt && s.n === NAME.pt && s.sea === 'Mar do Norte', `a Portuguese phone: <html lang="${s.lang}">, the bar "${s.bar}", "${s.n}", "${s.sea}"`);
    check(/10\.935,5/.test(set.formats) && ['Português (Brasil)', 'Français', 'Deutsch', 'Español (España)'].every((x) => set.langs.includes(x)), `Portuguese numbers "${set.formats.slice(0, 60)}"; Settings offers the five languages`);
    check(!errors.length, `pt phone: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
  for (const lang of ['pt', 'fr', 'de']) {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, `#p=globe&l=political&c=10,25,1.1&lang=${lang}`);
    const F = (fn, arg) => page.evaluate(fn, arg);
    const raw = [], seen = {};
    for (const [label, open_] of PANELS) {
      await F(open_);
      await page.waitForTimeout(1200);
      const text = await F(() => document.querySelector('.sheet.open')?.innerText ?? '');
      seen[label] = text.length;
      const m = text.match(/\{\d[^}]{0,30}\}?|\{[a-z]+\}/g);
      if (m) raw.push(`${label}: ${m.slice(0, 3).join(' ')}`);
    }
    const short = Object.entries(seen).filter(([, n]) => n <= 40).map(([k]) => k);
    check(!raw.length && !short.length, `${lang}: no pattern shows its {0} in ${PANELS.length} panels${raw.length ? ` (shown: ${raw.join('; ')})` : ''}${short.length ? `; empty: ${short.join(', ')}` : ''}`);
    await F(() => { window.atlas.shell.sheet?.close?.(); window.atlas.app.select('DEU'); });
    await page.waitForFunction((n) => document.querySelector('.country-card:not([hidden]) .card-title')?.textContent === n, NAME[lang], { timeout: 8000 }).catch(() => {});
    const t = await F(() => ({ card: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '', settings: window.atlas.i18n.t('settings'), bar: [...document.querySelectorAll('[data-dock]')].map((b) => b.textContent.trim()).join(',') }));
    await F(() => window.atlas.time.stories.lives.pick());
    await page.waitForTimeout(1500);
    const note = await F(() => document.querySelector('.sheet.open [data-prose-note]')?.textContent ?? '');
    check(t.card === NAME[lang] && t.settings === SETTINGS[lang] && t.bar === BAR[lang] && note.length > 20, `${lang}: the card "${t.card}", "${t.settings}", the bar "${t.bar}", the lives' note "${note.slice(0, 50)}…"`);
    check(!errors.length, `${lang}: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
}
// 49. The apps (v0.43.0), as a pretend Android app (window.__atlasNative; Capacitor's web stand-ins behind it): the
// apps' start (no service worker, no Install button), progress kept in the app's own storage and put back when the
// page's is cleared, the back button closing a panel, a game and a country's card in turn, the tap for a wrong
// answer, links to other sites sent to the phone's browser, and the reminders' app route.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(MENU_HELPER);
  await ctx.addInitScript(() => {
    window.__atlasNative = 'android';
    try { localStorage.setItem('atlas-globe:welcomed', '1'); } catch {}
    // The second visit: the phone cleared the page's storage (but not the app's).
    if (sessionStorage.getItem('evict')) { sessionStorage.removeItem('evict'); localStorage.removeItem('atlas-globe:test-keep'); }
    window.__opened = [];
    window.open = (u) => { window.__opened.push(String(u)); return null; };
    window.__buzz = 0;
    navigator.vibrate = () => { window.__buzz++; return true; };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const boot = async () => {
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
  };
  await page.goto(url + '#p=globe&l=political&c=10,25,1.1', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await boot();
  const N = (fn, arg) => page.evaluate(fn, arg);
  const start = await N(async () => ({
    cls: document.documentElement.className, route: window.atlas.reminders.route,
    sw: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
  }));
  await N(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(700);
  const install = await N(() => !!document.querySelector('.settings [data-settings="install"]'));
  check(/native-android/.test(start.cls) && start.sw === 0 && start.route === 'native' && !install,
    `the app starts as an app: ${start.cls.match(/native[\w-]*/g)?.join(' ')}, ${start.sw} service workers, reminders by "${start.route}", no Install button (${!install})`);
  // Progress in the app's own storage, and back after the page's storage is cleared.
  await N(() => localStorage.setItem('atlas-globe:test-keep', '42'));
  await page.waitForTimeout(900);
  const kept = await N(() => localStorage.getItem('CapacitorStorage.ls:atlas-globe:test-keep'));
  await N(() => sessionStorage.setItem('evict', '1'));
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await boot();
  const back42 = await N(() => localStorage.getItem('atlas-globe:test-keep'));
  check(kept === '42' && back42 === '42', `progress is kept in the app's storage (${kept}) and put back after the page's storage is cleared (${back42})`);
  // The back button: a panel, then a game, then a country's card; then nothing left (the app would go to the home screen).
  const steps = [];
  await N(() => window.atlas.shell.openSettings());
  await page.waitForTimeout(600);
  steps.push(await N(() => ({ r: window.atlas.shell.back(), open: window.atlas.shell.sheet.isOpen() })));
  await N(() => window.atlas.master.start('learn', { deck: 'capitals', scope: 'world' }));
  await page.waitForTimeout(2000);
  // A wrong answer: the phone taps (the haptics' stand-in buzzes).
  const before = await N(() => window.__buzz);
  const wrong = await N(() => { const i = window.atlas.master.info; return (i.q.order ?? []).map(String).find((v) => v !== i.right) ?? null; });
  if (wrong) await page.tap(`[data-master="opt"][data-value="${wrong}"]`).catch(() => {});
  // (Up to 5 s: over the live site the phone's feedback once came a second after the answer.)
  await page.waitForFunction((b) => window.__buzz > b, before, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const buzz = (await N(() => window.__buzz)) - before;
  steps.push(await N(() => ({ r: window.atlas.shell.back(), open: !!window.atlas.play.host.current })));
  await page.waitForTimeout(800);
  await N(() => window.atlas.app.select('FRA'));
  await page.waitForTimeout(500);
  steps.push(await N(() => ({ r: window.atlas.shell.back(), open: !!window.atlas.app.selection })));
  steps.push(await N(() => ({ r: window.atlas.shell.back(), open: false })));
  check(steps.map((x) => `${x.r}/${x.open}`).join(' ') === 'true/false true/false true/false false/false',
    `the back button closes the panel, the game, the country's card, then has nothing left (${steps.map((x) => `${x.r}/${x.open}`).join(' ')})`);
  check(!!wrong && buzz >= 1, `a wrong answer taps the phone (${buzz})`);
  // A link to another site: the phone's browser (here, the stand-in's new tab), not the app.
  const opened = await N(async () => {
    const a = document.createElement('a');
    a.href = 'https://example.org/somewhere';
    a.textContent = 'x';
    document.body.append(a);
    a.click();
    a.remove();
    await new Promise((r) => setTimeout(r, 300));
    return { list: window.__opened, here: location.href };
  });
  check(opened.list.includes('https://example.org/somewhere') && !/example\.org/.test(opened.here), `a link to another site goes to the phone's browser (${opened.list.join(', ')})`);
  check(!errors.length, `the pretend app: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // The website is unchanged: its Install button, and none of the apps' code loaded.
  {
    const { page: w, ctx: wc } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=10,25,1.1');
    await w.evaluate(() => window.atlas.shell.openSettings());
    await w.waitForTimeout(700);
    const web = await w.evaluate(() => ({ install: !!document.querySelector('.settings [data-settings="install"]'), native: document.documentElement.classList.contains('native'), boot: performance.getEntriesByType('resource').some((r) => /\/boot-[\w-]+\.js/.test(r.name)) }));
    check(web.install && !web.native && !web.boot, `the website keeps its Install button and loads none of the apps' code (${JSON.stringify(web)})`);
    await wc.close();
  }
}
// 50. Fixes from the phone test (v0.43.0), on a narrow phone (360 px): Settings' seven languages fit in rows ("Like my
// phone" across the top) and nothing slides the panel sideways, in English and in Portuguese; Fill the map's
// "★ 0/585" sits on the same line as the words beside it (the ★ comes from a taller font on Android).
{
  for (const lang of ['en', 'pt']) {
    const { page, errors, ctx } = await open({ ...devices['Pixel 7'], viewport: { width: 360, height: 780 } }, `#p=globe&l=political&c=20,30,1.4&lang=${lang}`);
    await page.evaluate(() => window.atlas.shell.openSettings());
    await page.waitForTimeout(800);
    const fit = await page.evaluate(() => {
      const body = document.querySelector('.sheet-body'), pick = document.querySelector('[data-settings="language"]');
      if (!body || !pick) return null;
      const box = pick.getBoundingClientRect(), btns = [...pick.querySelectorAll('.seg-btn')];
      const rows = new Set(btns.map((b) => Math.round(b.getBoundingClientRect().top)));
      return {
        sideways: body.scrollWidth - body.clientWidth,
        n: btns.length, rows: rows.size,
        inside: btns.every((b) => { const r = b.getBoundingClientRect(); return r.left >= box.left - 0.5 && r.right <= box.right + 0.5; }),
        clipped: btns.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
        first: btns[0] ? Math.round(btns[0].getBoundingClientRect().width) === Math.round(box.width - 8) || btns[0].getBoundingClientRect().width > box.width * 0.9 : false,
      };
    });
    check(!!fit && fit.sideways <= 0 && fit.n === 7 && fit.rows >= 3 && fit.inside && !fit.clipped.length && fit.first,
      `${lang}: Settings on a 360 px phone: the seven languages in ${fit?.rows} rows inside the panel, "Like my phone" across the top, none cut (${fit?.clipped.join(', ') || 'none'}), nothing sideways (${fit?.sideways})`);
    if (lang === 'en') {
      await page.evaluate(() => window.atlas.shell.sheet.close());
      await page.evaluate(() => window.__menu('Fill the map'));
      await page.waitForTimeout(1500);
      // A zero-size mark at the start of each part sits on its text's baseline: the three must be level, with the ★'s
      // part in a taller font, as on Android (whose Roboto has no ★).
      const line = await page.evaluate(() => {
        document.head.append(Object.assign(document.createElement('style'), { textContent: '[data-fill="world"] .mw-legend > span:nth-child(2) { font-family: "Noto Color Emoji", sans-serif; }' }));
        const parts = [...document.querySelectorAll('[data-fill="world"] .mw-legend > span')];
        const ys = parts.map((p) => { const m = document.createElement('i'); m.style.cssText = 'display:inline-block;width:0;height:0'; p.prepend(m); const y = m.getBoundingClientRect().bottom; m.remove(); return Math.round(y * 10) / 10; });
        return { ys, text: parts.map((p) => p.textContent).join(' | ') };
      });
      check(line.ys.length === 3 && Math.max(...line.ys) - Math.min(...line.ys) <= 0.5, `Fill the map: "${line.text}" on one line (baselines ${line.ys.join(', ')})`);
    }
    check(!errors.length, `${lang}: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }
}
// 51. Leaving mid-game (v0.43.2), on a phone. A game (Master the world) and a quiz (Find the country) hide the
// countries', capitals' and cities' names and put the other filters away; the app saves while they run, and is left
// mid-way (the page reloads): the names and the filter come back. A save from before v0.43.2 with the three names off
// gets them back once; turned off in Settings afterwards, they stay off.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political,languages&c=10,25,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const state = () => F(() => {
    const r = window.atlas.app.renderer.settings.labels, s = JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}');
    const three = (x) => (x ? [x.countries, x.capitals, x.cities].map((v) => (v ? 1 : 0)).join('') : '-');
    return { now: three(r), saved: three(s.labels), active: (s.active ?? []).map((a) => a.id).join(','), stack: window.atlas.app.layers.filter((l) => !l.def.hidden).map((l) => l.def.id).join(',') };
  });
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(1500);
  };
  const saveNow = async () => { await F(() => window.atlas.app.save()); await page.waitForTimeout(700); };
  const before = await state();
  // A game, left mid-way.
  await F(() => window.atlas.master.start('learn', { deck: 'capitals', scope: 'world' }));
  await page.waitForTimeout(2000);
  await saveNow();
  const inGame = await state();
  await reload();
  const afterGame = await state();
  check(before.now === '111' && before.stack === 'political,languages' && inGame.now === '000' && inGame.stack === 'political' && inGame.saved === '111' && inGame.active === 'political,languages'
    && afterGame.now === '111' && afterGame.stack === 'political,languages',
    `a game hides the names (${inGame.now}) and the filter (${inGame.stack}), but they are saved as they were (${inGame.saved}, ${inGame.active}); left mid-game, they come back (${afterGame.now}, ${afterGame.stack})`);
  // A quiz, left mid-way.
  await F(() => window.atlas.learn.startQuiz('find', 'world'));
  await page.waitForTimeout(2000);
  await saveNow();
  const inQuiz = await state();
  await reload();
  const afterQuiz = await state();
  check(inQuiz.now === '000' && inQuiz.saved === '111' && inQuiz.active === 'political,languages' && afterQuiz.now === '111' && afterQuiz.stack === 'political,languages',
    `a Find the country quiz hides the names (${inQuiz.now}), saved as they were (${inQuiz.saved}, ${inQuiz.active}); left mid-quiz, they come back (${afterQuiz.now}, ${afterQuiz.stack})`);
  // A game played to its end and closed: the names are back, and saved so.
  await F(() => window.atlas.master.start('learn', { deck: 'capitals', scope: 'world' }));
  await page.waitForTimeout(1500);
  await F(() => window.atlas.master.stop());
  await page.waitForTimeout(1200);
  const closed = await state();
  check(closed.now === '111' && closed.saved === '111' && closed.stack === 'political,languages', `a game closed: the names and the filter are back and saved (${closed.now}, ${closed.saved}, ${closed.stack})`);
  // A save from before v0.43.2 with the three names off: they come back once.
  await F(() => { const s = JSON.parse(localStorage.getItem('atlas-globe:v1')); delete s.namesBack; s.labels = { ...s.labels, countries: false, capitals: false, cities: false }; localStorage.setItem('atlas-globe:v1', JSON.stringify(s)); });
  await reload();
  const mended = await state();
  await saveNow();
  const mark = await F(() => JSON.parse(localStorage.getItem('atlas-globe:v1')).namesBack);
  // Turned off in Settings now: they stay off.
  await F(() => { const l = window.atlas.app.renderer.settings.labels; Object.assign(l, { countries: false, capitals: false, cities: false }); window.atlas.app.save(); });
  await page.waitForTimeout(700);
  await reload();
  const chosen = await state();
  check(mended.now === '111' && mark === true && chosen.now === '000', `names left off by a game before v0.43.2 come back once (${mended.now}); turned off by hand afterwards, they stay off (${chosen.now})`);
  check(!errors.length, `leaving mid-game: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 52. Fixes from the phone test (v0.43.2), on a phone. Find the country: a tap in the sea between the Bahamas'
// islands is the Bahamas, and a tap in the open ocean is no answer at all. Today's challenge left mid-way goes on
// from the next question, with the answer given kept. The back gesture (the website's history) closes a quiz's
// picture full screen, then the quiz, and stays in the app.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-77,24.5,6&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const tapGeo = async (lon, lat) => { const pt = await F(([lon, lat]) => { const v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(lon, lat); return p && [r.left + p[0], r.top + p[1]]; }, [lon, lat]); if (pt) await page.touchscreen.tap(pt[0], pt[1]); return pt; };
  // Find the country, the question set to the Bahamas.
  await F(() => window.atlas.learn.startQuiz('find', 'world'));
  await page.waitForTimeout(2500);
  await F(() => { const q = window.atlas.learn.quiz; q.qs[q.i].id = 'BHS'; window.atlas.app.renderer.view.flyTo({ lon: -77, lat: 24.6, zoom: 6 }, 0); });
  await page.waitForTimeout(1500);
  const sea = await F(() => window.atlas.app.renderer.countryAt(-76.95, 24.45));
  await tapGeo(-76.95, 24.45);
  await page.waitForTimeout(600);
  const bahamas = await F(() => { const q = window.atlas.learn.quiz, cur = q.qs[q.i]; return { answered: q.answered, ok: cur.ok, fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '' }; });
  check(sea === null && bahamas.answered && bahamas.ok === true && /Correct/.test(bahamas.fb), `Find the country: a tap in the sea between the Bahamas' islands is the Bahamas ("${bahamas.fb}")`);
  // The next question; a tap in the open ocean far from everything is no answer.
  await F(() => window.atlas.learn.nextQuestion());
  await page.waitForTimeout(1500);
  await F(() => window.atlas.app.renderer.view.flyTo({ lon: -40, lat: 30, zoom: 3 }, 0));
  await page.waitForTimeout(1200);
  await tapGeo(-40, 30);
  await page.waitForTimeout(500);
  const ocean = await F(() => window.atlas.learn.quiz.answered);
  check(ocean === false, `a tap in the open Atlantic is no answer (answered: ${ocean})`);
  await F(() => window.atlas.learn.closeAll());
  await page.waitForTimeout(800);
  // Today's challenge: one answer, then the app is left and opened again.
  await F(() => window.atlas.learn.startQuiz('daily', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'daily', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const first = await F(() => { const q = window.atlas.learn.quiz; return { id: q.qs[0].id, n: q.qs.length }; });
  await F(() => window.atlas.learn.answerFind(null));
  await page.waitForTimeout(500);
  const savedRun = await F(() => JSON.parse(localStorage.getItem('atlas-globe:daily-run') || 'null'));
  await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await F(() => window.atlas.learn.startQuiz('daily', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'daily', null, { timeout: 30000 });
  await page.waitForTimeout(1000);
  const resumed = await F(() => { const q = window.atlas.learn.quiz; return { i: q.i, n: q.qs.length, id0: q.qs[0].id, given0: q.qs[0].given, ok0: q.qs[0].ok, head: document.querySelector('.learn-card')?.textContent?.slice(0, 60) ?? '' }; });
  check(savedRun?.answered === true && savedRun.i === 0 && resumed.i === 1 && resumed.id0 === first.id && resumed.n === first.n && resumed.ok0 === false && /no answer/.test(resumed.given0 ?? ''),
    `today's challenge left after its first answer goes on from question 2 of ${resumed.n} (${resumed.head.trim()}…), the first answer kept (${resumed.given0})`);
  await F(() => window.atlas.learn.closeAll());
  await page.waitForTimeout(800);
  // The back gesture: a quiz's picture full screen, then the quiz (pictures answered by a stand-in).
  const pic = fs.readFileSync(new URL('../../docs/screenshots/globe.jpg', import.meta.url));
  await ctx.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (r) => r.fulfill({ status: 200, body: pic, contentType: 'image/jpeg' }));
  await ctx.route(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//, (r) => r.fulfill({ status: 200, body: pic, contentType: 'image/jpeg' }));
  await ctx.route(/^https:\/\/[a-z-]+\.wikipedia\.org\/api\/rest_v1\/page\/summary\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ thumbnail: { source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Stand-in.jpg/330px-Stand-in.jpg' } }) }));
  await page.evaluate(() => window.__menu('Quiz'));
  await page.waitForTimeout(600);
  await page.tap('[data-quiz="disaster"]');
  await page.waitForSelector('.learn-card .zoom-wrap .quiz-img:not([hidden])', { timeout: 30000 });
  await page.waitForTimeout(800);
  await page.tap('.learn-card .quiz-img');
  await page.waitForSelector('.zoom-view .zoom-img', { timeout: 5000 });
  await page.waitForTimeout(900);
  const url0 = page.url();
  await F(() => history.back());
  await page.waitForTimeout(900);
  const back1 = await F(() => ({ zoom: !!document.querySelector('.zoom-view'), quiz: window.atlas.learn.busy }));
  await F(() => history.back());
  await page.waitForTimeout(1200);
  const back2 = await F(() => ({ zoom: !!document.querySelector('.zoom-view'), quiz: window.atlas.learn.busy, app: !!window.atlas }));
  check(!back1.zoom && back1.quiz && !back2.quiz && back2.app && page.url().startsWith(url0.split('#')[0]),
    `back closes the picture full screen (quiz still open: ${back1.quiz}), then the quiz (${!back2.quiz}), and the app stays`);
  check(!errors.length, `phone test fixes: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 53. Today's puzzles kept mid-way (v0.43.3), on a phone: each daily game is left after a move (the page reloads) and
// opened again: Put it on the map keeps its names placed and its check, Fill the map's region of the day its country
// filled and the miss on the next one, Pin it its pin, Higher or lower its answer (the next question the same as before),
// Border chain its chain with the clock still running, Border hop its route and the hint taken. A finished one is not
// kept.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=10,25,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const reload = async () => {
    await page.reload({ waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForFunction(() => window.atlas && (document.getElementById('splash')?.classList.contains('hide') ?? true), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
  };
  const runs = () => F(() => Object.keys(JSON.parse(localStorage.getItem('atlas-globe:runs') || '{}')).sort().join(','));
  // Put it on the map: five names on their places and one off, a check; then left.
  await F(() => window.atlas.onmap.startDaily());
  await page.waitForFunction(() => !!window.atlas.onmap.info?.day, null, { timeout: 30000 });
  await F(() => { const o = window.atlas.onmap, inf = o.info; inf.items.forEach((it, n) => { o.pick(n); const wrong = inf.cands[it.k].find((c) => c.i !== it.i); o.place(n === 0 && wrong ? wrong.i : it.i); }); o.check(); });
  const om1 = await F(() => { const i = window.atlas.onmap.info; return { rows: i.rows.join('|'), locked: i.items.filter((x) => x.locked).length }; });
  await reload();
  await F(() => window.atlas.onmap.startDaily());
  await page.waitForFunction(() => !!window.atlas.onmap.info?.day, null, { timeout: 30000 });
  const om2 = await F(() => { const i = window.atlas.onmap.info; return { rows: i.rows.join('|'), locked: i.items.filter((x) => x.locked).length, done: i.done }; });
  check(om1.rows.length === 6 && om2.rows === om1.rows && om2.locked === om1.locked && !om2.done, `Put it on the map today: the check (${om2.rows}) and the ${om2.locked} greens are kept after leaving`);
  await F(() => window.atlas.onmap.stop());
  // Fill the map, the region of the day: one right, one miss on the next; then left.
  await F(() => window.atlas.fill.startDaily());
  await page.waitForFunction(() => !!window.atlas.fill.info?.cur, null, { timeout: 30000 });
  const f1 = await F(() => { const f = window.atlas.fill, cur = f.info.cur.id; f.answer(cur); f.next(); const n = f.info.cur.id, wrong = f.info.ids.find((x) => x !== n && x !== cur); f.answer(wrong); return { first: cur, next: n, misses: f.info.cur.misses }; });
  await reload();
  await F(() => window.atlas.fill.startDaily());
  await page.waitForFunction(() => !!window.atlas.fill.info?.cur, null, { timeout: 30000 });
  const f2 = await F(() => { const i = window.atlas.fill.info; return { cur: i.cur.id, misses: i.cur.misses, got: i.got ?? null }; });
  check(f2.cur === f1.next && f2.misses === 1 && f1.misses === 1, `the region of the day: on at ${f2.cur} with its miss kept (${f2.misses}), after ${f1.first} was filled`);
  await F(() => window.atlas.fill.stop());
  // Pin it: one pin; then left.
  await F(() => window.atlas.play.daily('pin'));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  await F(() => { const g = window.atlas.play.pin, p = g.info.place; g.tap([p[2] + 1, p[3]]); g.confirm(); });
  await reload();
  await F(() => window.atlas.play.daily('pin'));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return { i: i.i, n: i.results.length, answered: i.answered }; });
  check(pin.i === 1 && pin.n === 1 && !pin.answered, `Pin it today: on at the second place, the first pin kept (${pin.n})`);
  await F(() => window.atlas.play.pin.stop());
  // Higher or lower: one right answer; the next question seen, then left.
  await F(() => window.atlas.play.daily('hilo'));
  await page.waitForTimeout(1500);
  const h1 = await F(() => { const g = window.atlas.play.hilo, q = g.st.q; g.answer(q.va >= q.vb ? q.a : q.b); const saved = JSON.parse(localStorage.getItem('atlas-globe:runs') || '{}').hilo; g.next(); return { q2: `${g.st.q.a}-${g.st.q.b}-${g.st.q.fact}`, saved: !!saved }; });
  await reload();
  await F(() => window.atlas.play.daily('hilo'));
  await page.waitForTimeout(1500);
  const h2 = await F(() => { const s = window.atlas.play.hilo.st; return { q: `${s.q.a}-${s.q.b}-${s.q.fact}`, run: s.run, n: s.history.length, answered: s.answered }; });
  check(h1.saved && h2.q === h1.q2 && h2.run === 1 && h2.n === 1 && h2.answered === null, `Higher or lower today: on at the second question, the same as before (${h2.q}), the run kept (${h2.run})`);
  await F(() => window.atlas.play.hilo.stop());
  // Border chain: one link; then left.
  await F(() => window.atlas.play.daily('chain'));
  await page.waitForTimeout(1500);
  const c1 = await F(() => { const g = window.atlas.play.chain, s = g.st; const n = s.g.neighbours(s.chain[0])[0]; g.add(n); return { chain: s.chain.join(','), t0: s.t0 }; });
  await page.waitForTimeout(1500);
  await reload();
  await F(() => window.atlas.play.daily('chain'));
  await page.waitForTimeout(1500);
  const c2 = await F(() => { const s = window.atlas.play.chain.st; return { chain: s.chain.join(','), t0: s.t0 }; });
  check(c2.chain === c1.chain && c2.t0 === c1.t0 && c1.chain.split(',').length === 2, `Border chain today: the chain kept (${c2.chain}), its clock not started again`);
  await F(() => window.atlas.play.chain.stop());
  // Border hop: one step and a hint; then left.
  await F(() => window.atlas.play.hop.startDaily());
  await page.waitForTimeout(2000);
  const b1 = await F(async () => { const g = window.atlas.play.hop, s = g.st; const best = s.g.best(s.path[0], s.round.to, s.round.goal, s.rule); g.step(best.path[1]); await g.hint('names'); return { path: s.path.join(','), hints: s.hints.join(',') }; });
  await reload();
  await F(() => window.atlas.play.hop.startDaily());
  await page.waitForTimeout(2000);
  const b2 = await F(() => { const s = window.atlas.play.hop.st; return { path: s.path.join(','), hints: s.hints.join(','), names: window.atlas.app.renderer.settings.labels.countries }; });
  check(b2.path === b1.path && b2.hints === 'names' && b2.names === true, `Border hop today: the route (${b2.path}) and the hint taken are kept, the names still shown`);
  // A finished puzzle is not kept: Pin it played to its end.
  await F(() => window.atlas.play.hop.stop());
  await F(() => window.atlas.play.daily('pin'));
  await page.waitForTimeout(1200);
  await F(() => { const g = window.atlas.play.pin; for (let k = 0; k < 20 && !g.info.done; k++) { if (!g.info.answered) { const p = g.info.place; g.tap([p[2], p[3]]); g.confirm(); } else g.next(); } });
  const left = await runs();
  check(!left.split(',').includes('pin') && /onmap/.test(left), `a finished puzzle is not kept (kept now: ${left})`);
  await F(() => window.atlas.play.pin.stop());
  check(!errors.length, `today's puzzles kept mid-way: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 54. The phone's keyboard (v0.43.3, v0.43.4), on two phones: Master the world asks to type a country's name; with
// the keyboard open (its height given to the map, as the browser reports it), the question is framed again and the
// whole country fits between the card's bottom edge and the keyboard (v0.43.4: on a phone with little room left, the
// map's least height of 200 px reached up under the card); with the keyboard closed, it is framed for the whole free
// area again. In both, the country fills at least half the room. Typing, the names that match show in a row docked
// above the app's bar, to tap (v0.72.2).
for (const dev of ['Pixel 7', 'iPhone 13']) {
  const { page, errors, ctx } = await open({ ...devices[dev] }, '#p=globe&l=political&c=10,25,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => window.atlas.master.start('learn', { deck: 'countries', scope: 'world' }));
  await page.waitForTimeout(2500);
  // Where the question's country is on the screen, against the room between the card and the keyboard.
  const box = () => F(() => {
    const a = window.atlas.app, v = a.renderer.view, id = window.atlas.master.info.q.id, cr = a.renderer.canvasRect();
    const sh = a.data.best('50m').byId.get(id) ?? a.data.best('110m').byId.get(id);
    const [w, s, e, n] = sh.bbox;
    const pts = [[w, s], [w, n], [e, s], [e, n], [(w + e) / 2, s], [(w + e) / 2, n], [w, (s + n) / 2], [e, (s + n) / 2]].map((p) => v.project(p[0], p[1])).filter(Boolean);
    const ys = pts.map((p) => p[1]), xs = pts.map((p) => p[0]);
    const card = document.querySelector('.play-card:not([hidden])')?.getBoundingClientRect();
    const top = Math.max(v.midY - v.mapH / 2, card ? card.bottom - cr.top : 0), bottom = Math.min(v.midY + v.mapH / 2, v.h - v.keyboard);
    return { id, kb: v.keyboard, room: Math.round(bottom - top), h: Math.round(Math.max(...ys) - Math.min(...ys)), w: Math.round(Math.max(...xs) - Math.min(...xs)), inside: Math.min(...ys) >= top - 4 && Math.max(...ys) <= bottom + 4 && Math.min(...xs) >= -4 && Math.max(...xs) <= v.w + 4, vw: v.w, zoom: Math.round(v.zoom * 100) / 100, typing: !!document.querySelector('[data-master="type"]') };
  });
  // A big country, so the test means something: the question set to Egypt, to be typed.
  await F(() => { const m = window.atlas.master; m.s.q.id = 'EGY'; m.s.q.step = 'type'; m.render(); m.refit(); });
  await page.waitForTimeout(1800);
  const open0 = await box();
  await F(() => { const v = window.atlas.app.renderer.view; v.keyboard = Math.round(v.h * 0.42); window.atlas.play.host.current.refit(); });
  await page.waitForTimeout(1800);
  const kb = await box();
  await F(() => { window.atlas.app.renderer.view.keyboard = 0; window.atlas.play.host.current.refit(); });
  await page.waitForTimeout(1800);
  const after = await box();
  // Not only inside but filling the room (v0.43.4: the zoom was worked out from the area before the keyboard, so the
  // country came out a quarter of the size).
  const fills = (b) => Math.max(b.h / b.room, b.w / b.vw) >= 0.5;
  check(open0.typing && open0.inside && kb.kb > 0 && kb.inside && fills(kb) && after.inside && fills(after),
    `${dev}: ${kb.id} fits between the card and the keyboard (${kb.w}×${kb.h} px in ${kb.room} px of room), and is framed for the whole area again after (${after.w}×${after.h} px in ${after.room} px)`);
  // The names to tap while typing (v0.72.2), in place of the browser's list (a drop-down over the box and the
  // keyboard on Android): "moz" offers Mozambique in a row docked above the app's bar, and a tap answers with it.
  await F(() => { const m = window.atlas.master; m.s.q.id = 'MOZ'; m.s.q.step = 'type'; m.render(); });
  await page.waitForTimeout(400);
  await page.focus('[data-master="type"]');
  await page.keyboard.type('moz', { delay: 30 });
  await page.waitForTimeout(500);
  const strip = await F(() => {
    const r = document.querySelector('.name-strip:not([hidden])'), d = document.querySelector('.dock')?.getBoundingClientRect();
    return r && { docked: r.classList.contains('docked'), names: [...r.querySelectorAll('.name-chip')].map((c) => c.textContent), aboveBar: !d || r.getBoundingClientRect().bottom <= d.top + 1, lists: document.querySelectorAll('datalist, input[list]').length };
  });
  await page.tap('.name-strip .name-chip');
  await page.waitForTimeout(700);
  const picked = await F(() => ({ fb: document.querySelector('.play-card .quiz-fb')?.textContent ?? document.querySelector('.play-card')?.innerText.slice(0, 120) ?? '', rows: document.querySelectorAll('.name-strip:not([hidden])').length }));
  check(strip?.docked && strip.names[0] === 'Mozambique' && strip.aboveBar && strip.lists === 0 && /Mozambique/.test(picked.fb) && picked.rows === 0,
    `${dev}: typing "moz" offers ${strip?.names.join(', ')} above the app's bar (no browser list); a tap answers: ${picked.fb.replace(/\s+/g, ' ').slice(0, 60)}`);
  check(!errors.length, `the keyboard (${dev}): no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 55. Mundora everywhere (v0.43.5), on a phone: the app's name is Mundora on the website as in the apps: the page's
// title and loading screen, the top bar, the installed app's name, the welcome, About in each language, and the day's
// results as shared. The website's icon is the apps' (the spectrum orb). The map style and the theme called Atlas keep
// that word: they are a school atlas's look, not the app's name.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=10,25,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const site = await F(async () => {
    const m = document.querySelector('link[rel="manifest"]');
    const man = m ? await (await fetch(m.href)).json() : null;
    const html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
    const svg = await (await fetch(document.querySelector('link[rel="icon"]').href)).text();
    return { title: document.title, brand: document.querySelector('.brand-name')?.textContent ?? '', man: man ? `${man.name}|${man.short_name}` : '',
      apple: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content ?? '', splash: /class="splash-name">Mundora</.test(html),
      orb: svg.includes('id="disc"'), day: window.atlas.today.shareText().split('\n')[0] };
  });
  check(site.title === 'Mundora' && site.brand === 'Mundora' && site.man === 'Mundora|Mundora' && site.apple === 'Mundora' && site.splash && site.orb && /^🌍 My day on Mundora/.test(site.day),
    `the website is Mundora: title "${site.title}", top bar "${site.brand}", installed as ${site.man}, loading screen, the spectrum orb icon, and "${site.day}"`);
  check(!errors.length, `Mundora (website): no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // About in each language, and the welcome (a first visit, no link).
  const want = { en: /^Mundora is the world/, es: /^Mundora es el mundo/, pt: /^O Mundora é o mundo/, fr: /^Mundora, c’est le monde/, de: /^Mundora ist die Welt/ };
  const seen = [];
  for (const [lang, re] of Object.entries(want)) {
    const o = await open({ ...devices['Pixel 7'] }, `#p=globe&l=political&lang=${lang}`);
    await o.page.evaluate(() => window.atlas.shell.openAbout(true));
    await o.page.waitForTimeout(700);
    const about = await o.page.evaluate(() => document.querySelector('.about .about-lead')?.textContent ?? '');
    const old = await o.page.evaluate(() => /Atlas Globe/.test(document.body.innerText));
    seen.push({ lang, ok: re.test(about) && !old, about: about.slice(0, 32), errs: o.errors.length });
    await o.ctx.close();
  }
  const w = await browser.newContext({ ...devices['Pixel 7'], locale: 'en-US' });
  const wp = await w.newPage();
  await wp.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await wp.waitForSelector('.welcome-title', { timeout: 30000 }).catch(() => {});
  const welcome = await wp.evaluate(() => document.querySelector('.welcome-title')?.textContent ?? '');
  await w.close();
  check(seen.every((x) => x.ok && !x.errs) && welcome === 'Welcome to Mundora',
    `About says Mundora in every language (${seen.map((x) => `${x.lang}: "${x.about}…"`).join('; ')}), with no "Atlas Globe" left on screen; the welcome: "${welcome}"`);
}
// 56. Western Sahara whole (v0.43.6), on a phone. Natural Earth draws the part Morocco administers inside Morocco;
// the app draws the territory whole: its towns (Laayoune, Dakhla, Smara) are Western Sahara, north of 27°40′ N
// (Tan-Tan) is Morocco, at both levels of detail the territory runs from about 21° to 27.7° N, its towns are its own in
// the city list, its one region in the states layer is the whole territory, and the borders timeline's 2026 map agrees.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-12,24,4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForTimeout(1500);
  const at = await F(() => {
    const r = window.atlas.app.renderer;
    const p = { Laayoune: [-13.2, 27.15], Dakhla: [-15.94, 23.71], Smara: [-11.68, 26.73], 'Bir Lehlou': [-9.65, 26.12], 'Tan-Tan': [-11.1, 28.44], Rabat: [-6.84, 34.02] };
    return Object.fromEntries(Object.entries(p).map(([n, q]) => [n, r.countryAt(q[0], q[1])]));
  });
  const boxes = await F(() => ['110m', '50m'].map((res) => {
    const d = window.atlas.app.data.best(res);
    const b = (id) => d.byId.get(id)?.bbox?.map((v) => Math.round(v * 10) / 10);
    return { res, esh: b('ESH'), mar: b('MAR') };
  }));
  // The city list and the states layer.
  const cities = await (await fetch(`${url}data/base/cities.json`)).json();
  const fi = Object.fromEntries(cities.fields.map((k, i) => [k, i]));
  const town = (n) => cities.rows.find((r) => r[fi.name] === n);
  const towns = ['Laayoune', 'Dakhla', 'Smara'].map((n) => `${n}: ${town(n)?.[fi.country]}`);
  const { feature } = require('topojson-client');
  const { geoArea, geoContains } = require('d3-geo');
  const a1 = await (await fetch(`${url}data/base/admin1.json`)).json();
  const regions = feature(a1, a1.objects.admin1).features;
  const regionAt = (q) => regions.find((f) => geoContains(f, q))?.properties;
  const laayouneRegion = regionAt([-13.2, 27.15]);
  const w26 = await (await fetch(`${url}data/history/world_2026.json`)).json();
  const today = feature(w26, Object.values(w26.objects)[0]).features;
  const km = (n) => Math.round(geoArea(today.find((f) => f.properties.n === n)) * 40589641 / 1000);
  const ok = at.Laayoune === 'ESH' && at.Dakhla === 'ESH' && at.Smara === 'ESH' && at['Bir Lehlou'] === 'ESH' && at['Tan-Tan'] === 'MAR' && at.Rabat === 'MAR'
    && boxes.every((b) => b.esh && b.esh[1] < 21.5 && b.esh[3] >= 27.6 && b.esh[0] <= -17 && b.mar[1] >= 27.6)
    && towns.every((t) => /ESH$/.test(t)) && laayouneRegion?.a === 'ESH' && laayouneRegion?.n === 'Western Sahara'
    && km('Western Sahara') > 250 && km('Western Sahara') < 290;
  check(ok, `Western Sahara whole: ${Object.entries(at).map(([n, c]) => `${n} ${c}`).join(', ')}; ${boxes.map((b) => `${b.res} ESH ${b.esh?.[1]}–${b.esh?.[3]}° N, MAR from ${b.mar?.[1]}° N`).join('; ')}; ${towns.join(', ')}; Laayoune's region: ${laayouneRegion?.n} (${laayouneRegion?.a}); 2026 map: ${km('Western Sahara')}k km²`);
  // Master the world's capitals deck: Western Sahara's capital and its other towns (the question's dots) are all in it.
  const deck = await (await fetch(`${url}data/master/deck.json`)).json();
  const esh = deck.countries.find((c) => c.id === 'ESH');
  // (Dakhla and Boujdour are on the shore, a little out at sea in the map's coastline: the country nearest, within
  // about 15 km, as a tap there counts.)
  const dots = await F((pts) => pts.map(([n, q]) => {
    const r = window.atlas.app.renderer;
    let c = r.countryAt(q[0], q[1]);
    for (const d of [0.05, 0.1, 0.15]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) c ??= r.countryAt(q[0] + dx * d, q[1] + dy * d);
    return `${n} ${c}`;
  }), [esh.cap, ...esh.cities].map((c) => [c.en, c.at]));
  check(dots.every((d) => / ESH$/.test(d)), `the capitals question's dots for Western Sahara are in it: ${dots.join(', ')}`);
  check(!errors.length, `Western Sahara: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 56b. Countries whole (v0.58.1), on a phone. Natural Earth drew the north of Cyprus (with the UN buffer zone),
// Somaliland and Baikonur apart from their countries; tapping them in a game was no country. Now the north of Cyprus,
// the Karpas peninsula's tip and Nicosia are Cyprus, Hargeisa and Berbera are Somalia, Baikonur is Kazakhstan, at the
// map's most detailed level and its least; the parts are not countries of their own anywhere (the countries' facts, the
// city list, the states layer, where the north of Cyprus is a region of Cyprus), and Djibouti borders Somalia in the
// map games.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=33.6,35.2,40&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForTimeout(1500);
  const P = { Kyrenia: [33.32, 35.33], Famagusta: [33.94, 35.12], Karpas: [34.3, 35.55], Nicosia: [33.36, 35.17], Hargeisa: [44.06, 9.56], Berbera: [45.0, 10.42], Baikonur: [63.31, 45.62] };
  const at = await F((p) => Object.fromEntries(Object.entries(p).map(([n, q]) => [n, window.atlas.app.renderer.countryAt(q[0], q[1])])), P);
  await F(() => window.atlas.app.renderer.view.flyTo({ zoom: 1.1 }, 1)); await page.waitForTimeout(1200);
  const far = await F((p) => Object.fromEntries(Object.entries(p).map(([n, q]) => [n, window.atlas.app.renderer.countryAt(q[0], q[1])])), P);
  const want = { Kyrenia: 'CYP', Famagusta: 'CYP', Karpas: 'CYP', Nicosia: 'CYP', Hargeisa: 'SOM', Berbera: 'SOM', Baikonur: 'KAZ' };
  const near = Object.entries(want).every(([n, c]) => at[n] === c);
  const parts = ['CYN', 'CNM', 'SOL', 'KAB'];
  const meta = await (await fetch(`${url}data/base/countries-meta.json`)).json();
  const cities = await (await fetch(`${url}data/base/cities.json`)).json();
  const fi = Object.fromEntries(cities.fields.map((k, i) => [k, i]));
  const town = (n) => cities.rows.find((r) => r[fi.name] === n);
  const { feature } = require('topojson-client');
  const { geoContains } = require('d3-geo');
  const a1 = await (await fetch(`${url}data/base/admin1.json`)).json();
  const kyreniaRegion = feature(a1, a1.objects.admin1).features.find((f) => geoContains(f, P.Kyrenia))?.properties;
  const borders = await (await fetch(`${url}data/play/borders.json`)).json();
  const pairs = new Set(borders.land.map((e) => `${e[0]}|${e[1]}`));
  const ok = near && ['Kyrenia', 'Famagusta', 'Hargeisa'].every((n) => far[n] === want[n]) && parts.every((p) => !meta[p] && !borders.countries[p])
    && town('Kyrenia')?.[fi.country] === 'CYP' && town('Hargeisa')?.[fi.country] === 'SOM' && town('Hargeisa')?.[fi.capital] !== 2
    && kyreniaRegion?.a === 'CYP' && kyreniaRegion?.n === 'Northern Cyprus' && pairs.has('DJI|SOM') && !pairs.has('CYP|CYP');
  check(ok, `countries whole: ${Object.entries(at).map(([n, c]) => `${n} ${c}`).join(', ')}; zoomed out ${['Kyrenia', 'Famagusta', 'Hargeisa'].map((n) => `${n} ${far[n]}`).join(', ')}; parts left: ${parts.filter((p) => meta[p] || borders.countries[p]).join(', ') || 'none'}; Kyrenia ${town('Kyrenia')?.[fi.country]}, Hargeisa ${town('Hargeisa')?.[fi.country]} (capital ${town('Hargeisa')?.[fi.capital]}); Kyrenia's region ${kyreniaRegion?.n} (${kyreniaRegion?.a}); Djibouti–Somalia ${pairs.has('DJI|SOM')}`);
  check(!errors.length, `countries whole: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 57. Legacies of the past (v0.44.0), on a phone: Explore → Legacies opens the civilizations with their homelands
// on the map; a civilization shows its legacies (a dot for each, lines of their journeys, its countries shaded); a
// legacy shows its journey, who uses it today and its words; a country's card asks what it borrowed (lines from each
// civilization); a tap on another country switches to it; the search finds a legacy by a word ("tomato"); a link
// opens a civilization; a people story links to what its civilization gave us; "Who gave us this?" asks ten
// questions and shows where the answer began; and the panel speaks Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,20,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await F(() => window.__menu('Legacies of the past'));
  await page.waitForFunction(() => window.atlas.legacy.info.view?.v === 'home', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1800);
  const home = await F(() => ({ info: window.atlas.legacy.info, rows: document.querySelectorAll('[data-legacy-civ]').length, cats: document.querySelectorAll('[data-legacy-cat]').length, title: document.querySelector('.sheet-title-text')?.textContent }));
  check(home.info.view?.v === 'home' && home.rows === home.info.civs && home.rows >= 15 && home.cats >= 10 && home.info.hits > 0,
    `Legacies opens from Explore: "${home.title}", ${home.rows} civilizations (${home.info.legacies} legacies), ${home.cats} subjects, ${home.info.hits} dots on the map`);
  // A civilization.
  await page.click('[data-legacy-civ="egyptians"]');
  await page.waitForFunction(() => window.atlas.legacy.info.view?.v === 'civ', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2200);
  const civ = await F(() => ({ info: window.atlas.legacy.info, rows: document.querySelectorAll('[data-legacy="list"] [data-legacy-item]').length, story: !!document.querySelector('[data-legacy="story"]'),
    lead: document.querySelector('[data-legacy="words-lead"]')?.textContent ?? '', words: document.querySelectorAll('[data-legacy="civ-words"] [data-legacy-word]').length,
    kinds: [...document.querySelectorAll('[data-legacy="civ-words"] [data-word-type]')].map((e) => e.dataset.wordType) }));
  check(civ.info.view?.civ === 'egyptians' && civ.rows >= 30 && civ.info.hits >= civ.rows * 0.5 && civ.story,
    `the Egyptians: ${civ.rows} legacies listed, ${civ.info.hits} dots on the map, a link to their story`);
  check(/words like .+/.test(civ.lead) && civ.words >= 8 && civ.kinds.includes('word') && civ.kinds.length >= 2,
    `the Egyptians' words and names: "${civ.lead}" (${civ.words} chips: ${civ.kinds.join(', ')})`);
  // A word opens the legacy it is in.
  const word = await F(() => document.querySelector('[data-legacy="civ-words"] [data-legacy-word]')?.dataset.legacyWord);
  await page.click('[data-legacy="civ-words"] [data-legacy-word]');
  await page.waitForTimeout(1500);
  const fromWord = await F(() => ({ view: window.atlas.legacy.info.view, words: [...document.querySelectorAll('[data-legacy="words"] .legacy-word-now')].map((e) => e.textContent) }));
  check(fromWord.view?.v === 'item' && fromWord.words.some((w) => w.includes(word)), `the word "${word}" opens its legacy (${fromWord.view?.id}: ${fromWord.words.slice(0, 5).join(', ')})`);
  await page.click('[data-legacy="back"]');
  await page.waitForTimeout(1500);
  // A legacy with a journey.
  const pick = await F(async () => {
    const c = await window.atlas.legacy.civ('egyptians');
    return c.legacies.find((l) => (l.path?.length ?? 0) >= 2)?.id ?? c.legacies[0].id;
  });
  await page.click(`[data-legacy-item="egyptians/${pick}"]`);
  await page.waitForFunction(() => window.atlas.legacy.info.view?.v === 'item', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2200);
  const item = await F(() => ({ info: window.atlas.legacy.info, path: document.querySelectorAll('[data-legacy="path"] li').length, text: document.querySelector('.legacy-text')?.textContent ?? '', seen: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').seen?.legacies ?? null }));
  check(item.info.view?.id === pick && item.path >= 3 && item.text.length > 30 && item.info.hits >= 2,
    `a legacy (${pick}): ${item.path} places on its journey, ${item.info.hits} on the map, "${item.text.slice(0, 60)}…"; seen: ${JSON.stringify(item.seen)}`);
  // v0.44.1: the journey's names go through the map's labels, above the map's own names, which make way for them.
  const named = await F(() => window.atlas.app.renderer.labels.drawn.map((d) => d.text));
  const journey = named.filter((t) => / · /.test(t));
  check(journey.length >= 2, `the journey's names are among the map's labels, so none is drawn over another (${journey.slice(0, 4).join(' / ')}; ${named.length} names in all)`);
  // A country's card: what Mexico borrowed.
  await F(() => { window.atlas.shell.sheet.close(); window.atlas.app.select('MEX'); });
  await page.waitForTimeout(1200);
  const cardBtn = await page.$('[data-legacy="card"]');
  if (cardBtn) await cardBtn.click();
  await page.waitForFunction(() => window.atlas.legacy.info.view?.v === 'country', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2200);
  const mx = await F(() => ({ info: window.atlas.legacy.info, groups: [...document.querySelectorAll('[data-legacy-group]')].map((e) => e.dataset.legacyGroup), text: document.querySelector('.legacy-text')?.textContent,
    mexicaWords: document.querySelector('[data-legacy-group="mexica"] [data-legacy="country-words"]')?.textContent ?? '',
    // The homelands on this side of the globe (those behind it have no dot to tap).
    visible: window.atlas.legacy['idx'].civs.filter((c) => window.atlas.app.renderer.view.project(c.at[0], c.at[1]) && document.querySelector(`[data-legacy-group="${c.id}"]`)).length }));
  check(/chocolate|tomato|avocado|coyote/i.test(mx.mexicaWords), `Mexico's words from the Mexica, plain words first: ${mx.mexicaWords}`);
  check(!!cardBtn && mx.info.view?.iso === 'MEX' && mx.groups.includes('mexica') && mx.groups.length >= 8 && mx.visible >= 5 && mx.info.hits >= mx.visible - 1,
    `"Borrowed from the past" on Mexico's card: ${mx.text} (${mx.groups.slice(0, 6).join(', ')}…), ${mx.info.hits} civilizations on the map (${mx.visible} on this side of the globe)`);
  // A tap on another country switches to it.
  const tapAt = await F(() => { const v = window.atlas.app.renderer.view, r = window.atlas.app.renderer.canvasRect(); const p = v.project(-102, 58); return p && [r.left + p[0], r.top + p[1]]; });
  if (tapAt) await page.touchscreen.tap(tapAt[0], tapAt[1]);
  await page.waitForTimeout(1500);
  const can = await F(() => window.atlas.legacy.info.view);
  check(can?.v === 'country' && can.iso === 'CAN', `a tap on Canada shows what it borrowed: ${JSON.stringify(can)}`);
  // The search box.
  await F(() => { window.atlas.shell.sheet.close(); window.atlas.shell.search.open(); });
  await page.waitForTimeout(400);
  await page.keyboard.type('tomato');
  await page.waitForTimeout(900);
  const hits = await F(() => [...document.querySelectorAll('.search-results [role="option"]')].map((e) => e.textContent).filter((t) => /Legac/.test(t)).slice(0, 3));
  await F(() => [...document.querySelectorAll('.search-results [role="option"]')].find((e) => /Legac/.test(e.textContent))?.click());
  await page.waitForTimeout(2000);
  const found = await F(() => window.atlas.legacy.info.view);
  check(hits.length > 0 && found?.v === 'item', `the search finds "tomato" in Legacies: ${hits.join(' | ').slice(0, 140)} → ${JSON.stringify(found)}`);
  // A people story links to what its civilization gave us.
  await F(() => window.atlas.shell.sheet.close());
  await F(async () => { await window.atlas.legacy.load(); await window.atlas.time.stories.people.open('ancient-egypt', 0); });
  await page.waitForTimeout(2000);
  await F(() => window.atlas.time.stories.people['openDetails']());
  await page.waitForTimeout(800);
  const link = await page.$('[data-legacy="from-story"]');
  const linkText = link ? await link.textContent() : '';
  if (link) await link.click();
  await page.waitForTimeout(2500);
  const fromStory = await F(() => ({ view: window.atlas.legacy.info.view, mode: window.atlas.app.mode }));
  check(!!link && fromStory.view?.v === 'civ' && fromStory.view.civ === 'egyptians' && !fromStory.mode, `the Ancient Egypt story links to its legacies ("${linkText}"), leaving the story: ${JSON.stringify(fromStory)}`);
  // Who gave us this?
  await F(() => { window.atlas.shell.sheet.close(); window.atlas.learn.startLegacyQuiz(); });
  await page.waitForFunction(() => window.atlas.learn.quiz?.kind === 'legacy', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const q0 = await F(() => { const q = window.atlas.learn.quiz; return q && { n: q.qs.length, opts: q.qs[0].options, right: q.qs[0].id, leg: q.qs[0].leg, item: document.querySelector('.quiz-item')?.textContent, buttons: document.querySelectorAll('.quiz-opts button').length }; });
  await page.click('.quiz-opts button');
  await page.waitForTimeout(1200);
  const q1 = await F(() => ({ fb: document.querySelector('.quiz-fb')?.textContent ?? '', pin: window.atlas.learn['pin'] }));
  check(q0?.n === 10 && q0.buttons === 4 && new Set(q0.opts).size === 4 && q0.opts.includes(q0.right) && !!q0.leg && /\S/.test(q0.item ?? '') && /It came from|Correct/.test(q1.fb) && !!q1.pin,
    `"Who gave us this?": ${q0?.n} questions, "${q0?.item}" from ${q0?.opts?.join('/')} → "${q1.fb}", pinned at ${q1.pin?.lon},${q1.pin?.lat}`);
  await F(() => window.atlas.learn.stopQuiz?.());
  // Today: the legacy of the day.
  await F(() => window.atlas.today.openPanel());
  await page.waitForTimeout(1200);
  const dayLine = await F(() => document.querySelector('[data-today-item="legacy"]')?.textContent ?? '');
  await page.click('[data-today-item="legacy"]').catch(() => {});
  await page.waitForTimeout(2000);
  const dayView = await F(() => window.atlas.legacy.info.view);
  check(/Legacy of the day/.test(dayLine) && dayView?.v === 'item', `Today has the legacy of the day: "${dayLine}" → ${JSON.stringify(dayView)}`);
  check(!errors.length, `Legacies: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // A link to a civilization, in Spanish.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,20,1.1&lang=es&legacy=greeks');
  await es.page.waitForFunction(() => window.atlas.legacy.info.view?.v === 'civ', null, { timeout: 20000 }).catch(() => {});
  await es.page.waitForTimeout(1500);
  const g = await es.page.evaluate(() => ({ view: window.atlas.legacy.info.view, title: document.querySelector('.sheet-title-text')?.textContent, sec: [...document.querySelectorAll('.legacy .sec-title')].map((e) => e.textContent) }));
  check(g.view?.civ === 'greeks' && /griegos/i.test(g.title ?? '') && g.sec.some((t) => /Lo que nos dieron/.test(t)), `#legacy=greeks in Spanish: "${g.title}", ${g.sec.join(' / ')}`);
  check(!es.errors.length, `Legacies link: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}
// 58. Deep time (v0.45.0), on a phone: Explore → Deep time opens at the Earth's first days with how long ago, the
// eon and era, the cosmic calendar and the vital signs ("Could you survive here? No"); 150 million years ago is the
// Jurassic with species on the map and a gentler verdict; What lived then lists them by where they lived and a row
// opens a species' card; going past 66 million years ago the asteroid strikes; the true scale and Continents only;
// the narrated story starts, shows its first words and stops; the search finds Tyrannosaurus; Today's line; "Which
// came first?"; a #deeptime=66 link.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await page.tap('[data-dock="explore"]');
  await page.waitForTimeout(300);
  await page.tap('.menu [data-menu="deeptime"]');
  await page.waitForFunction(() => window.atlas.time.deep.info.active && window.atlas.time.deep.info.loaded, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const hud = () => F(() => ({ info: window.atlas.time.deep.info, ago: document.querySelector('[data-deeptime="ago"]')?.textContent ?? '', eras: document.querySelector('[data-deeptime="eras"]')?.textContent ?? '', cal: document.querySelector('[data-deeptime="calendar"]')?.textContent ?? '', verdict: document.querySelector('[data-deeptime="verdict"]')?.textContent ?? '', level: document.querySelector('[data-deeptime="vitals"]')?.dataset.level }));
  const first = await hud();
  check(first.info.active && first.info.ma > 4400 && /billion years ago/.test(first.ago) && /Hadean/.test(first.eras) && /September/.test(first.cal) && first.level === 'no',
    `Deep time opens at the Earth's first days: "${first.ago}", ${first.eras}, ${first.cal}; "${first.verdict}"`);
  await F(() => window.atlas.time.deep.setMa(150));
  await page.waitForTimeout(2500);
  const jur = await hud();
  check(/Jurassic/.test(jur.eras) && /Mesozoic/.test(jur.eras) && jur.info.hits >= 5 && jur.level !== 'no', `150 million years ago: ${jur.eras}, ${jur.info.hits} things on the map; "${jur.verdict}"`);
  // What lived then, and a species' card.
  await page.tap('.timebar .tb-tools .pill:last-of-type').catch(() => {});
  await page.waitForTimeout(400);
  if (!(await F(() => window.atlas.shell.sheet.isOpen('deeptime')))) await F(() => window.atlas.time.deep.openNow());
  await page.waitForTimeout(800);
  const now = await F(() => ({ secs: [...document.querySelectorAll('[data-deeptime-life]')].map((e) => e.dataset.deeptimeLife), rows: document.querySelectorAll('[data-deeptime-species]').length }));
  await page.click('[data-deeptime-species]');
  await page.waitForTimeout(1500);
  const card = await F(() => ({ title: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '', rows: [...document.querySelectorAll('.country-card:not([hidden]) .rows > *')].map((r) => r.textContent).join(' | '), img: !!document.querySelector('.country-card:not([hidden]) .card-img') }));
  check(now.secs.includes('land') && now.secs.includes('sea') && now.rows >= 8 && /\S/.test(card.title) && /Lived/.test(card.rows) && /Fossils found at/.test(card.rows) && card.img,
    `What lived then: ${now.secs.join(', ')}, ${now.rows} species; a card: "${card.title}" (${card.rows.slice(0, 90)}…)`);
  await F(() => { window.atlas.shell.sheet.close(); window.atlas.shell.card.hide(); });
  // The asteroid.
  await F(() => { const d = window.atlas.time.deep; d.setMa(66.3); d.setMa(65.9); });
  await page.waitForTimeout(300);
  const strike = await F(() => window.atlas.time.deep.info.anims);
  await page.waitForTimeout(4200);
  const seen = await F(() => JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}').seen?.deeptime ?? []);
  check(strike >= 1 && seen.includes('impact:chicxulub'), `going past 66 million years ago the asteroid strikes (${strike} animation; seen: ${seen.join(', ')})`);
  // The true scale, Continents only.
  await page.tap('[data-deeptime="scale"]');
  await page.waitForTimeout(500);
  await page.tap('[data-deeptime="plain"]');
  await page.waitForTimeout(800);
  const plain = await F(() => ({ info: window.atlas.time.deep.info, vitals: !document.querySelector('[data-deeptime="vitals"]')?.hidden }));
  await page.tap('[data-deeptime="plain"]');
  await page.waitForTimeout(500);
  check(plain.info.scale === 'true' && plain.info.plain && !plain.vitals && plain.info.hits === 0, `the true scale, and Continents only (no life, no vital signs: ${plain.info.hits} markers)`);
  // The narrated story.
  await page.tap('[data-deeptime="story"]');
  await page.waitForTimeout(10000);
  const story = await F(() => ({ info: window.atlas.time.deep.info, text: document.querySelector('.dt-cap-text')?.textContent ?? '' }));
  await page.tap('[data-deeptime="stop"]').catch(() => {});
  await page.waitForTimeout(500);
  const stopped = await F(() => ({ info: window.atlas.time.deep.info, cap: !!document.querySelector('[data-deeptime="caption"]') }));
  check(story.info.playing && story.text.length > 40 && !stopped.info.playing && !stopped.cap, `Play the story: "${story.text.slice(0, 70)}…" (moment ${story.info.beat + 1}), then Stop`);
  // One play button (v0.46.1): with Narrated on it plays and pauses the story; Narrated off, it runs through the
  // years on the play clock (quick in quiet stretches, slow at events), at the speed chosen under it.
  const playLabel = () => F(() => document.querySelector('.dt-bar .tb-play')?.getAttribute('aria-label'));
  await page.tap('.dt-bar .tb-play');
  await page.waitForTimeout(1500);
  const p1 = await F(() => window.atlas.time.deep.info);
  const l1 = await playLabel();
  await page.tap('.dt-bar .tb-play');
  await page.waitForTimeout(400);
  const p2 = await F(() => window.atlas.time.deep.info);
  const l2 = await playLabel();
  check(p1.narrated && p1.playing && !p1.barPlaying && l1 === 'Pause' && !p2.playing && l2 === 'Play',
    `Narrated on: the one play button tells the story (${l1}) and pauses it (${l2})`);
  await page.tap('[data-deeptime="story"]');
  await page.waitForTimeout(400);
  const off = await F(() => ({ info: window.atlas.time.deep.info, cap: !!document.querySelector('[data-deeptime="caption"]') }));
  await F(() => window.atlas.time.deep.setMa(4000));
  await page.waitForTimeout(300);
  // The speed: one small button, slower first (1× → 0.5× → 0.25×); the bar's tools fit the phone's width.
  const speeds = [await F(() => document.querySelector('[data-deeptime="speed"]')?.textContent)];
  for (let i = 0; i < 2; i++) { await page.tap('[data-deeptime="speed"]'); speeds.push(await F(() => document.querySelector('[data-deeptime="speed"]')?.textContent)); }
  const fits = await F(() => { const b = document.querySelector('.dt-bar').getBoundingClientRect(); return [...document.querySelectorAll('.dt-bar .tb-top .tb-play, .dt-bar .tb-tools > *')].filter((e) => getComputedStyle(e).display !== 'none').every((e) => e.getBoundingClientRect().right <= b.right + 0.5); });
  await page.tap('.dt-bar .tb-play');
  await page.waitForTimeout(2000);
  const run1 = await F(() => window.atlas.time.deep.info);
  await page.tap('.dt-bar .tb-play');
  await page.waitForTimeout(300);
  const run2 = await F(() => ({ info: window.atlas.time.deep.info, label: document.querySelector('.dt-bar .tb-play')?.getAttribute('aria-label') }));
  check(!off.info.narrated && !off.info.playing && !off.cap && speeds.join(' ') === '1× 0.5× 0.25×' && fits && run1.barPlaying && run1.ma < 4000 && run1.speed === 0.25 && !run2.info.barPlaying && run2.label === 'Play' && run1.playSecs > 60 && run1.playSecs < 300,
    `Narrated off: the play button runs through the years (4000 → ${run1.ma?.toFixed(0)} Ma in 2 s at ${run1.speed}×; ${run1.playSecs} s for the whole bar at 1×), the speed button going ${speeds.join(' → ')}, every tool inside the bar`);
  for (let i = 0; i < 3; i++) await page.tap('[data-deeptime="speed"]');
  // The search finds a past species.
  await F(() => window.atlas.shell.search.open());
  await page.fill('.search-field', 'Tyrannosaurus');
  await page.waitForTimeout(900);
  const found = await F(() => [...document.querySelectorAll('.search-item')].map((x) => `${x.querySelector('.si-label')?.textContent ?? ''} ${x.textContent}`).filter((t) => /Deep time/.test(t)));
  await F(() => window.atlas.shell.search.close?.());
  check(found.length >= 1, `the search finds Tyrannosaurus in Deep time (${found[0]?.slice(0, 60)})`);
  check(!errors.length, `Deep time: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  // Today's line and Which came first?
  await F(async () => { await window.atlas.time.deep.exit(); window.atlas.today.openPanel(); });
  await page.waitForTimeout(1200);
  const dayLine = await F(() => document.querySelector('[data-today-item="deeptime"]')?.textContent ?? '');
  check(/Today in deep time/.test(dayLine) && /cosmic calendar/.test(dayLine), `Today: "${dayLine.slice(0, 110)}"`);
  await F(() => { window.atlas.shell.sheet.close(); window.atlas.learn['startQuiz']('deeporder', 'world'); });
  await page.waitForFunction(() => window.atlas.learn.quiz?.qs?.length, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const oq = await F(() => { const q = window.atlas.learn.quiz; return q && { n: q.qs.length, set: q.qs[0].set?.map((x) => x.name.en) }; });
  check(oq?.n === 10 && oq.set?.length === 4, `Which came first?: ${oq?.n} rounds of four (${oq?.set?.join(' / ')})`);
  // A round played to the end (v0.56.1: Check stopped the round, since its moments have no place on the map): three
  // taps number the four, Check marks them, Next goes on to the second round.
  for (let i = 0; i < 3; i++) {
    await F(() => [...document.querySelectorAll('.learn-card .order-row')].find((r) => !r.classList.contains('picked'))?.click());
    await page.waitForTimeout(150);
  }
  await F(() => document.querySelector('.learn-card [data-check]')?.click());
  await page.waitForTimeout(500);
  const checked = await F(() => ({ fb: document.querySelector('.learn-card .quiz-fb')?.textContent ?? '', marks: document.querySelectorAll('.learn-card .order-row.ok, .learn-card .order-row.bad').length }));
  await F(() => [...document.querySelectorAll('.learn-card .tool-actions button')].find((x) => /Next/.test(x.textContent))?.click());
  await page.waitForTimeout(500);
  const second = await F(() => ({ i: window.atlas.learn.quiz?.i, q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '' }));
  await F(() => window.atlas.learn.stopQuiz?.());
  check(/in the right place|Correct/.test(checked.fb) && checked.marks === 4 && second.i === 1 && /tap the oldest first/.test(second.q),
    `Which came first?: Check marks the four (${checked.fb}) and Next goes on to round ${second.i + 1}`);
  check(!errors.length, `Which came first?: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // A link to a moment.
  const ln = await open({ ...devices['Pixel 7'] }, '#deeptime=66&p=globe&lang=en');
  await ln.page.waitForFunction(() => window.atlas?.time?.deep?.info.active, null, { timeout: 30000 }).catch(() => {});
  await ln.page.waitForTimeout(2000);
  const li = await ln.page.evaluate(() => window.atlas.time.deep.info);
  check(li.active && Math.abs(li.ma - 66) < 1, `#deeptime=66 opens Deep time at ${li.ma.toFixed(1)} million years ago`);
  check(!ln.errors.length, `Deep time link: no page errors${ln.errors.length ? ': ' + ln.errors.join(' | ') : ''}`);
  await ln.ctx.close();
}
// 59. From the Big Bang (v0.46.0), on a phone: Explore → From the Big Bang opens the cosmos chapter at the Big Bang,
// drawn as a scene over the globe ("Could you survive here? No"); the first minutes in time after the Big Bang; the
// oldest light with the universe's vital signs (the temperature of space, its size); the first stars, a spot to tap for
// their card; the Milky Way; the chapter switch to Big Bang to today, whose true scale puts the Earth two thirds of the
// way along; past the Moon the globe takes over; the cosmos's narration starts; a #deeptime=t380000 link.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await page.tap('[data-dock="explore"]');
  await page.waitForTimeout(300);
  await page.tap('.menu [data-menu="bigbang"]');
  await page.waitForFunction(() => window.atlas.time.deep.info.active && window.atlas.time.deep.info.loaded, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const hud = () => F(() => ({ info: window.atlas.time.deep.info, ago: document.querySelector('[data-deeptime="ago"]')?.textContent ?? '', eras: document.querySelector('[data-deeptime="eras"]')?.textContent ?? '', verdict: document.querySelector('[data-deeptime="verdict"]')?.textContent ?? '', level: document.querySelector('[data-deeptime="vitals"]')?.dataset.level ?? '', canvas: (() => { const c = document.querySelector('canvas.dt-scene'); return c ? getComputedStyle(c).display : 'none'; })() }));
  const bb = await hud();
  check(bb.info.chapter === 'cosmos' && bb.info.t === 0 && bb.info.scene && bb.canvas === 'block' && /Big Bang/.test(bb.ago) && bb.level === 'no' && bb.info.spots.includes('big-bang'),
    `Explore → From the Big Bang opens the cosmos at "${bb.ago}" (${bb.eras}), drawn as a scene; "${bb.verdict}"; spots: ${bb.info.spots.join(', ')}`);
  await F(() => window.atlas.time.deep.setT(3 * 60 / (365.25 * 86400)));
  await page.waitForTimeout(700);
  const mins = await hud();
  check(/minutes after the Big Bang/.test(mins.ago) && mins.info.spots.includes('first-nuclei'), `three minutes in: "${mins.ago}" (${mins.eras}); the first nuclei are the spot`);
  await F(() => window.atlas.time.deep.setT(400000));
  await page.waitForTimeout(700);
  await page.tap('[data-deeptime="vitals"]');
  await page.waitForTimeout(400);
  const light = await F(() => ({ info: window.atlas.time.deep.info, rows: [...document.querySelectorAll('[data-deeptime="vitals"] .dt-row')].map((r) => r.textContent), reasons: [...document.querySelectorAll('[data-deeptime="vitals"] .dt-reasons li')].map((r) => r.textContent) }));
  check(light.info.spots.includes('first-atoms') && light.rows.some((r) => /Temperature of space/.test(r) && /°C/.test(r)) && light.rows.some((r) => /Size compared with today/.test(r) && /1\/1[,.]?\d/.test(r)) && light.reasons.some((r) => /no Earth/.test(r)),
    `the oldest light, and the universe's vital signs: ${light.rows.slice(0, 3).join(' | ')}`);
  await page.tap('[data-deeptime="vitals"]');
  // The first stars: their spot opens their card.
  await F(() => window.atlas.time.deep.setMa(13580));
  await page.waitForTimeout(1500);
  const spot = await F(() => window.atlas.time.deep['scene']?.spots.find((s) => s.id === 'first-stars') ?? null);
  if (spot) await page.mouse.click(spot.x, spot.y);
  await page.waitForTimeout(1200);
  const starCard = await F(() => document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '');
  check(!!spot && /star/i.test(starCard), `the first stars: a spot on the scene opens "${starCard}"`);
  await F(() => window.atlas.shell.card.hide());
  await F(() => window.atlas.time.deep.setMa(6000));
  await page.waitForTimeout(1200);
  const mw = await hud();
  check(mw.info.spots.includes('milky-way-forms') && /billion years ago/.test(mw.ago) && /Milky Way/.test(mw.eras), `the Milky Way: "${mw.ago}", ${mw.eras}`);
  // The chapters: Big Bang to today, on the true scale.
  await page.tap('[data-deeptime="chapter"]');
  await page.waitForTimeout(500);
  const chapters = await F(() => [...document.querySelectorAll('[data-deeptime-chapter]')].map((b) => b.dataset.deeptimeChapter));
  await page.tap('[data-deeptime-chapter="all"]');
  await page.waitForTimeout(800);
  await page.tap('[data-deeptime="scale"]');
  await page.waitForTimeout(500);
  await F(() => window.atlas.time.deep.setMa(4540));
  await page.waitForTimeout(500);
  const all = await F(() => ({ info: window.atlas.time.deep.info, pos: window.atlas.time.deep['bar']?.pos ?? -1 }));
  check(chapters.join(',') === 'cosmos,earth,all' && all.info.chapter === 'all' && all.info.scale === 'true' && Math.abs(all.pos - 0.67) < 0.01,
    `the chapter switch (${chapters.join(', ')}); Big Bang to today on the true scale: the Earth forms ${Math.round(all.pos * 100)}% of the way along`);
  await F(() => window.atlas.time.deep.setMa(4000));
  await page.waitForTimeout(1200);
  const globe = await hud();
  check(globe.info.chapter === 'all' && !globe.info.scene && globe.canvas === 'none' && /Archean|Hadean/.test(globe.eras), `past the Moon the globe takes over: "${globe.ago}", ${globe.eras}`);
  // The cosmos's narration.
  await page.tap('[data-deeptime="chapter"]');
  await page.waitForTimeout(400);
  await page.tap('[data-deeptime-chapter="cosmos"]');
  await page.waitForTimeout(600);
  await F(() => window.atlas.time.deep.setT(0));
  await page.tap('[data-deeptime="story"]');
  await page.waitForTimeout(6000);
  const story = await F(() => ({ info: window.atlas.time.deep.info, text: document.querySelector('.dt-cap-text')?.textContent ?? '' }));
  await page.tap('[data-deeptime="stop"]').catch(() => {});
  check(story.info.playing && story.info.chapter === 'cosmos' && story.info.beats >= 15 && story.text.length > 40, `the cosmos's narration (${story.info.beats} moments): "${story.text.slice(0, 70)}…"`);
  check(!errors.length, `From the Big Bang: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  const ln = await open({ ...devices['Pixel 7'] }, '#deeptime=t380000&p=globe&lang=en');
  await ln.page.waitForFunction(() => window.atlas?.time?.deep?.info.active, null, { timeout: 30000 }).catch(() => {});
  await ln.page.waitForTimeout(2000);
  const li = await ln.page.evaluate(() => window.atlas.time.deep.info);
  check(li.active && li.chapter === 'cosmos' && Math.abs(li.t - 380000) < 1000 && li.scene, `#deeptime=t380000 opens the cosmos at ${Math.round(li.t)} years after the Big Bang`);
  check(!ln.errors.length, `From the Big Bang link: no page errors${ln.errors.length ? ': ' + ln.errors.join(' | ') : ''}`);
  await ln.ctx.close();
}
// 60. Fast, sturdy, accessible (v0.47.0), on a phone. The start comes in two stages: the splash goes as soon as the
// globe is drawn, before the rest of the app (window.atlas) has loaded. The map in words: the map's canvas describes
// what it shows, and a move by keyboard or a new filter is read out. With reduce motion on, a flight lands at once.
// Outside services: Wikimedia's sites hear the app's name and version (Api-User-Agent); iNaturalist is asked at most
// 60 times a minute; offline, a call fails at once and On this day says it needs a connection, with no page errors.
// The credits in About: every source by group, in plain words, in the app's language.
{
  const ctx = await browser.newContext({ ...devices['Pixel 7'] });
  await ctx.addInitScript(MENU_HELPER);
  await ctx.addInitScript(() => {
    window.__boot = {};
    const t0 = performance.now();
    new MutationObserver(() => {
      const s = document.getElementById('splash');
      if (s?.classList.contains('hide') && !window.__boot.splash) window.__boot.splash = performance.now() - t0;
      if (window.atlas && !window.__boot.atlas) window.__boot.atlas = performance.now() - t0;
    }).observe(document, { subtree: true, childList: true, attributes: true });
    const tick = () => { if (window.atlas && !window.__boot.atlas) window.__boot.atlas = performance.now() - t0; if (!window.__boot.atlas) setTimeout(tick, 20); };
    tick();
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const named = [];
  await ctx.route(/wikidata\.org\/w\/api\.php/, (r) => { named.push(r.request().headers()['api-user-agent'] ?? ''); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  let inat = 0;
  await ctx.route(/api\.inaturalist\.org\//, (r) => { inat++; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"results":[]}' }); });
  await page.goto(url + '#p=globe&l=political&c=0,20,1.1&lang=en', { waitUntil: 'load' });
  await page.waitForFunction(() => window.atlas && window.__boot.splash, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const boot = await page.evaluate(() => window.__boot);
  check(boot.splash > 0 && boot.atlas > 0 && boot.splash <= boot.atlas, `the globe shows first: the splash goes at ${Math.round(boot.splash)} ms, the rest of the app is ready at ${Math.round(boot.atlas)} ms`);
  // v0.47.1: states and provinces (a long file) are read once the app is idle after the start, not during it.
  await page.waitForFunction(() => performance.getEntriesByType('resource').some((e) => /admin1\.json/.test(e.name)), null, { timeout: 15000 }).catch(() => {});
  const admin1 = await page.evaluate(() => performance.getEntriesByType('resource').find((e) => /admin1\.json/.test(e.name))?.startTime ?? -1);
  check(admin1 >= boot.atlas, `states and provinces are read after the start (from ${Math.round(admin1)} ms; the app was ready at ${Math.round(boot.atlas)} ms)`);
  // The map in words.
  const said0 = await page.getAttribute('#fg', 'aria-label');
  check(/^Globe map, centred on .+, showing the whole Earth\. .*Arrow keys/.test(said0 ?? '') && (await page.getAttribute('#fg', 'tabindex')) === '0', `the map describes itself: "${said0}"`);
  await page.focus('#fg');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('+');
  await page.waitForTimeout(2200);
  const said1 = await page.textContent('[data-mapsay]');
  await page.evaluate(() => window.atlas.app.activate('fact-gdp_usd'));
  await page.waitForTimeout(2000);
  const said2 = await page.textContent('[data-mapsay]');
  check(/centred on/.test(said1 ?? '') && said1 !== said0 && /Showing: .*GDP/i.test(said2 ?? ''), `a move by keyboard is read out ("${said1}"), and a new filter ("${said2}")`);
  // Outside services: the client name, iNaturalist's limit.
  const v = await page.evaluate(() => window.atlas.outside.clientName());
  await page.evaluate(() => window.atlas.outside.fetch('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*&entity=Q90').catch(() => null));
  check(/^Mundora\/\d+\.\d+\.\d+/.test(v) && named.length === 1 && named[0] === v, `Wikimedia hears who asks: "${named[0] ?? '(nothing)'}"`);
  await page.evaluate(() => { for (let i = 0; i < 70; i++) void window.atlas.outside.fetch(`https://api.inaturalist.org/v1/taxa?q=x${i}`).catch(() => null); });
  await page.waitForTimeout(2500);
  const load = await page.evaluate(() => window.atlas.outside.inatLoad());
  check(inat === 60 && load === 60, `iNaturalist is asked at most 60 times a minute: ${inat} of 70 calls went out at once, the rest wait`);
  // Offline: a call fails at once; On this day (seen once online) keeps the stories' events and says Wikipedia's need
  // a connection.
  await page.evaluate(() => window.__menu('On this day'));
  await page.waitForSelector('.otd-story', { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(400);
  await ctx.setOffline(true);
  const off = await page.evaluate(async () => { const t = performance.now(); const e = await window.atlas.outside.fetch('https://api.gbif.org/v1/species/search?q=oak').then(() => 'answered', (x) => x.name); return { e, ms: performance.now() - t }; });
  await page.evaluate(() => window.__menu('On this day'));
  await page.waitForFunction(() => /internet/.test(document.querySelector('.otd-wiki')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {});
  const otd = await page.evaluate(() => ({ wiki: document.querySelector('.otd-wiki')?.textContent ?? '', stories: document.querySelectorAll('.otd-story').length }));
  check(off.e === 'Offline' && off.ms < 100 && /^Needs an internet connection\.$/.test(otd.wiki.trim()) && otd.stories > 0, `offline: a call fails at once (${Math.round(off.ms)} ms); On this day keeps the stories' ${otd.stories} events and says "${otd.wiki.trim().slice(0, 60)}"`);
  await ctx.setOffline(false);
  check(!errors.length, `fast, sturdy, accessible: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // The credits: every source by group, in plain words, in the app's language (French here).
  const cr = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=fr');
  await cr.page.evaluate(() => window.atlas.shell.openAbout(true));
  await cr.page.waitForSelector('[data-credit-group]', { timeout: 20000 }).catch(() => {});
  const credits = await cr.page.evaluate(() => {
    const items = [...document.querySelectorAll('.about [data-credit]')];
    const ne = document.querySelector('[data-credit="natural-earth"]');
    return { groups: document.querySelectorAll('.about [data-credit-group]').length, items: items.length, nav: document.querySelectorAll('.cr-nav .chip').length,
      title: document.querySelector('.cr-title')?.textContent ?? '', what: ne?.querySelector('.cr-what')?.textContent ?? '', lic: ne?.querySelector('.cr-lic')?.textContent ?? '',
      links: items.every((i) => /^https:/.test(i.querySelector('.cr-name')?.getAttribute('href') ?? '')) };
  });
  check(credits.groups === 9 && credits.items >= 70 && credits.nav === 9 && credits.title === 'Cartes et données des pays' && /^Les frontières/.test(credits.what) && credits.lic === 'Domaine public' && credits.links,
    `the credits: ${credits.items} sources in ${credits.groups} groups, in French ("${credits.title}"; Natural Earth: "${credits.what.slice(0, 40)}…", ${credits.lic})`);
  check(!cr.errors.length, `the credits: no page errors${cr.errors.length ? ': ' + cr.errors.join(' | ') : ''}`);
  await cr.ctx.close();
  // Reduce motion: a flight lands at once, the globe doesn't coast after a fling.
  const rm = await open({ ...devices['Pixel 7'], reducedMotion: 'reduce' }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  await rm.page.evaluate(() => window.atlas.app.flyTo(139.7, 35.7, 4));
  await rm.page.waitForTimeout(120);
  const flown = await rm.page.evaluate(() => { const v = window.atlas.app.renderer.view; return { lon: v.lon, lat: v.lat, animating: v.animating }; });
  check(!flown.animating && Math.abs(flown.lon - 139.7) < 0.5 && Math.abs(flown.lat - 35.7) < 0.5, `with reduce motion a flight lands at once (${flown.lon.toFixed(1)}, ${flown.lat.toFixed(1)})`);
  check(!rm.errors.length, `reduce motion: no page errors${rm.errors.length ? ': ' + rm.errors.join(' | ') : ''}`);
  await rm.ctx.close();
}

// 61. Store-ready (v0.48.0). The website's own pages: the privacy policy, help and support, and the credits, in five
// languages; the English page sends a reader to their browser's language, unless the address asks for English. About
// links to them in the app's language (the website's own address in the apps, marked ?app=1). Supporting Mundora: a
// Ko-fi button in the round button's list and in About, on the website only, never in the apps. And the fixes from the
// phone test: Today's reads are one "To read" list of full-width lines; Legacies of the past names the country the
// device is in (from its location), with the phone's region when the location is refused; the Outline game's shape
// shrinks while the answer box has the focus on a phone, so the card stays above the keyboard.
{
  // The pages.
  const pg = await browser.newContext({ locale: 'es-MX', viewport: { width: 390, height: 844 } });
  const p = await pg.newPage();
  const perr = [];
  p.on('pageerror', (e) => perr.push(e.message));
  await p.goto(`${url}privacy.html`, { waitUntil: 'load' });
  await p.waitForURL(/privacy\.es\.html/, { timeout: 5000 }).catch(() => {});
  const es = await p.evaluate(() => ({ at: location.pathname, lang: document.documentElement.lang, h1: document.querySelector('h1')?.textContent ?? '', langs: document.querySelectorAll('.langs a').length, sky: /Usar mi ubicación/.test(document.body.textContent ?? '') }));
  await p.goto(`${url}privacy.html?lang=en`, { waitUntil: 'load' });
  await p.waitForTimeout(500);
  const en = await p.evaluate(() => ({ at: location.pathname, h1: document.querySelector('h1')?.textContent ?? '', rows: document.querySelectorAll('tbody tr').length, nav: [...document.querySelectorAll('nav.pages a')].map((a) => a.getAttribute('href')).join(' ') }));
  check(/privacy\.es\.html$/.test(es.at) && es.lang === 'es' && es.h1 === 'Política de privacidad' && es.langs === 5 && es.sky && /privacy\.html$/.test(en.at) && en.h1 === 'Privacy policy' && en.rows >= 9 && en.nav === 'privacy.html support.html credits.html',
    `the privacy policy: a Spanish browser gets "${es.h1}" (${es.at}), ?lang=en keeps "${en.h1}" with ${en.rows} services; menu ${en.nav}`);
  const pages = [];
  for (const page of ['privacy', 'support', 'credits']) for (const l of ['en', 'es', 'pt', 'fr', 'de']) {
    const r = await p.goto(`${url}${page}${l === 'en' ? '' : `.${l}`}.html?lang=${l}`, { waitUntil: 'load' });
    pages.push(await p.evaluate(([pageId, l2, status]) => ({ id: `${pageId}.${l2}`, ok: status === 200 && document.documentElement.lang === l2 && !!document.querySelector('main h1')?.textContent?.trim() && document.querySelectorAll('.langs a').length === 5, h1: document.querySelector('main h1')?.textContent ?? '', items: document.querySelectorAll('main article').length, faq: document.querySelectorAll('main details').length, donate: document.querySelectorAll('[data-donate]').length, kofi: document.querySelector('[data-kofi]')?.getAttribute('href') ?? '', koFiText: /Ko-fi/.test(document.querySelector('main')?.textContent ?? '') }), [page, l, r?.status() ?? 0]));
  }
  const bad = pages.filter((x) => !x.ok).map((x) => x.id);
  const deCredits = pages.find((x) => x.id === 'credits.de'), frHelp = pages.find((x) => x.id === 'support.fr');
  // The donation parts: on the help page and in the privacy policy once there is a Ko-fi page (src/app/donate.json).
  const kofi = (JSON.parse(fs.readFileSync('src/app/donate.json', 'utf8')).kofi ?? '').trim();
  const donateOk = kofi
    ? pages.filter((x) => x.id.startsWith('support.')).every((x) => x.donate === 1 && x.kofi === `https://ko-fi.com/${kofi}`) && pages.filter((x) => x.id.startsWith('privacy.')).every((x) => x.koFiText) && pages.filter((x) => x.id.startsWith('credits.')).every((x) => x.donate === 0)
    : pages.every((x) => x.donate === 0 && !x.koFiText);
  check(!bad.length && deCredits.items >= 70 && frHelp.faq === 8 && donateOk,
    `15 pages in five languages${bad.length ? `; broken: ${bad.join(', ')}` : ''}: "${deCredits.h1}" lists ${deCredits.items} sources, "${frHelp.h1}" ${frHelp.faq} questions; ${kofi ? `the help pages' Ko-fi button goes to ${pages.find((x) => x.id === 'support.en').kofi}` : 'no donation parts while there is no Ko-fi page'}`);
  if (kofi) {
    // Opened from the apps (?app=1): no donation part, and the pages' own links keep ?app=1.
    await p.goto(`${url}support.html?lang=en&app=1`, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    const fromApp = await p.evaluate(() => ({ shown: [...document.querySelectorAll('[data-donate]')].some((x) => getComputedStyle(x).display !== 'none'), privacy: document.querySelector('nav.pages a[href*="privacy"]')?.getAttribute('href') ?? '' }));
    check(!fromApp.shown && /app=1/.test(fromApp.privacy), `the help page opened from the apps hides the Ko-fi button, and its links keep ?app=1 (${fromApp.privacy})`);
  }
  check(!perr.length, `the pages: no page errors${perr.length ? ': ' + perr.join(' | ') : ''}`);
  await pg.close();

  // About's links and the donation button on the website (a Ko-fi page set for the test).
  const web = await browser.newContext({ ...devices['Pixel 7'] });
  await web.addInitScript(MENU_HELPER);
  await web.addInitScript(() => { window.__atlasKofi = 'mundora'; });
  const w = await web.newPage();
  const werr = [];
  w.on('pageerror', (e) => werr.push(e.message));
  await w.goto(url + '#p=globe&l=political&c=0,20,1.1&lang=fr', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await w.waitForFunction(() => window.atlas, null, { timeout: 60000 });
  await w.waitForTimeout(800);
  const row = await w.evaluate(() => window.atlas.shell['menuItems'].find((m) => m.id === 'donate')?.label() ?? '');
  await w.evaluate(() => window.__menu('Soutenir Mundora'));
  await w.waitForSelector('.about [data-kofi]', { timeout: 10000 }).catch(() => {});
  await w.waitForTimeout(600);
  const about = await w.evaluate(() => {
    const box = document.querySelector('.about [data-donate]'), sb = document.querySelector('.sheet-body');
    return { kofi: document.querySelector('.about [data-kofi]')?.getAttribute('href') ?? '', priv: document.querySelector('.about [data-site="privacy"]')?.getAttribute('href') ?? '', help: document.querySelector('.about [data-site="support"]')?.getAttribute('href') ?? '',
      shown: !!box && !!sb && box.getBoundingClientRect().top < sb.getBoundingClientRect().bottom && box.getBoundingClientRect().bottom > sb.getBoundingClientRect().top };
  });
  check(row === 'Soutenir Mundora' && about.kofi === 'https://ko-fi.com/mundora' && about.shown && about.priv === 'privacy.fr.html' && about.help === 'support.fr.html',
    `the website: "${row}" opens About at the Ko-fi button (${about.kofi}); About links to ${about.priv} and ${about.help}`);
  check(!werr.length, `the donation button: no page errors${werr.length ? ': ' + werr.join(' | ') : ''}`);
  await web.close();
  // In the apps (the pretend app): no donation anywhere, and the links go to the website, marked as from the app.
  const app = await browser.newContext({ ...devices['Pixel 7'] });
  await app.addInitScript(() => { window.__atlasNative = 'android'; window.__atlasKofi = 'mundora'; });
  const a = await app.newPage();
  await a.goto(url + '#p=globe&l=political&c=0,20,1.1&lang=de', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await a.waitForFunction(() => window.atlas, null, { timeout: 60000 });
  await a.waitForTimeout(800);
  await a.evaluate(() => window.atlas.shell.openAbout(true));
  await a.waitForSelector('.about [data-site="privacy"]', { timeout: 10000 }).catch(() => {});
  const inApp = await a.evaluate(() => ({ row: !!window.atlas.shell['menuItems'].find((m) => m.id === 'donate'), kofi: document.querySelectorAll('.about [data-donate], .about [data-kofi]').length, priv: document.querySelector('.about [data-site="privacy"]')?.getAttribute('href') ?? '' }));
  check(!inApp.row && !inApp.kofi && inApp.priv === 'https://divaor.github.io/globe/privacy.de.html?app=1', `the apps: no donation button or row; the privacy policy is ${inApp.priv}`);
  await app.close();

  // Today: one "To read" list, every line the same width.
  const td = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  await td.page.evaluate(() => window.atlas.today.openPanel());
  await td.page.waitForSelector('[data-today="reads"]', { timeout: 15000 }).catch(() => {});
  await td.page.waitForTimeout(600);
  const reads = await td.page.evaluate(() => ({ titles: [...document.querySelectorAll('.today-panel .sec-title')].filter((x) => /To read/.test(x.textContent ?? '')).length,
    ids: [...document.querySelectorAll('[data-today="reads"] > [data-today-item]')].map((x) => x.dataset.todayItem), widths: [...document.querySelectorAll('[data-today="reads"] > [data-today-item]')].map((x) => Math.round(x.getBoundingClientRect().width)) }));
  check(reads.titles === 1 && reads.ids.includes('legacy') && reads.ids.length >= 3 && new Set(reads.widths).size === 1,
    `Today: one "To read" list (${reads.ids.join(', ')}), every line ${reads.widths[0]} px wide`);
  check(!td.errors.length, `Today: no page errors${td.errors.length ? ': ' + td.errors.join(' | ') : ''}`);
  await td.ctx.close();

  // Legacies: a Mexican phone in Paris says France; with the location refused, the phone's region (Mexico).
  const lg = await open({ ...devices['Pixel 7'], locale: 'es-MX', geolocation: { latitude: 48.86, longitude: 2.35 }, permissions: ['geolocation'] }, '#p=globe&l=political&c=0,20,1.1&lang=es');
  await lg.page.evaluate(() => window.atlas.legacy.open({ v: 'home' }));
  await lg.page.waitForSelector('[data-legacy="mine"][data-iso="FRA"]', { timeout: 15000 }).catch(() => {});
  const home = await lg.page.evaluate(() => ({ iso: document.querySelector('[data-legacy="mine"]')?.getAttribute('data-iso') ?? '', text: document.querySelector('[data-legacy="mine"]')?.textContent ?? '', locate: !!document.querySelector('[data-legacy="locate"]'), kept: localStorage.getItem('atlas-globe:here') ?? '' }));
  await lg.page.evaluate(() => window.atlas.legacy.open({ v: 'item', civ: 'romans', id: 'latin-alphabet' }));
  await lg.page.waitForSelector('[data-legacy="mine-use"]', { timeout: 15000 }).catch(() => {});
  const use = await lg.page.evaluate(() => ({ iso: document.querySelector('[data-legacy="mine-use"]')?.getAttribute('data-iso') ?? '', text: document.querySelector('[data-legacy="mine-use"]')?.textContent ?? '' }));
  check(home.iso === 'FRA' && /Francia/.test(home.text) && !home.locate && /"iso":"FRA"/.test(home.kept) && !/lat|lon/.test(home.kept) && use.iso === 'FRA' && /Francia/.test(use.text),
    `Legacies, a Mexican phone in Paris: "${home.text}", and on a legacy "${use.text}" (kept on the device: ${home.kept.replace(/,"t":\d+/, '')})`);
  check(!lg.errors.length, `Legacies with the location: no page errors${lg.errors.length ? ': ' + lg.errors.join(' | ') : ''}`);
  await lg.ctx.close();
  const nolg = await open({ ...devices['Pixel 7'], locale: 'es-MX', permissions: [] }, '#p=globe&l=political&c=0,20,1.1&lang=es');
  await nolg.page.evaluate(() => window.atlas.legacy.open({ v: 'home' }));
  await nolg.page.waitForSelector('[data-legacy="mine"]', { timeout: 15000 }).catch(() => {});
  await nolg.page.waitForTimeout(1500);
  const refused = await nolg.page.evaluate(() => ({ iso: document.querySelector('[data-legacy="mine"]')?.getAttribute('data-iso') ?? '', locate: document.querySelector('[data-legacy="locate"]')?.textContent ?? '' }));
  check(refused.iso === 'MEX' && /Usar dónde estoy/.test(refused.locate), `Legacies with the location refused: the phone's region (${refused.iso}), and "${refused.locate.trim()}"`);
  await nolg.ctx.close();

  // The Outline game on a phone: the shape shrinks while the answer box has the focus, and grows back after.
  const ol = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  await ol.page.evaluate(() => window.atlas.play.outline.start());
  await ol.page.waitForSelector('.play-card .outline-canvas', { timeout: 15000 }).catch(() => {});
  await ol.page.waitForTimeout(400);
  await ol.page.focus('.play-card .names-input').catch(() => {});
  await ol.page.waitForTimeout(400);
  const typing = await ol.page.evaluate(() => { const c = document.querySelector('.play-card'), cv = c?.querySelector('.outline-canvas'); return { on: !!c?.classList.contains('typing'), h: Math.round(cv?.getBoundingClientRect().height ?? 0), bottom: Math.round(c?.getBoundingClientRect().bottom ?? 0), vh: innerHeight }; });
  await ol.page.evaluate(() => document.activeElement?.blur());
  await ol.page.waitForTimeout(300);
  const after = await ol.page.evaluate(() => { const c = document.querySelector('.play-card'); return { on: !!c?.classList.contains('typing'), h: Math.round(c?.querySelector('.outline-canvas')?.getBoundingClientRect().height ?? 0) }; });
  check(typing.on && typing.h <= 100 && typing.bottom < typing.vh * 0.55 && !after.on && after.h > typing.h,
    `Outline on a phone: typing, the shape is ${typing.h} px tall and the card ends at ${typing.bottom} of ${typing.vh} px (above where a keyboard opens); after, ${after.h} px again`);
  check(!ol.errors.length, `Outline while typing: no page errors${ol.errors.length ? ': ' + ol.errors.join(' | ') : ''}`);
  await ol.ctx.close();
}

// 62. Tonight's sky and the solar system to tap through (v0.49.0). Explore → Tonight's sky from a phone in Mexico City
// (its location allowed): the Moon now (phase, lit, rises and sets, the next four phases, its real face drawn), the
// sky around the horizon, the seven planets (Jupiter's four moons, Saturn's rings), what to point a telescope at, the
// dark hours, in the device's own time; the slider and another night (the eclipse full moon of 3 March 2026); a tap
// on the globe moves the place (Sydney: facing north, its own time zone); the sky view and back; Today's line; the
// search box; Spanish. Around the globe (v0.50.0): nothing at the usual zoom; zoomed all the way out, the Moon on its
// real orbit at its real size and the Sun clear of the buttons (tap the Moon: there; zoomed out there, the Earth to
// scale, see-through in front of the Moon and solid behind it; tap the Earth: home); the Sun goes to the Sun (v0.54.0);
// from the solar system, Saturn wears its rings, zoomed out its two moons on their orbits; Titan with Saturn in front (see-through) and
// behind; nothing during a game (the zoom back to its usual end); the light theme's globe floats in dark space, its
// flat maps do not.
{
  const tn = await open({ ...devices['Pixel 7'], locale: 'en-GB', timezoneId: 'America/Mexico_City', geolocation: { latitude: 19.43, longitude: -99.13 }, permissions: ['geolocation'] }, '#p=globe&l=political&c=-99,19,1.1&lang=en');
  const p = tn.page;
  await p.evaluate(() => window.__menu('Tonight’s sky'));
  await p.waitForSelector('.tonight [data-tonight="phase"]', { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => window.atlas.tonight.info.place?.mine && window.atlas.tonight.info.targets.length > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const a = await p.evaluate(() => {
    const i = window.atlas.tonight.info;
    const c = document.querySelector('.tn-moon-disc'), d = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
    let lit = 0; if (d) for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] > 150) lit++;
    return { ...i, moonPx: lit, phaseText: document.querySelector('[data-tonight="phase"]')?.textContent ?? '', now: document.querySelector('[data-tonight="moon-now"]')?.textContent ?? '',
      planetsShown: document.querySelectorAll('.tn-planet').length, targetsShown: document.querySelectorAll('.tn-target').length, phases: document.querySelectorAll('.tn-ph').length, days: document.querySelectorAll('.tn-day').length,
      foot: document.querySelector('.tn-foot')?.textContent ?? '', pano: (document.querySelector('.tn-pano')?.width ?? 0) > 0 };
  });
  check(a.open && ['new', 'waxing-crescent', 'first-quarter', 'waxing-gibbous', 'full', 'waning-gibbous', 'last-quarter', 'waning-crescent'].includes(a.phase) && a.lit >= 0 && a.lit <= 1 && a.moonPx > 300 && a.next.length === 4 && new Set(a.next).size === 4 && a.phases === 4 && a.days === 30,
    `Tonight's sky: "${a.phaseText}", ${Math.round(a.lit * 100)}% lit, ${a.age.toFixed(1)} days old (${a.moonPx} lit pixels of its face); ${a.now}; the next phases ${a.next.join(', ')}; 30 nights`);
  check(a.place?.mine && Math.abs(a.place.lon + 99.1) < 0.2 && /device/.test(a.zone) && a.planetsShown === 7 && a.jupiter.length === 4 && Math.abs(a.ring) < 30 && a.targetsShown >= 4 && a.pano && a.overlay > 0,
    `from ${a.place?.label} (${a.place?.lat}, ${a.place?.lon}), times in ${a.zone}: 7 planets (${a.visible.length} up tonight: ${a.visible.join(', ')}), Jupiter's moons ${a.jupiter.map((m) => `${m.id} ${m.x.toFixed(1)}`).join(' ')}, Saturn's rings ${a.ring.toFixed(1)}°; ${a.targetsShown} targets (${a.targets.slice(0, 4).join(', ')}…)`);
  // The slider: noon; another night: the eclipse's full moon.
  const r0 = a.moonRenders;
  await p.evaluate(() => { const r = document.querySelector('[data-tonight="slider"]'); r.value = '0'; r.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(400);
  const noon = await p.evaluate(() => ({ when: document.querySelector('[data-tonight="when"]')?.textContent ?? '', renders: window.atlas.tonight.info.moonRenders }));
  await p.evaluate(() => { const d = document.querySelector('[data-tonight="date"]'); d.value = '2026-03-02'; d.dispatchEvent(new Event('change')); });
  await p.waitForTimeout(800);
  const ecl = await p.evaluate(() => ({ ...window.atlas.tonight.info, phaseText: document.querySelector('[data-tonight="phase"]')?.textContent ?? '' }));
  check(noon.renders > r0 && /12:\d\d/.test(noon.when) && ecl.phase === 'full' && ecl.lit > 0.97 && ecl.rise && ecl.set,
    `the slider to the place's solar noon ("${noon.when}"); the night of 2 March 2026: "${ecl.phaseText}", ${Math.round(ecl.lit * 100)}% lit, rising ${new Date((ecl.rise - 2440587.5) * 864e5).toISOString().slice(11, 16)} UTC`);
  // A tap on the globe: Sydney.
  await p.evaluate(() => { window.atlas.app.renderer.view.flyTo({ lon: 151.2, lat: -25 }, 0); window.atlas.app.renderer.requestRender(); });
  await p.waitForTimeout(700);
  const at = await p.evaluate(() => { const v = window.atlas.app.renderer.view.project(151.2, -33.9); const top = document.querySelector('.sheet')?.getBoundingClientRect().top ?? innerHeight; return v ? { x: v[0], y: v[1], top } : null; });
  if (at && at.y < at.top - 10) await p.mouse.click(at.x, at.y);
  else await p.evaluate(() => window.atlas.tonight.setPlace(151.2, -33.9));
  await p.waitForFunction(() => /UTC\+1[01]/.test(window.atlas.tonight.info.zone), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(500);
  const syd = await p.evaluate(() => ({ ...window.atlas.tonight.info.place, zone: window.atlas.tonight.info.zone, cap: document.querySelector('.tn-look .muted')?.textContent ?? '' }));
  check(!syd.mine && /Australia/.test(syd.label) && /UTC\+1[01]/.test(syd.zone) && /Facing north/.test(syd.cap), `a tap on the globe: ${syd.label} (${syd.lat}, ${syd.lon}), times in ${syd.zone}; "${syd.cap.slice(0, 50)}…"`);
  // The sky view, and back.
  await p.click('[data-tonight="moon-sky"]');
  await p.waitForTimeout(1500);
  const sky = await p.evaluate(() => ({ open: window.atlas.sky.info.open, lat: window.atlas.sky.info.lat, back: document.querySelector('.sky-back:not([hidden])')?.textContent ?? '' }));
  await p.click('.sky-back').catch(() => {});
  await p.waitForTimeout(1200);
  const backOk = await p.evaluate(() => window.atlas.tonight.isOpen && !window.atlas.sky.info.open);
  check(sky.open && Math.abs(sky.lat + 33.9) < 0.2 && /Tonight/.test(sky.back) && backOk, `"See the Moon in the sky" opens the sky from Sydney (${sky.lat}); "${sky.back}" comes back`);
  // The search box and Today.
  const hit = await p.evaluate(() => window.atlas.shell.search.extra.flatMap((f) => f('moon phase', (n) => (/moon phase/i.test(n) ? 90 : 0))).find((x) => /Tonight/.test(x.label))?.label ?? '');
  await p.evaluate(() => window.atlas.shell.sheet.close());
  await p.evaluate(() => window.atlas.today.openPanel());
  await p.waitForSelector('[data-today-item="tonight"]', { timeout: 10000 }).catch(() => {});
  const today = await p.evaluate(() => document.querySelector('[data-today-item="tonight"]')?.textContent ?? '');
  check(hit === 'Tonight’s sky' && /% lit/.test(today), `the search box finds "${hit}" for "moon phase"; Today: "${today.trim()}"`);
  check(!tn.errors.length, `Tonight's sky: no page errors${tn.errors.length ? ': ' + tn.errors.join(' | ') : ''}`);
  await tn.ctx.close();

  // In Spanish.
  const es = await open({ ...devices['Pixel 7'], locale: 'es-MX', timezoneId: 'America/Mexico_City', permissions: [] }, '#p=globe&l=political&c=-99,19,1.1&lang=es');
  await es.page.evaluate(() => window.atlas.tonight.open({ lon: -99.13, lat: 19.43 }));
  await es.page.waitForSelector('.tonight [data-tonight="phase"]', { timeout: 15000 }).catch(() => {});
  await es.page.waitForTimeout(1500);
  const esT = await es.page.evaluate(() => ({ phase: document.querySelector('[data-tonight="phase"]')?.textContent ?? '', title: document.querySelector('.sheet-title, .sheet h2')?.textContent ?? '', planets: [...document.querySelectorAll('.tn-planet strong')].map((x) => x.textContent ?? '').join(' ') }));
  check(/Luna|Cuarto|Gibosa/.test(esT.phase) && /Júpiter/.test(esT.planets) && /Saturno/.test(esT.planets), `in Spanish: "${esT.phase}"; ${esT.planets.replace(/\s+/g, ' ').slice(0, 60)}…`);
  check(!es.errors.length, `Tonight's sky in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();

  // Around the globe (v0.50.0): the neighbourhood once zoomed all the way out, at its real sizes and places.
  const ar = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  const q = ar.page;
  await q.waitForTimeout(800);
  // Out (or to `z`) over lon, lat, and what is shown.
  const out = async (lon, lat, z = 0) => {
    for (let k = 0; k < 2; k++) {
      await q.evaluate(([lon, lat, z]) => { const v = window.atlas.app.renderer.view; v.flyTo({ lon, lat, zoom: z === 'fit' ? window.atlas.around.info.fitMoons : Math.max(v.minZoom, z) }, 1); window.atlas.app.renderer.requestRender(); }, [lon, lat, z]);
      await q.waitForTimeout(600);
    }
    await q.waitForTimeout(900);
    return q.evaluate(() => {
      const a = window.atlas.around, g = a['g'], ui = window.atlas.app.renderer.boxesOf(document.querySelectorAll('.topbar .brand, .topbar .search-btn, .topbar .me-btn, .zoombar, .chips .fchip, .dock, .worldbar'), 0);
      const under = (p) => !!p && ui.some((b) => p.x > b[0] && p.x < b[2] && p.y > b[1] && p.y < b[3]);
      return { ...a.info, R: g?.R, cx: g?.cx, cy: g?.cy, sunUnder: under(a.info.sun), toast: document.querySelector('.toast')?.textContent ?? '', id: window.atlas.space.surface.id, mode: window.atlas.app.mode };
    });
  };
  const close = (a, b, tol) => Math.abs(a - b) <= tol;
  // Where the planet is overhead on a moon (its 0° meridian, give or take the moon's wobbles).
  const sub = () => q.evaluate(() => {
    const s = window.atlas.around['sys'], p = s.members[0].pos, a = s.axes, d = (u) => p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
    const x = d(a.X), y = d(a.Y), z = d(a.pole);
    return [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(z / Math.hypot(x, y, z)) * 180) / Math.PI];
  });
  const near0 = await q.evaluate(() => ({ ...window.atlas.around.info, zoom: window.atlas.app.renderer.view.zoom }));
  check(near0.world === 'earth' && !near0.on && !near0.sun && near0.minZoom < 0.6, `at the usual zoom (${near0.zoom.toFixed(1)}) nothing around the Earth; the zoom may go out to ${near0.minZoom.toFixed(3)}`);
  const e0 = await out(0, 20);
  const moon = e0.members?.find((m) => m.id === 'moon');
  const mDist = moon ? Math.hypot(moon.x - e0.cx, moon.y - e0.cy, moon.z * e0.R) / e0.R : 0;
  check(e0.on && moon?.on && close(moon.r / e0.R, 1737.4 / 6371, 0.005) && mDist > 55 && mDist < 64.5 && e0.orbits === 1 && e0.sun && !e0.sunUnder && e0.me && /Keep zooming out/.test(e0.toast),
    `zoomed all the way out: the Moon ${mDist.toFixed(1)} Earth radii away, ${(moon?.r / e0.R).toFixed(3)} as wide, on its orbit; the Earth (${e0.R.toFixed(1)} px) marked; the Sun at ${Math.round(e0.sun?.x)},${Math.round(e0.sun?.y)}, clear of the buttons and the tab bar; "${e0.toast}"`);
  if (moon) await q.mouse.click(moon.x, moon.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'moon' && window.atlas.app.mode === 'world', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(1500);
  const [mlo, mla] = await sub();
  const m0 = await out(mlo, mla, 0.12), m1 = await out(mlo + 180, -mla, 0.12);
  const ef = m0.members?.find((m) => m.id === 'earth'), eb = m1.members?.find((m) => m.id === 'earth');
  check(m0.id === 'moon' && ef && close(ef.r / m0.R, 6371 / 1737.4, 0.02) && ef.z > 0 && ef.seeThrough && eb?.z < 0 && !eb.seeThrough && m0.sun && m1.sun,
    `a tap on the Moon goes there (the Earth overhead at ${mlo.toFixed(1)}, ${mla.toFixed(1)}); zoomed out, the Earth ${(ef?.r / m0.R).toFixed(2)} times as wide, see-through in front of it (from the near side) and solid behind it (from the far side); the Sun on both`);
  const m2 = await out(180, 0);
  const et = m2.members?.find((m) => m.id === 'earth');
  if (et?.on) await q.mouse.click(et.x, et.y);
  await q.waitForFunction(() => !window.atlas.app.mode, null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(1200);
  const home = await out(0, 20);
  check(!home.mode && home.sun, `a tap on the Earth comes home`);
  if (home.sun) await q.mouse.click(home.sun.x, home.sun.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'sun', null, { timeout: 10000 }).catch(() => {});
  const onSun = await q.evaluate(() => window.atlas.space.surface.id);
  await q.evaluate(() => window.atlas.space.openOrrery?.());
  await q.waitForFunction(() => window.atlas.orrery.isOpen, null, { timeout: 10000 }).catch(() => {});
  await q.waitForTimeout(1200);
  const sat = await q.evaluate(() => { const o = window.atlas.orrery, s = o['spots'].find((x) => x.id === 'saturn'), r = document.querySelector('.orr canvas')?.getBoundingClientRect(); return s && r ? { x: r.left + s.x, y: r.top + s.y, open: o.isOpen } : null; });
  if (sat) await q.mouse.click(sat.x, sat.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'saturn', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2000);
  const s0 = await q.evaluate(() => ({ id: window.atlas.space.surface.id, orrery: window.atlas.orrery.isOpen, ...window.atlas.around.info }));
  const s1 = await out(30, 20);
  check(onSun === 'sun' && sat?.open && s0.id === 'saturn' && !s0.orrery && s0.rings > 0 && !s0.on && s1.on && s1.members.map((m) => m.id).sort().join() === 'enceladus,titan' && s1.orbits === 2 && s1.sun,
    `a tap on the Sun goes to the Sun (${onSun}); in the solar system a tap on Saturn goes there: its rings drawn (${s0.rings}); zoomed out, ${s1.members.map((m) => m.id).join(' and ')} on ${s1.orbits} orbits and the Sun${s1.sun ? '' : ' (no Sun)'}${s0.on ? ' (shown before zooming out)' : ''}`);
  // Its moons apart (zoomed out further, they gather on Saturn and its orbit round the Sun shows).
  const s2 = await out(30, 20, 'fit');
  const titan = s2.members?.find((m) => m.id === 'titan');
  if (titan) await q.mouse.click(titan.x, titan.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'titan', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  // Titan keeps its 0° meridian toward Saturn: from over it Saturn is in front, from the far side behind.
  const [tlo, tla] = await sub();
  const t0 = await out(tlo, tla, 0.2);
  const big = await q.evaluate(() => { const c = window.atlas.around['big']?.canvas, d = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data; let n = 0; if (d) for (let k = 3; k < d.length; k += 4) if (d[k]) n++; return n; });
  const t1 = await out(tlo + 180, -tla, 0.03);
  const sf = t0.members?.find((m) => m.id === 'saturn'), sb = t1.members?.find((m) => m.id === 'saturn');
  check(t0.id === 'titan' && sf?.seeThrough && sf.z > 0 && close(sf.r / t0.R, 58232 / 2574.7, 0.2) && big > 2000 && sb?.z < 0 && sb.on && !sb.seeThrough && t1.sun,
    `a tap on Titan goes there (Saturn overhead at ${tlo.toFixed(1)}, ${tla.toFixed(1)}); zoomed out, Saturn ${(sf?.r / t0.R).toFixed(1)} times as wide: see-through in front of it (${big} pixels drawn), behind it from the far side`);
  await q.evaluate(() => window.atlas.space.exit());
  await q.waitForTimeout(1200);
  await out(0, 20);
  await q.evaluate(() => window.atlas.play.outline.start());
  await q.waitForTimeout(1500);
  const inGame = await q.evaluate(() => ({ world: window.atlas.around.info.world, min: window.atlas.app.renderer.view.minZoom, zoom: window.atlas.app.renderer.view.zoom }));
  check(inGame.world === '' && inGame.min === 0.6 && inGame.zoom >= 0.6, `nothing around the globe during a game, the zoom back to its usual end (${inGame.zoom.toFixed(2)})`);
  check(!ar.errors.length, `around the globe: no page errors${ar.errors.length ? ': ' + ar.errors.join(' | ') : ''}`);
  await ar.ctx.close();

  // The light theme: the globe floats in dark space, a flat map keeps its paper.
  const lt = await open({ ...devices['Pixel 7'], colorScheme: 'light' }, '#p=globe&l=political&c=0,20,1.1&lang=en');
  await lt.page.evaluate(() => { try { window.atlas.app.setTheme?.('light'); } catch { /* the phone's */ } });
  await lt.page.waitForTimeout(1000);
  for (let k = 0; k < 2; k++) { await lt.page.evaluate(() => { const v = window.atlas.app.renderer.view; v.flyTo({ zoom: v.minZoom }, 1); window.atlas.app.renderer.requestRender(); }); await lt.page.waitForTimeout(700); }
  const light = await lt.page.evaluate(() => ({ theme: document.documentElement.dataset.theme, dark: document.documentElement.classList.contains('space-dark'), brand: getComputedStyle(document.querySelector('.brand-name')).color, sun: !!window.atlas.around.info.sun }));
  await lt.page.evaluate(() => window.atlas.app.setProjection('robinson', false));
  await lt.page.waitForTimeout(1200);
  const flat = await lt.page.evaluate(() => document.documentElement.classList.contains('space-dark'));
  check(light.theme === 'light' && light.dark && /242, 245, 250/.test(light.brand) && light.sun && !flat, `the light theme: dark space around the globe (the name in ${light.brand}, the Sun there); a flat map keeps its paper`);
  check(!lt.errors.length, `the light theme's space: no page errors${lt.errors.length ? ': ' + lt.errors.join(' | ') : ''}`);
  await lt.ctx.close();
}

// 63. Locked, followed, played (v0.51.0): the solar system around the globe, zoomed out. The lock button on the zoom
// controls and the play bar show only then; locked to the orbit, the Moon's orbit lies level and a drag turns it round
// its pole; time plays at a chosen speed and comes back to now; following the Sun, the Sun stays put while the months
// go by and the night side is shaded; zoomed all the way out, the Earth's orbit round the Sun and the Sun at its real
// place (tap: the solar system); on the Moon, following the Earth keeps the Earth put while the Sun goes round; free
// again, the roll eases away and a drag far out turns the view gently; a game hands everything back.
{
  const lk = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-40,15,1.1&lang=en');
  const q = lk.page;
  await q.waitForTimeout(800);
  const zoom = async (z) => {
    for (let k = 0; k < 2; k++) {
      await q.evaluate((z) => { const v = window.atlas.app.renderer.view; v.flyTo({ zoom: z === 'min' ? v.minZoom : z === 'fit' ? window.atlas.around.info.fitMoons : z }, 1); window.atlas.app.renderer.requestRender(); }, z);
      await q.waitForTimeout(500);
    }
    await q.waitForTimeout(500);
  };
  // The tilt of the first orbit on the screen (0: level), the Sun's and the planet's way from the globe's centre.
  const probe = () => q.evaluate(() => {
    const a = window.atlas.around, g = a['g'], sys = a['sys'], i = a.info, v = window.atlas.app.renderer.view;
    const fr = (w) => [0, 1, 2].map((k) => w[0] * [sys.axes.X, sys.axes.Y, sys.axes.pole][k][0] + w[1] * [sys.axes.X, sys.axes.Y, sys.axes.pole][k][1] + w[2] * [sys.axes.X, sys.axes.Y, sys.axes.pole][k][2]);
    const o = sys?.orbits[0];
    let tilt = null;
    if (o) {
      const pts = o.pts.map((p) => a['screen'](g, fr(p).map((x) => x / sys.R)));
      const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      let sxx = 0, syy = 0, sxy = 0; for (const p of pts) { sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; sxy += (p.x - mx) * (p.y - my); }
      tilt = (0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI;
    }
    const ang = (p) => (p ? (Math.atan2(p.y - g.cy, p.x - g.cx) * 180) / Math.PI : null);
    const par = i.members.find((m) => m.id === (i.world === 'moon' ? 'earth' : 'x'));
    const shown = (sel) => { const e = document.querySelector(sel); return !!e && !e.hidden && e.getBoundingClientRect().width > 0; };
    return { world: i.world, lock: i.lock, az: i.az, el: i.el, roll: v.roll, lon: v.lon, tilt, sunAng: ang(i.sun), sunReal: !!i.sun?.real, sun: i.sun, parAng: ang(par), jd: i.jd, playing: i.playing, night: i.night,
      sunOrbit: i.sunOrbit, btn: shown('[data-around="lock"]'), bar: shown('[data-around="bar"]'), now: shown('[data-around="now"]'), date: document.querySelector('[data-around="date"]')?.textContent ?? '' };
  });
  const lock = async (m) => { await q.click('[data-around="lock"]'); await q.waitForTimeout(250); const items = await q.$$eval('[data-lock]', (b) => b.map((x) => x.textContent)); await q.click(`[data-lock="${m}"]`); await q.waitForTimeout(1000); return items; };
  const dAng = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const nowJd = () => Date.now() / 86400000 + 2440587.5;

  const p0 = await probe();
  await zoom('fit');
  const p1 = await probe();
  const items = await lock('orbit');
  const p2 = await probe();
  check(!p0.btn && !p0.bar && p1.btn && p1.bar && items.join('|') === 'Turn freely|Lock to the orbit|Follow the Sun|Ride along, the Sun ahead' && p2.lock === 'orbit' && Math.abs(p2.el - 35) < 1 && Math.abs(p2.tilt) < 3,
    `the lock button and the play bar show once zoomed out (${items.join(', ')}); locked to the orbit, the camera ${p2.el.toFixed(0)}° above the orbit, the Moon's orbit lies level (${p2.tilt?.toFixed(1)}°; the view turned ${p2.roll.toFixed(1)}°, more or less with the time of day)`);
  await q.mouse.move(200, 330); await q.mouse.down(); await q.mouse.move(270, 330, { steps: 7 }); await q.mouse.up();
  await q.waitForTimeout(900);
  const p3 = await probe();
  check(dAng(p3.az, p2.az) > 5 && Math.abs(p3.el - p2.el) < 2 && Math.abs(p3.tilt) < 3, `a drag turns it round the orbit's pole (${dAng(p3.az, p2.az).toFixed(0)}°), the orbit still level (${p3.tilt?.toFixed(1)}°)`);
  await q.click('[data-around="play"]');
  await q.waitForTimeout(1500);
  await q.click('[data-around="play"]');
  await q.waitForTimeout(300);
  const p4 = await probe();
  check(!p4.playing && p4.jd - p3.jd > 0.5 && p4.jd - p3.jd < 4 && p4.now && /2026|2027/.test(p4.date), `play at 1 day/s: ${(p4.jd - p3.jd).toFixed(1)} days went by; "${p4.date}", and a way back to now`);
  await lock('sun');
  await zoom(0.35);
  const p5 = await probe();
  await q.evaluate(() => window.atlas.around.play(3));
  await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause());
  await q.waitForTimeout(300);
  const p6 = await probe();
  check(p5.lock === 'sun' && p6.jd - p5.jd > 20 && dAng(p6.sunAng, p5.sunAng) < 3 && p6.night,
    `following the Sun at 1 month/s: ${(p6.jd - p5.jd).toFixed(0)} days, the Sun kept at ${p5.sunAng?.toFixed(0)}° (now ${p6.sunAng?.toFixed(0)}°), the night side shaded`);
  await q.click('[data-around="now"]');
  await q.waitForTimeout(400);
  const p7 = await probe();
  check(Math.abs(p7.jd - nowJd()) < 0.01 && !p7.now && p7.date === 'Now', `"Now" goes back to now (${p7.date})`);
  await zoom('min');
  const p8 = await probe();
  check(p8.sunReal && p8.sunOrbit && p8.sun?.r < 3, `zoomed all the way out: the Earth's orbit round the Sun and the Sun at its real place, a dot ${p8.sun?.r.toFixed(2)} px across, named`);
  if (p8.sun) await q.mouse.click(p8.sun.x, p8.sun.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'sun', null, { timeout: 10000 }).catch(() => {});
  await q.waitForTimeout(1500);
  const sunNow = await q.evaluate(() => ({ id: window.atlas.space.surface.id, lock: window.atlas.around.info.lock, target: window.atlas.around.info.target }));
  check(sunNow.id === 'sun' && sunNow.lock === 'follow' && sunNow.target === 'earth', `a tap on the Sun there goes to the Sun, the lock along: following the Earth from it (${sunNow.lock}, ${sunNow.target})`);
  await q.waitForTimeout(800);
  await q.evaluate(() => window.atlas.space.enter('moon'));
  await q.waitForFunction(() => window.atlas.space.surface.id === 'moon', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2000);
  await zoom('fit');
  const moonItems = await lock('planet');
  await zoom(0.08);
  const m0 = await probe();
  await q.evaluate(() => window.atlas.around.play(2));
  await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause());
  await q.waitForTimeout(300);
  const m1 = await probe();
  check(moonItems.includes('Follow the Earth') && m1.lock === 'planet' && m1.jd - m0.jd > 5 && dAng(m1.parAng, m0.parAng) < 3 && dAng(m1.sunAng, m0.sunAng) > 20,
    `on the Moon, following the Earth: ${(m1.jd - m0.jd).toFixed(0)} days, the Earth kept at ${m0.parAng?.toFixed(0)}°, the Sun gone round ${dAng(m1.sunAng, m0.sunAng).toFixed(0)}°`);
  await q.evaluate(() => window.atlas.around.now());
  await q.evaluate(() => window.atlas.space.exit());
  await q.waitForTimeout(1500);
  await zoom('min');
  await lock('free');
  await q.waitForTimeout(800);
  const f0 = await probe();
  await q.mouse.move(200, 330); await q.mouse.down(); await q.mouse.move(220, 330, { steps: 4 }); await q.mouse.up();
  await q.waitForTimeout(700);
  const f1 = await probe();
  check(f0.lock === 'free' && Math.abs(f0.roll) < 0.5 && dAng(f1.lon, f0.lon) < 20, `free again, the view's roll eased away (${f0.roll.toFixed(2)}°); far out, a 20 px drag turns it ${dAng(f1.lon, f0.lon).toFixed(0)}° (not right round)`);
  await lock('orbit');
  await q.evaluate(() => window.atlas.around.play(1));
  await q.evaluate(() => window.atlas.play.outline.start());
  await q.waitForTimeout(1500);
  const g0 = await probe();
  check(g0.lock === 'free' && !g0.playing && !g0.btn && !g0.bar, 'a game hands everything back: free, stopped, the button and the bar away');
  check(!lk.errors.length, `locked, followed, played: no page errors${lk.errors.length ? ': ' + lk.errors.join(' | ') : ''}`);
  await lk.ctx.close();
}

// 64. Planets and moons (v0.52.0): the screensaver's tour of the solar system. Its card and settings in the
// screensaver's panel (the worlds as chips, All / Planets / Moons, how to follow, the time speed, shuffled); started,
// it flies to the first world, follows it as chosen while time plays, glides in or out, shows the world's name and a
// line about it with the date it is at, and after the seconds on each view moves on to the next; stopped, time is back
// to now, the view free and back on the Earth where it was.
{
  const tu = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-40,15,1.1&lang=en');
  const q = tu.page;
  await q.waitForTimeout(800);
  // Zoomed out past the usual end the globe is a small ball: the map's names wait; all the way out, the Earth's own
  // mark keeps its name and the Moon on it gives way.
  const names = async (z) => {
    for (let k = 0; k < 2; k++) { await q.evaluate((z) => { const v = window.atlas.app.renderer.view; v.flyTo({ zoom: z === 'min' ? v.minZoom : z }, 1); window.atlas.app.renderer.requestRender(); }, z); await q.waitForTimeout(600); }
    return q.evaluate(() => {
      const a = window.atlas.around, g = a['g'];
      // The names round the world's mark: each on its own line, none over another.
      const near = a['boxes'].filter((b) => Math.abs((b[0] + b[2]) / 2 - g.cx) < 80 && b[1] >= g.cy - 2 && b[1] < g.cy + 50);
      const overlap = near.some((b, i) => near.some((c, j) => j > i && b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]));
      return { drawn: window.atlas.app.renderer.labels.drawn.map((d) => d.text), me: a.info.me, moonSpot: a['spots'].some((s) => s.id === 'moon'), near: near.length, overlap };
    });
  };
  const n1 = await names(1.1), n2 = await names(0.3), n3 = await names('min');
  await names(1.1);
  check(n1.drawn.some((t) => /ocean/i.test(t)) && !n2.drawn.length && !!n3.me && n3.near >= 2 && !n3.overlap && n3.moonSpot,
    `the map's names at the usual zoom (${n1.drawn.filter((t) => /ocean/i.test(t)).join(', ')}), none when the globe is small (${n2.drawn.length}); all the way out the Earth's mark keeps its name and the Moon's goes under it (${n3.near} names, ${n3.overlap ? 'overlapping' : 'none over another'}), a tap still goes to the Moon`);
  await q.evaluate(() => window.atlas.shell.openScreensaver());
  await q.waitForSelector('[data-tour="start"]', { timeout: 8000 }).catch(() => {});
  const panel = await q.evaluate(() => ({
    card: !!document.querySelector('[data-playlist="space"]'),
    chips: document.querySelectorAll('[data-tour-world]').length,
    on: [...document.querySelectorAll('[data-tour-world].on')].map((b) => b.getAttribute('data-tour-world')),
    follow: [...document.querySelectorAll('[data-tour] .segmented button, [data-tour] [role="radio"]')].map((b) => b.textContent.trim()),
  }));
  await q.click('[data-tour-moons]');
  await q.waitForTimeout(200);
  const moons = await q.$$eval('[data-tour-world].on', (b) => b.map((x) => x.getAttribute('data-tour-world')));
  await q.click('[data-tour-world="ceres"]');
  await q.waitForTimeout(200);
  const kept = await q.evaluate(() => window.atlas.app.ambient.tour?.worlds ?? []);
  check(panel.card && panel.chips === 20 && panel.on.join() === 'earth,moon,mars,jupiter,io,europa,saturn,titan,neptune,pluto' && panel.follow.join('|').includes('A mix')
    && moons.join() === 'moon,io,europa,ganymede,callisto,enceladus,titan,triton,charon' && kept.includes('ceres') && kept.length === 10,
    `the tour in the screensaver's panel: a card, 20 worlds (${panel.on.length} chosen), Moons picks ${moons.length}, a tap adds Ceres; follow: ${panel.follow.join(', ')}`);
  // A short tour: the Moon (its planet), Mars (the Sun), Titan (its orbit), 8 s each.
  await q.evaluate(() => { const a = window.atlas.app.ambient; a.secs = 8; a.narrate = false; a.tour = { worlds: ['moon', 'mars', 'titan'], follow: 'mix', speed: 1, shuffle: false }; });
  const cam0 = await q.evaluate(() => window.atlas.app.renderer.view.camera());
  await q.click('[data-tour="start"]');
  await q.waitForFunction(() => window.atlas.shell.ambient.tour?.info.visits >= 1 && window.atlas.space.surface?.id === 'moon', null, { timeout: 20000 }).catch(() => {});
  await q.waitForTimeout(2500);
  const look = () => q.evaluate(() => {
    const t = window.atlas.shell.ambient.tour, a = window.atlas.around.info, v = window.atlas.app.renderer.view;
    return { ...t.info, on: window.atlas.app.ambient.on, amb: document.documentElement.classList.contains('ambient'), surface: window.atlas.space.surface?.id ?? '', mode: window.atlas.app.mode,
      lockNow: a.lock, playing: a.playing, jd: a.jd, zoom: v.zoom, cap: document.querySelector('.amb-caption')?.innerText ?? '', date: document.querySelector('[data-amb="tour-date"]')?.textContent ?? '',
      bar: (() => { const b = document.querySelector('.around-bar:not([hidden])'); return !!b && b.getBoundingClientRect().width > 0 && Number(getComputedStyle(b).opacity) > 0.05; })() };
  });
  const v1 = await look();
  await q.waitForTimeout(1500);
  const v1b = await look();
  check(v1.on && v1.amb && v1.world === 'moon' && v1.surface === 'moon' && v1.lock === 'planet' && v1.lockNow === 'planet' && v1.playing && v1b.jd - v1.jd > 0.5
    && /Moon/.test(v1.cap) && /Planets and moons · /.test(v1.date) && !v1.bar && Math.abs(Math.log(v1b.zoom / v1.zoom)) > 0.02,
    `the tour starts on the Moon (${v1.world}, ${v1.surface}), following the Earth (${v1.lock}, ${v1.lockNow}) while a day a second goes by (${(v1b.jd - v1.jd).toFixed(1)} days), gliding (zoom ${v1.zoom.toFixed(4)} → ${v1b.zoom.toFixed(4)}); "${v1.cap.replace(/\s+/g, ' ').slice(0, 70)}…", "${v1.date}", the play bar ${v1.bar ? 'showing' : 'hidden'}`);
  await q.waitForFunction(() => window.atlas.shell.ambient.tour?.info.visits >= 2, null, { timeout: 20000 }).catch(() => {});
  await q.waitForTimeout(2500);
  const v2 = await look();
  await q.waitForFunction(() => window.atlas.shell.ambient.tour?.info.visits >= 3, null, { timeout: 20000 }).catch(() => {});
  await q.waitForTimeout(2500);
  const v3 = await look();
  check(v2.world === 'mars' && v2.surface === 'mars' && v2.lock === 'ride' && /Mars/.test(v2.cap) && v3.world === 'titan' && v3.surface === 'titan' && v3.lock === 'orbit' && /Titan/.test(v3.cap) && v2.zoomIn !== v1.zoomIn,
    `then on to Mars, riding along behind it with the Sun ahead (v0.53.0; zooming ${v2.zoomIn ? 'in' : 'out'}), and Titan, locked to its orbit`);
  await q.waitForFunction(() => window.atlas.shell.ambient.tour?.info.visits >= 4, null, { timeout: 20000 }).catch(() => {});
  const v4 = await look();
  check(v4.world === 'moon', `round again from the first world (${v4.world})`);
  await q.evaluate(() => window.atlas.shell.ambient.stop());
  await q.waitForTimeout(3000);
  const end = await q.evaluate(() => ({ on: window.atlas.app.ambient.on, mode: window.atlas.app.mode, lock: window.atlas.around.info.lock, playing: window.atlas.around.info.playing, running: window.atlas.shell.ambient.tour?.running, cam: window.atlas.app.renderer.view.camera(), jd: window.atlas.around.info.jd }));
  const nowJd = Date.now() / 86400000 + 2440587.5;
  check(!end.on && end.mode !== 'world' && end.lock === 'free' && !end.playing && !end.running && Math.abs(end.jd - nowJd) < 0.01 && Math.abs(end.cam.lon - cam0.lon) < 1 && Math.abs(end.cam.zoom - cam0.zoom) < 0.05,
    `stopped: back on the Earth where it was (${end.cam.lon.toFixed(0)}°, zoom ${end.cam.zoom.toFixed(2)}), time back to now, the view free`);
  check(!tu.errors.length, `planets and moons: no page errors${tu.errors.length ? ': ' + tu.errors.join(' | ') : ''}`);
  await tu.ctx.close();
}

// 65. Riding along (v0.53.0): a camera just behind the world, looking level and straight ahead at what it goes round,
// so the orbit runs across the middle of the screen, the world is in front, low down, and what it goes round is ahead
// in the middle, at the size it looks from there. On the Earth the Sun is ahead and stays there while the months go by;
// closer in the camera looks further down so the Sun stays above the Earth's edge; on the Moon the Earth is ahead, a
// small disc, and stays there while the Sun goes round; on Io, Jupiter ahead is many times bigger; a tap on what is
// ahead goes there; free again, the globe is back in its usual place.
{
  const rd = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-40,15,1.1&lang=en');
  const q = rd.page;
  await q.waitForTimeout(800);
  const at = async (L) => { for (let k = 0; k < 2; k++) { await q.evaluate((L) => { const a = window.atlas.around, v = window.atlas.app.renderer.view; v.flyTo({ zoom: L === 'fit' ? a.info.fitMoons : a.rideZoom(L) }, 1); window.atlas.app.renderer.requestRender(); }, L); await q.waitForTimeout(500); } await q.waitForTimeout(500); };
  const look = () => q.evaluate(() => {
    const a = window.atlas.around, g = a['g'], v = window.atlas.app.renderer.view, r = a.info.ride;
    return { lock: a.info.lock, jd: a.info.jd, ride: r && { cx: r.cx, cy: r.cy, el: r.el, L: r.L, ahead: r.ahead }, globe: { cx: g.cx, cy: g.cy, R: g.R }, shiftY: v.shiftY, sun: a.info.sun, w: g.w, roll: v.roll,
      spots: a['spots'].map((s) => s.id), bar: !!document.querySelector('.around-bar:not([hidden])')?.getBoundingClientRect().width };
  });
  await at('fit');
  await q.click('[data-around="lock"]'); await q.waitForTimeout(250);
  const items = await q.$$eval('[data-lock]', (b) => b.map((x) => x.textContent));
  await q.click('[data-lock="ride"]'); await q.waitForTimeout(1800);
  const e0 = await look();
  const mid = (o, r) => !!o && Math.abs(o.x - r.cx) < 6 && Math.abs(o.y - r.cy) < 6;
  check(items.includes('Ride along, the Sun ahead') && e0.lock === 'ride' && e0.ride?.ahead?.id === 'sun' && mid(e0.ride.ahead, e0.ride) && e0.globe.cy - e0.globe.R > e0.ride.cy + 10 && Math.abs(e0.globe.cx - e0.ride.cx) < 1 && e0.ride.L > 3 && e0.ride.L < 8 && e0.bar,
    `"Ride along, the Sun ahead": the Sun straight ahead in the middle (${Math.round(e0.ride?.ahead?.x)},${Math.round(e0.ride?.ahead?.y)}), the Earth in front, low down (its top edge ${Math.round(e0.globe.cy - e0.globe.R - e0.ride?.cy)} px under the Sun), ${e0.ride?.L.toFixed(1)} of its radii behind it`);
  await q.evaluate(() => window.atlas.around.play(3)); await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(300);
  const e1 = await look();
  check(e1.jd - e0.jd > 20 && mid(e1.ride?.ahead, e1.ride) && e1.ride.ahead.id === 'sun', `riding along at 1 month/s: ${(e1.jd - e0.jd).toFixed(0)} days on, the Sun still straight ahead`);
  await at(1.7);
  const e2 = await look();
  await at(40);
  const e3 = await look();
  check(e2.ride.el > e0.ride.el + 5 && e2.globe.cy - e2.globe.R > e2.ride.cy && mid(e2.ride.ahead, e2.ride) && e2.globe.R > e0.globe.R * 2 && e3.globe.R < e0.globe.R / 4 && mid(e3.ride.ahead, e3.ride),
    `zooming in, the camera comes nearer and looks further down (${e0.ride.el.toFixed(0)}° → ${e2.ride.el.toFixed(0)}°), the Sun still above the Earth's edge; zooming out, it falls back (${e3.ride.L.toFixed(0)} radii), the Sun still ahead`);
  await q.evaluate(() => window.atlas.around.now());
  await q.evaluate(() => window.atlas.space.enter('moon'));
  await q.waitForFunction(() => window.atlas.space.surface.id === 'moon', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  await at(5);
  const m0 = await look();
  await q.evaluate(() => window.atlas.around.play(2)); await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(300);
  const m1 = await look();
  const sunMoved = m0.sun && m1.sun ? Math.hypot(m1.sun.x - m0.sun.x, m1.sun.y - m0.sun.y) : 999;
  check(m0.lock === 'ride' && m0.ride?.ahead?.id === 'earth' && mid(m0.ride.ahead, m0.ride) && m0.ride.ahead.r > 2 && m0.ride.ahead.r < 15 && m1.jd - m0.jd > 5 && mid(m1.ride?.ahead, m1.ride) && sunMoved > 20,
    `on the Moon (still riding along) the Earth is ahead, a small disc ${m0.ride?.ahead?.r.toFixed(1)} px across from here, and stays there ${(m1.jd - m0.jd).toFixed(0)} days on while the Sun goes round`);
  await q.evaluate(() => window.atlas.around.now());
  await q.evaluate(() => window.atlas.space.enter('io'));
  await q.waitForFunction(() => window.atlas.space.surface.id === 'io', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  await at(5);
  const i0 = await look();
  check(i0.ride?.ahead?.id === 'jupiter' && mid(i0.ride.ahead, i0.ride) && i0.ride.ahead.r > 8 * m0.ride.ahead.r && i0.spots.includes('jupiter'),
    `on Io, Jupiter ahead looks ${(i0.ride?.ahead?.r / m0.ride?.ahead?.r).toFixed(0)} times as wide as the Earth from the Moon (${i0.ride?.ahead?.r.toFixed(0)} px)`);
  await q.mouse.click(i0.ride.ahead.x, i0.ride.ahead.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'jupiter', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  const j0 = await look();
  check(j0.lock === 'ride' && j0.ride?.ahead?.id === 'sun' && mid(j0.ride.ahead, j0.ride), `a tap on Jupiter goes there, still riding along, now with the Sun ahead`);
  await q.click('[data-around="lock"]'); await q.waitForTimeout(250); await q.click('[data-lock="free"]'); await q.waitForTimeout(1500);
  const f0 = await look();
  check(f0.lock === 'free' && Math.abs(f0.shiftY) < 1 && !f0.ride && Math.abs(f0.roll) < 0.5, `free again: the globe back in its usual place (shift ${f0.shiftY.toFixed(1)} px), no roll`);
  check(!rd.errors.length, `riding along: no page errors${rd.errors.length ? ': ' + rd.errors.join(' | ') : ''}`);
  await rd.ctx.close();
}

// 66. The Sun and its planets (v0.54.0). The Space panel's first group, "Our star": the Sun on the globe, shining by
// itself (its edge darker, no night side even while time runs) with its facts; zoomed out, the planets on their real
// orbits round it. Its lock follows a planet: the camera rides behind the Sun with the planet straight ahead and named,
// only the Sun's top in sight, its edge under the planet; time plays, the planet stays ahead and the bar counts how far
// round its orbit it has gone since today, in Earth days and its own; a tap on it goes there, riding along it with the
// Sun ahead. Riding along the Earth when Venus passes the Sun (24 October 2026), Venus shows in front of it; every name
// is drawn after every disc (from Io too). Triton, Pluto and Charon show no black where no spacecraft looked.
{
  const sn = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=-40,15,1.1&lang=en');
  const q = sn.page;
  await q.waitForTimeout(800);
  const at = async (L) => { for (let k = 0; k < 2; k++) { await q.evaluate((L) => { const a = window.atlas.around, v = window.atlas.app.renderer.view; v.flyTo({ zoom: L === 'fit' ? a.info.fitMoons : a.rideZoom(L) }, 1); window.atlas.app.renderer.requestRender(); }, L); await q.waitForTimeout(500); } await q.waitForTimeout(500); };
  const look = () => q.evaluate(() => {
    const a = window.atlas.around, g = a['g'], r = a.info.ride;
    return { world: a.info.world, lock: a.info.lock, target: a.info.target, sunlit: a.info.sunlit, night: a.info.night, jd: a.info.jd, sun: a.info.sun,
      ride: r && { cx: r.cx, cy: r.cy, el: r.el, L: r.L, ahead: r.ahead }, globe: { cx: g.cx, cy: g.cy, R: g.R, bottom: g.bottom },
      members: a.info.members.map((m) => ({ id: m.id, on: m.on })), orbits: a.info.orbits, planets: a.info.planets, drawn: a.info.drawn.slice(), orbit: a.info.orbit,
      orbitText: document.querySelector('[data-around="orbit"]:not([hidden])')?.innerText.replace(/\n/g, ' / ') ?? '' };
  });
  const mid = (o, r) => !!o && Math.abs(o.x - r.cx) < 6 && Math.abs(o.y - r.cy) < 6;
  const namesLast = (d) => { const lastDisc = d.map((x) => x.startsWith('disc:')).lastIndexOf(true), firstName = d.findIndex((x) => x.startsWith('name:')); return firstName < 0 || lastDisc < firstName; };
  await q.evaluate(() => window.atlas.space.open());
  await q.waitForSelector('.world-btn[data-world="sun"]', { timeout: 10000 });
  const firstGroup = await q.$eval('.space-panel .sec-title', (e) => e.textContent);
  await q.click('.world-btn[data-world="sun"]');
  await q.waitForFunction(() => window.atlas.space.surface.id === 'sun' && window.atlas.around.info.sunlit, null, { timeout: 20000 }).catch(() => {});
  await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.play(1)); await q.waitForTimeout(700);
  const s0 = await look();
  await q.evaluate(() => window.atlas.around.now()); await q.waitForTimeout(300);
  const wbar = await q.evaluate(() => ({ name: document.querySelector('.worldbar .wd-name')?.textContent, sub: document.querySelector('.worldbar .wd-sub')?.textContent }));
  await q.click('.worldbar .wd-info'); await q.waitForTimeout(1200);
  const card = await q.evaluate(() => ({ title: document.querySelector('.card-title')?.textContent, rows: document.querySelector('.card-body')?.textContent ?? '' }));
  check(firstGroup === 'Our star' && s0.world === 'sun' && s0.sunlit && !s0.night && !s0.orbitText && /The Sun/.test(wbar.name) && wbar.sub === 'Our star' && /Sun/.test(card.title) && /Diameter/.test(card.rows),
    `the Space panel's first group is "${firstGroup}"; the Sun on the globe shines by itself (its edge darker, no night side while time runs, no orbit to count); its bar "${wbar.name} · ${wbar.sub}", its facts card "${card.title}"`);
  await q.evaluate(() => window.atlas.shell.card.hide());
  await at('fit');
  const s1 = await look();
  check(s1.orbits === 11 && s1.members.length === 11 && s1.members.filter((m) => m.on).length >= 9, `zoomed out, ${s1.members.length} planets and the like on ${s1.orbits} orbits round it (${s1.members.filter((m) => m.on).map((m) => m.id).join(', ')})`);
  // Turning freely and zoomed out, time plays and the solar system holds still: the planets keep their places on the
  // screen (they move only along their orbits) while the Sun turns under the camera. Zoomed in, the camera turns with
  // the Sun and its map holds still. (v0.60.1: zoomed out, at a day a second, they wheeled round with the Sun's turning.)
  const spots = () => q.evaluate(() => Object.fromEntries(window.atlas.around.info.members.filter((m) => m.on).map((m) => [m.id, [m.x, m.y]])));
  const clock = () => q.evaluate(() => ({ jd: window.atlas.around.info.jd, held: window.atlas.around.info.held, lon: window.atlas.app.renderer.view.lon }));
  const p0 = await spots(), k0 = await clock();
  await q.evaluate(() => window.atlas.around.play(1)); await q.waitForTimeout(2000);
  await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(400);
  const p1 = await spots(), k1 = await clock();
  const outer = ['jupiter', 'saturn', 'uranus', 'neptune'].filter((id) => p0[id] && p1[id]);
  const moved = Math.max(0, ...outer.map((id) => Math.hypot(p1[id][0] - p0[id][0], p1[id][1] - p0[id][1])));
  await q.evaluate(() => window.atlas.around.now()); await q.waitForTimeout(300);
  await q.evaluate(() => { const v = window.atlas.app.renderer.view; v.flyTo({ zoom: 1.2 }, 1); window.atlas.app.renderer.requestRender(); }); await q.waitForTimeout(800);
  const z0 = await clock();
  await q.evaluate(() => window.atlas.around.play(1)); await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(300);
  const z1 = await clock();
  await q.evaluate(() => window.atlas.around.now()); await q.waitForTimeout(300);
  check(k1.jd - k0.jd > 1.5 && k1.held > 10 && outer.length >= 2 && moved < 4 && Math.abs(k1.lon - k0.lon) > 1 && z1.jd - z0.jd > 0.1 && z1.held === z0.held && Math.abs(z1.lon - z0.lon) < 1e-6,
    `time plays zoomed out: ${(k1.jd - k0.jd).toFixed(1)} days on, ${outer.join(', ')} keep their places (${moved.toFixed(1)} px at most) as the Sun turns ${Math.abs(k1.lon - k0.lon).toFixed(1)}° under the camera; zoomed in, its map holds still as ${(z1.jd - z0.jd).toFixed(2)} days go by`);
  await at('fit');
  await q.click('[data-around="lock"]'); await q.waitForTimeout(300);
  const menu = await q.$$eval('[data-lock]', (b) => b.map((x) => `${x.dataset.lock}${x.dataset.target ? ':' + x.dataset.target : ''}`));
  await q.click('[data-lock="follow"][data-target="mars"]'); await q.waitForTimeout(2200);
  const f0 = await look();
  check(menu.join() === 'free,follow:mercury,follow:venus,follow:earth,follow:mars,follow:vesta,follow:ceres,follow:jupiter,follow:saturn,follow:uranus,follow:neptune,follow:pluto'
    && f0.lock === 'follow' && f0.target === 'mars' && f0.ride?.ahead?.id === 'mars' && mid(f0.ride.ahead, f0.ride) && f0.globe.cy - f0.globe.R > f0.ride.cy + 20 && f0.globe.cy + f0.globe.R > f0.globe.bottom && f0.drawn.includes('name:mars'),
    `the Sun's lock: turn freely or follow one of ${menu.length - 1}; following Mars, it is straight ahead in the middle, named, the Sun's top ${Math.round(f0.globe.cy - f0.globe.R - (f0.ride?.cy ?? 0))} px under it and its bottom out of sight (${Math.round(f0.globe.cy + f0.globe.R)} > ${Math.round(f0.globe.bottom)})`);
  await q.evaluate(() => window.atlas.around.play(3)); await q.waitForTimeout(1500);
  await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(400);
  const f1 = await look();
  const o = f1.orbit;
  check(mid(f1.ride?.ahead, f1.ride) && f1.ride.ahead.id === 'mars' && o?.id === 'mars' && Math.abs(o.period - 687) < 2 && o.day > 5 && o.day < f1.jd - f0.jd + 1 && Math.abs(o.day + o.left - o.period) < 0.01 && Math.abs(o.localPeriod - 669) < 2
    && /Mars round the Sun: \d+%/.test(f1.orbitText) && /In Mars days: \d+ of 669/.test(f1.orbitText)
    && ((m) => !!m && Number(m[1]) + Number(m[3]) === Number(m[2]) && m[2] === '687')(/Day (\d+) of (\d+) since today · (\d+) to go/.exec(f1.orbitText)),
    `${(f1.jd - f0.jd).toFixed(0)} days on, Mars still straight ahead; the bar: "${f1.orbitText}"`);
  await q.evaluate(() => window.atlas.around.now()); await q.waitForTimeout(500);
  const f2 = await look();
  await q.mouse.click(f2.ride.ahead.x, f2.ride.ahead.y);
  await q.waitForFunction(() => window.atlas.space.surface.id === 'mars', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  const m0 = await look();
  check(!f2.orbitText && m0.world === 'mars' && m0.lock === 'ride' && m0.ride?.ahead?.id === 'sun' && mid(m0.ride.ahead, m0.ride), `back to now, the count goes; a tap on Mars goes there, riding along it with the Sun ahead`);
  // The Earth when Venus passes between it and the Sun (24 October 2026).
  await q.evaluate(() => window.atlas.space.exit());
  await q.waitForFunction(() => !window.atlas.app.mode, null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2000);
  await q.evaluate(() => { const a = window.atlas.around; a['sim'] = new Date('2026-10-24T00:00Z').getTime() / 86400000 + 2440587.5; a['renderUi'](); window.atlas.app.renderer.requestRender(); });
  await at(5);
  const e0 = await look();
  const venus = e0.planets.find((p) => p.id === 'venus');
  check(e0.lock === 'ride' && e0.ride?.ahead?.id === 'sun' && venus?.nearer && Math.hypot(venus.x - e0.sun.x, venus.y - e0.sun.y) < 80 && e0.drawn.indexOf('disc:venus') > e0.drawn.indexOf('disc:sun') && namesLast(e0.drawn) && !e0.orbitText,
    `riding along the Earth on 24 October 2026, Venus passes the Sun ${Math.round(Math.hypot((venus?.x ?? 0) - (e0.sun?.x ?? 0), (venus?.y ?? 0) - (e0.sun?.y ?? 0)))} px from it, drawn in front (nearer); planets in view: ${e0.planets.map((p) => p.id).join(', ')}; every name after every disc; no count before today`);
  // The stars behind: riding along, they stay put while the Earth turns under the camera, drifting only as the camera
  // goes round the orbit (about a degree a day); free, they keep still while time runs. (Until v0.54.0 they wheeled
  // round once a day with the Earth's turning.)
  const back = () => q.evaluate(() => ({ b: window.atlas.sky.info.back, jd: window.atlas.around.info.jd }));
  const ang = (u, v) => (Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 180) / Math.PI;
  const playFor = async (speed, ms) => { await q.evaluate((s) => window.atlas.around.play(s), speed); await q.waitForTimeout(ms); await q.evaluate(() => window.atlas.around.pause()); await q.waitForTimeout(400); };
  const b0 = await back();
  await playFor(1, 2500);
  const b1 = await back();
  await q.click('[data-around="lock"]'); await q.waitForTimeout(250); await q.click('[data-lock="free"]'); await q.waitForTimeout(1500);
  const b2 = await back();
  await playFor(1, 2500);
  const b3 = await back();
  const ridDays = b1.jd - b0.jd, rideTurn = b0.b && b1.b ? ang(b0.b.fwd, b1.b.fwd) : 999, rideUp = b0.b && b1.b ? ang(b0.b.up, b1.b.up) : 999, freeTurn = b2.b && b3.b ? ang(b2.b.fwd, b3.b.fwd) : 999;
  check(b0.b?.around && ridDays > 1 && rideTurn < 1.2 * ridDays + 0.5 && rideUp < 1 && b3.jd - b2.jd > 1 && freeTurn < 0.1,
    `the stars behind: riding along ${ridDays.toFixed(1)} days, they turn ${rideTurn.toFixed(2)}° (the orbit, not the Earth's turning); free, ${(b3.jd - b2.jd).toFixed(1)} days on, ${freeTurn.toFixed(3)}°`);
  await q.click('[data-around="lock"]'); await q.waitForTimeout(250); await q.click('[data-lock="ride"]'); await q.waitForTimeout(1200);
  await q.evaluate(() => window.atlas.around.now());
  await q.evaluate(() => window.atlas.space.enter('io'));
  await q.waitForFunction(() => window.atlas.space.surface.id === 'io', null, { timeout: 15000 }).catch(() => {});
  await q.waitForTimeout(2500);
  await at(4);
  const i0 = await look();
  check(i0.ride?.ahead?.id === 'jupiter' && i0.drawn.includes('disc:jupiter') && namesLast(i0.drawn), `on Io every name comes after every disc (${i0.drawn.filter((x) => x.startsWith('name:')).join(', ')})`);
  await q.click('[data-around="lock"]'); await q.waitForTimeout(250); await q.click('[data-lock="free"]'); await q.waitForTimeout(800);
  // No black where no spacecraft looked.
  const black = await q.evaluate(async () => {
    const out = {};
    for (const id of ['triton', 'pluto', 'charon']) {
      const img = new Image(); img.src = `data/worlds/${id}-2k.jpg`; await img.decode();
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 256, 128);
      const d = x.getImageData(0, 0, 256, 128).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 12) n++;
      out[id] = n / (256 * 128);
    }
    return out;
  });
  check(Object.values(black).every((v) => v < 0.01), `no black where no spacecraft looked: ${Object.entries(black).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(', ')}`);
  check(!sn.errors.length, `the Sun and its planets: no page errors${sn.errors.length ? ': ' + sn.errors.join(' | ') : ''}`);
  await sn.ctx.close();
}

// 67. Zoomed in, the map moves on the GPU from tiles (v0.57.0; close-ups from v0.55.0 to v0.56.1). Past the world
// textures' sharpness, the moving map's picture is a grid of tiles painted at the screen's sharpness and kept: after a
// stop they are painted in idle time (the view and a margin), and a moving frame comes from the GPU with the still
// frame's colours, at the screen's full resolution (moving frames from the GPU are no longer drawn at a lower one). A
// move far off them draws vectors at once (the switch Always on the GPU is off) while the missing tiles are painted, a
// tile between frames, then the GPU again; zoomed well in, the same; zoomed out, the world texture; still, vectors.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political,regional-languages&c=66,38,5&lang=en');
  await page.waitForFunction(() => window.atlas?.app.layers.find((l) => l.def.id === 'regional-languages')?.ready, null, { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(async () => {
    const ren = window.atlas.app.renderer, v = ren.view;
    ren.settings.labels = { countries: false, capitals: false, cities: false, seas: false, values: false };
    ren.settings.graticule = false;
    // This browser draws WebGL without a GPU; the phones' path is the one checked here.
    Object.defineProperty(ren.gl, 'software', { value: false, configurable: true });
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    // The mean colour of a small square around a place (solid regions: Iran, Turkmenistan, Russia, Balochistan).
    const px = (lon, lat) => {
      const p = v.project(lon, lat);
      const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(p[0] * v.dpr) - 3, Math.round(p[1] * v.dpr) - 3, 7, 7).data;
      const m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / 49;
      return m;
    };
    const pts = [[55, 32], [58.5, 39.5], [80, 60], [65, 27.5]];
    const st = () => ren['tiles'].over?.stats();
    const full = () => { const s = st(); return !!s?.block && s.exact === s.block.nx * s.block.ny; };
    for (let i = 0; i < 100 && !full(); i++) { ren.requestRender(); await wait(100); }
    const painted = st();
    const still = pts.map(([a, b]) => px(a, b));
    ren.moving = true;
    for (let i = 0; i < 30 && !ren.gpuFrame; i++) { ren.requestRender(); await frame(); }
    for (let i = 0; i < 5; i++) { ren.requestRender(); await frame(); }
    const gpu = ren.gpuFrame, wz = v.webZoom, dpr = v.dpr, z = st().block.z;
    const moving = pts.map(([a, b]) => px(a, b));
    // Far off the tiles: vectors at once, then (a tile between frames) the GPU again.
    v.panBy(1500, 300); ren.requestRender(); await frame();
    const farAtOnce = ren.gpuFrame;
    let farFrames = 0;
    for (; farFrames < 300 && !ren.gpuFrame; farFrames++) { ren.requestRender(); await frame(); }
    const farLater = ren.gpuFrame;
    // Three times closer: tiles of a finer level, the same.
    v.zoomAt(3, v.w / 2, v.h / 2); ren.requestRender(); await frame();
    const inAtOnce = ren.gpuFrame, zIn = st().block.z;
    let inFrames = 0;
    for (; inFrames < 300 && !ren.gpuFrame; inFrames++) { ren.requestRender(); await frame(); }
    const inLater = ren.gpuFrame;
    // Zoomed out: the world texture.
    v.zoomAt(1 / 12, v.w / 2, v.h / 2); ren.requestRender(); await wait(300);
    const out = { gpu: ren.gpuFrame, wz: v.webZoom, tiles: !!ren['tileWork'] };
    ren.moving = false; ren.requestRender(); await wait(600);
    return { painted, gpu, wz, dpr, z, still, moving, farAtOnce, farLater, farFrames, inAtOnce, inLater, inFrames, zIn, out, stillAfter: ren.gpuFrame, fullDpr: ren['fullDpr'] };
  });
  const worst = Math.max(...r.still.map((s, i) => Math.hypot(...s.map((x, k) => x - r.moving[i][k]))));
  check(r.painted?.exact > 20 && r.gpu && r.dpr === r.fullDpr && worst < 40,
    `zoomed in (web zoom ${r.wz.toFixed(1)}) on Regional languages, ${r.painted?.exact} tiles of level ${r.z} are painted after the stop and the map moves on the GPU at full resolution (×${r.dpr}) with the still frame's colours (largest difference ${Math.round(worst)})`);
  check(!r.farAtOnce && r.farLater && !r.inAtOnce && r.inLater && r.zIn > r.z && r.out.gpu && !r.out.tiles && !r.stillAfter,
    `a move far off the tiles, or three times closer (level ${r.zIn}), draws vectors until its tiles are painted between frames (${r.farFrames} and ${r.inFrames} frames), then the GPU again; zoomed out (${r.out.wz.toFixed(1)}) the world texture; still, vectors`);
  check(!errors.length, `no page errors with tiles${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 68. Always on the GPU while the Earth moves (v0.56.0, Settings, off unless turned on). With the switch on, a moving frame
// zoomed in never falls back to vectors: where a tile is not painted yet, the world texture shows (v0.57.0: never the
// sea's colour, as the corners of an old close-up could), and the tiles fill in while it moves, a tile between frames.
// Checked frame by frame against vectors on a long pan and a pinch in and out. Six more filters are painted into the
// world textures (landforms, climate zones, vegetation zones, time zones, plates, animal realms), so they move on the
// GPU too, with the still frame's colours.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political,regional-languages&c=66,38,5&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  await page.waitForFunction(() => window.atlas?.app.layers.find((l) => l.def.id === 'regional-languages')?.ready, null, { timeout: 60000 }).catch(() => {});
  // The switch, under Smooth motion: off at first, greyed while Smooth motion is off, and kept.
  await F(() => window.atlas.shell.openSettings(true));
  await page.waitForTimeout(800);
  const sw = { first: await F(() => { const i = document.querySelector('[data-settings="gpu-always"] input'); return i ? { on: i.checked, disabled: i.disabled } : null; }) };
  await page.tap('[data-settings="gpu-always"]');
  await page.waitForTimeout(900);
  sw.on = await F(() => ({ set: window.atlas.app.renderer.settings.gpuAlways, saved: JSON.parse(localStorage.getItem('atlas-globe:v1') || '{}').gpuAlways }));
  const smooth = '[data-settings="gpu-always"]';
  sw.greyed = await F((sel) => { const t = document.querySelector(sel).previousElementSibling.querySelector('input'); t.click(); const g = document.querySelector(sel + ' input').disabled; t.click(); return g && !document.querySelector(sel + ' input').disabled; }, smooth);
  await F(() => window.atlas.shell.sheet.close());
  await page.waitForTimeout(400);
  check(sw.first && !sw.first.on && !sw.first.disabled && sw.on.set === true && sw.on.saved === true && sw.greyed,
    'Settings: "Always on the GPU while the Earth moves", off at first, turns on and is kept, greyed while Smooth motion is off');
  const r = await F(async () => {
    const ren = window.atlas.app.renderer, v = ren.view;
    ren.settings.labels = { countries: false, capitals: false, cities: false, seas: false, values: false };
    ren.settings.graticule = false;
    Object.defineProperty(ren.gl, 'software', { value: false, configurable: true });
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const st = () => ren['tiles'].over?.stats();
    for (let i = 0; i < 100 && !(st()?.block && st().exact === st().block.nx * st().block.ny); i++) { ren.requestRender(); await wait(100); }
    const fg = document.getElementById('fg').getContext('2d', { willReadFrequently: true });
    const alphas = () => { const W = fg.canvas.width, H = fg.canvas.height, d = fg.getImageData(0, 0, W, H).data, out = []; for (let y = 6; y < H; y += 14) for (let x = 6; x < W; x += 14) out.push(d[(y * W + x) * 4 + 3]); return out; };
    // Each frame on the GPU, against the same view drawn as vectors: no see-through point where the vectors have land.
    const frames = [];
    const step = async () => {
      ren.requestRender(); await frame();
      const gpu = ren.gpuFrame, a = alphas(), s = st();
      // The same view as the still map draws it (moving vector frames use coarser coastlines).
      ren.moving = false; ren.requestRender(); await frame();
      const b = alphas();
      ren.moving = true;
      let holes = 0;
      for (let i = 0; i < a.length; i++) if (b[i] > 200 && a[i] < 40) holes++;
      frames.push({ gpu, holes, exact: s?.exact ?? 0, z: s?.block?.z });
    };
    ren.moving = true;
    for (let i = 0; i < 24; i++) { v.panBy(-70, 10); await step(); }
    for (let i = 0; i < 6; i++) { v.zoomAt(1.3, v.w / 2, v.h / 2); await step(); }
    for (let i = 0; i < 8; i++) { v.zoomAt(0.75, v.w / 2, v.h / 2); await step(); }
    const wz = v.webZoom;
    // Stopped: a still frame of vectors, and the tiles of where it stopped painted in idle time.
    ren.moving = false; ren.requestRender();
    for (let i = 0; i < 30 && ren.gpuFrame; i++) await wait(100);
    const still = ren.gpuFrame;
    for (let i = 0; i < 200 && !(st()?.block && st().exact === st().block.nx * st().block.ny); i++) await wait(100);
    const after = st();
    return { frames, wz, still, after: { exact: after?.exact, n: after?.block ? after.block.nx * after.block.ny : 0 } };
  });
  const filledWhileMoving = r.frames.slice(1, 24).some((f, i) => f.exact > r.frames[i].exact);
  // (A tiny island can be missing for a moment where a tile is not painted yet and the world texture shows: a few of
  // the ~7,000 points looked at.)
  check(r.frames.every((f) => f.gpu) && r.frames.every((f) => f.holes <= 5) && filledWhileMoving,
    `zoomed in, a long pan and a pinch in and out stay on the GPU in every frame (${r.frames.filter((f) => f.gpu).length}/${r.frames.length}) with no part of the land see-through against the still map (worst ${Math.max(...r.frames.map((f) => f.holes))} points), the tiles filling in while it moves (levels ${[...new Set(r.frames.map((f) => f.z))].join(', ')})`);
  check(!r.still && r.after.exact === r.after.n && r.after.n > 0, `when the map stops: a still frame of vectors, and the tiles of where it stopped painted (${r.after.exact} of ${r.after.n})`);
  // The six filters newly painted into the world textures move on the GPU with the still frame's colours.
  const fills = {};
  for (const id of ['landforms', 'koppen', 'vegetation', 'timezones', 'plates', 'realms']) {
    fills[id] = await F(async (id) => {
      const app = window.atlas.app, ren = app.renderer, v = ren.view;
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      ren.moving = false;
      await app.setStack([id]);
      for (let i = 0; i < 100 && !app.layers.find((l) => l.def.id === id)?.ready; i++) await wait(100);
      [v.lon, v.lat] = id === 'realms' ? [20, 0] : [10, 30];
      v.zoom = 2;
      ren.requestRender(); await wait(500);
      const pts = [[-0.25, -0.15], [0.2, 0.1], [0, 0.22], [-0.1, 0.05], [0.12, -0.2]].map(([x, y]) => [v.w / 2 + x * v.w, v.midY + y * v.w]);
      const px = () => pts.map(([x, y]) => {
        const d = document.getElementById('fg').getContext('2d').getImageData(Math.round(x * v.dpr) - 2, Math.round(y * v.dpr) - 2, 5, 5).data;
        const m = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d[i + k] / 25;
        return m;
      });
      const still = px();
      ren.moving = true;
      for (let i = 0; i < 40 && !ren.gpuFrame; i++) { ren.requestRender(); await wait(100); }
      const gpu = ren.gpuFrame, moving = px();
      ren.moving = false; ren.requestRender(); await wait(200);
      return { gpu, wz: v.webZoom, diff: Math.max(...still.map((s, i) => Math.hypot(...s.map((x, k) => x - moving[i][k])))) };
    }, id);
  }
  check(Object.values(fills).every((f) => f.gpu && f.wz < 3.6 && f.diff < 60),
    `six more filters move on the GPU with the still frame's colours: ${Object.entries(fills).map(([k, f]) => `${k} ${f.gpu ? 'GPU' : '2D'} ${Math.round(f.diff)}`).join(', ')}`);
  check(!errors.length, `no page errors, always on the GPU${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 69. Add-ons (v0.58.0): a content pack made by anyone, installed from a file in Settings → Add-ons (the app shows what
// it adds and its problems first), whatever it adds marked Custom: its quizzes (a choice, a tap on the Earth, a tap on
// the Moon, things in order, questions made from its items with a sound), its daily challenge in Today, a guided tour
// from the Earth to Mars, the sky and the solar system with its music, its story in Time travel, its Fill the map set,
// its Master deck, its filters on the Earth and on Mars, its items in the search, and its achievements in Your
// progress. Turned off, it is gone everywhere; removed, it is gone from the device. The sample pack installs from a
// link (#addon=…).
{
  const pack = {
    mundora: 1, id: 'smoke-pack', version: '1.0.0', name: { en: 'Smoke pack', es: 'Paquete de prueba' }, icon: '🎻', color: '#c2255c', languages: ['en', 'es'],
    media: { aria: { src: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=', by: 'Mundora', license: 'CC0', title: 'A tone' } },
    categories: [{ id: 'person', name: 'Person', color: '#e64980', icon: '🎼' }, { id: 'work', name: 'Work', color: '#7048e8', icon: '🎵' }],
    eras: [{ id: 'baroque', name: 'Baroque', start: 1600, end: 1750 }, { id: 'classical', name: 'Classical', start: 1750, end: 1820 }, { id: 'romantic', name: 'Romantic', start: 1820, end: 1910 }],
    places: [{ id: 'vienna', name: 'Vienna', at: [16.37, 48.21], zoom: 8 }, { id: 'jezero', name: 'Jezero', at: [77.45, 18.44], world: 'mars', zoom: 6 }],
    items: [
      { id: 'bach', name: 'Johann Sebastian Bach', cat: 'person', date: '1685-03-31', end: '1750-07-28', country: 'DEU', at: [12.37, 51.34], aka: ['Bach'] },
      { id: 'mozart', name: 'Wolfgang Amadeus Mozart', cat: 'person', date: '1756-01-27', end: '1791-12-05', country: 'AUT', place: 'vienna', aka: ['Mozart'] },
      { id: 'beethoven', name: 'Ludwig van Beethoven', cat: 'person', date: '1770-12-16', country: 'DEU', at: [7.1, 50.73] },
      { id: 'chopin', name: 'Frédéric Chopin', cat: 'person', date: '1810-03-01', country: 'POL', at: [20.33, 52.27] },
      { id: 'w1', name: 'Goldberg Variations', cat: 'work', by: 'bach', date: '1741', audio: '@aria' },
      { id: 'w2', name: 'Requiem', cat: 'work', by: 'mozart', date: '1791', audio: '@aria' },
      { id: 'w3', name: 'Fifth Symphony', cat: 'work', by: 'beethoven', date: '1808', audio: '@aria' },
      { id: 'w4', name: 'Nocturnes', cat: 'work', by: 'chopin', date: '1832', audio: '@aria' },
    ],
    quizzes: [
      { id: 'basics', name: 'Basics', order: 'given', questions: [
        { q: 'Who wrote the Goldberg Variations?', answer: 'Bach', wrong: ['Handel', 'Vivaldi', 'Telemann'], note: 'Published in 1741.' },
        { type: 'tap', q: 'Tap Vienna.', place: 'vienna', km: 300 },
        { type: 'tap', q: 'Where did Apollo 11 land?', world: 'moon', at: [23.47, 0.67], km: 150 },
        { type: 'order', q: 'Who was born first?', things: [{ text: 'Bach', value: 1685 }, { text: 'Mozart', value: 1756 }, { text: 'Chopin', value: 1810 }] },
      ] },
      { id: 'listen', name: 'Guess the music', count: 4, generate: [{ ask: 'by', from: { cat: 'work' }, show: 'audio' }] },
    ],
    dailies: [{ id: 'day', name: 'Smoke daily', count: 3 }],
    tours: [{ id: 'trip', name: 'A trip', music: '@aria', stops: [
      { title: 'Vienna', text: 'A city of music.', place: 'vienna', pins: ['vienna'], highlight: ['AUT'] },
      { title: 'Mars', text: 'Jezero crater.', world: 'mars', at: [77.45, 18.44], zoom: 5, filters: ['rovers'] },
      { title: 'Orion', text: 'In the sky.', sky: { target: 'Ori' } },
      { title: 'The planets', text: 'From above.', solar: { date: '1977-09-05', scale: 'outer' }, music: null },
    ] }],
    stories: [{ id: 'travels', name: 'Travels', start: '1762', end: '1791', sides: [{ id: 'm', name: 'Mozart', color: '#e03131' }], steps: [
      { date: '1762', title: 'Salzburg', text: 'The child plays.', at: [13.04, 47.8], zoom: 5, areas: { m: 'AUT' }, show: ['mozart'] },
      { date: '1791', title: 'Vienna', text: 'The Magic Flute.', place: 'vienna', areas: { m: ['AUT', { circle: { at: [14.4, 50.1], km: 150 } }] },
        moves: [{ side: 'm', path: [[13.04, 47.8], 'vienna'], by: 'land' }], events: [{ place: 'vienna', title: 'A premiere' }] },
    ] }],
    fills: [{ id: 'homes', name: 'Homelands', targets: [{ country: 'POL', item: 'chopin', clues: ['Warsaw', 'Mazurkas'] }] }],
    decks: [{ id: 'works', name: 'Who wrote it?', generate: { from: { cat: 'work' }, show: 'name', ask: 'by' } }],
    filters: [
      { id: 'births', name: 'Where they were born', type: 'points', items: { cat: 'person' } },
      { id: 'counts', name: 'Composers per country', type: 'countries', values: { DEU: 2, AUT: 1, POL: 1 }, unit: 'people' },
      { id: 'rovers', name: 'Rovers', type: 'points', world: 'mars', points: [{ name: 'Perseverance', at: [77.45, 18.44] }] },
    ],
    achievements: [
      { id: 'first', name: 'First notes', icon: '🎵', how: 'Finish a quiz', when: { quiz: 'any' } },
      { id: 'away', name: 'Far away', icon: '🚀', how: 'Visit the Moon and Mars', when: { worlds: ['moon', 'mars'] } },
      { id: 'plays', name: 'Regular', icon: '🔁', how: 'Play', when: { plays: 1 }, tiers: [1, 3, 10] },
      { id: 'all', name: 'Everything', icon: '👑', how: 'All the rest', when: { achievements: 'all' }, secret: true },
    ],
  };
  const { page, errors, ctx } = await open({ viewport: { width: 1200, height: 860 } }, '#p=globe&c=10,45,3&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  // Install from a file: what it adds first, then installed and listed.
  await F(() => window.__menu('^Add-ons$'));
  await page.waitForSelector('[data-addons="from-file"]', { timeout: 10000 });
  await page.setInputFiles('[data-addons="file"]', { name: 'smoke.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pack)) });
  await page.waitForSelector('[data-addons="preview"]', { timeout: 10000 });
  const preview = await F(() => ({ text: document.querySelector('[data-addons="preview"]').textContent, hosts: !!document.querySelector('[data-addons="hosts"]'), install: !!document.querySelector('[data-addons="install"]') }));
  await page.click('[data-addons="install"]');
  await page.waitForSelector('[data-addon="smoke-pack"]', { timeout: 10000 });
  const installed = await F(() => ({ live: window.atlas.addons.packs().map((l) => l.id), tag: !!document.querySelector('[data-addon="smoke-pack"] .custom-tag') }));
  check(preview.install && /2 quizzes/.test(preview.text) && /1 tour/.test(preview.text) && /4 achievements/.test(preview.text) && installed.live.includes('smoke-pack') && installed.tag,
    `Settings → Add-ons: a pack from a file shows what it adds before installing (${preview.text.replace(/\s+/g, ' ').slice(0, 90)}…), then is installed, listed and marked Custom`);
  // A bad pack shows its problems and does not install.
  await page.setInputFiles('[data-addons="file"]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...pack, id: 'bad-pack', items: [{ id: 'x', name: 'X', at: [48, 200] }] })) });
  await page.waitForSelector('[data-addons="preview"] .addons-issues.err', { timeout: 10000 });
  const bad = await F(() => ({ errs: document.querySelector('.addons-issues.err')?.textContent ?? '', install: !!document.querySelector('[data-addons="install"]') }));
  check(!bad.install && /items\[0\]\.at/.test(bad.errs), `a pack with a mistake shows it with its place in the file and does not install (${bad.errs.slice(0, 80)})`);
  // Its page: a button for everything it adds.
  await page.click('[data-addon="smoke-pack"] [data-addons="details"]');
  await page.waitForSelector('[data-addons="details"][data-addon="smoke-pack"]', { timeout: 10000 });
  const opens = await F(() => [...document.querySelectorAll('[data-addon-open]')].map((b) => b.dataset.addonOpen.split(':')[0]));
  check(['quiz', 'daily', 'tour', 'story', 'fill', 'deck', 'filter'].every((k) => opens.includes(k)), `the pack's page opens each thing it adds (${[...new Set(opens)].join(', ')})`);
  await F(() => window.atlas.shell.sheet.close());

  // Quizzes: in Learn → Quiz under the pack's heading, marked Custom (v0.63.0: open, the only pack); a round of every
  // kind of question, with taps on the Earth and the Moon.
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(500);
  const menu = await F(() => { const f = document.querySelector('[data-fold="quiz:pack:smoke-pack"]'); return { quiz: !!f?.open && !!f.querySelector('.fold-head .custom-tag') && !!f.querySelector('[data-addon-quiz="smoke-pack:basics"]'), daily: !!f?.querySelector('[data-addon-daily="smoke-pack:day"]') }; });
  await page.click('[data-addon-quiz="smoke-pack:basics"]');
  const tapAt = async (lon, lat) => { const p = await F(([lo, la]) => window.atlas.app.renderer.view.project(lo, la), [lon, lat]); if (p) await page.mouse.click(p[0], p[1]); };
  const round = [];
  for (let i = 0; i < 4; i++) {
    await wait(i === 2 ? 2600 : 1600);
    const q = await F(() => document.querySelector('.addon-card .quiz-q')?.textContent ?? '');
    if (/Goldberg/.test(q)) await page.click('.addon-card [data-addon-opt="Bach"]');
    else if (/Vienna/.test(q)) { await F(() => window.atlas.app.renderer.view.flyTo({ lon: 16.37, lat: 48.21, zoom: 4 }, 1)); await wait(500); await tapAt(16.5, 48.1); }
    else if (/Apollo/.test(q)) { const w = await F(() => window.atlas.space.surface.id); round.push(w); await F(() => window.atlas.app.renderer.view.flyTo({ lon: 23.47, lat: 0.67, zoom: 2 }, 1)); await wait(600); await tapAt(23.5, 0.8); }
    else if (/born first/.test(q)) for (const name of ['Bach', 'Mozart', 'Chopin']) await F((n) => [...document.querySelectorAll('.addon-card [data-addon-order]')].find((b) => b.textContent.includes(n))?.click(), name);
    round.push(await F(() => document.querySelector('.addon-card [data-addon-fb]')?.dataset.addonFb ?? 'none'));
    await page.click('.addon-card [data-addon-next]');
  }
  await wait(800);
  const result = await F(() => ({ score: document.querySelector('.addon-card .result-score')?.textContent ?? '', p: JSON.parse(localStorage.getItem('atlas-addons:progress') || '{}')['smoke-pack'] }));
  check(menu.quiz && menu.daily && round.filter((x) => x === 'ok').length === 4 && round.includes('moon') && result.score.startsWith('4') && result.p?.quizzes?.basics?.best === 4 && result.p.worlds.includes('moon') && result.p.badges.first,
    `Learn → Quiz: Custom quizzes and the daily; a choice, a tap on the Earth, a tap on the Moon (shown with no names) and an order, all right (${round.join(', ')}), the result 4/4 kept, the Moon visited and an achievement earned`);
  await page.click('.addon-card [data-addon-done]');
  await wait(1500);
  // Questions made from items: who made what you hear (its sound plays with the question).
  await F(() => { const a = window.atlas.addons; a.open.quiz(a.live.get('smoke-pack'), 'listen'); });
  await wait(1500);
  const gen = await F(() => ({ q: document.querySelector('.addon-card .quiz-q')?.textContent ?? '', opts: document.querySelectorAll('.addon-card [data-addon-opt]').length, clip: !!document.querySelector('.addon-card .clip, .addon-card [class*="clip"]') }));
  check(/Who made what you are hearing/.test(gen.q) && gen.opts === 4 && gen.clip, `questions made from the pack's items: "${gen.q}" with its sound and four makers to choose from`);
  await F(() => document.querySelector('.addon-card .icon-btn[aria-label="Close"]')?.click());
  await wait(1200);

  // The daily challenge, a line in Today marked Custom; played, done.
  await F(() => window.atlas.today.openPanel());
  await wait(700);
  const todayLine = await F(() => !!document.querySelector('[data-today-item="addon-smoke-pack-day"] .custom-tag'));
  await page.click('[data-today-item="addon-smoke-pack-day"]');
  for (let i = 0; i < 3; i++) {
    await wait(1700);
    if (await page.$('.addon-card [data-addon-opt]')) await page.click('.addon-card [data-addon-opt]');
    else if (await page.$('.addon-card [data-addon-order]')) { const n = await F(() => document.querySelectorAll('.addon-card [data-addon-order]').length); for (let k = 0; k < n; k++) await page.click(`.addon-card [data-addon-order="${k}"]`); }
    else if (await page.$('.addon-card [data-addon-skip]')) await page.click('.addon-card [data-addon-skip]');
    await page.click('.addon-card [data-addon-next]');
  }
  await wait(800);
  const daily = await F(() => ({ share: !!document.querySelector('.addon-card [data-addon-share]'), done: Object.keys(JSON.parse(localStorage.getItem('atlas-addons:progress') || '{}')['smoke-pack']?.dailies?.day ?? {}).length }));
  check(todayLine && daily.share && daily.done === 1, 'Today: the pack\'s daily challenge, marked Custom, played to its result with a share button, kept for the day');
  await F(() => document.querySelector('.addon-card [data-addon-done]')?.click());
  await wait(1500);

  // A tour: the Earth, Mars (with the pack's filter on it), the sky, the solar system; its music on, then off.
  await F(() => { const a = window.atlas.addons; a.open.tour(a.live.get('smoke-pack'), 'trip'); });
  const stops = [];
  for (let i = 0; i < 4; i++) {
    await wait(2600);
    stops.push(await F(() => ({ title: document.querySelector('.addon-card .tool-head strong')?.textContent ?? '', mode: window.atlas.app.mode, world: window.atlas.space.surface.id, sky: window.atlas.sky.isOpen, orrery: document.documentElement.classList.contains('orrery-open'), music: document.querySelector('[data-addon-music]')?.dataset.addonMusic ?? null, rovers: [...document.querySelectorAll('[data-addon-filter]')].some((x) => x.querySelector('input')?.checked) })));
    if (i < 3) await page.click('.addon-card [data-addon-tour-next]');
  }
  check(stops[0].mode === null && stops[1].world === 'mars' && stops[2].sky && stops[3].orrery && stops[0].music === 'on',
    `a tour flies from Vienna to Mars, the sky and the solar system with its music (${stops.map((s) => `${s.title.replace(/^\S+\s/, '')}: ${s.world ?? (s.sky ? 'sky' : s.orrery ? 'solar system' : 'Earth')}`).join(' → ')})`);
  await F(() => document.querySelector('.addon-card .icon-btn[aria-label="Close"]')?.click());
  await wait(1500);

  // Its story in Time travel's Custom stories: played to the end.
  await F(() => { const a = window.atlas.addons; a.open.story(a.live.get('smoke-pack'), 'travels'); });
  await wait(3500);
  const st0 = await F(() => ({ mode: window.atlas.app.mode, hash: location.hash }));
  await page.tap('[aria-label="Next step"]').catch(() => page.click('[aria-label="Next step"]'));
  await wait(3500);
  const st1 = await F(() => ({ hash: location.hash, p: JSON.parse(localStorage.getItem('atlas-addons:progress') || '{}')['smoke-pack']?.stories }));
  check(st0.mode && /addon-story=smoke-pack\.travels/.test(st0.hash) && /step=2/.test(st1.hash) && st1.p?.travels >= 1,
    `Time travel: the pack's story plays in Custom stories, its link written, read to its end (${st0.mode}, ${st1.hash.slice(0, 60)})`);
  await F(async () => { const m = window.atlas.app.mode; if (m) await window.atlas.time.modes.find((x) => x.id === m)?.exit(); });
  await wait(1000);

  // Fill the map: its set, answered by tapping the country.
  await F(() => { const a = window.atlas.addons; a.open.fill(a.live.get('smoke-pack'), 'homes'); });
  await wait(2500);
  await F(() => window.atlas.app.renderer.view.flyTo({ lon: 19.4, lat: 52, zoom: 4 }, 1));
  await wait(800);
  await tapAt(19.4, 52.0);
  await wait(1200);
  const fill = await F(() => JSON.parse(localStorage.getItem('atlas-addons:progress') || '{}')['smoke-pack']?.fills?.homes ?? {});
  check(fill.POL === 3, `Fill the map: the pack's set, Poland found first time (${JSON.stringify(fill)})`);
  await F(() => window.atlas.play.host.close());
  await wait(1000);
  // Master the world: its deck's page, marked Custom; on the list of decks, chosen under the pack's heading.
  await F(() => { const a = window.atlas.addons; a.open.deck(a.live.get('smoke-pack'), 'works'); });
  await wait(1500);
  const deck = await F(() => ({ page: document.querySelector('.mw-panel')?.dataset.page, tag: !!document.querySelector('[data-master="deck-title"] .custom-tag'), list: window.__decks().length,
    on: document.querySelector('[data-master-pack="addon:smoke-pack:works"]')?.getAttribute('aria-pressed'), fold: !!document.querySelector('[data-fold="master:pack:smoke-pack"]')?.open, ftag: !!document.querySelector('[data-fold="master:pack:smoke-pack"] .fold-head .custom-tag') }));
  check(deck.page === 'deck' && deck.tag && deck.list === 8 && deck.on === 'true' && deck.fold && deck.ftag, `Master the world: the pack's deck, marked Custom, on its page; chosen on the list, under the pack's heading (${JSON.stringify(deck)})`);
  await F(() => window.atlas.shell.sheet.close());

  // Filters: under Add-ons on the Earth, marked Custom; on Mars in its bar.
  await F(() => window.atlas.shell.openFilters());
  await wait(600);
  const fl = await F(() => ({ n: [...document.querySelectorAll('.fcard')].filter((c) => c.querySelector('.custom-tag')).length }));
  await F(() => { const a = window.atlas.addons; a.open.filter(a.live.get('smoke-pack'), 'births'); });
  await wait(1500);
  const births = await F(() => window.atlas.app.isActive('addon:smoke-pack:births'));
  await F(() => { const a = window.atlas.addons; a.open.filter(a.live.get('smoke-pack'), 'rovers'); });
  await wait(2500);
  const mars = await F(() => ({ world: window.atlas.space.surface.id, row: [...document.querySelectorAll('[data-addon-filter]')].length }));
  check(fl.n >= 2 && births && mars.world === 'mars' && mars.row >= 1, `filters: ${fl.n} under Add-ons marked Custom, one switched on; the Mars one in Mars's bar (${mars.row})`);
  await F(() => window.atlas.space.exit());
  await wait(1200);

  // The search finds its items; Your progress lists its achievements.
  const hits = await F(() => { const sb = window.atlas.shell.search; return sb.extra.flatMap((f) => f('chopin', (n) => (/chopin/i.test(n) ? 100 : 0))).map((h) => h.tag ?? ''); });
  await F(() => window.atlas.learn.openProgress());
  await wait(600);
  const prog = await F(() => ({ chips: document.querySelectorAll('[data-addon-progress] .badge-chip').length, got: document.querySelectorAll('[data-addon-progress] .badge-chip.got').length, tag: !!document.querySelector('[data-addon-progress] .custom-tag') }));
  check(hits.some((t) => /Smoke pack/.test(t)) && prog.chips === 6 && prog.got >= 3 && prog.tag, `search finds its items; Your progress lists its achievements (${prog.got} of ${prog.chips} earned, tiers shown apart), marked Custom`);
  await F(() => window.atlas.shell.sheet.close());

  // Turned off: gone from the quizzes and the filters; removed: gone from the device.
  await F(() => window.atlas.addons.setEnabled('smoke-pack', false));
  await wait(500);
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(400);
  const off = await F(() => ({ quiz: !!document.querySelector('[data-addon-quiz]'), filter: window.atlas.app.registry.has('addon:smoke-pack:births') }));
  await F(() => window.atlas.addons.remove('smoke-pack'));
  const gone = await F(async () => { const { allPacks } = { allPacks: null }; return window.atlas.addons.stored.length; });
  check(!off.quiz && !off.filter && gone === 0, 'turned off, its quizzes and filters are gone; removed, it is gone from the device');
  check(!errors.length, `no page errors, add-ons${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
// 69c. Add-ons, music everywhere (v0.59.0): a pack's quizzes and tours listed under its groups' headings; a quiz with
// its own music (a ♫ button turns it off and on, as in the tours) and a listening question: three sounds side by side,
// named A, B, C until the answer, then with their words; a tour whose last stop offers its quiz, "Test yourself"; a
// question whose clip starts by itself shows it playing (v0.59.1).
{
  const tone = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  const snd = (t) => ({ src: tone, by: 'Mundora', license: 'CC0', title: t });
  // Seconds of quiet as a WAV (8 kHz, 8 bits): long enough to be playing while it is looked at.
  const quiet = (secs) => {
    const n = 8000 * secs, b = Buffer.alloc(44 + n, 0x80);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
    return b.toString('base64');
  };
  const pack = {
    mundora: 1, id: 'music-pack', version: '1.0.0', name: 'Music pack', icon: '🎶', languages: ['en'],
    media: { a: snd('One'), b: snd('Two'), c: snd('Three'), long: { ...snd('Four seconds'), src: `data:audio/wav;base64,${quiet(4)}` } },
    quizzes: [
      { id: 'plain', name: 'Plain quiz', questions: [{ q: 'Two and two?', answer: 'Four', wrong: ['Five', 'Three'] }, { q: 'Three and three?', answer: 'Six', wrong: ['Five', 'Seven'] }] },
      { id: 'ear', name: 'Ear training', group: 'Listening', music: '@a', volume: 0.3, order: 'given', questions: [
        { type: 'listen', q: 'Which one is Baroque?', answer: { text: 'Bach', audio: '@a' }, wrong: [{ text: 'Chopin', audio: '@b' }, { text: 'Ravel', audio: '@c' }] },
        { q: 'Who wrote the Goldberg Variations?', answer: 'Bach', wrong: ['Handel', 'Vivaldi'] },
      ] },
      { id: 'clip', name: 'Name that piece', group: 'Listening', questions: [
        { q: 'Which piece is this?', audio: '@long', answer: 'The Goldberg Variations', wrong: ['The Four Seasons', 'Water Music'] },
      ] },
    ],
    tours: [{ id: 'lesson', name: 'A lesson', group: 'Lessons', quiz: 'ear', stops: [
      { title: 'Leipzig', text: 'Where Bach worked.', at: [12.37, 51.34], zoom: 4 },
      { title: 'Paris', text: 'Where Chopin lived.', at: [2.35, 48.85], zoom: 4 },
    ] }],
  };
  const { page, errors, ctx } = await open({ viewport: { width: 1200, height: 860 } }, '#p=globe&c=10,45,3&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  await F(() => window.__menu('^Add-ons$'));
  await page.waitForSelector('[data-addons="from-file"]', { timeout: 10000 });
  await page.setInputFiles('[data-addons="file"]', { name: 'music.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pack)) });
  await page.waitForSelector('[data-addons="install"]', { timeout: 10000 });
  await page.click('[data-addons="install"]');
  await page.waitForSelector('[data-addon="music-pack"]', { timeout: 10000 });
  await F(() => window.atlas.shell.sheet.close());
  // Learn → Quiz: the grouped quiz under its heading, after the one with no group.
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(500);
  const qlist = await F(() => {
    const head = [...document.querySelectorAll('.addon-group')].find((x) => x.textContent === 'Listening');
    const ids = [...document.querySelectorAll('[data-addon-quiz^="music-pack:"]')].map((b) => b.dataset.addonQuiz);
    return { head: !!head, after: head?.nextElementSibling?.dataset.addonQuiz ?? '', ids };
  });
  await page.click('[data-addon-quiz="music-pack:ear"]');
  await wait(1600);
  const q1 = await F(() => ({
    q: document.querySelector('.addon-card .quiz-q')?.textContent ?? '',
    music: document.querySelector('.addon-card [data-addon-music]')?.dataset.addonMusic ?? '',
    rows: [...document.querySelectorAll('.addon-card .addon-listen-row')].map((r) => ({ label: r.querySelector('.quiz-opt')?.textContent ?? '', player: r.children.length > 1 })),
  }));
  await page.click('.addon-card [data-addon-opt="Bach"]');
  await wait(500);
  const q1a = await F(() => ({
    fb: document.querySelector('.addon-card [data-addon-fb]')?.dataset.addonFb ?? '',
    labels: [...document.querySelectorAll('.addon-card .addon-listen-row .quiz-opt')].map((b) => b.textContent),
  }));
  check(qlist.head && qlist.after === 'music-pack:ear' && qlist.ids[0] === 'music-pack:plain' && /Baroque/.test(q1.q) && q1.rows.length === 3 && q1.rows.every((r, k) => r.label === 'ABC'[k] && r.player)
    && q1a.fb === 'ok' && q1a.labels.every((l) => /^[ABC] · (Bach|Chopin|Ravel)$/.test(l)),
    `a pack's quizzes under their group ("Listening": ${qlist.ids.join(', ')}); a listening question: ${q1.rows.map((r) => r.label).join(' ')} each with a player, answered right, then ${q1a.labels.join(', ')}`);
  // The quiz's music: its button turns it off, and on again (the tours' switch).
  await page.click('.addon-card [data-addon-music]');
  await wait(300);
  const off = await F(() => ({ key: localStorage.getItem('atlas-addons:music'), btn: document.querySelector('.addon-card [data-addon-music]')?.dataset.addonMusic }));
  await page.click('.addon-card [data-addon-music]');
  await wait(300);
  const on = await F(() => ({ key: localStorage.getItem('atlas-addons:music'), btn: document.querySelector('.addon-card [data-addon-music]')?.dataset.addonMusic }));
  check(q1.music === 'on' && off.key === '0' && off.btn === 'off' && on.key === '1' && on.btn === 'on', `the quiz's music: a ♫ button (${q1.music}), turned off (${off.key}) and on again (${on.key})`);
  await F(() => document.querySelector('.addon-card .icon-btn[aria-label="Close"]')?.click());
  await wait(1200);
  // Learn → Guided tours: the tour under its group; at its last stop, its quiz.
  await F(() => window.atlas.learn.openTours());
  await wait(500);
  const tlist = await F(() => { const head = [...document.querySelectorAll('.addon-group')].find((x) => x.textContent === 'Lessons'); return { head: !!head, after: head?.nextElementSibling?.dataset.addonTour ?? '' }; });
  await F(() => window.atlas.shell.sheet.close());
  await F(() => { const a = window.atlas.addons; a.open.tour(a.live.get('music-pack'), 'lesson'); });
  await wait(2200);
  const first = await F(() => !!document.querySelector('.addon-card [data-addon-tour-quiz]'));
  await page.click('.addon-card [data-addon-tour-next]');
  await wait(2200);
  const last = await F(() => document.querySelector('.addon-card [data-addon-tour-quiz]')?.dataset.addonTourQuiz ?? '');
  if (last) await page.click('.addon-card [data-addon-tour-quiz]');
  await wait(1600);
  const started = await F(() => document.querySelector('.addon-card .quiz-q')?.textContent ?? '');
  check(tlist.head && tlist.after === 'music-pack:lesson' && !first && last === 'ear' && /Baroque/.test(started),
    `a pack's tours under their group ("Lessons"); "Test yourself" only at the last stop, and it starts the tour's quiz (${started})`);
  await F(() => document.querySelector('.addon-card .icon-btn[aria-label="Close"]')?.click());
  await wait(1200);
  // A question whose clip starts by itself: its player shows it playing (Pause, the time running), not ▶ and 0:00
  // (v0.59.1: the player was made before it was on the page and stopped listening), and a tap pauses it.
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(500);
  await page.click('[data-addon-quiz="music-pack:clip"]');
  await wait(1800);
  const clipOf = () => F(() => {
    const w = document.querySelector('.addon-card .item-clip');
    return { playing: !!w && (w.classList.contains('playing') || w.classList.contains('loading')), btn: w?.querySelector('.clip-play')?.getAttribute('aria-label') ?? '', time: w?.querySelector('.clip-time')?.textContent ?? '' };
  });
  const auto1 = await clipOf();
  await wait(700);
  const auto2 = await clipOf();
  await page.click('.addon-card .clip-play');
  await wait(300);
  const paused = await clipOf();
  check(auto1.playing && auto1.btn === 'Pause' && /^0:0[1-4] \/ 0:04$/.test(auto2.time) && auto2.time !== '0:00 / 0:04' && !paused.playing && paused.btn === 'Listen',
    `a question's clip that starts by itself shows as playing (${auto1.btn}, ${auto1.time} → ${auto2.time}); a tap pauses it (${paused.btn})`);
  check(!errors.length, `no page errors, music and listening${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 69b. The sample pack from a link: #addon=<address> shows it before installing; it installs whole.
{
  const { page, errors, ctx } = await open({ viewport: { width: 1000, height: 760 } }, `#addon=${encodeURIComponent(new URL('data/addons/sample.zip', url).href)}`);
  await page.waitForSelector('[data-addons="preview"]', { timeout: 30000 }).catch(() => {});
  const pv = await page.evaluate(() => ({ text: document.querySelector('[data-addons="preview"]')?.textContent ?? '', install: !!document.querySelector('[data-addons="install"]') }));
  if (pv.install) await page.click('[data-addons="install"]');
  await page.waitForTimeout(1500);
  const live = await page.evaluate(() => window.atlas.addons.packs().map((l) => ({ id: l.id, q: l.pack.quizzes?.length ?? 0, t: l.pack.tours?.length ?? 0, s: l.pack.stories?.length ?? 0 })));
  check(pv.install && live.some((l) => l.id === 'mundora-sample' && l.q && l.t && l.s), `a link #addon=… shows the sample pack before installing, and it installs (${pv.text.replace(/\s+/g, ' ').slice(0, 80)}…)`);
  check(!errors.length, `no page errors, an add-on from a link${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}


// 70. The telescope companion (v0.60.0), on a phone in Madrid on the night of 30 November 2026. Tonight's sky's
// deep-sky list (2,600 objects: by kind, by what you observe with, tonight or up now, a search); the Find it guide for
// M31 (where it is now, every second; a star-hop from a bright star and its chart turned three ways; its height
// through the night; the eyepiece; the pointing table on round minutes); "I saw it" in the log, with the First light
// badge and the Messier count; My telescope (a 200 mm Dobsonian: ×48 with the 25 mm); night-vision red light; the
// coming events and the craters on the terminator; the cloud forecast only when allowed, asking with the place rounded
// to a tenth of a degree (Open-Meteo answered by the test); the phone's compass steering to the target and its
// correction; the sky view zoomed on NGC 891 with the telescope's circles, the middle's coordinates and "My sky"; Your sky
// (Madrid's centre a city sky by the towns' estimate; what a moonless night and a dark site add; darker skies nearby
// and planning from one; the sky set by hand, by a count of stars at night, and back to the estimate); Spanish.
{
  const tz = { ...devices['Pixel 7'], locale: 'en-GB', timezoneId: 'Europe/Madrid', permissions: ['accelerometer', 'gyroscope', 'magnetometer'] };
  const sc = await open(tz, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=en');
  const p = sc.page;
  const asked = [];
  await p.route('**/api.open-meteo.com/**', (route) => {
    asked.push(route.request().url());
    const t0 = Date.parse('2026-11-30T12:00:00Z'), hours = 36, k = [...Array(hours).keys()];
    const iso = (i) => new Date(t0 + i * 3600e3).toISOString().slice(0, 13) + ':00';
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ hourly: {
      time: k.map(iso), cloud_cover: k.map((i) => (i >= 10 && i <= 14 ? 5 : 80)), cloud_cover_low: k.map(() => 10), cloud_cover_high: k.map(() => 10),
      relative_humidity_2m: k.map(() => 70), temperature_2m: k.map(() => 3), dew_point_2m: k.map(() => 2), wind_speed_10m: k.map(() => 2), wind_speed_250hPa: k.map(() => 15), visibility: k.map(() => 40000) } }) });
  });
  const jd = Date.parse('2026-11-30T21:30:00Z') / 86400000 + 2440587.5;
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }), jd);
  await p.waitForFunction(() => window.atlas.tonight.info.targets.length > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  const rows = () => p.evaluate(() => [...document.querySelectorAll('.scope-row')].map((r) => ({ id: r.dataset.target, desc: r.querySelector('.mode-desc')?.textContent ?? '' })));
  const all = await rows();
  await p.click('[data-scope-type="galaxy"]'); await p.waitForTimeout(300);
  const gal = await rows();
  await p.click('[data-scope-type="all"]'); await p.click('[data-scope-using="eye"]'); await p.waitForTimeout(300);
  const eye = await rows();
  await p.click('[data-scope-mode="now"]'); await p.waitForTimeout(300);
  const now = await p.evaluate(() => [...document.querySelectorAll('.scope-when')].map((x) => x.textContent ?? ''));
  await p.click('[data-scope-using="mine"]'); await p.click('[data-scope-mode="tonight"]');
  await p.fill('[data-scope="search"]', 'NGC 891'); await p.waitForTimeout(300);
  const found = await rows();
  await p.fill('[data-scope="search"]', ''); await p.waitForTimeout(200);
  check(all.length === 12 && all.some((r) => r.id === 'M31') && all.some((r) => r.id === 'M45') && gal.length >= 6 && gal.every((r) => /galax/i.test(r.desc))
    && eye.some((r) => r.id === 'M45') && eye.length < 12 + 99 && now.length > 0 && now.every((x) => /^Now \d+° up/.test(x)) && found.some((r) => r.id === 'NGC 891'),
    `the deep-sky list: ${all.map((r) => r.id).slice(0, 6).join(', ')}…; ${gal.length} galaxies; by eye ${eye.map((r) => r.id).slice(0, 5).join(', ')}…; up now "${now[0]}"; the search finds NGC 891`);
  // Find it: M31.
  await p.click('.scope-row[data-target="M31"]');
  await p.waitForFunction(() => window.atlas.tonight.info.guide === 'M31' && window.atlas.tonight.info.hop > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(600);
  const live0 = await p.evaluate(() => window.atlas.tonight.info.live);
  await p.waitForTimeout(2200);
  const g = await p.evaluate(() => {
    const c = document.querySelector('[data-guide="chart"]'), d = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
    let ink = 0; if (d) for (let k = 0; k < d.length; k += 16) if (d[k] + d[k + 1] + d[k + 2] > 300) ink++;
    return { live: window.atlas.tonight.info.live, hop: window.atlas.tonight.info.hop, title: document.querySelector('.sheet-title-text')?.textContent ?? '', alt: document.querySelector('.scope-alt')?.textContent ?? '',
      say: document.querySelector('.scope-say')?.textContent ?? '', coords: document.querySelector('.scope-coords')?.textContent ?? '', steps: [...document.querySelectorAll('.scope-steps li')].map((x) => x.textContent ?? ''), ink,
      times: [...document.querySelectorAll('.scope-tr:not(.scope-th) span:first-child')].map((x) => x.textContent ?? '') };
  });
  check(g.title === 'Find it' && g.live >= live0 + 2 && /°/.test(g.alt) && /Face the (north|south|east|west)/.test(g.say) && /Right ascension 0h 4\dm/.test(g.coords) && /Declination \+41°/.test(g.coords)
    && g.hop >= 2 && /^Start at \S/.test(g.steps[0]) && g.steps.some((x) => /Andromeda Galaxy is [\d.]+°/.test(x)) && g.ink > 40 && g.times.length > 10 && g.times.every((x) => /:[0-5][05]$/.test(x)),
    `Find it for M31: ${g.alt} up, "${g.say}"; ${g.coords.slice(0, 60)}…; updated ${g.live - live0}× in 2 s; ${g.hop} stars: "${g.steps[0].slice(0, 60)}…"; the table every 5 min: ${g.times.slice(0, 3).join(', ')}…`);
  // The chart turned three ways, and the table every minute.
  await p.click('[data-chart="finder"]'); await p.waitForTimeout(250); const c1 = await p.evaluate(() => document.querySelector('[data-guide="chart"]').toDataURL().length);
  await p.click('[data-chart="eyepiece"]'); await p.waitForTimeout(250); const c2 = await p.evaluate(() => document.querySelector('[data-guide="chart"]').toDataURL().length);
  await p.click('[data-step="1"]'); await p.waitForTimeout(250);
  const n1 = await p.evaluate(() => document.querySelectorAll('.scope-tr:not(.scope-th)').length);
  check(c1 !== c2 && n1 > g.times.length * 3, `the chart in the finder and in the eyepiece differ; minute by minute: ${n1} rows`);
  // I saw it: the log, the badge, the count.
  await p.click('[data-guide="saw"]'); await p.click('[data-rating="3"]'); await p.fill('[data-guide="notes"]', 'Core and dust lane');
  await p.click('[data-guide="save-log"]');
  await p.waitForTimeout(600);
  const logged = await p.evaluate(() => ({ toast: document.querySelector('.toast')?.textContent ?? '', log: JSON.parse(localStorage.getItem('atlas-globe:observing') || '{}'), prog: JSON.parse(localStorage.getItem('atlas-globe:progress') || '{}') }));
  check(logged.log.log?.M31?.[0]?.notes === 'Core and dust lane' && logged.log.log.M31[0].rating === 3 && logged.prog.badges?.['sky-first'] && (logged.prog.seen?.sky ?? []).includes('m:31') && /First light/.test(logged.toast),
    `"I saw it" logs M31 (★★★, notes kept) and earns ${logged.toast.replace(/\s+/g, ' ').slice(0, 60)}`);
  // My telescope: a 200 mm Dobsonian.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'gear' }));
  await p.waitForSelector('[data-gear="preset"]');
  await p.selectOption('[data-gear="preset"]', 'd200'); await p.waitForTimeout(300);
  const gear = await p.evaluate(() => ({ eps: [...document.querySelectorAll('.scope-ep-out')].map((x) => x.textContent ?? ''), scope: JSON.parse(localStorage.getItem('atlas-globe:telescope') || '{}').scope }));
  check(gear.scope?.aperture === 200 && gear.scope.focal === 1200 && gear.eps.some((x) => /^×48 · 1\.0\d° of sky/.test(x)), `My telescope: a ${gear.scope?.aperture} mm f/${gear.scope?.focal / gear.scope?.aperture}; "${gear.eps[1]}"`);
  // The log page.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'log' }));
  await p.waitForSelector('[data-prog="messier"]', { timeout: 10000 }).catch(() => {});
  const lg = await p.evaluate(() => ({ m: document.querySelector('[data-prog="messier"]')?.textContent ?? '', entries: document.querySelectorAll('.scope-entry').length, badge: document.querySelector('.scope-badge.on')?.textContent ?? '' }));
  check(/1 \/ 110/.test(lg.m) && lg.entries === 1 && /First light/.test(lg.badge), `the observing log: Messier ${lg.m.replace(/\D+/g, ' ').trim()}, ${lg.entries} entry, "${lg.badge}"`);
  // Your sky: the estimate in Tonight's sky.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'main' }));
  await p.waitForSelector('[data-scope="sky-box"]', { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(300);
  const yb = await p.evaluate(() => {
    const c = document.querySelector('[data-sky="night"]'), d = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
    let ink = 0; if (d) for (let k = 0; k < d.length; k += 16) if (d[k + 2] > 180 && d[k] < 200) ink++;
    const i = window.atlas.tonight.info;
    return { kind: i.sky, sqm: i.sqm, moonAlt: i.moonAlt, head: document.querySelector('[data-scope="sky-box"] .scope-skyhead')?.textContent ?? '', src: document.querySelector('[data-scope="sky-box"] > .muted')?.textContent ?? '',
      lines: [...document.querySelectorAll('[data-scope="sky-box"] .scope-skybox p')].map((x) => x.textContent ?? ''), pill: document.querySelector('[data-tonight="sky"]')?.textContent ?? '', ink };
  });
  check(yb.kind === 'city' && yb.sqm < 18.6 && /^City sky · Bortle [89] · 1[78]\.\d mag\/arcsec² · stars to magnitude [34]\.\d overhead/.test(yb.head) && /inside the lights of Madrid/.test(yb.src) && yb.pill === 'City sky'
    && yb.lines.some((x) => /^At \d+:\d\d: stars to magnitude \d\.\d overhead\./.test(x)) && yb.lines.some((x) => /^Darkest from /.test(x)) && (yb.moonAlt < 3 || yb.lines.some((x) => /The Moon makes the sky [\d.]+ times brighter/.test(x))) && yb.ink > 20,
    `Your sky in Madrid's centre: "${yb.head}"; ${yb.src}; ${yb.lines.join(' ')}`);
  // Its page: what a moonless night and a dark site add, darker skies, tips.
  await p.click('[data-tonight="sky"]');
  await p.waitForFunction(() => document.querySelectorAll('[data-reach]').length === 3, null, { timeout: 20000 }).catch(() => {});
  const yp = await p.evaluate(() => ({ title: document.querySelector('.sheet-title-text')?.textContent ?? '', reach: [...document.querySelectorAll('[data-reach]')].map((x) => (x.querySelector('.muted')?.textContent ?? '').split(' / ').map(Number)),
    darker: [...document.querySelectorAll('.scope-darker')].map((x) => x.textContent ?? ''), tips: [...document.querySelectorAll('[data-sky="tips"] li')].map((x) => x.textContent ?? ''), found: window.atlas.tonight.info.darker }));
  const [rn, rm, rd] = yp.reach.map((x) => x[0]);
  check(yp.title === 'Your sky' && yp.reach.length === 3 && rn <= rm && rm <= rd && rd > rn + 5 && yp.reach[0][1] > 40 && yp.found >= 1 && yp.darker.length >= 2 && yp.darker.every((x) => /^About \d+ km to the [a-z-]+: (Suburban sky \(Bortle [56]\)|Countryside sky \(Bortle [34]\)|Truly dark sky \(Bortle [12]\))\./.test(x))
    && yp.tips.length >= 5 && yp.tips.some((x) => /shadow of a wall/.test(x)) && yp.tips.some((x) => /UHC or OIII/.test(x)),
    `the Your sky page: Messier objects that show well ${rn}, without the Moon ${rm}, under a dark sky ${rd} of ${yp.reach[0][1]}; ${yp.darker.map((x) => x.replace('Plan from there', '')).join(' ')}; ${yp.tips.length} tips`);
  // Set by hand, then back to the estimate.
  await p.click('[data-sky-set="rural"]'); await p.waitForTimeout(300);
  const set1 = await p.evaluate(() => ({ kind: window.atlas.tonight.info.sky, src: document.querySelector('[data-sky="source"]')?.textContent ?? '', skies: JSON.parse(localStorage.getItem('atlas-globe:telescope') || '{}').skies ?? [] }));
  await p.click('[data-sky="estimate"]'); await p.waitForTimeout(300);
  const set2 = await p.evaluate(() => ({ kind: window.atlas.tonight.info.sky, skies: JSON.parse(localStorage.getItem('atlas-globe:telescope') || '{}').skies ?? [] }));
  check(set1.kind === 'rural' && /^Set by you on /.test(set1.src) && set1.skies.length === 1 && set1.skies[0].sqm === 20.8 && set1.skies[0].how === 'kind' && set2.kind === 'city' && set2.skies.length === 0,
    `the sky set by hand for this place (${set1.kind}, kept as ${set1.skies[0]?.sqm}), then back to the estimate (${set2.kind})`);
  // Plan from a darker place, then back to Madrid.
  await p.click('[data-sky="go-darker"]'); await p.waitForTimeout(600);
  const moved = await p.evaluate(() => ({ place: window.atlas.tonight.info.place, kind: window.atlas.tonight.info.sky, view: window.atlas.tonight.info.view }));
  check(moved.view === 'main' && moved.place && Math.hypot(moved.place.lon + 3.7, moved.place.lat - 40.42) > 0.1 && moved.kind !== 'city', `"Plan from there" moves Tonight's sky to ${moved.place?.lon}, ${moved.place?.lat}: a ${moved.kind} sky`);
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }), jd);
  await p.waitForTimeout(500);
  // Red light.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'main' }));
  await p.click('[data-tonight="red"]'); await p.waitForTimeout(200);
  const red = await p.evaluate(() => ({ on: document.documentElement.classList.contains('red-light'), layer: !!document.getElementById('red-light') && !document.getElementById('red-light').hidden }));
  // What the eye sees: red where the panel's text is, black where the night is (not one red sheet).
  const shot = await p.screenshot({ type: 'png' });
  const redPx = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let dark = 0, red = 0, other = 0;
    for (let k = 0; k < d.length; k += 16) { if (d[k] < 40 && d[k + 1] < 30) dark++; else if (d[k + 1] < 30 && d[k + 2] < 30) red++; else other++; }
    return { dark, red, other };
  }, shot.toString('base64'));
  await p.click('[data-tonight="red"]'); await p.waitForTimeout(200);
  const redOff = await p.evaluate(() => document.documentElement.classList.contains('red-light'));
  check(red.on && red.layer && !redOff && redPx.dark > redPx.red * 0.2 && redPx.red > 0 && redPx.other < (redPx.dark + redPx.red) * 0.02,
    `red light: only reds and darks on the screen (${redPx.red} red, ${redPx.dark} dark, ${redPx.other} other samples), and it goes again`);
  // Events and the Moon's terminator.
  await p.waitForFunction(() => window.atlas.tonight.info.events > 0, null, { timeout: 20000 }).catch(() => {});
  const ev = await p.evaluate(() => ({ n: window.atlas.tonight.info.events, kinds: [...document.querySelectorAll('.scope-event')].map((x) => x.dataset.event), term: window.atlas.tonight.info.terminator }));
  check(ev.n >= 3 && ev.kinds.includes('conjunction') && ev.term.length >= 6, `coming up: ${ev.kinds.join(', ')}; on the terminator: ${ev.term.slice(0, 4).join(', ')}…`);
  // The forecast: nothing asked until allowed; then the place rounded.
  const before = asked.length;
  await p.click('[data-scope="forecast-on"]');
  await p.waitForFunction(() => window.atlas.tonight.info.forecast === 'shown', null, { timeout: 15000 }).catch(() => {});
  const fc = await p.evaluate(() => ({ state: window.atlas.tonight.info.forecast, bars: document.querySelectorAll('.scope-fc-h').length, text: document.querySelector('.scope-forecast')?.textContent ?? '' }));
  check(before === 0 && asked.length === 1 && /latitude=40\.4&longitude=-3\.7&/.test(asked[0]) && fc.state === 'shown' && fc.bars > 5 && /Clearest: /.test(fc.text) && /Dew likely/.test(fc.text),
    `the forecast asks only once allowed, for latitude 40.4, longitude −3.7: ${fc.bars} hours, "${(fc.text.match(/Clearest: [^.]+\./) ?? [''])[0]}"`);
  // The phone points the way.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'guide', id: 'M31' }));
  await p.waitForFunction(() => window.atlas.tonight.info.guide === 'M31', null, { timeout: 15000 }).catch(() => {});
  await p.click('[data-guide="phone"]'); await p.waitForTimeout(300);
  const aim = async (alt, az) => { for (let k = 0; k < 25; k++) await p.evaluate(([alt, az]) => window.dispatchEvent(Object.assign(new Event('deviceorientationabsolute'), { alpha: (360 - az) % 360, beta: 90 + alt, gamma: 0, absolute: true })), [alt, az]); await p.waitForTimeout(150); return p.evaluate(() => document.querySelector('[data-guide="steer"]')?.textContent ?? ''); };
  const tgt = await p.evaluate(() => { const t = document.querySelector('.scope-alt')?.textContent, a = document.querySelector('.scope-az')?.textContent; return [parseFloat(t), parseFloat(a)]; });
  const off = await aim(tgt[0] - 10, tgt[1] - 30), on = await aim(tgt[0], tgt[1]);
  check(/turn right 3\d°/.test(off) && /raise 1\d°/.test(off) && /On target/.test(on), `pointing the phone 30° left and 10° low: "${off.slice(0, 40)}"; on it: "${on.slice(0, 30)}"`);
  // The sky view zoomed on NGC 891, with the circles.
  await p.evaluate(() => window.atlas.tonight.go({ k: 'guide', id: 'NGC 891' }));
  await p.waitForFunction(() => window.atlas.tonight.info.guide === 'NGC 891', null, { timeout: 15000 }).catch(() => {});
  await p.click('[data-guide="sky"]');
  await p.waitForFunction(() => window.atlas.sky.info.open, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1200);
  await p.click('[data-sky="circles"]'); await p.waitForTimeout(500);
  const sk = await p.evaluate(() => ({ readout: document.querySelector('[data-sky="readout"]')?.textContent ?? '' }));
  check(/RA 2h 2[23]m/.test(sk.readout) && /Dec \+42° /.test(sk.readout) && /[0-9.]+° across/.test(sk.readout), `the sky view on NGC 891: "${sk.readout}"`);
  // "My sky": the sky view shows only the stars Madrid's lights let through, under their glow.
  const lim0 = await p.evaluate(() => window.atlas.sky.info.limit);
  await p.click('[data-sky="real"]'); await p.waitForTimeout(400);
  const lim1 = await p.evaluate(() => window.atlas.sky.info.limit);
  await p.click('[data-sky="real"]'); await p.waitForTimeout(200);
  check(lim0 >= 6 && lim1 < lim0 - 2, `"My sky" in the sky view from Madrid's centre: stars to magnitude ${lim1} instead of ${lim0}`);
  // A count of stars, at night: eight charts of a pattern high up, fewer stars to more; the pick kept for the place.
  await p.clock.setFixedTime(new Date('2026-11-30T21:30:00Z'));
  await p.evaluate(() => window.atlas.sky.close());
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'sky' }), jd);
  await p.waitForSelector('[data-sky="count-open"]', { timeout: 10000 }).catch(() => {});
  await p.click('[data-sky="count-open"]');
  await p.waitForFunction(() => document.querySelectorAll('.scope-countpick').length === 8, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(400);
  const cnt = await p.evaluate(() => {
    const ink = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 150 && d[k + 2] > 150) n++; return n; };
    const cs = [...document.querySelectorAll('.scope-countchart')];
    return { n: cs.length, first: cs[0] ? ink(cs[0]) : 0, last: cs[7] ? ink(cs[7]) : 0, text: document.querySelector('[data-sky="count"] p')?.textContent ?? '', tests: window.atlas.tonight.info.skyTest };
  });
  await p.click('[data-count="5"]'); await p.waitForTimeout(400);
  const counted = await p.evaluate(() => ({ kind: window.atlas.tonight.info.sky, sqm: window.atlas.tonight.info.sqm, src: document.querySelector('[data-sky="source"]')?.textContent ?? '', skies: JSON.parse(localStorage.getItem('atlas-globe:telescope') || '{}').skies ?? [] }));
  check(cnt.n === 8 && cnt.tests >= 1 && cnt.last > cnt.first * 1.5 && /^Away from lights, .* Find \S/.test(cnt.text) && counted.skies[0]?.how === 'stars' && /^Counted by you with the stars on /.test(counted.src) && counted.sqm > 18.5 && counted.sqm < 21,
    `a star count: ${cnt.n} charts (${cnt.first} → ${cnt.last} lit pixels); "${cnt.text.slice(0, 90)}…"; stars to 5 there make the sky ${counted.sqm} here (${counted.kind})`);
  await p.clock.resume().catch(() => {});
  check(!sc.errors.length, `the telescope companion: no page errors${sc.errors.length ? ': ' + sc.errors.join(' | ') : ''}`);
  await sc.ctx.close();
  // In Spanish.
  const es = await open({ ...tz, locale: 'es-MX' }, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=es');
  await es.page.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'guide', id: 'M57' }), jd);
  await es.page.waitForFunction(() => window.atlas.tonight.info.guide === 'M57', null, { timeout: 15000 }).catch(() => {});
  await es.page.waitForTimeout(800);
  const esT = await es.page.evaluate(() => ({ title: document.querySelector('.sheet-title-text')?.textContent ?? '', name: document.querySelector('.scope-name')?.textContent ?? '', say: document.querySelector('.scope-say')?.textContent ?? '' }));
  check(esT.title === 'Encuéntralo' && /Anillo/.test(esT.name) && /Mira hacia|horizonte/.test(esT.say), `in Spanish: "${esT.title}", ${esT.name}; "${esT.say}"`);
  await es.page.evaluate(() => window.atlas.tonight.go({ k: 'sky' }));
  await es.page.waitForTimeout(500);
  const esS = await es.page.evaluate(() => ({ title: document.querySelector('.sheet-title-text')?.textContent ?? '', head: document.querySelector('.scope-skyhead')?.textContent ?? '', src: document.querySelector('[data-sky="source"]')?.textContent ?? '' }));
  check(esS.title === 'Tu cielo' && /^Cielo de ciudad · Bortle \d/.test(esS.head) && /luces de Madrid/.test(esS.src), `Tu cielo: "${esS.head}"; ${esS.src}`);
  check(!es.errors.length, `the telescope companion in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 71. Light pollution and asteroids passing close (v0.61.0), on a phone in Madrid on the night of 30 November 2026. The
// Light pollution filter: Madrid's centre a city sky (Bortle 8 or 9), the Namib a truly dark one (Bortle 1); Your sky
// reads the map (17.4–17.8 mag/arcsec² in Madrid) and its "Light pollution map" button turns the filter on and steps
// aside. The asteroids: the next three in Tonight's sky; the page of all of them, those closer than the Moon (Apophis
// among them) and those seen from Madrid; Apophis seen by eye on 13 April 2029; its path across the sky from Madrid with
// the times on it and Apophis on it 39,000 km away; its flyby round the Earth in the space view (Tonight's sky closes,
// the view zooms out, time plays, the distance in the bar comes down); the close ones among the coming events; Spanish.
{
  const tz = { ...devices['Pixel 7'], locale: 'en-GB', timezoneId: 'Europe/Madrid' };
  const sc = await open(tz, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=en');
  const p = sc.page;
  // The filter, and what a tap on it says.
  await p.evaluate(() => window.atlas.app.setStack(['political', 'lightpollution']));
  await p.waitForTimeout(2500);
  const lp = await p.evaluate(() => {
    const app = window.atlas.app, L = app.registry.get('lightpollution'), inst = app.instance('lightpollution');
    const read = (lon, lat) => (L.pick(lon, lat, inst, 'en') ?? []).map((r) => `${r.label}: ${r.value}`).join(' | ');
    return { on: app.isActive('lightpollution'), madrid: read(-3.70, 40.42), namib: read(15.3, -24.7) };
  });
  check(lp.on && /Bortle [89]/.test(lp.madrid) && /City sky|Inner-city|city/i.test(lp.madrid) && /Bortle 1/.test(lp.namib) && /mag\/arcsec²/.test(lp.madrid),
    `the Light pollution filter: Madrid "${lp.madrid}"; the Namib "${lp.namib}"`);
  await p.evaluate(() => window.atlas.app.setStack(['political']));
  // Your sky reads the map, and its button turns the filter on.
  const jd = Date.parse('2026-11-30T21:30:00Z') / 86400000 + 2440587.5;
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }), jd);
  await p.waitForFunction(() => window.atlas.tonight.info.sqm > 0 && window.atlas.tonight.info.neo > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  const ys = await p.evaluate(() => ({ sqm: window.atlas.tonight.info.sqm, kind: window.atlas.tonight.info.sky, neo: window.atlas.tonight.info.neo,
    rows: [...document.querySelectorAll('[data-scope="neo"] [data-neo]')].map((r) => r.innerText.replace(/\s+/g, ' ')) }));
  check(ys.sqm >= 17.2 && ys.sqm <= 18.0 && ys.kind === 'city', `Your sky in Madrid's centre from the map: ${ys.sqm} mag/arcsec², ${ys.kind}`);
  check(ys.neo === 3 && ys.rows.length === 3 && ys.rows.every((r) => /\d{4}/.test(r) && /km/.test(r) && /across/.test(r) && /km\/s/.test(r)),
    `the next asteroids passing close: ${ys.rows.map((r) => r.slice(0, 70)).join(' / ')}`);
  await p.evaluate(() => window.atlas.tonight.go({ k: 'sky' }));
  await p.waitForSelector('[data-scope="sky"] [data-sky="map"]', { timeout: 10000 }).catch(() => {});
  await p.click('[data-scope="sky"] [data-sky="map"]');
  await p.waitForTimeout(1500);
  const mp = await p.evaluate(() => ({ on: window.atlas.app.isActive('lightpollution'), open: window.atlas.tonight.isOpen, toast: document.querySelector('.toast')?.textContent ?? '' }));
  check(mp.on && !mp.open && /light pollution map/i.test(mp.toast), `"Light pollution map" turns the filter on and steps aside: "${mp.toast}"`);
  await p.evaluate(() => window.atlas.app.setStack(['political']));
  // All of them, closer than the Moon, seen from here.
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'neo' }), jd);
  await p.waitForFunction(() => document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length > 0, null, { timeout: 20000 }).catch(() => {});
  const all = await p.evaluate(() => ({ n: document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length, more: !document.querySelector('[data-tonight="neo-more"]')?.hidden, title: document.querySelector('.sheet-title-text')?.textContent ?? '',
    note: document.querySelector('.scope-eventsview > p')?.textContent ?? '' }));
  await p.click('[data-show="moon"]'); await p.waitForTimeout(400);
  const moon = await p.evaluate(() => [...document.querySelectorAll('[data-scope="neo-all"] [data-neo]')].map((r) => ({ id: r.dataset.neo, name: r.querySelector('strong')?.textContent ?? '', text: r.innerText.replace(/\s+/g, ' ') })));
  await p.click('[data-show="seen"]'); await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => [...document.querySelectorAll('[data-scope="neo-all"] [data-neo]')].map((r) => r.innerText.replace(/\s+/g, ' ')));
  const apo = moon.find((r) => r.id === '99942');
  check(all.title === 'Asteroids passing close' && all.n === 40 && all.more && /None of these passes can hit the Earth/.test(all.note)
    && moon.length >= 5 && moon.every((r) => /closer than the Moon/.test(r.text)) && !!apo && apo.name === 'Apophis'
    && /2029/.test(apo.text) && /38,000 km/.test(apo.text) && /By eye from a dark place: magnitude 3/.test(apo.text)
    && seen.length >= 5 && seen.every((r) => /^☄️ .* (By eye|With binoculars|With a small telescope)/.test(r)),
    `all ${all.n} shown (more to come); closer than the Moon: ${moon.map((r) => r.name).join(', ')}; "${apo?.text.slice(0, 150)}…"; ${seen.length} seen from Madrid`);
  // Its path across the sky from Madrid.
  await p.click('[data-show="moon"]'); await p.waitForTimeout(400);
  await p.click('[data-neo="99942"] [data-neo-act="sky"]');
  await p.waitForFunction(() => window.atlas.sky.info.open && window.atlas.sky.info.track?.segs > 0, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  const tr = await p.evaluate(() => ({ t: window.atlas.sky.info.track, jd: window.atlas.sky.info.jd, frame: window.atlas.sky.info.frame }));
  check(tr.t?.id === 'neo:99942' && tr.t.segs > 40 && tr.t.ticks >= 3 && tr.t.on && Math.abs(tr.t.km - 39400) < 1500 && tr.frame === 'horizon' && Math.abs(tr.jd - 2462240.366) < 0.2,
    `Apophis across Madrid's sky on 13 April 2029: ${tr.t?.segs} stretches, ${tr.t?.ticks} times marked, on screen at (${Math.round(tr.t?.x)}, ${Math.round(tr.t?.y)}), ${tr.t?.km?.toLocaleString('en')} km away`);
  // Its flyby round the Earth.
  await p.evaluate(() => window.atlas.sky.close());
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'neo' }), jd);
  await p.waitForFunction(() => document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length > 0, null, { timeout: 20000 }).catch(() => {});
  await p.click('[data-show="moon"]'); await p.waitForTimeout(400);
  await p.click('[data-neo="99942"] [data-neo-act="flyby"]');
  await p.waitForFunction(() => window.atlas.around.info.flyby?.on, null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(1000);
  const f0 = await p.evaluate(() => ({ f: window.atlas.around.info.flyby, playing: window.atlas.around.info.playing, open: window.atlas.tonight.isOpen, on: window.atlas.around.info.on, bar: document.querySelector('[data-around="fly"]')?.textContent ?? '' }));
  await p.waitForTimeout(3000);
  const f1 = await p.evaluate(() => ({ f: window.atlas.around.info.flyby, bar: document.querySelector('[data-around="fly"]')?.textContent ?? '' }));
  check(!f0.open && f0.on && f0.playing && f0.f?.id === '99942' && f0.f.on && !!f0.f.ca && f1.f.km < f0.f.km - 5000 && /^☄️Apophis: [\d,]+ km away \([\d.]+× the Moon’s distance\)/.test(f1.bar),
    `the flyby round the Earth: Tonight's sky closed, time plays, ${Math.round(f0.f?.km ?? 0).toLocaleString('en')} → ${Math.round(f1.f?.km ?? 0).toLocaleString('en')} km; the bar "${f1.bar}"`);
  await p.click('[data-around="fly-end"]'); await p.waitForTimeout(300);
  const gone = await p.evaluate(() => ({ f: window.atlas.around.info.flyby, hidden: document.querySelector('[data-around="fly"]')?.hidden }));
  check(gone.f === null && gone.hidden, 'its ✕ ends the flyby');
  // The close ones among the coming events.
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'events' }), jd);
  await p.waitForFunction(() => window.atlas.tonight.info.events > 0, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(500);
  const ev = await p.evaluate(() => [...document.querySelectorAll('.scope-event[data-event="asteroid"]')].map((r) => r.innerText.replace(/\s+/g, ' ')));
  check(ev.length >= 1 && ev.every((r) => /^☄️ Asteroid \S.* passes the Earth/.test(r)), `coming up: ${ev.map((r) => r.slice(0, 80)).join(' / ')}`);
  check(!sc.errors.length, `light pollution and asteroids: no page errors${sc.errors.length ? ': ' + sc.errors.join(' | ') : ''}`);
  await sc.ctx.close();
  // In Spanish.
  const es = await open({ ...tz, locale: 'es-MX' }, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=es');
  await es.page.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'neo' }), jd);
  await es.page.waitForFunction(() => document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length > 0, null, { timeout: 20000 }).catch(() => {});
  await es.page.click('[data-show="moon"]'); await es.page.waitForTimeout(400);
  const esT = await es.page.evaluate(() => ({ title: document.querySelector('.sheet-title-text')?.textContent ?? '', apo: document.querySelector('[data-neo="99942"]')?.innerText.replace(/\s+/g, ' ') ?? '' }));
  check(esT.title === 'Asteroides que pasan cerca' && /más cerca que la Luna/.test(esT.apo) && /A simple vista desde un lugar oscuro/.test(esT.apo), `in Spanish: "${esT.title}"; "${esT.apo.slice(0, 120)}…"`);
  check(!es.errors.length, `light pollution and asteroids in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 72. Two fixes from the phone (v0.61.1). Fill the map's countries of Western Europe on a phone: a tap in Switzerland
// 18 px from Liechtenstein is Switzerland (it was Liechtenstein: a tiny country won within 26 px even on a bigger one),
// and a tap on Liechtenstein is still Liechtenstein. The solar system's bar: played on from Mars and paused, then on the
// Sun it no longer says "Mars round the Sun"; its ✕ goes back to now and puts the bar away, and it comes back the next
// time the neighbourhood comes into view.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=8,47,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const info = () => F(() => window.atlas.fill.info);
  await F(() => window.atlas.fill.start({ cat: 'countries', scope: 'r:Western Europe' }));
  await page.waitForFunction(() => window.atlas.fill.info.cur, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const askFor = async (id) => {
    for (let k = 0; k < 12; k++) {
      await page.waitForFunction(() => window.atlas.fill.info.cur, null, { timeout: 15000 }).catch(() => {});
      const i = await info();
      if (i.cur?.id === id) return true;
      await F(() => { const f = window.atlas.fill; if (f.info.cur) { f.answer(f.info.cur.id); f.next(); } });
      await page.waitForTimeout(150);
    }
    return false;
  };
  // A point in Switzerland 18 px west of Liechtenstein's western edge, at its middle's height.
  const nearLie = () => F(() => {
    const app = window.atlas.app, v = app.renderer.view, r = app.renderer.canvasRect();
    const geom = app.data.best('50m').byId.get('LIE').feature.geometry;
    const ring = geom.type === 'Polygon' ? geom.coordinates[0] : geom.coordinates[0][0];
    const ps = ring.map((q) => v.project(q[0], q[1])).filter(Boolean);
    const x = Math.min(...ps.map((p) => p[0])) - 18, y = ps.reduce((t, p) => t + p[1], 0) / ps.length;
    const g = v.invert(x, y), m = app.data.meta.LIE, c = v.project(m.lx, m.ly);
    return { x: r.left + x, y: r.top + y, under: g ? app.renderer.countryAt(g[0], g[1]) : null, lie: c && [r.left + c[0], r.top + c[1]] };
  });
  const askedChe = await askFor('CHE');
  const pt = await nearLie();
  await page.touchscreen.tap(pt.x, pt.y);
  await page.waitForTimeout(400);
  const che = await info();
  const askedLie = await askFor('LIE');
  const pt2 = await nearLie();
  await page.touchscreen.tap(pt2.lie[0], pt2.lie[1]);
  await page.waitForTimeout(400);
  const lie = await info();
  check(askedChe && pt.under === 'CHE' && che.ans?.id === 'CHE' && che.ans.ok && askedLie && lie.ans?.id === 'LIE' && lie.ans.ok,
    `a tap in Switzerland 18 px from Liechtenstein is ${che.ans?.id ?? '—'}; a tap on Liechtenstein is ${lie.ans?.id ?? '—'}`);
  await F(() => window.atlas.fill.stop());
  await F(() => window.atlas.shell.sheet.close());
  // The solar system's bar.
  const fit = async () => { for (let k = 0; k < 2; k++) { await F(() => { const a = window.atlas.around, v = window.atlas.app.renderer.view; v.flyTo({ zoom: a.info.fitMoons }, 1); window.atlas.app.renderer.requestRender(); }); await page.waitForTimeout(700); } };
  const bar = () => F(() => ({ hidden: document.querySelector('[data-around="bar"]')?.hidden, closed: window.atlas.around.info.closed, world: window.atlas.around.info.world, date: document.querySelector('[data-around="date"]')?.textContent ?? '',
    orbit: document.querySelector('[data-around="orbit"]:not([hidden])')?.innerText.replace(/\n/g, ' / ') ?? '', playing: window.atlas.around.info.playing }));
  await F(() => window.atlas.space.enter('mars'));
  await page.waitForFunction(() => window.atlas.space.surface.id === 'mars', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await fit();
  await F(() => window.atlas.around.play(2)); await page.waitForTimeout(1500); await F(() => window.atlas.around.pause()); await page.waitForTimeout(300);
  const onMars = await bar();
  await F(() => window.atlas.space.enter('sun'));
  await page.waitForFunction(() => window.atlas.space.surface.id === 'sun' && window.atlas.around.info.world === 'sun', null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await fit();
  const onSun = await bar();
  check(/^Mars round the Sun: \d+%/.test(onMars.orbit) && !onMars.hidden && onSun.world === 'sun' && !onSun.hidden && onSun.orbit === '' && onSun.date === onMars.date,
    `paused on Mars: "${onMars.orbit.slice(0, 40)}…"; then on the Sun at the same moment (${onSun.date}): no orbit line`);
  await page.tap('[data-around="close"]'); await page.waitForTimeout(400);
  const closed = await bar();
  await F(() => { const v = window.atlas.app.renderer.view; v.flyTo({ zoom: 1.4 }, 1); window.atlas.app.renderer.requestRender(); }); await page.waitForTimeout(900);
  await fit();
  const back = await bar();
  check(closed.hidden && closed.closed && !closed.playing && back.closed === false && !back.hidden && back.date === 'Now',
    `the bar's ✕ puts it away (back to now); zoomed in and out again, it is back: "${back.date}"`);
  check(!errors.length, `the two fixes: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 73. Asteroids round the Earth (v0.62.0), on a phone. Tonight's sky's list says each asteroid's other close passes
// (within 7.5 million km, 1900 to 2200, from JPL): Apophis last passed on 14 April 1998 and comes back in April 2051;
// one with no other close pass says nothing of the kind. In the space view round the Earth, at a moment near Apophis's
// pass it is drawn on its way, named with how far it is; a tap shows its card (closest, size, speed, last and next
// close passes, how many) and the card's "See the flyby" plays it. The bar's ☄️ lists the next ones from the moment
// shown. In Spanish.
{
  const tz = { ...devices['Pixel 7'], locale: 'en-GB', timezoneId: 'Europe/Madrid' };
  const sc = await open(tz, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=en');
  const p = sc.page;
  const jd = Date.parse('2026-11-30T21:30:00Z') / 86400000 + 2440587.5;
  await p.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'neo' }), jd);
  await p.waitForFunction(() => document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length > 0, null, { timeout: 20000 }).catch(() => {});
  await p.click('[data-show="moon"]'); await p.waitForTimeout(400);
  const lone = await p.evaluate(async () => {
    const d = await (await fetch('data/sky/neo.json')).json();
    const ids = new Set(d.approaches.map((a) => a.id));
    return [...ids].filter((id) => d.passes[id].length === 0);
  });
  const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-scope="neo-all"] [data-neo]')].map((r) => [r.dataset.neo, r.querySelector('[data-neo-hist]')?.textContent ?? ''])));
  await p.click('[data-show="all"]'); await p.waitForTimeout(400);
  const allRows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-scope="neo-all"] [data-neo]')].map((r) => [r.dataset.neo, r.querySelector('[data-neo-hist]')?.textContent ?? null])));
  const noHist = Object.keys(allRows).filter((id) => lone.includes(id));
  check(/Last close pass: 14 Apr 1998, 3\.6 million km/.test(rows['99942']) && /Next close pass: 20 Apr 2051/.test(rows['99942']) && /It comes back: 8 close passes between 1900 and 2200/.test(rows['99942'])
    && noHist.length >= 1 && noHist.every((id) => allRows[id] === null),
    `Apophis: "${rows['99942']}"; ${noHist.length} listed with no other close pass, and no such line (${noHist.slice(0, 3).join(', ')})`);
  await p.evaluate(() => window.atlas.shell.sheet.close());
  // Round the Earth, half a day before Apophis's closest approach.
  const at = await p.evaluate(async () => {
    const a = window.atlas.around, d = await (await fetch('data/sky/neo.json')).json(), apo = d.approaches.find((x) => x.id === '99942');
    a.pause(); a['sim'] = apo.jd - 69.184 / 86400 - 0.3; a.pause();
    const v = window.atlas.app.renderer.view; v.flyTo({ zoom: 1.1 }, 1); window.atlas.app.renderer.requestRender();
    return apo.jd;
  });
  await p.waitForTimeout(800);
  for (let k = 0; k < 3; k++) { await p.evaluate(() => { const a = window.atlas.around, v = window.atlas.app.renderer.view; v.flyTo({ zoom: a.info.fitMoons }, 1); window.atlas.app.renderer.requestRender(); }); await p.waitForTimeout(800); }
  await p.waitForFunction(() => window.atlas.around.info.neo.some((x) => x.id === '99942'), null, { timeout: 15000 }).catch(() => {});
  const drawn = await p.evaluate(() => ({ neo: window.atlas.around.info.neo, world: window.atlas.around.info.world, btn: !document.querySelector('[data-around="neo"]')?.hidden }));
  const ap = drawn.neo.find((x) => x.id === '99942');
  if (ap) { const r = await p.evaluate(() => { const r = window.atlas.app.renderer.canvasRect(); return [r.left, r.top]; }); await p.touchscreen.tap(r[0] + ap.x, r[1] + ap.y); }
  await p.waitForTimeout(700);
  const card = await p.evaluate(() => ({ title: document.querySelector('.card-title')?.textContent ?? '', body: document.querySelector('.card-body')?.innerText.replace(/\n+/g, ' / ') ?? '' }));
  check(drawn.world === 'earth' && drawn.btn && !!ap && card.title === 'Apophis' && /Closest/.test(card.body) && /Last close pass/.test(card.body) && /1998/.test(card.body) && /Next close pass/.test(card.body) && /2051/.test(card.body) && /Close passes, 1900 to 2200/.test(card.body),
    `round the Earth half a day before: Apophis drawn at (${Math.round(ap?.x ?? 0)}, ${Math.round(ap?.y ?? 0)}); its card "${card.title}": ${card.body.slice(0, 160)}…`);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.card-body .card-actions button')].find((x) => /See the flyby/.test(x.textContent ?? '')); b?.click(); });
  await p.waitForTimeout(1500);
  const fly = await p.evaluate(() => window.atlas.around.info.flyby);
  check(fly?.id === '99942', `the card's "See the flyby" plays it (${fly?.id}, ${Math.round(fly?.km ?? 0).toLocaleString('en')} km)`);
  await p.click('[data-around="fly-end"]').catch(() => {});
  await p.click('[data-around="neo"]'); await p.waitForTimeout(800);
  const list = await p.evaluate(() => ({ ids: window.atlas.around.info.neoList, title: document.querySelector('.card-title')?.textContent ?? '', links: [...document.querySelectorAll('.card-body .card-actions button')].map((x) => x.textContent ?? '').filter((t) => t.startsWith('☄️')) }));
  check(list.title === 'Asteroids passing close' && list.ids.length === 6 && list.links.length === 6 && list.links.every((t) => /^☄️ \S.* · .*\d{4} · /.test(t)),
    `the bar's ☄️: ${list.ids.length} from the moment shown, "${list.links.slice(0, 2).join('" / "')}" …`);
  check(!sc.errors.length, `asteroids round the Earth: no page errors${sc.errors.length ? ': ' + sc.errors.join(' | ') : ''}`);
  await sc.ctx.close();
  // In Spanish.
  const es = await open({ ...tz, locale: 'es-MX' }, '#p=globe&l=political&c=-3.7,40.4,1.1&lang=es');
  await es.page.evaluate((jd) => window.atlas.tonight.open({ lon: -3.7, lat: 40.42, label: 'Madrid', jd }, { k: 'neo' }), jd);
  await es.page.waitForFunction(() => document.querySelectorAll('[data-scope="neo-all"] [data-neo]').length > 0, null, { timeout: 20000 }).catch(() => {});
  await es.page.click('[data-show="moon"]'); await es.page.waitForTimeout(400);
  const esH = await es.page.evaluate(() => document.querySelector('[data-neo="99942"] [data-neo-hist]')?.textContent ?? '');
  check(/Último paso cercano: 14 abr 1998/.test(esH) && /Vuelve una y otra vez: 8 pasos cercanos/.test(esH), `en español: "${esH}"`);
  check(!es.errors.length, `asteroids in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 74. Easier menus (v0.63.0), on a phone. Master the world opens on its decks with nothing played yet: eight cards,
// each saying what it asks; a deck's page puts what to practise first (State capitals' country before Learn, Run and
// Marathon; Capitals' regions and territories too), then Play, then the progress, with the settings folded away (and
// remembered open once opened); "All decks" goes back. With two add-on packs, each menu (Master, Fill the map, Quiz,
// Guided tours) has Mundora's part open and each pack's folded under its name, marked Custom; a pack opened is
// remembered. A pack quiz of ten long questions: the card scrolls, each new question from its top, and the result's
// Done can be reached. In Spanish.
{
  const mk = (id, name, icon, n) => ({
    mundora: 1, id, version: '1.0.0', name: { en: name, es: `${name} ES` }, icon, languages: ['en', 'es'],
    categories: [{ id: 'person', name: 'Person', color: '#e64980' }, { id: 'work', name: 'Work', color: '#7048e8' }],
    items: [
      { id: 'bach', name: 'Bach', cat: 'person', country: 'DEU', at: [12.37, 51.34] }, { id: 'mozart', name: 'Mozart', cat: 'person', country: 'AUT', at: [16.37, 48.21] },
      { id: 'chopin', name: 'Chopin', cat: 'person', country: 'POL', at: [20.33, 52.27] }, { id: 'liszt', name: 'Liszt', cat: 'person', country: 'HUN', at: [19.04, 47.5] },
      { id: 'w1', name: 'Goldberg Variations', cat: 'work', by: 'bach' }, { id: 'w2', name: 'Requiem', cat: 'work', by: 'mozart' },
      { id: 'w3', name: 'Nocturnes', cat: 'work', by: 'chopin' }, { id: 'w4', name: 'Hungarian Rhapsodies', cat: 'work', by: 'liszt' },
    ],
    quizzes: [{ id: 'long', name: `${name} quiz`, questions: Array.from({ length: n }, (_, i) => ({ q: `Question ${i + 1}: which composer, born in a small town and known across Europe for a long life of music, wrote the Goldberg Variations?`, answer: 'Bach', wrong: ['Handel', 'Vivaldi', 'Telemann'], note: 'A long note about the piece and its composer. '.repeat(40) })) }],
    tours: [{ id: 'trip', name: `${name} tour`, stops: [{ title: 'Vienna', text: 'A city of music.', at: [16.37, 48.21] }] }],
    fills: [{ id: 'homes', name: 'Homelands', targets: [{ country: 'POL', item: 'chopin' }, { country: 'AUT', item: 'mozart' }] }],
    decks: [{ id: 'works', name: 'Who wrote it?', generate: { from: { cat: 'work' }, show: 'name', ask: 'by' } }],
  });
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const folds = () => F(() => Object.fromEntries([...document.querySelectorAll('.sheet:not([hidden]) .fold')].map((d) => [d.dataset.fold, d.open])));
  const before = (a, b) => F(([a, b]) => { const x = document.querySelector(a), y = document.querySelector(b); return !!x && !!y && !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING); }, [a, b]);
  // Master: the decks first.
  await F(() => window.atlas.master.openPanel());
  await wait(1200);
  const list = await F(() => ({ page: document.querySelector('.mw-panel')?.dataset.page, title: [...document.querySelectorAll('.mw-panel .sec-title')].map((x) => x.textContent).join(),
    cards: [...document.querySelectorAll('[data-master-deck]')].map((b) => `${b.dataset.masterDeck}: ${b.querySelector('.mode-desc')?.textContent ?? ''}`), folds: document.querySelectorAll('.mw-panel .fold').length }));
  check(list.page === 'decks' && /Choose a deck/.test(list.title) && list.cards.length === 8 && /capitals: The capital of every country/.test(list.cards[0]) && /states: The capitals of states/.test(list.cards[3]) && list.folds === 0,
    `Master the world, nothing played: "${list.title}", ${list.cards.length} decks, each saying what it asks ("${list.cards[0]}")`);
  // State capitals: the country first, then Play, then the progress; the settings folded.
  await page.tap('[data-master-deck="states"]');
  await wait(1500);
  const st = await F(() => ({ page: document.querySelector('.mw-panel')?.dataset.page, title: document.querySelector('[data-master="deck-title"]')?.textContent ?? '', secs: [...document.querySelectorAll('.mw-panel .sec-title')].map((x) => x.textContent),
    settings: document.querySelector('[data-fold="master:settings"]')?.open, order: !!document.querySelector('[data-fold="master:settings"] [data-master="order"]') }));
  const stOrder = [await before('[data-master="all-decks"]', '[data-master="deck-title"]'), await before('[data-master="deck-title"]', '[data-master="sscope"]'), await before('[data-master="sscope"]', '[data-master="mode-learn"]'),
    await before('[data-master="mode-marathon"]', '[data-master="progress"]'), await before('[data-master="progress"]', '[data-fold="master:settings"]')];
  check(st.page === 'deck' && /State capitals/.test(st.title) && st.secs.join('|') === 'What to practise|Play|Your progress' && stOrder.every(Boolean) && st.settings === false && st.order,
    `State capitals' page: ${st.secs.join(' → ')}; the country before Learn (${stOrder.join(',')}); the settings folded`);
  // Back to the decks, then Capitals: the regions and territories before Play.
  await page.tap('[data-master="all-decks"]');
  await wait(400);
  const back = await F(() => ({ page: document.querySelector('.mw-panel')?.dataset.page, top: document.querySelector('.mw-panel').closest('.sheet-body')?.scrollTop ?? -1 }));
  await page.tap('[data-master-deck="capitals"]');
  await wait(1200);
  const capOrder = [await before('[data-master="scope"]', '[data-master="mode-learn"]'), await before('[data-master="territories"]', '[data-master="mode-learn"]'), await before('[data-master="progress"]', '[data-master="your-world"]')];
  check(back.page === 'decks' && back.top === 0 && capOrder.every(Boolean), `"All decks" goes back to the top of the list; Capitals: regions and territories before Play, Your world with the progress (${capOrder.join(',')})`);
  // The settings, opened: remembered.
  await page.tap('[data-fold="master:settings"] > summary');
  await wait(300);
  await F(() => window.atlas.shell.sheet.close());
  await wait(300);
  await F(() => window.atlas.master.openPanel());
  await wait(1200);
  const kept = await F(() => ({ page: document.querySelector('.mw-panel')?.dataset.page, open: document.querySelector('[data-fold="master:settings"]')?.open, saved: JSON.parse(localStorage.getItem('atlas-globe:folds') || '{}')['master:settings'] }));
  check(kept.page === 'deck' && kept.open === true && kept.saved === true, `the settings opened stay open (${JSON.stringify(kept)})`);
  await F(() => window.atlas.shell.sheet.close());
  // Two packs.
  for (const p of [mk('pack-a', 'Composers A', '🎻', 10), mk('pack-b', 'Composers B', '🎺', 2)]) {
    await F(async (p) => { const a = window.atlas.addons; const pv = await a.read(new Blob([JSON.stringify(p)], { type: 'application/json' }), `${p.id}.json`); if (!pv.pack) throw new Error(JSON.stringify(pv.checked?.errors)); await a.install(pv); }, p).catch((e) => console.log(`note: install ${p.id}: ${e.message}`));
  }
  await F(() => window.atlas.master.openPanel());
  await wait(1200);
  // (The panel opens where it was left: Capitals' page, scrolled down to the settings; "All decks" is above.)
  await F(() => window.__decks());
  await wait(500);
  const mf = await folds();
  const mHead = await F(() => ({ tag: !!document.querySelector('[data-fold="master:pack:pack-a"] .fold-head .custom-tag'), name: document.querySelector('[data-fold="master:pack:pack-a"] .fold-title')?.textContent ?? '', sub: document.querySelector('[data-fold="master:pack:pack-a"] .fold-sub')?.textContent ?? '', mundora: document.querySelector('[data-fold="master:mundora"] [data-master-deck="capitals"]') !== null }));
  await page.tap('[data-fold="master:pack:pack-b"] > summary');
  await wait(300);
  const mOpen = await F(() => { const r = document.querySelector('[data-fold="master:pack:pack-b"] [data-master-pack]')?.getBoundingClientRect(); return !!r && r.height > 0; });
  await F(() => window.atlas.shell.sheet.close());
  await wait(300);
  await F(() => window.atlas.master.openPanel());
  await wait(1200);
  // (The panel opens where it was left: the list of decks.)
  await F(() => window.__decks());
  await wait(500);
  const mf2 = await folds();
  check(mf['master:mundora'] === true && mf['master:pack:pack-a'] === false && mf['master:pack:pack-b'] === false && mHead.tag && /Composers A/.test(mHead.name) && /1 deck/.test(mHead.sub) && mHead.mundora && mOpen && mf2['master:pack:pack-b'] === true && mf2['master:pack:pack-a'] === false,
    `Master with two packs: Mundora's decks open, each pack folded under its name (“${mHead.name}”, ${mHead.sub}); Composers B opened and remembered (${JSON.stringify(mf2)})`);
  await F(() => window.atlas.shell.sheet.close());
  // Fill the map, Quiz, Guided tours.
  await F(() => window.atlas.fill.openPanel());
  await wait(1500);
  const ff = await folds();
  const fIn = await F(() => !!document.querySelector('[data-fold="fill:pack:pack-a"] [data-fill="packs"]') && !!document.querySelector('[data-fold="fill:mundora"] [data-fill="mode"]'));
  await F(() => window.atlas.shell.sheet.close());
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(800);
  const qf = await folds();
  const qIn = await F(() => !!document.querySelector('[data-fold="quiz:pack:pack-a"] [data-addon-quiz="pack-a:long"]') && !!document.querySelector('[data-fold="quiz:pack:pack-a"] .fold-head .custom-tag'));
  await F(() => window.atlas.shell.sheet.close());
  await F(() => window.atlas.learn.openTours());
  await wait(800);
  const tf = await folds();
  await F(() => window.atlas.shell.sheet.close());
  check(ff['fill:mundora'] && ff['fill:pack:pack-a'] === false && ff['fill:pack:pack-b'] === false && fIn && qf['quiz:mundora'] && qf['quiz:pack:pack-a'] === false && qIn && tf['tours:mundora'] && tf['tours:pack:pack-b'] === false,
    `Fill the map, Quiz and Guided tours: Mundora's part open, each pack folded (${Object.keys(ff).length}, ${Object.keys(qf).length} and ${Object.keys(tf).length} groups)`);
  // A pack quiz of ten long questions.
  await F(() => window.atlas.learn.openQuizMenu());
  await wait(800);
  await page.tap('[data-fold="quiz:pack:pack-a"] > summary');
  await wait(300);
  await page.tap('[data-addon-quiz="pack-a:long"]');
  await page.waitForSelector('[data-addon-player]:not([hidden]) [data-addon-opt]', { timeout: 15000 });
  const card = () => F(() => { const c = document.querySelector('[data-addon-player]'); return { sh: c.scrollHeight, ch: c.clientHeight, top: c.scrollTop }; });
  let first = null, reset = null;
  for (let i = 0; i < 10; i++) {
    await F(() => document.querySelector('[data-addon-player] [data-addon-opt]')?.click());
    await wait(250);
    if (i === 0) { first = await card(); await F(() => { const c = document.querySelector('[data-addon-player]'); c.scrollTop = c.scrollHeight; }); await wait(150); first.down = (await card()).top; }
    await F(() => [...document.querySelectorAll('[data-addon-player] .tool-actions button')].find((b) => /Next|See result/.test(b.textContent))?.click());
    await wait(350);
    if (i === 0) reset = (await card()).top;
  }
  await wait(500);
  const res = await F(() => { const c = document.querySelector('[data-addon-player]'); return { head: c.querySelector('.tool-head')?.textContent ?? '', rows: c.querySelectorAll('.result-row').length, sh: c.scrollHeight, ch: c.clientHeight, oy: getComputedStyle(c).overflowY, bottom: Math.round(c.getBoundingClientRect().bottom) }; });
  await F(() => { const c = document.querySelector('[data-addon-player]'); c.scrollTop = c.scrollHeight; });
  await wait(300);
  const done = await F(() => { const c = document.querySelector('[data-addon-player]'), d = c.querySelector('[data-addon-done]')?.getBoundingClientRect(), r = c.getBoundingClientRect(); return { top: c.scrollTop, in: !!d && d.top >= r.top && d.bottom <= r.bottom + 1 && d.bottom <= innerHeight }; });
  check(first.sh > first.ch && first.down > 0 && reset === 0 && /Result \d+\/10/.test(res.head) && res.rows === 10 && res.oy === 'auto' && res.sh > res.ch && res.bottom <= (await F(() => innerHeight)) && done.top > 0 && done.in,
    `a pack quiz of ten long questions: the answered card scrolls (${first.ch} of ${first.sh}px), the next starts at its top (${reset}); "${res.head}": ${res.rows} rows in ${res.ch} of ${res.sh}px, scrolled ${done.top}px to Done`);
  await F(() => document.querySelector('[data-addon-done]')?.click());
  await wait(800);
  check(!errors.length, `no page errors in the menus${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
  // In Spanish.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es');
  await es.page.evaluate(() => window.atlas.master.openPanel());
  await es.page.waitForTimeout(1200);
  const esl = await es.page.evaluate(() => ({ title: [...document.querySelectorAll('.mw-panel .sec-title')].map((x) => x.textContent).join(), first: document.querySelector('[data-master-deck] .mode-desc')?.textContent ?? '' }));
  await es.page.tap('[data-master-deck="states"]');
  await es.page.waitForTimeout(1500);
  const esd = await es.page.evaluate(() => ({ back: document.querySelector('[data-master="all-decks"]')?.textContent ?? '', secs: [...document.querySelectorAll('.mw-panel .sec-title')].map((x) => x.textContent).join(' · '), set: document.querySelector('[data-fold="master:settings"] .fold-title')?.textContent ?? '' }));
  check(/Elige un mazo/.test(esl.title) && esl.first === 'La capital de cada país' && /Todos los mazos/.test(esd.back) && esd.secs === 'Qué practicar · Jugar · Tu progreso' && /Ajustes|Configuración/.test(esd.set),
    `en español: "${esl.title}" ("${esl.first}"); "${esd.back.trim()}", ${esd.secs}, ${esd.set}`);
  check(!es.errors.length, `menus in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 75. Companies of the world (v0.64.0), on a phone. The filter's legend counts the companies by sector (more than
// 10,000 once the second file has joined), by who owns them, how far they reach and when they were founded; only the
// state-owned ones when asked. A tap on a town in Japan with several companies lists them, and a tap on one opens its
// card. The search finds Toyota (Japanese, 1937, worldwide) and SEAT, whose card says it belongs to the Volkswagen
// Group; a tap there opens the group's card, which lists the companies it owns, SEAT among them. The three quizzes
// ask four options each. In Spanish, the legend and a card.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=137,36,3.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  const legend = () => F(() => { const l = window.atlas.app.instance('companies'); const g = l.def.legend(l); return { title: g.title, items: g.items.map((i) => i.label) }; });
  await F(() => window.atlas.app.activate('companies'));
  // The second file joins in the background: more than 10,000 companies then.
  await page.waitForFunction(() => { const l = window.atlas.app.instance('companies'); return !!l && /^1\d([.,]\d)?\s?K/.test(l.def.legend(l).title); }, null, { timeout: 45000 }).catch(() => {});
  const bySector = await legend();
  const opt = async (k, v) => { await F(([k, v]) => window.atlas.app.setOption('companies', k, v), [k, v]); await wait(250); return legend(); };
  const byOwn = await opt('color', 'own'), byReach = await opt('color', 'reach'), byYear = await opt('color', 'founded');
  await opt('color', 'sector');
  const state = await opt('own', 'state');
  await opt('own', 'all');
  const n = (t) => { const m = /([\d.,]+)\s?(K?)/.exec(t); return m ? parseFloat(m[1].replace(',', '.')) * (m[2] ? 1000 : 1) : 0; };
  check(n(bySector.title) >= 10000 && bySector.items.length >= 11 && bySector.items.some((x) => /Banks and finance/.test(x)) && bySector.items.some((x) => /Vehicles/.test(x)),
    `the legend: "${bySector.title}" in ${bySector.items.length} sectors (${bySector.items.slice(0, 3).join(', ')}…)`);
  check(['Listed', 'Privately held', 'State-owned', 'Co-operative', 'Part of a group'].every((w) => byOwn.items.some((x) => x.includes(w))) && byReach.items.length === 5 && byReach.items.some((x) => /Worldwide/.test(x)) && byYear.items.length >= 5,
    `colour by owner (${byOwn.items.join(', ')}), reach (${byReach.items.length}) and founding (${byYear.items.length})`);
  check(n(state.title) > 300 && n(state.title) < n(bySector.title) / 3, `only the state-owned: "${state.title}"`);

  // A town in Japan with several companies: its list, and one company's card.
  await F(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: 139.75, lat: 35.68, zoom: 5.2 }, 0); r.requestRender(); });
  await wait(1500);
  const spot = await F(() => {
    const v = window.atlas.app.renderer.view, rect = window.atlas.app.renderer.canvasRect();
    const p = (window.atlas.app.instance('companies').state.crowd?.placed ?? []).filter((x) => x.x > 40 && x.x < v.w - 40 && x.y > 120 && x.y < v.h - 260 && x.it[0].country === 'JPN' && x.it[1].length >= 3).sort((a, b) => b.it[1].length - a.it[1].length)[0];
    return p && { x: rect.left + p.x, y: rect.top + p.y, place: p.it[0].name[0], n: p.it[1].length };
  });
  if (spot) await page.touchscreen.tap(spot.x, spot.y);
  await page.waitForSelector('.co-panel [data-co]', { timeout: 8000 }).catch(() => {});
  await wait(400);
  const town = await F(() => ({ open: window.atlas.shell.sheet.isOpen('companies'), place: document.querySelector('.co-panel')?.dataset.place, rows: [...document.querySelectorAll('.co-panel [data-co] .guide-item-title')].map((x) => x.textContent), where: document.querySelector('.co-panel .born-where')?.textContent ?? '' }));
  await page.tap('.co-panel [data-co]');
  await page.waitForSelector('.country-card:not([hidden]) .co-group', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const first = await cardText();
  check(!!spot && town.open && town.place === spot.place && town.rows.length >= 3 && /Japan/.test(town.where) && first.includes(town.rows[0]) && /Based in/.test(first) && /Sector/.test(first) && /Ownership/.test(first) && /Reach \(estimated\)/.test(first),
    `a tap on ${spot?.place} (${spot?.n} companies): ${town.rows.slice(0, 3).join(', ')}…; ${town.rows[0]}'s card`);

  // The search box: Toyota, then SEAT and its group.
  const find = async (q, re, label) => {
    await F(() => { window.atlas.shell.card.hide(); window.atlas.shell.sheet.close(); window.atlas.shell.search.open(); });
    await wait(400);
    await page.keyboard.type(q);
    await wait(1200);
    const hits = await F(() => [...document.querySelectorAll('.search-results [role="option"]')].map((e) => e.textContent));
    await F(([re, label]) => [...document.querySelectorAll('.search-results [role="option"]')].find((e) => (label ? e.querySelector('.si-label')?.textContent === label : true) && new RegExp(re).test(e.textContent))?.click(), [re, label]);
    await page.waitForSelector('.country-card:not([hidden]) .co-group', { timeout: 8000 }).catch(() => {});
    await wait(800);
    return { hits, card: await cardText() };
  };
  const toyota = await find('Toyota', 'Toyota(?! Industries| Tsusho| Boshoku).*1937');
  check(/Founded\s+1937/.test(toyota.card) && /Based in\s+Toyota, Japan/.test(toyota.card) && /Vehicles and aerospace/.test(toyota.card) && /Worldwide/.test(toyota.card),
    `the search finds Toyota (${toyota.hits.slice(0, 2).join(' | ').slice(0, 120)}): ${toyota.card.replace(/\s+/g, ' ').slice(0, 160)}`);
  const seat = await find('SEAT', 'Spanish', 'SEAT');
  const grp = await F(() => ({ up: [...document.querySelectorAll('.country-card:not([hidden]) .co-group [data-co]')].map((b) => b.dataset.co), secs: [...document.querySelectorAll('.country-card:not([hidden]) .co-sec')].map((x) => x.textContent) }));
  check(/Belongs to/.test(grp.secs.join()) && grp.up.includes('Q156578') && /Spain/.test(seat.card) && /Part of Volkswagen Group|part of Volkswagen Group/i.test(seat.card),
    `SEAT's card: ${grp.secs.join(' / ')} (${grp.up.join(', ')})`);
  await F(() => document.querySelector('.country-card:not([hidden]) .co-group [data-co="Q156578"]')?.click());
  await page.waitForFunction(() => /Volkswagen Group/.test(document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
  await wait(800);
  const vw = await F(() => ({ title: document.querySelector('.country-card:not([hidden]) .card-title')?.textContent ?? '', text: document.querySelector('.country-card:not([hidden])')?.innerText ?? '', kids: [...document.querySelectorAll('.country-card:not([hidden]) .co-group [data-co]')].map((b) => b.dataset.co) }));
  check(vw.title === 'Volkswagen Group' && /Owns \d+ compan/.test(vw.text) && vw.kids.includes('Q188217') && vw.kids.length >= 5 && /Germany/.test(vw.text),
    `the Volkswagen Group's card lists ${vw.kids.length} companies it owns, SEAT among them`);
  await F(() => window.atlas.shell.card.hide());

  // The quizzes: four options each, and an answer.
  const quiz = async (k) => {
    await F((k) => window.atlas.learn['startQuiz'](k, 'world'), k);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(500);
    q.fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    await F(() => window.atlas.learn['stopQuiz']());
    await wait(300);
    return q;
  };
  const qf = await quiz('cofrom'), qo = await quiz('coold'), qw = await quiz('coowner');
  const four = (q) => q.opts.length === 4 && new Set(q.opts).size === 4 && /1\/10/.test(q.head) && q.fb.length > 10;
  check(four(qf) && /Where is this company from/.test(qf.q) && !!qf.item, `quiz "cofrom": ${qf.item} (${qf.opts.join(' / ')}) → ${qf.fb.slice(0, 80)}`);
  check(four(qo) && /oldest/.test(qo.q), `quiz "coold": ${qo.opts.join(' / ')} → ${qo.fb.slice(0, 80)}`);
  check(four(qw) && /Who owns it/.test(qw.q) && !!qw.item, `quiz "coowner": ${qw.item} (${qw.opts.join(' / ')}) → ${qw.fb.slice(0, 80)}`);
  check(!errors.length, `companies: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();

  // In Spanish.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&lang=es');
  await es.page.evaluate(() => window.atlas.app.activate('companies'));
  await es.page.waitForFunction(() => { const l = window.atlas.app.instance('companies'); return !!l && l.def.legend(l).items.length >= 8; }, null, { timeout: 30000 }).catch(() => {});
  const esl = await es.page.evaluate(() => { const l = window.atlas.app.instance('companies'); const g = l.def.legend(l); return { title: g.title, items: g.items.map((i) => i.label) }; });
  await es.page.evaluate(() => window.atlas.shell.search.open());
  await es.page.waitForTimeout(400);
  await es.page.keyboard.type('Bimbo');
  await es.page.waitForTimeout(1200);
  await es.page.evaluate(() => [...document.querySelectorAll('.search-results [role="option"]')].find((e) => /Bimbo/.test(e.textContent))?.click());
  await es.page.waitForSelector('.country-card:not([hidden]) .co-group', { timeout: 8000 }).catch(() => {});
  await es.page.waitForTimeout(800);
  const bimbo = await es.page.evaluate(() => document.querySelector('.country-card:not([hidden])')?.innerText ?? '');
  check(/empresas/.test(esl.title) && esl.items.some((x) => /Bancos y finanzas/.test(x)) && /Con sede en\s+.*México/.test(bimbo) && /Fundada\s+19\d\d/.test(bimbo) && /Propiedad/.test(bimbo) && /Alcance \(estimado\)/.test(bimbo) && /Alimentos y bebidas/.test(bimbo),
    `en español: "${esl.title}"; ${bimbo.replace(/\s+/g, ' ').slice(0, 160)}`);
  check(!es.errors.length, `companies in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 76. The whole Earth at a date (v0.65.0), on a phone. A link to 1492 opens the time bar there; the political map is
// the border map of 1492 (Castile in Spain) and its legend says so. The bar steps to the stop before. Population follows
// the date (Spain in 1492 a few million, a tag-free chip) and Companies says "not yet" in 500 BC. 21,000 years ago:
// ice sheets in the legend, the sea 100 m lower in The world then. Life then at 66 million years ago draws its fossil
// dots, and a tap opens one's card; the deep past's legend offers "What lived then". Volcanoes in 1815 are those
// erupting then, Tambora among them; World Heritage in 1990 counts that year's list. ✕ comes back to today. In Spanish.
// v0.66.0: Population's numbers of the date (the world's in the legend, Spain's in a tap, the countries' on the map) and
// the Filters panel's marks (🕰️ for the filters with data for the date, "Only these").
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&when=1492&c=-4,40,2.2&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const leg = (id) => F((id) => { const l = window.atlas.app.instance(id); const g = l && l.def.legend(l); return g ? { title: g.title ?? '', note: g.note ?? '', items: (g.items ?? []).map((i) => i.label), actions: (g.actions ?? []).map((a) => a.label) } : null; }, id);
  const chips = () => F(() => [...document.querySelectorAll('.fchip')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
  const setWhen = async (y) => { await F((y) => window.atlas.app.setWhen(y), y); await wait(1500); };
  // A time ago as a historical year (no year 0), as the app counts it from this year.
  const ago = (a) => { const x = new Date().getFullYear() - a; return x > 0 ? x : x - 1; };
  await page.waitForFunction(() => window.atlas.then.info?.loaded, null, { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ open: !!document.querySelector('[data-then=bar]'), date: document.querySelector('[data-then=date]')?.textContent, sub: document.querySelector('[data-then=sub]')?.textContent }));
  const pol = await leg('political');
  check(bar.open && bar.date === '1492' && /Columbus/.test(bar.sub ?? '') && /Borders as of 1492/.test(pol.title) && pol.items.some((x) => /state or people of the time/.test(x)),
    `a link to 1492: the bar (${bar.date}, "${bar.sub}"), the legend "${pol.title}"`);
  const sp = await F(() => { const r = window.atlas.app.renderer, p = r.view.project(-4, 40), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; });
  if (sp) await page.touchscreen.tap(sp.x, sp.y);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const castile = await F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/Castil/.test(castile) && /Spain/.test(castile), `a tap in Spain in 1492: ${castile.slice(0, 120)}`);
  await F(() => window.atlas.shell.card.hide());
  await page.tap('.tm-prev');
  await wait(800);
  const prev = await F(() => window.atlas.app.when);
  check(prev === 1400, `one stop back: ${prev}`);

  // Population and Companies at a date.
  await setWhen(1492);
  await F(() => window.atlas.app.activate('fact-population'));
  await page.waitForFunction(() => { const l = window.atlas.app.instance('fact-population'); return !!l && /1492/.test(l.def.legend(l)?.title ?? ''); }, null, { timeout: 20000 }).catch(() => {});
  await wait(800);
  const pop = await leg('fact-population');
  const esp = await F(() => window.atlas.app.instance('fact-population').state.cache?.vals?.ESP ?? 0);
  const popChip = (await chips()).find((c) => /Population/.test(c)) ?? '';
  check(/Population · 1492/.test(pop.title) && /HYDE/.test(pop.note) && esp > 4e6 && esp < 12e6 && !/today|not yet/i.test(popChip), `Population in 1492: "${pop.title}", Spain ${Math.round(esp / 1e5) / 10} million; chip "${popChip}"`);
  // In Castile, where no city's mark is under the finger (Toledo's is at -4, 40 since v0.68.0).
  const sp2 = await F(() => {
    const r = window.atlas.app.renderer, rect = r.canvasRect();
    for (const [lon, lat] of [[-4, 40], [-6, 41], [-7, 42], [-6.5, 42.5], [-5.5, 42.5], [-3, 42.5], [-6, 39], [-3, 39]]) {
      const p = r.view.project(lon, lat);
      if (p && r.countryAt(lon, lat) === 'ESP' && !window.atlas.then.hasCityAt(p[0], p[1])) return { x: rect.left + p[0], y: rect.top + p[1], at: [lon, lat] };
    }
    return null;
  });
  if (sp2) await page.touchscreen.tap(sp2.x, sp2.y);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const popCard = await F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  await F(() => window.atlas.shell.card.hide());
  await wait(800);
  const popTotal = await F(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click(); return document.querySelector('.legend .lg-total')?.textContent ?? ''; });
  const nums = await F(() => window.atlas.app.renderer.labels.drawn.filter((d) => /^\d[\d.,]*\s?[KMk]?$/.test(d.text)).map((d) => d.text));
  check(/World: about \d+ million/.test(popTotal) && /Castil/.test(popCard) && /People then, within today’s borders about [\d.]+ million/.test(popCard) && nums.length >= 2 && /🕰️/.test(popChip),
    `Population's numbers in 1492: "${popTotal}"; a tap: ${popCard.slice(0, 140)}; on the map ${nums.slice(0, 6).join(', ')}`);
  await F(() => window.atlas.shell.openFilters());
  await wait(800);
  const fl = await F(() => ({ note: document.querySelector('.then-note')?.textContent ?? '', pop: document.querySelector('.fcard[data-id="fact-population"] .tmark')?.dataset.st, today: document.querySelectorAll('.fcard .tmark[data-st="today"]').length }));
  await F(() => document.querySelector('.then-note .chip')?.click());
  await wait(300);
  const only = await F(() => [...document.querySelectorAll('.fcard')].map((c) => c.querySelector('.tmark')?.dataset.st ?? '-'));
  await F(() => document.querySelector('.then-note .chip')?.click());
  await F(() => window.atlas.shell.sheet.close());
  check(/\d+ filters have data for 1492/.test(fl.note) && fl.pop === 'then' && fl.today > 50 && only.length > 5 && only.every((x) => x === 'then'),
    `the Filters panel in 1492: "${fl.note}"; Population ${fl.pop}, ${fl.today} marked today; Only these: ${only.length}${only.every((x) => x === 'then') ? '' : ` (${only.join(',')})`}`);
  await F(() => window.atlas.app.deactivate('fact-population'));
  await F(() => window.atlas.app.activate('companies'));
  await setWhen(-500);
  const coChip = (await chips()).find((c) => /Companies/.test(c)) ?? '';
  // Its legend: the shared "nothing this far back" note, no option pickers.
  const coLeg = await F(() => { if (document.querySelector('.legend-body')?.hidden) document.querySelector('.legend-toggle')?.click();
    const sec = [...document.querySelectorAll('.legend .lg')].find((x) => /Companies/.test(x.innerText) || x.querySelector('.lg-note')?.textContent.includes('Nothing this far back'));
    return { note: sec?.querySelector('.lg-note')?.textContent ?? '', opts: !!sec?.querySelector('.lg-opts') }; });
  check(/not yet/i.test(coChip) && /Nothing this far back/.test(coLeg.note) && !coLeg.opts, `Companies in 500 BC: "${coChip}"; legend "${coLeg.note.slice(0, 60)}"${coLeg.opts ? ' WITH option pickers' : ''}`);
  await F(() => window.atlas.app.deactivate('companies'));

  // 21,000 years ago: the ice, and The world then.
  await setWhen(ago(21000));
  const ice = await leg('political');
  await page.tap('[data-then=world]');
  await page.waitForSelector('[data-then=world-panel]', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const world = await F(() => document.querySelector('[data-then=world-panel]')?.innerText.replace(/\s+/g, ' ') ?? '');
  await F(() => window.atlas.shell.sheet.close());
  check(ice.items.some((x) => /Ice sheet/.test(x)) && ice.items.some((x) => /Today's coast/.test(x)) && /lower/.test(ice.note) && /Sea level\s*-1[0-3]\d m|−1[0-3]\d m/.test(world),
    `21,000 years ago: ${ice.items.join(', ')}; ${ice.note.slice(0, 60)}; ${world.slice(0, 160)}`);
  check(ice.actions.some((a) => /What lived then/.test(a)), `the ice age's legend offers ${ice.actions.join(', ')}`);

  // 66 million years ago: Life then.
  await setWhen(ago(66e6));
  await F(() => window.atlas.app.activate('life-then'));
  await page.waitForFunction(() => window.atlas.time.deep.hits.length > 3, null, { timeout: 20000 }).catch(() => {});
  await wait(800);
  const life = await leg('life-then');
  const dot = await F(() => { const r = window.atlas.app.renderer, rect = r.canvasRect(), v = r.view; const h = window.atlas.time.deep.hits.find((x) => x.x > 30 && x.x < v.w - 30 && x.y > 140 && x.y < v.h - 260); return h && { x: rect.left + h.x, y: rect.top + h.y, n: window.atlas.time.deep.hits.length }; });
  if (dot) await page.touchscreen.tap(dot.x, dot.y);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const fossil = await F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/Life then: 66 million years ago/.test(life.title) && /\d+ kinds of life/.test(life.note) && !!dot && /Lived|Fossils found|When/.test(fossil),
    `Life then at 66 million years ago: "${life.title}", ${life.note.slice(0, 50)}; ${dot?.n} dots; a tap: ${fossil.slice(0, 100)}`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('life-then'); });

  // Volcanoes in 1815, World Heritage in 1990.
  await F(() => window.atlas.app.activate('volcanoes'));
  await setWhen(1815);
  await page.waitForFunction(() => { const l = window.atlas.app.instance('volcanoes'); return !!l && /erupting/.test(l.def.legend(l)?.title ?? ''); }, null, { timeout: 20000 }).catch(() => {});
  const vol = await leg('volcanoes');
  // Its own picker; the political map's "At a past date" stays.
  const tambora = await F(() => [...document.querySelectorAll('.legend select')].filter((s) => s.getAttribute('aria-label') !== 'At a past date').length);
  check(/^\d+ volcanoes erupting around 1815/.test(vol.title) && tambora === 0, `Volcanoes in 1815: "${vol.title}" (no "Show" picker at a date)`);
  await F(() => window.atlas.app.deactivate('volcanoes'));
  await F(() => window.atlas.app.activate('heritage'));
  await setWhen(1990);
  await page.waitForFunction(() => { const l = window.atlas.app.instance('heritage'); return !!l && /1990/.test(l.def.legend(l)?.title ?? ''); }, null, { timeout: 20000 }).catch(() => {});
  const whs = await leg('heritage');
  const n = Number((/^([\d,]+)/.exec(whs.title)?.[1] ?? '0').replace(/,/g, ''));
  check(/World Heritage sites in 1990/.test(whs.title) && n > 250 && n < 400, `World Heritage in 1990: "${whs.title}"`);
  await F(() => window.atlas.app.deactivate('heritage'));

  // Back to today.
  await page.tap('[data-then=today]');
  await wait(800);
  const back = await F(() => ({ when: window.atlas.app.when, bar: !!document.querySelector('[data-then=bar]'), title: (() => { const l = window.atlas.app.instance('political'); return l.def.legend(l)?.title ?? ''; })() }));
  check(back.when === null && !back.bar && !/Borders as of/.test(back.title), `✕: today again (legend "${back.title}")`);
  check(!errors.length, `time machine: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();

  // In Spanish.
  const es = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&when=1492&lang=es');
  await es.page.waitForFunction(() => window.atlas.then.info?.loaded, null, { timeout: 20000 }).catch(() => {});
  await es.page.waitForTimeout(1500);
  const esl = await es.page.evaluate(() => { const l = window.atlas.app.instance('political'); return l.def.legend(l)?.title ?? ''; });
  await es.page.evaluate(() => window.atlas.app.setWhen(-500));
  await es.page.waitForTimeout(1200);
  const esd = await es.page.evaluate(() => document.querySelector('[data-then=date]')?.textContent);
  check(/Fronteras de 1492/.test(esl) && esd === '500 a. C.', `en español: "${esl}", "${esd}"`);
  check(!es.errors.length, `time machine in Spanish: no page errors${es.errors.length ? ': ' + es.errors.join(' | ') : ''}`);
  await es.ctx.close();
}

// 77. Masterpieces' journeys and playing with time (v0.67.0), on a phone. In the year 1000 the Rosetta Stone lies
// forgotten in the Nile Delta: a tap near Sais lists it as not yet found, and its card says so ("Then"), shows where it
// was found and when, and its journey (found 1799, in the British Museum from 1802), drawn on the map; the card sits
// above the time bar. Today, "Where they were made or found" puts it back at Rashid, with lines to the museum. The world
// then in 1492: the pole star of the time and the sky that night; the year you were born (1985: then and now, share,
// forget); Then and now (⇄) goes to today and back; the sky of 2800 BC has its date in BC. Guess the date, the daily:
// the names and the time bar hidden, five rounds, the date put back after. The Through time playlist dates the globe.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political,masterpieces&when=1000&c=30,31,3&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  await page.waitForFunction(() => window.atlas.then.info?.loaded && window.atlas.art, null, { timeout: 20000 }).catch(() => {});
  await wait(3500);
  await tapAt(30.77, 30.96);
  await page.waitForSelector('.country-card:not([hidden]) .art-works-item', { timeout: 8000 }).catch(() => {});
  const spot = await cardText();
  await F(() => document.querySelector('.country-card:not([hidden]) .art-works-item')?.click());
  await page.waitForFunction(() => window.atlas.art.info.focus?.kind === 'work', null, { timeout: 8000 }).catch(() => {});
  await wait(800);
  const work = await cardText();
  const steps = await F(() => [...document.querySelectorAll('.country-card:not([hidden]) [data-journey] li')].map((x) => x.innerText.replace(/\s+/g, ' ')));
  const focus = await F(() => window.atlas.art.info.focus);
  const fit = await F(() => { const c = document.querySelector('.country-card:not([hidden])')?.getBoundingClientRect(), b = document.querySelector('[data-then=bar]')?.getBoundingClientRect(); return c && b ? Math.round(b.top - c.bottom) : null; });
  check(/not yet found/i.test(spot) && /Rosetta Stone/.test(work) && /Found at Fort Julien, Rashid \(Rosetta\) · 1799/.test(work) && /In 1000: not yet found/.test(work)
    && steps.some((s) => /1799 · Found/.test(s)) && steps.some((s) => /1802 · In the museum: British Museum/.test(s)) && focus?.id === 'Q48584' && focus.n >= 5 && fit != null && fit >= 0,
    `the Rosetta Stone in 1000: "${spot.slice(0, 80)}"; its card ${work.slice(0, 150)}; journey ${steps.length} steps (${steps.map((s) => s.slice(0, 30)).join(' | ')}); drawn ${JSON.stringify(focus)}; ${fit}px above the time bar`);
  await F(() => window.atlas.shell.card.hide());
  await page.tap('[data-then=today]');
  await wait(800);
  await F(() => window.atlas.app.setOption('masterpieces', 'show', 'origin'));
  await wait(1500);
  await tapAt(30.39, 31.44);
  await page.waitForSelector('.country-card:not([hidden]) .art-works-item', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const origin = await cardText();
  const ofocus = await F(() => window.atlas.art.info.focus);
  check(/Made or found here/.test(origin) && /Rosetta Stone/.test(origin) && ofocus?.kind === 'origin' && ofocus.n >= 1, `today, where they were made or found: ${origin.slice(0, 120)}; lines ${JSON.stringify(ofocus)}`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('masterpieces'); });

  // The world then in 1492: the pole star, the sky that night, the year you were born.
  await F(() => window.atlas.then.set(1492));
  await wait(1200);
  await F(() => window.atlas.then.openWorld());
  await page.waitForSelector('[data-then=world-panel]', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const w1 = await F(() => ({ rows: [...document.querySelectorAll('.tm-rows .result-row')].map((r) => r.innerText.replace(/\s+/g, ' ')), sky: !!document.querySelector('[data-then=sky]'), born: !!document.querySelector('.tm-born-input') }));
  const poleRow = w1.rows.find((r) => /Pole star/.test(r)) ?? '';
  check(/Polaris, 3° from the pole/.test(poleRow) && w1.sky && w1.born, `The world then in 1492: "${poleRow}", the sky ${w1.sky}, the year you were born ${w1.born}`);
  await page.fill('.tm-born-input', '1985');
  await page.tap('[data-then=born-go]');
  await page.waitForSelector('.tm-born-card', { timeout: 8000 }).catch(() => {});
  await wait(800);
  const born = await F(() => ({ when: window.atlas.app.when, title: document.querySelector('.sheet:not([hidden]) .sheet-title, .sheet:not([hidden]) h2')?.textContent ?? '', card: document.querySelector('.tm-born-card')?.innerText.replace(/\s+/g, ' ') ?? '', share: !!document.querySelector('[data-then=born-share]'), kept: localStorage.getItem('atlas-born') }));
  check(born.when === 1985 && /the year you were born/.test(born.title) && /People: .*billion → .*billion/.test(born.card) && /CO₂/.test(born.card) && born.share && born.kept === '1985',
    `born in 1985: "${born.title}"; ${born.card.slice(0, 140)}`);
  await page.tap('[data-then=born-forget]');
  await wait(400);
  const forgot = await F(() => localStorage.getItem('atlas-born'));
  check(forgot == null, `"Forget my year" forgets it (${forgot})`);
  await F(() => window.atlas.shell.sheet.close());
  await wait(500);

  // Then and now.
  await page.tap('[data-then=flip]');
  await wait(800);
  const f1 = await F(() => ({ when: window.atlas.app.when, flipped: window.atlas.then.info.flipped, sub: document.querySelector('[data-then=sub]')?.textContent ?? '' }));
  await page.tap('[data-then=flip]');
  await wait(800);
  const f2 = await F(() => ({ when: window.atlas.app.when, flipped: window.atlas.then.info.flipped }));
  check(f1.when == null && f1.flipped === 1985 && /goes back to 1985/.test(f1.sub) && f2.when === 1985 && f2.flipped == null, `Then and now: ${JSON.stringify(f1)}, back ${JSON.stringify(f2)}`);

  // The sky of 2800 BC, from Egypt.
  await F(() => { window.atlas.then.set(-2800); window.atlas.app.renderer.view.flyTo({ lon: 31, lat: 30, zoom: 2 }, 10); });
  await wait(1000);
  await F(() => window.atlas.then.skyThen(-2800));
  await page.waitForFunction(() => window.atlas.sky.info.open, null, { timeout: 15000 }).catch(() => {});
  await wait(1500);
  const sky = await F(() => ({ open: window.atlas.sky.info.open, time: document.querySelector('.sky-time')?.textContent ?? '' }));
  check(sky.open && /2800 BC/.test(sky.time), `the sky that night in 2800 BC: "${sky.time}"`);
  await F(() => window.atlas.sky.close());
  await wait(800);

  // Guess the date, today's.
  await F(() => window.atlas.then.set(1700));
  await wait(800);
  await F(() => window.atlas.play.when.start({ day: '2026-12-04' }));
  await page.waitForFunction(() => window.atlas.play.when.info?.round, null, { timeout: 15000 }).catch(() => {});
  await wait(1500);
  const g1 = await F(() => ({ secret: window.atlas.then.info.secret, bar: !!document.querySelector('[data-then=bar]'), chip: !!document.querySelector('.tm-chip'), title: document.querySelector('.play-card')?.innerText.split('\n')[0] ?? '', hash: location.hash.includes('when=1700') }));
  const picks = [];
  for (let k = 0; k < 5; k++) {
    const r = await F(() => window.atlas.play.when.info.round);
    if (!r) break;
    if (k === 1) { await F(() => document.querySelector('.play-card [data-game="names"]')?.click()); await wait(300); }
    const right = r.choices.indexOf(r.y);
    await F((y) => document.querySelector(`.play-card [data-when="${y}"]`)?.click(), r.choices[k === 2 ? (right + 1) % 4 : right]);
    await wait(400);
    picks.push(`${r.deep ? 'deep ' : ''}${r.y}`);
    await F(() => document.querySelector('.play-card [data-game="next"]')?.click());
    await wait(1200);
  }
  const g2 = await F(() => window.atlas.play.when.info);
  check(g1.secret && !g1.bar && !g1.chip && /Daily Guess the date · 1\/5/.test(g1.title) && g1.hash && picks.length === 5 && /^deep/.test(picks[4]) && [3600, 3850].includes(g2?.done?.score) && g2.done.stars >= 2,
    `Guess the date (daily): "${g1.title}", names and bar hidden ${g1.secret && !g1.bar && !g1.chip}; rounds ${picks.join(', ')}; ${g2?.done?.score} points, ${g2?.done?.stars}★`);
  await F(() => window.atlas.play.when.stop());
  await wait(1500);
  const g3 = await F(() => ({ when: window.atlas.app.when, secret: window.atlas.then.info.secret, bar: !!document.querySelector('[data-then=bar]') }));
  check(g3.when === 1700 && !g3.secret && g3.bar, `after the game: the date back at ${g3.when}, the bar ${g3.bar}`);

  // Through time: the screensaver dates the globe, and gives the date back.
  await F(() => { window.atlas.app.ambient.secs = 15; window.atlas.app.ambient.narrate = false; window.atlas.shell.ambient.start('through-time'); });
  await wait(3000);
  const a1 = await F(() => ({ when: window.atlas.app.when, on: window.atlas.then.info.on, bar: !!document.querySelector('[data-then=bar]')?.checkVisibility({ opacityProperty: true }) }));
  await F(() => window.atlas.shell.ambient.stop());
  await wait(1500);
  const a2 = await F(() => window.atlas.app.when);
  check(a1.when === 1945 && a1.on && !a1.bar && a2 === 1700, `Through time: starts at ${a1.when} (drawn ${a1.on}, no bar ${!a1.bar}); after, ${a2}`);
  check(!errors.length, `journeys and playing with time: no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 78. Cities of the past and Drain the oceans at a date (v0.68.0), on a phone. In 1 BC the Time machine names the
// cities of the date by itself (Rome, Teotihuacan), with their names of the time; a tap on Teotihuacan opens its card:
// about 30,000 people then, the Pyramid of the Sun not built yet (about 200), its height and what it is today, with
// "See it at its height", which takes the date there and draws the card again at it. The Cities of the past filter at
// that date: the cities lived in, sized by people, and the ruins of those already left (Ur: "Ruins: left about 500
// BC"). Today it lists the cities of the past (Troy in ruins). The search finds Byzantium by its old name. Drain the
// oceans in 1 BC starts at the date's sea level (−1 m); picking −120 m drains further (Doggerland dry, the note gives
// the date's level), its button goes back to the date's level, and a new date starts again at its own.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&when=-1&c=-60,20,1.6&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const leg = (id) => F((id) => { const l = window.atlas.app.instance(id); const g = l && l.def.legend(l); return g ? { title: g.title ?? '', note: g.note ?? '', items: (g.items ?? []).map((i) => i.label), actions: (g.actions ?? []).map((a) => a.label) } : null; }, id);
  await page.waitForFunction(() => window.atlas.then.info?.loaded, null, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas.then.cityDots?.length > 5, null, { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const named = await F(() => window.atlas.then.cityDots.map((d) => d.c.id));
  check(named.includes('teotihuacan') && !named.includes('tenochtitlan'), `in 1 BC the Time machine names ${named.length} cities: ${named.slice(0, 8).join(', ')}…`);
  await F(() => window.atlas.app.renderer.view.flyTo({ lon: -98.84, lat: 19.69, zoom: 7 }, 10));
  await wait(1500);
  await tapAt(-98.8436, 19.6925);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const teo = await cardText();
  check(/Teotihuac/.test(teo) && /People then/.test(teo) && /About [\d,]+ \(an estimate\)/.test(teo) && /Not built yet.*Pyramid of the Sun/.test(teo) && /At its height/.test(teo) && /Ruins/.test(teo) && /See it at its height/.test(teo),
    `Teotihuacan in 1 BC: ${teo.slice(0, 260)}`);
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) a, .country-card:not([hidden]) button')].find((b) => /See it at its height/.test(b.textContent))?.click());
  await wait(1200);
  const height = await F(() => window.atlas.app.when);
  const teo2 = await cardText();
  // The card is drawn again at that date (v0.72.1): the pyramid stands, and the button is gone.
  check(height != null && height > 300 && height < 600 && /Standing then.*Pyramid of the Sun/.test(teo2) && !/Not built yet.*Pyramid of the Sun/.test(teo2) && !/See it at its height/.test(teo2),
    `"See it at its height" goes to ${height}, and the card follows: ${teo2.slice(0, 200)}`);
  await F(() => window.atlas.shell.card.hide());

  // The filter in 1 BC: the cities lived in and the ruins.
  await F(() => { window.atlas.then.set(-1); window.atlas.app.activate('ancient-cities'); });
  await page.waitForFunction(() => window.atlas.app.instance('ancient-cities')?.ready, null, { timeout: 15000 }).catch(() => {});
  await wait(1200);
  const l1 = await leg('ancient-cities');
  const n1 = Number(/Lived in \((\d+)\)/.exec(l1?.items.join(' ') ?? '')?.[1] ?? 0), r1 = Number(/Already ruins \((\d+)\)/.exec(l1?.items.join(' ') ?? '')?.[1] ?? 0);
  const dotsOff = await F(() => window.atlas.then.cityDots.length);
  check(/Cities in 1 BC/.test(l1?.title ?? '') && n1 > 80 && r1 > 10 && dotsOff === 0, `the filter in 1 BC: "${l1?.title}", ${l1?.items.join(', ')}; the Time machine's own names step aside (${dotsOff})`);
  await F(() => window.atlas.app.renderer.view.flyTo({ lon: 46.1, lat: 30.96, zoom: 7 }, 10));
  await wait(1500);
  await tapAt(46.103, 30.963);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(400);
  const ur = await cardText();
  check(/Ur\b/.test(ur) && /Ruins: left/.test(ur), `Ur in 1 BC: ${ur.slice(0, 160)}`);
  await F(() => window.atlas.shell.card.hide());

  // Today: the cities of the past; Troy in ruins.
  await page.tap('[data-then=today]');
  await wait(1000);
  const l2 = await leg('ancient-cities');
  check(/\d+ cities of the past/.test(l2?.title ?? '') && Number(/(\d+)/.exec(l2?.title ?? '')?.[1]) >= 200 && l2.items.some((i) => /Still lived in/.test(i)) && l2.items.some((i) => /^Ruins/.test(i)), `today: "${l2?.title}", ${l2?.items.join(', ')}`);
  const hits = await F(() => { const l = window.atlas.app.instance('ancient-cities'); const q = 'byzantium'; return l.def.search((s) => (s.toLowerCase().startsWith(q) ? 10 : 0)).map((h) => h.label); });
  check(hits.some((h) => /Byzantium/.test(h)), `the search finds Byzantium: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('ancient-cities'));

  // Drain the oceans in 1 BC: from the date's level, then further.
  await F(() => { window.atlas.then.set(-1); window.atlas.app.activate('sealevel'); window.atlas.app.renderer.view.flyTo({ lon: 3, lat: 54, zoom: 3 }, 10); });
  await page.waitForFunction(() => window.atlas.app.instance('sealevel')?.ready, null, { timeout: 15000 }).catch(() => {});
  await wait(1200);
  const s1 = await leg('sealevel');
  await F(() => window.atlas.app.setOption('sealevel', 'level', '-120'));
  await wait(1200);
  const s2 = await leg('sealevel');
  await F(() => { const l = window.atlas.app.instance('sealevel'); l.def.legend(l).actions.find((a) => /sea level of the date/.test(a.label))?.onClick(); });
  await wait(800);
  const s3 = await leg('sealevel');
  await F(() => window.atlas.app.setOption('sealevel', 'level', '-60'));
  await wait(500);
  await F(() => window.atlas.then.set(1492));
  await wait(1200);
  const s4 = await leg('sealevel');
  check(/Sea level −?\d+ m · 1 BC/.test(s1?.title ?? '') && /pick a level or press play/.test(s1?.note ?? '')
    && /In 1 BC the sea was at/.test(s2?.note ?? '') && s2.actions.some((a) => /sea level of the date/.test(a)) && !/· 1 BC/.test(s2.title)
    && /· 1 BC/.test(s3?.title ?? '') && /· 1492/.test(s4?.title ?? ''),
    `Drain the oceans in 1 BC: "${s1?.title}" → picked −120 m "${s2?.title}" (${s2?.note.slice(0, 80)}) → the date's level "${s3?.title}"; a new date "${s4?.title}"`);
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 79. The past, more of it (v0.69.0), on a phone. In 500 BC East Thrace and Cyprus are Persian land (the border map
// left them empty), and the political map draws today's borders faintly over the old map ("Today’s borders" in its
// legend; "Only the old map" takes them away). In 1815 the Time machine names today's cities that already existed
// (New York, Montreal, York for Toronto) in their own colour; a tap on New York gives its people then, from the
// censuses, who ruled it and its urban area today; the search finds it as New Amsterdam; the Cape is Cape Colony, not
// "Dutch East Indies". Life in the past in 1500:
// where you would want to live, with the best three places; a tap on a place says whether you would want to live
// there, out of 100, and compares it with home today; its life expectancy view; today, where life is best.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&when=-500&c=28,40,4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const leg = (id) => F((id) => { const l = window.atlas.app.instance(id); const g = l && l.def.legend(l); return g ? { title: g.title ?? '', note: g.note ?? '', items: (g.items ?? []).map((i) => i.label), actions: (g.actions ?? []).map((a) => a.label) } : null; }, id);
  await page.waitForFunction(() => window.atlas.then.info?.loaded, null, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => window.atlas.then.polityAt(27.5, 41.2), null, { timeout: 20000 }).catch(() => {});
  const thrace = await F(() => [window.atlas.then.polityAt(27.5, 41.2), window.atlas.then.polityAt(33.5, 35.1)]);
  check(thrace.every((n) => /Achaemenid/.test(n ?? '')), `500 BC: East Thrace and Cyprus are held by ${thrace.join(', ')}`);
  const p1 = await leg('political');
  await F(() => window.atlas.app.setOption('political', 'past', 'none'));
  await wait(600);
  const p2 = await leg('political');
  await F(() => window.atlas.app.setOption('political', 'past', 'lines'));
  check(p1?.items.includes('Today’s borders') && p2 && !p2.items.includes('Today’s borders'), `the political legend in 500 BC: ${p1?.items.join(', ')}; only the old map: ${p2?.items.join(', ')}`);

  // 1815: today's cities that already existed.
  await F(() => { window.atlas.then.set(1815); window.atlas.app.renderer.view.flyTo({ lon: -76, lat: 42, zoom: 5 }, 10); });
  await page.waitForFunction(() => window.atlas.then.cityDots?.some((d) => d.c.m), null, { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const named = await F(() => window.atlas.then.cityDots.filter((d) => d.c.m).map((d) => { const c = d.c, n = (c.names ?? []).find((x) => x[0] <= 1815 && 1815 <= x[1]); return n ? n[2] : c.n[0]; }));
  check(named.includes('New York City') && named.includes('Montreal') && named.includes('York') && !named.includes('Toronto'), `in 1815 the Time machine names today's cities: ${named.slice(0, 12).join(', ')}…`);
  // The Cape is British in 1815, not a second "Dutch East Indies" (the source map's label).
  const cape = await F(() => window.atlas.then.polityAt(24, -32.5));
  check(/Cape Colony/.test(cape ?? ''), `1815: the Cape is held by ${cape}`);
  await F(() => window.atlas.app.renderer.view.flyTo({ lon: -74, lat: 40.72, zoom: 8 }, 10));
  await wait(1500);
  await tapAt(-73.996, 40.722);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const ny = await cardText();
  check(/New York/.test(ny) && /People then/.test(ny) && /census of|between the counts/.test(ny) && /Ruled by/.test(ny) && /urban area/.test(ny) && /New Amsterdam/.test(ny), `New York in 1815: ${ny.slice(0, 300)}`);
  await F(() => window.atlas.shell.card.hide());
  await F(() => window.atlas.app.activate('ancient-cities'));
  await page.waitForFunction(() => window.atlas.app.instance('ancient-cities')?.ready, null, { timeout: 15000 }).catch(() => {});
  await wait(800);
  const c1 = await leg('ancient-cities');
  const hits = await F(() => { const l = window.atlas.app.instance('ancient-cities'); const q = 'new amsterdam'; return l.def.search((s) => (s.toLowerCase().startsWith(q) ? 10 : 0)).map((h) => h.label); });
  check(c1?.items.some((i) => /Today’s cities, already there \(\d+\)/.test(i)) && hits.some((h) => /New Amsterdam \(New York/.test(h)), `Cities of the past in 1815: ${c1?.items.join(', ')}; the search: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('ancient-cities'));

  // Life in the past in 1500.
  await F(() => { window.atlas.then.set(1500); window.atlas.app.activate('life-past'); window.atlas.app.renderer.view.flyTo({ lon: -99, lat: 19.4, zoom: 5 }, 10); });
  await page.waitForFunction(() => window.atlas.app.instance('life-past')?.ready, null, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => { const l = window.atlas.app.instance('life-past'); return (l?.def.legend(l)?.actions ?? []).length >= 3; }, null, { timeout: 20000 }).catch(() => {});
  const lf1 = await leg('life-past');
  check(/Where you would want to live in 1500/.test(lf1?.title ?? '') && lf1.actions.length >= 3 && /^🥇|·/.test(lf1.actions[0] ?? ''), `Life in the past in 1500: "${lf1?.title}", ${lf1?.actions.join(' | ')}`);
  await wait(1200);
  // A tap in the Aztec lands, away from the cities the Time machine names (their tap opens the city).
  const free = await F(() => { const r = window.atlas.app.renderer, rect = r.canvasRect(); for (let i = 0; i < 40; i++) { const lon = -98.6 + (i % 8) * 0.25, lat = 20.6 - Math.floor(i / 8) * 0.3, p = r.view.project(lon, lat); if (p && !window.atlas.then.hasCityAt(p[0], p[1])) return { x: rect.left + p[0], y: rect.top + p[1] }; } return null; });
  if (free) await page.touchscreen.tap(free.x, free.y);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const aztec = await cardText();
  check(/Would you want to live here\?/.test(aztec) && /out of 100/.test(aztec) && /Life expectancy/.test(aztec) && /today:/.test(aztec), `a place in 1500: ${aztec.slice(0, 320)}`);
  await F(() => window.atlas.shell.card.hide());
  await F(() => window.atlas.app.setOption('life-past', 'show', 'life'));
  await wait(600);
  const lf2 = await leg('life-past');
  await page.tap('[data-then=today]');
  await wait(1000);
  await F(() => window.atlas.app.setOption('life-past', 'show', 'score'));
  await wait(600);
  const lf3 = await leg('life-past');
  check(/Life expectancy at birth, 1500/.test(lf2?.title ?? '') && /Where life is best today/.test(lf3?.title ?? ''), `its views: "${lf2?.title}"; today: "${lf3?.title}"`);
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 80. A point and its other side, coordinates, true size (v0.70.0). The search reads coordinates written in many
// ways (degrees, a UTM reference, a map link) and opens the point there: its card says how far it is through the
// Earth to the other side (New Zealand for Madrid), with the coordinates in every format. The Latitude and longitude
// filter: its special lines, the UTM grid, the centre's coordinates and a point there from its legend. True size:
// two countries' outlines at once, one dragged with the mouse while the map stays still, and how much a flat map
// stretches it there.
{
  const { page, errors, ctx } = await open({ viewport: { width: 1280, height: 800 } }, '#p=globe&l=political&c=0,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const search = async (q) => {
    await F(() => { window.atlas.shell.card.hide(); window.atlas.shell.search.open(); });
    await wait(300);
    await page.fill('.search-field', q);
    await wait(900);
    return F(() => [...document.querySelectorAll('.search-results [role="option"]')].map((e) => e.textContent.replace(/\s+/g, ' ')));
  };
  const deg = await search('40°25′00.5″N 3°42′13.7″W');
  const utm = await search('30T 440290 4474257');
  const link = await search('https://www.google.com/maps/place/Madrid/@40.43,-3.81,11z/data=!3m1!4b1!8m2!3d40.4168!4d-3.7038');
  check([deg, utm, link].every((h) => /40\.4168\d?° N, 3\.7038\d?° W.*Open the point and its other side/.test(h[0] ?? '')) && /UTM/.test(utm[0]) && /map link/i.test(link[0]),
    `the search reads coordinates: ${deg[0]} | ${utm[0]} | ${link[0]}`);
  await F(() => document.querySelector('.search-results [role="option"]')?.click());
  await page.waitForSelector('.country-card:not([hidden]) .pt-formats', { timeout: 8000 }).catch(() => {});
  await wait(1500);
  const pt = await F(() => window.atlas.tools.point.point);
  const card = await cardText();
  const formats = await F(() => [...document.querySelectorAll('.pt-format-value')].map((e) => e.textContent));
  check(pt && Math.abs(pt[0] - 40.4168) < 1e-3 && Math.abs(pt[1] + 3.7038) < 1e-3 && /The other side/.test(card) && /New Zealand/.test(card) && /Straight through the Earth\s*12,7\d\d km/.test(card) && /A compass here/.test(card),
    `the point in Madrid: ${card.slice(0, 260)}…`);
  check(formats.includes('30T 440290 4474257') && formats.includes('30T VK 40290 74257') && formats.includes('8CGRC78W+PF') && formats.some((f) => /40°25′00\.5″ N/.test(f)),
    `its coordinates in every format: ${formats.join(' · ')}`);
  await F(() => { window.atlas.tools.stop(); window.atlas.shell.card.hide(); });

  // The Latitude and longitude filter.
  await F(() => window.atlas.app.activate('coords'));
  await page.waitForFunction(() => window.atlas.app.instance('coords')?.ready, null, { timeout: 15000 }).catch(() => {});
  await wait(600);
  const leg = () => F(() => { const l = window.atlas.app.instance('coords'), g = l.def.legend(l); return { title: g.title, items: (g.items ?? []).map((i) => i.label), note: g.note ?? '', actions: (g.actions ?? []).map((a) => a.label) }; });
  const g1 = await leg();
  await F(() => window.atlas.app.setOption('coords', 'grid', 'utm'));
  await wait(500);
  const g2 = await leg();
  check(g1.title === 'Latitude and longitude' && g1.items.some((i) => /^Equator: 0°/.test(i)) && g1.items.some((i) => /^Tropics: 23\.4°/.test(i)) && /111 km/.test(g1.note) && /60 zones 6° wide/.test(g2.note) && g1.actions.length === 2,
    `Latitude and longitude: ${g1.items.join(', ')}; its UTM grid: ${g2.note.slice(0, 50)}…; ${g1.actions.join(' | ')}`);
  await F(() => { window.atlas.app.renderer.view.flyTo({ lon: 2.35, lat: 48.86, zoom: 8 }, 10); });
  await wait(1200);
  await F(() => { const l = window.atlas.app.instance('coords'); l.def.legend(l).actions[1].onClick(); });
  await wait(1500);
  const here = await F(() => window.atlas.tools.point.point);
  check(here && Math.abs(here[0] - 48.86) < 0.05 && Math.abs(here[1] - 2.35) < 0.05, `"A point here and its other side" opens it at the centre: ${here?.map((v) => v.toFixed(3)).join(', ')}`);
  await F(() => { window.atlas.tools.stop(); window.atlas.shell.card.hide(); window.atlas.app.deactivate('coords'); });

  // True size on Mercator: Brazil tapped on the map, then Greenland; Brazil dragged north with the mouse.
  await F(() => { window.atlas.app.setProjection('mercator', false); window.atlas.app.renderer.view.flyTo({ lon: -30, lat: 0, zoom: 1.2 }, 10); });
  await wait(1500);
  await F(() => window.atlas.tools.start('truesize'));
  const at = (lon, lat) => F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]);
  const br = await at(-51, -10);
  await page.mouse.click(br.x, br.y);
  await wait(400);
  await F(() => window.atlas.tools.truesize.add('GRL'));
  await wait(400);
  const ts1 = await F(() => window.atlas.tools.truesize.outlines.map((o) => o.id));
  const cam0 = await F(() => { const v = window.atlas.app.renderer.view; return [v.lon, v.lat, v.zoom]; });
  const from = await F(() => { const o = window.atlas.tools.truesize.outlines.find((x) => x.id === 'BRA'); return o.at; });
  const a = await at(from[0], from[1]), b = await at(from[0] + 10, 50);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12);
  await page.mouse.up();
  await wait(600);
  const moved = await F(() => window.atlas.tools.truesize.outlines.find((x) => x.id === 'BRA'));
  const cam1 = await F(() => { const v = window.atlas.app.renderer.view; return [v.lon, v.lat, v.zoom]; });
  const bar = await F(() => document.querySelector('.toolbar:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const k = await F(() => window.atlas.tools.truesize.stretchAt(0, 60));
  check(ts1.join() === 'BRA,GRL' && moved && Math.abs(moved.at[1] - 50) < 2 && Math.abs(moved.km2 - 8.5e6) < 0.3e6 && cam1.every((v, i) => Math.abs(v - cam0[i]) < 1e-6),
    `true size: ${ts1.join(', ')}; Brazil dragged to ${moved?.at.map((v) => v.toFixed(1)).join(', ')} (${Math.round(moved?.km2 / 1e3)} thousand km²), the map still (${cam0.map((v) => v.toFixed(2))} → ${cam1.map((v) => v.toFixed(2))})`);
  check(/Brazil: 8\.\dM km²/.test(bar) && /×2\.\d the size it would have at the Equator/.test(bar) && Math.abs(k - 4) < 0.05, `the bar: ${bar.slice(0, 200)}; Mercator draws 60° N ×${k?.toFixed(2)}`);
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 81. The sky above (v0.71.0). Climb from La Paz: the column starts at its ground (about 3,800 m, the average of its
// 25 km square, in the troposphere, with about two thirds of the sea shore's oxygen), 30 marks at their heights (a
// mark opens its card), a tap reads another height; the layers and Look up tabs; the air drawn to scale. The three
// filters: Thin air (its bands and a tap's card), Aurora now (NOAA's live oval and the Kp index) and The ozone layer
// (NASA's latest day, and the hole under 220 Dobson units on 1 October).
{
  const { page, errors, ctx } = await open({ viewport: { width: 1280, height: 800 } }, '#p=globe&l=political&c=-60,-10,1.2&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  await F(() => window.atlas.air.climbAt(-68.15, -16.5));
  await page.waitForSelector('.climb-svg', { timeout: 15000 }).catch(() => {});
  await wait(1200);
  const i1 = await F(() => { const i = window.atlas.air.info; return { ...i, reading: i.reading && { layer: i.reading.layer.id, o2: i.reading.o2, temp: i.reading.temp } }; });
  const marks = await F(() => document.querySelectorAll('.climb-svg .dive-animal').length);
  const read1 = await F(() => document.querySelector('.climb-read')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(i1.open && i1.tab === 'climb' && i1.ground > 3.2 && i1.ground < 4.3 && i1.reading?.layer === 'troposphere' && i1.reading.o2 > 0.55 && i1.reading.o2 < 0.72 && marks >= 25 && /Oxygen in a breath/.test(read1) && /Water boils at 8\d °C/.test(read1),
    `climb from La Paz: ground ${i1.ground} km, ${i1.reading?.layer}, O2 ${(i1.reading?.o2 * 100).toFixed(0)} %, ${marks} marks; ${read1.slice(0, 160)}…`);
  await F(() => document.querySelector('.climb-svg [data-air="everest"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await wait(600);
  const ev = await F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  await F(() => document.querySelector('.climb-svg').scrollIntoView({ block: 'center' }));
  await wait(400);
  const box2 = await F(() => { const r = document.querySelector('.climb-svg').getBoundingClientRect(); return { x: r.left + r.width * 0.48, y: Math.min(innerHeight - 40, Math.max(40, r.top + r.height * 0.5)) }; });
  await page.mouse.click(box2.x, box2.y);
  await wait(400);
  const i2 = await F(() => window.atlas.air.info);
  check(/Everest/.test(ev) && /8,849 m/.test(ev) && i2.height > i1.ground + 1, `Everest's card: ${ev.slice(0, 120)}…; a tap on the column reads ${i2.height?.toFixed(1)} km`);
  await F(() => { window.atlas.shell.card.hide(); document.querySelectorAll('.air .seg-btn')[1]?.click(); });
  await wait(600);
  const layers = await F(() => document.querySelector('.air')?.innerText ?? '');
  await F(() => document.querySelectorAll('.air .seg-btn')[2]?.click());
  await wait(600);
  const look = await F(() => document.querySelector('.air')?.innerText ?? '');
  await F(() => document.querySelector('.air-scale input, .air-scale [role="switch"], .air-scale button')?.click());
  await wait(400);
  const i3 = await F(() => window.atlas.air.info);
  check(['Troposphere', 'Stratosphere', 'Mesosphere', 'Thermosphere', 'Exosphere', 'magnetic shield'].every((w) => layers.includes(w)) && /Aurora/.test(look) && /ozone/i.test(look) && i3.tab === 'look' && i3.toScale,
    `the layers tab (${layers.length} characters), Look up (${look.length}), the air to scale: ${i3.toScale}`);
  await F(() => { window.atlas.air.toScale = false; window.atlas.shell.sheet.close(); });
  await wait(400);

  // Thin air.
  await F(() => window.atlas.app.activate('thin-air'));
  await page.waitForFunction(() => window.atlas.app.instance('thin-air')?.ready, null, { timeout: 20000 }).catch(() => {});
  const thin = await F(() => {
    const l = window.atlas.app.instance('thin-air'), g = l.def.legend(l);
    let got = null;
    l.def.tap(-68.15, -16.5, l, { card: (...a) => { got = a; }, project: () => null, x: 0, y: 0 });
    return { items: g.items.map((i) => i.label), title: got?.[1], rows: got?.[3]?.map((r) => `${r.label}: ${r.value}`) };
  });
  check(thin.items.length === 6 && /^Up to 1,500 m/.test(thin.items[0]) && /death zone/.test(thin.items[5]) && /above the sea/.test(thin.title ?? '') && thin.rows?.some((r) => /Oxygen in a breath: \d\d % of the sea shore’s/.test(r)),
    `Thin air: ${thin.items[0]} … ${thin.items[5]}; La Paz: ${thin.title} · ${thin.rows?.join(' · ')}`);
  await F(() => window.atlas.app.deactivate('thin-air'));

  // Aurora now (live from NOAA).
  await F(() => window.atlas.app.activate('aurora'));
  await page.waitForFunction(() => { const l = window.atlas.app.instance('aurora'); return l?.ready || l?.error; }, null, { timeout: 45000 }).catch(() => {});
  const aur = await F(() => {
    const l = window.atlas.app.instance('aurora'), g = l.def.legend(l), e = l.state.edges;
    return { error: l.error ?? l.state.error, kp: l.state.kp, edges: e ? e.north.filter((x) => x != null).length + e.south.filter((x) => x != null).length : 0, title: g.title, items: g.items.length };
  });
  check(!aur.error && aur.edges > 200 && typeof aur.kp === 'number' && /^Aurora now · Kp/.test(aur.title) && aur.items === 5,
    `Aurora now: ${aur.title}; the oval's edge at ${aur.edges} longitudes${aur.error ? `; error: ${aur.error}` : ''}`);
  await F(() => window.atlas.app.deactivate('aurora'));

  // The ozone layer (NASA GIBS): the latest day, then the hole on 1 October.
  await F(() => window.atlas.app.activate('ozone'));
  await page.waitForFunction(() => { const l = window.atlas.app.instance('ozone'); return l?.ready || l?.error; }, null, { timeout: 60000 }).catch(() => {});
  const ozStat = () => F(() => {
    const l = window.atlas.app.instance('ozone'), g = l.state.grid;
    let lo = 999, hi = 0, n = 0;
    if (g) for (const v of g.du) if (Number.isFinite(v)) { n++; if (v < lo) lo = v; if (v > hi) hi = v; }
    return { error: l.error ?? l.state.error, key: l.state.key, lo, hi, share: g ? n / g.du.length : 0, title: l.def.legend(l).title };
  });
  const oz1 = await ozStat();
  await F(() => window.atlas.app.setOption('ozone', 'when', 'hole'));
  await page.waitForFunction(() => /-10-01$/.test(window.atlas.app.instance('ozone')?.state.key ?? ''), null, { timeout: 60000 }).catch(() => {});
  const oz2 = await ozStat();
  check(!oz1.error && oz1.share > 0.5 && oz1.lo > 50 && oz1.hi < 700 && /The ozone layer · \d{4}-\d\d-\d\d/.test(oz1.title) && /-10-01$/.test(oz2.key ?? '') && oz2.lo < 220,
    `the ozone layer: ${oz1.title} (${oz1.key}, ${Math.round(oz1.lo)}–${Math.round(oz1.hi)} DU, ${(oz1.share * 100).toFixed(0)} % measured); the hole: ${oz2.key}, lowest ${Math.round(oz2.lo)} DU${oz1.error ? `; error: ${oz1.error}` : ''}`);
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 82. The rocks below (v0.72.0). Peel the Earth in the Caspian basin, north of the sea (over 15 km of
// sediments): the panel's Peel tab with its column and slice, and its slider down to the mantle; the Rocks, Fossils and
// Minerals tabs, each turning on its filter. The five filters: the Earth's layers (a tap's card), Rock types (GLiM's
// class and Macrostrat's local map), Rocks by age (Macrostrat's tiles and its unit at a tap), Fossils (GBIF's map, a
// famous site and the records near a tap) and Mines and minerals (USGS's deposits; Escondida's copper).
{
  const { page, errors, ctx } = await open({ viewport: { width: 1280, height: 800 } }, '#p=globe&l=political&c=50,40,1.2&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, wz) => { await F(([lon, lat, wz]) => { const v = window.atlas.app.renderer.view; v.flyTo({ lon, lat, zoom: Math.min(v.maxZoom, v.zoom * 2 ** (wz - v.webZoom)) }, 300); }, [lon, lat, wz]); await wait(900); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.mouse.click(sp.x, sp.y); return !!sp; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const cardDone = (re) => page.waitForFunction((re) => { const t = document.querySelector('.country-card:not([hidden])')?.innerText ?? ''; return t && !new RegExp(re).test(t); }, re, { timeout: 30000 }).catch(() => {});
  const ready = (id, ms = 40000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);

  // Peel in the Caspian basin.
  await F(() => window.atlas.rocks.peelAt(48.5, 49.5));
  await page.waitForSelector('.geo-slice', { timeout: 15000 }).catch(() => {});
  await ready('earth-layers');
  await wait(800);
  const p1 = await F(() => { const i = window.atlas.rocks.info; return { open: i.open, tab: i.tab, peel: i.peel, sed: i.column?.sed, moho: i.column?.moho, rects: document.querySelectorAll('.geo-slice rect').length, text: document.querySelector('.geo')?.innerText.replace(/\s+/g, ' ') ?? '' }; });
  const l1 = await state('earth-layers');
  check(p1.open && p1.tab === 'peel' && p1.peel === 'sediments' && p1.sed > 15 && p1.moho > 30 && p1.moho < 55 && p1.rects > 150 && /The crust here is [\d.]+ km thick; the mantle starts [\d.]+ km below sea level/.test(p1.text) && /depths stretched/.test(p1.text) && /^3\/7 · The sediments · how thick/.test(l1?.legend.title ?? ''),
    `peel in the Caspian basin: ${p1.sed} km of sediments, the mantle ${p1.moho} km down, a slice of ${p1.rects} pieces; legend: ${l1?.legend.title}`);
  await F(() => { const s = document.querySelector('[data-geo="peel"]'); s.value = '6'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(800);
  const l2 = await state('earth-layers'), p2 = await F(() => ({ peel: window.atlas.rocks.info.peel, name: document.querySelector('.geo-peel-name')?.textContent, peeled: document.querySelectorAll('.geo-row.peeled').length }));
  check(p2.peel === 'mantle' && l2?.options.peel === 'mantle' && /7\/7 · The mantle/.test(p2.name ?? '') && /^7\/7 · The mantle · how deep it starts/.test(l2?.legend.title ?? '') && p2.peeled >= 3,
    `the slider down to the mantle: ${p2.name}, ${p2.peeled} layers peeled; legend: ${l2?.legend.title}`);

  // The other tabs, each turning on its filter.
  const tab = async (n) => { await F((n) => document.querySelectorAll('.geo .seg-btn')[n]?.click(), n); await wait(500); return F(() => document.querySelector('.geo')?.innerText.replace(/\s+/g, ' ') ?? ''); };
  const rocksText = await tab(1);
  await F(() => document.querySelector('[data-geo-rock="sedimentary"]')?.click());
  await ready('rock-types');
  const r1 = await state('rock-types');
  await F(() => window.atlas.rocks.open('fossils'));
  await wait(500);
  const fossilsText = await F(() => document.querySelector('.geo')?.innerText.replace(/\s+/g, ' ') ?? '');
  await F(() => document.querySelector('[data-geo-fossil="trilobites"]')?.click());
  await ready('fossils');
  const f1 = await state('fossils');
  await F(() => window.atlas.rocks.open('minerals'));
  await wait(500);
  const mineralsText = await F(() => document.querySelector('.geo')?.innerText.replace(/\s+/g, ' ') ?? '');
  await F(() => document.querySelector('[data-geo-mine="copper"]')?.click());
  await ready('mines');
  const m1 = await state('mines');
  check(/Igneous: born from fire/.test(rocksText) && /Sedimentary: laid down in layers/.test(rocksText) && /Metamorphic/.test(rocksText) && r1?.options.show === 'sedimentary'
    && /Burgess Shale/.test(fossilsText) && f1?.options.group === 'trilobites' && /Trilobites/.test(f1?.legend.title ?? '')
    && /Oxygen/.test(mineralsText) && /Silicon/.test(mineralsText) && m1?.options.what === 'copper' && /^🟠 Copper · [\d,]+ deposits/.test(m1?.legend.title ?? ''),
    `the tabs: Rocks → Rock types (${r1?.options.show}), Fossils → ${f1?.legend.title}, Minerals → ${m1?.legend.title}`);
  for (const id of ['rock-types', 'fossils', 'mines']) await F((id) => window.atlas.app.deactivate(id), id);
  await F(() => window.atlas.shell.sheet.close());
  await wait(400);

  // The Earth's layers: a tap's card (still peeled to the mantle).
  await goTo(48.5, 49.5, 3);
  await tapAt(48.5, 49.5);
  await wait(600);
  const c1 = await card();
  check(/The layers here/.test(c1) && /The sediments [\d.]+ km/.test(c1) && /The mantle starts [\d.]+ km below sea level/.test(c1) && /The crust in all/.test(c1),
    `the Earth's layers, a tap: ${c1.slice(0, 160)}…`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('earth-layers'); });

  // Rock types: GLiM's class in Colorado, and Macrostrat's local map.
  await F(() => window.atlas.app.activate('rock-types'));
  await ready('rock-types');
  const r2 = await state('rock-types');
  await goTo(-105, 39.5, 4);
  await tapAt(-105, 39.5);
  await cardDone('Asking Macrostrat');
  const c2 = await card();
  check(!r2?.error && r2?.legend.items.length >= 12 && /Family/.test(c2) && /Dig down from here/.test(c2),
    `Rock types: ${r2?.legend.items.length} classes; Colorado: ${c2.slice(0, 200)}…`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('rock-types'); });

  // Rocks by age (Macrostrat's tiles): the unit at a tap in southern Germany.
  await F(() => window.atlas.app.activate('rocks-age'));
  await ready('rocks-age', 60000);
  const a1 = await state('rocks-age');
  await goTo(10, 48, 5);
  await wait(1500);
  await tapAt(10, 48);
  await cardDone('Asking Macrostrat');
  const c3 = await card();
  check(!a1?.error && /The age of the rocks at the surface/.test(a1?.legend.title ?? '') && a1?.legend.items.length >= 10 && /Age/.test(c3) && /Period/.test(c3),
    `Rocks by age: ${a1?.legend.items.length} periods; southern Germany: ${c3.slice(0, 200)}…${a1?.error ? `; error: ${a1.error}` : ''}`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('rocks-age'); });

  // Fossils (GBIF): a famous site, then the records near a tap in the American West.
  await F(() => window.atlas.app.activate('fossils'));
  await ready('fossils', 60000);
  const f2 = await state('fossils');
  await goTo(-110, 47, 3.5);
  await tapAt(-116.47, 51.43);
  await wait(600);
  const c4 = await card();
  await F(() => window.atlas.shell.card.hide());
  await goTo(-104, 43, 4);
  await tapAt(-104, 43);
  await cardDone('Asking GBIF');
  const c5 = await card();
  check(!f2?.error && /Burgess Shale/.test(c4) && /508 million years/.test(c4) && /Fossil records [\d,]+/.test(c5) && /See them on GBIF/.test(c5),
    `Fossils: the Burgess Shale's card (${c4.slice(0, 80)}…); near a tap: ${c5.slice(0, 200)}…${f2?.error ? `; error: ${f2.error}` : ''}`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('fossils'); });

  // Mines and minerals: Escondida, the biggest copper mine.
  await F(() => window.atlas.app.activate('mines', { options: { what: 'copper' } }));
  await ready('mines');
  const esc = await F(() => fetch('data/geology/deposits.json').then((r) => r.json()).then((j) => j.d.find((d) => /Escondida/.test(d[0]))));
  await goTo(esc?.[1] ?? -69.07, esc?.[2] ?? -24.27, 5);
  await tapAt(esc?.[1] ?? -69.07, esc?.[2] ?? -24.27);
  await wait(600);
  const c6 = await card();
  check(!!esc && /Escondida/.test(c6) && /Copper/.test(c6) && /Who mines the most/.test(c6),
    `Mines and minerals: ${c6.slice(0, 200)}…`);
  await F(() => { window.atlas.shell.card.hide(); window.atlas.app.deactivate('mines'); });
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 83. Sports through time and Sports today (v0.73.0), on a phone. Explore → Time travel → Sports through time lists
// the collection's stories with two buttons for its map filters, and a story opens with its bar. Where sports were
// born: the legend counts the places, and Sheffield FC's card says when it was founded and opens its story. Sports
// today: football's heat map (Brazil a national passion, its card with its league, FIFA and its best results), the
// national leagues and FIFA's members; rugby's Britain with its four nations on its card. The quizzes Which sport?,
// Where was it born? and Which came first? (sports), and Pin it's sport pack.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1000); };
  const tapAt = async (lon, lat) => { const xy = await F(([lon, lat]) => window.atlas.app.renderer.view.project(lon, lat), [lon, lat]); if (xy) await page.touchscreen.tap(xy[0], xy[1]); return !!xy; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  // A country's card opens as a strip of three rows: its title opens the whole card.
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const fullCard = async () => { await F(() => document.querySelector('.country-card:not([hidden]) .cc-title')?.click()); await wait(500); return card(); };
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Sports through time/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };

  // The picker: every story, and the two filters.
  await openPicker();
  const idx = await F(() => fetch('data/sports/index.json').then((r) => r.json()));
  const list = idx.conflicts ?? idx.stories ?? [];
  const pk = await F(() => ({ cards: [...document.querySelectorAll('.war-card')].map((c) => c.dataset.war), filters: [...document.querySelectorAll('[data-filter]')].map((b) => b.dataset.filter) }));
  check(list.length >= 12 && pk.cards.length === list.length && pk.filters.join() === 'sports-today,sports', `the Sports through time picker: ${pk.cards.length} stories (${list.length} in the index); filters ${pk.filters.join(', ')}`);
  const first = list.find((s) => s.id === 'the-rules-of-football') ?? list[0];
  await F((id) => document.querySelector(`.war-card[data-war="${id}"]`)?.click(), first?.id);
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'sports' && bar.title.length > 3, `a story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);

  // Where sports were born, from the picker's button: Sheffield FC's card and its story.
  await openPicker();
  await F(() => document.querySelector('[data-filter="sports"]')?.click());
  await ready('sports');
  const s1 = await state('sports');
  const items = await F(() => fetch('data/sports/items.json').then((r) => r.json()).then((j) => j.items));
  const sfc = items.find((x) => x.id === 'sheffield-fc');
  await goTo(sfc?.at[0] ?? -1.47, sfc?.at[1] ?? 53.38, 40);
  await tapAt(sfc?.at[0] ?? -1.47, sfc?.at[1] ?? 53.38);
  await wait(800);
  const c1 = await card();
  check(!s1?.error && /^\d+ places in the story of sport/.test(s1?.legend.title ?? '') && Number(/^\d+/.exec(s1?.legend.title ?? '')?.[0]) >= 150 && s1?.legend.items.length >= 6
    && /Sheffield/.test(c1) && /Founded/.test(c1) && /1857/.test(c1) && /Open its story/.test(c1),
    `Where sports were born: ${s1?.legend.title}, ${s1?.legend.items.length} sports; Sheffield FC: ${c1.slice(0, 120)}…`);
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /Open its story/.test(b.textContent))?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar2 = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar2.mode === 'sports' && sfc && bar2.title.length > 3, `"Open its story" opens Sheffield FC's story (${bar2.title})`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);
  await closeCard();
  await F(() => window.atlas.app.deactivate('sports'));

  // Sports today, from the picker's other button: football's heat map and Brazil's card.
  await openPicker();
  await F(() => document.querySelector('[data-filter="sports-today"]')?.click());
  await ready('sports-today');
  const t1 = await state('sports-today');
  await goTo(-47.9, -12, 3);
  await tapAt(-47.9, -12);
  await wait(800);
  const c2 = await fullCard();
  check(!t1?.error && /^⚽ Football \(soccer\) · How popular it is/.test(t1?.legend.title ?? '') && t1?.legend.items.length === 4 && /World body: FIFA/.test(t1?.legend.note ?? '') && /Olympic/.test(t1?.legend.note ?? '') && /As of 2026-12/.test(t1?.legend.note ?? '')
    && /How popular\s*A national passion/.test(c2) && /League/.test(c2) && /Série A/.test(c2) && /Member of FIFA\s*since 19\d\d/.test(c2) && /Best results/.test(c2),
    `Sports today: ${t1?.legend.title}; Brazil: ${c2.slice(0, 220)}…`);
  await closeCard();
  await F(() => window.atlas.app.setOption('sports-today', 'show', 'league'));
  await wait(400);
  const t2 = await state('sports-today');
  await F(() => window.atlas.app.setOption('sports-today', 'show', 'member'));
  await wait(400);
  const t3 = await state('sports-today');
  check(/· National leagues/.test(t2?.legend.title ?? '') && t2?.legend.items.some((i) => /A professional league/.test(i.label)) && /· Members of FIFA/.test(t3?.legend.title ?? '') && t3?.legend.items.some((i) => /Full member/.test(i.label)),
    `the leagues (${t2?.legend.items.map((i) => i.label).join(', ')}) and FIFA's members (${t3?.legend.items.map((i) => i.label).join(', ')})`);
  // Rugby: Britain's four nations.
  await F(() => { window.atlas.app.setOption('sports-today', 'sport', 'rugby'); window.atlas.app.setOption('sports-today', 'show', 'level'); });
  await wait(500);
  const t4 = await state('sports-today');
  await goTo(-2, 53, 4);
  await tapAt(-1.5, 52.5);
  await wait(800);
  const c3 = await fullCard();
  check(/^🏉 Rugby union · How popular it is/.test(t4?.legend.title ?? '') && /World Rugby/.test(t4?.legend.note ?? '') && /England/.test(c3) && /Scotland/.test(c3) && /Wales/.test(c3) && /Six Nations|Premiership/.test(c3),
    `rugby: ${t4?.legend.title}; Britain: ${c3.slice(0, 220)}…`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('sports-today'));

  // The quizzes.
  for (const kind of ['sport', 'sportfrom']) {
    await F((k) => window.atlas.learn.startQuiz(k, 'world'), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item, .learn-card .item-sample')?.textContent ?? '', opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(400);
    const fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && !!q.item && !!fb, `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')}) → ${fb.slice(0, 60)}`);
    await F(() => window.atlas.learn.stopQuiz?.());
    await wait(300);
  }
  await F(() => window.atlas.learn.startQuiz('sportorder', 'world'));
  await page.waitForFunction(() => window.atlas.learn.quiz?.qs?.length, null, { timeout: 15000 }).catch(() => {});
  await wait(600);
  const oq = await F(() => { const q = window.atlas.learn.quiz; return q && { n: q.qs.length, set: q.qs[0].set?.map((x) => x.name.en) }; });
  check(oq?.n === 10 && oq.set?.length === 4, `Which came first? (sports): ${oq?.n} rounds of four (${oq?.set?.join(' / ')})`);
  await F(() => window.atlas.learn.stopQuiz?.());

  // Pin it's sport pack.
  await F(() => window.atlas.play.pin.start({ pack: 'sports' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return i && { pack: i.pack, place: i.place?.[0] }; });
  const pins = await F(() => fetch('data/play/pins.json').then((r) => r.json()).then((j) => (j.packs ?? j).sports?.length ?? 0));
  check(pin?.pack === 'sports' && !!pin.place && pins >= 40, `Pin it, sport's grounds and clubs: ${pins} places; first "${pin?.place}"`);
  await F(() => window.atlas.play.pin.stop?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 84. Sports through time: bat, stick and racket (v0.74.0), on a phone. The picker lists the new stories and a
// cricket story opens. Where sports were born, one sport at a time: Lord's for cricket, the Victoria Skating Rink for
// ice hockey. Sports today for each of the eleven new sports (their legend, world body and date); India's cricket
// card (a national passion, its league, the ICC), the ICC's associate members, Canada's ice hockey. The Which sport?
// quiz knows all the sports.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1000); };
  const tapAt = async (lon, lat) => { const xy = await F(([lon, lat]) => window.atlas.app.renderer.view.project(lon, lat), [lon, lat]); if (xy) await page.touchscreen.tap(xy[0], xy[1]); return !!xy; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const fullCard = async () => { await F(() => document.querySelector('.country-card:not([hidden]) .cc-title')?.click()); await wait(500); return card(); };
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Sports through time/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };
  const NEW = ['cricket-and-its-laws', 'cricket-goes-round-the-world', 'baseball-from-rounders', 'baseball-around-the-world', 'tennis', 'racket-sports', 'golf', 'polo', 'field-hockey', 'ice-hockey', 'lacrosse'];

  // The picker and a cricket story.
  await openPicker();
  const idx = await F(() => fetch('data/sports/index.json').then((r) => r.json()));
  const list = idx.conflicts ?? idx.stories ?? [];
  const cards = await F(() => [...document.querySelectorAll('.war-card')].map((c) => c.dataset.war));
  const missing = NEW.filter((id) => !cards.includes(id));
  check(list.length >= 23 && !missing.length && cards.length === list.length, `the picker: ${cards.length} stories, the new ones all there${missing.length ? ` (missing ${missing.join(', ')})` : ''}`);
  await F(() => document.querySelector('.war-card[data-war="cricket-and-its-laws"]')?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'sports' && bar.title.length > 3, `a cricket story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);

  // Where sports were born, one sport at a time.
  const items = await F(() => fetch('data/sports/items.json').then((r) => r.json()).then((j) => j.items));
  const cats = (await F(() => fetch('data/sports/index.json').then((r) => r.json()))).categories ?? [];
  const per = Object.fromEntries(['cricket', 'baseball', 'tennis', 'badminton', 'tabletennis', 'squash', 'golf', 'hockey', 'icehockey', 'lacrosse', 'polo'].map((c) => [c, items.filter((x) => x.cat === c).length]));
  await F(() => window.atlas.app.activate('sports'));
  await ready('sports');
  for (const [sport, id, re] of [['cricket', 'lords', /Lord/], ['icehockey', 'montreal-victoria-rink', /Victoria Skating Rink/]]) {
    await F((s) => window.atlas.app.setOption('sports', 'sport', s), sport);
    await wait(400);
    const it = items.find((x) => x.id === id);
    await goTo(it?.at[0] ?? 0, it?.at[1] ?? 0, 40);
    await tapAt(it?.at[0] ?? 0, it?.at[1] ?? 0);
    await wait(800);
    const c = await card();
    const s = await state('sports');
    check(!!it && !s?.error && re.test(c) && /Open its story/.test(c), `Where sports were born, ${sport} only (${per[sport]} places): ${c.slice(0, 110)}…`);
    await closeCard();
  }
  check(cats.length >= 20 && Object.values(per).every((n) => n >= 8), `${cats.length} sports in the collection; places per new sport: ${Object.entries(per).map(([c, n]) => `${c} ${n}`).join(', ')}`);
  await F(() => window.atlas.app.deactivate('sports'));

  // Sports today for each new sport.
  await F(() => window.atlas.app.activate('sports-today'));
  await ready('sports-today');
  const today = [];
  for (const sport of ['cricket', 'baseball', 'tennis', 'badminton', 'tabletennis', 'squash', 'golf', 'hockey', 'icehockey', 'lacrosse', 'polo']) {
    await F((s) => { window.atlas.app.setOption('sports-today', 'sport', s); window.atlas.app.setOption('sports-today', 'show', 'level'); }, sport);
    await page.waitForFunction((s) => { const l = window.atlas.app.instance('sports-today'); return l && (l.error || l.def.legend(l)?.title?.includes('How popular')) && l.options.sport === s; }, sport, { timeout: 15000 }).catch(() => {});
    await wait(300);
    const t = await state('sports-today');
    const name = cats.find((c) => c.id === sport)?.name.en ?? sport;
    // The legend lists only the levels some country has: golf, squash, field hockey, lacrosse and polo are nobody's national passion.
    today.push({ sport, ok: !t?.error && t?.legend.title.includes(`${name} · How popular it is`) && t?.legend.items.length >= 2 && t?.legend.items.length <= 4 && /World body/.test(t?.legend.note ?? '') && /As of 20\d\d-\d\d/.test(t?.legend.note ?? ''), title: t?.legend.title });
  }
  check(today.every((t) => t.ok), `Sports today for the eleven new sports: ${today.map((t) => (t.ok ? t.sport : `${t.sport} ✗ (${t.title})`)).join(', ')}`);
  await F(() => window.atlas.app.setOption('sports-today', 'sport', 'cricket'));
  await wait(500);
  await goTo(78.9, 22, 3);
  await tapAt(78.9, 22);
  await wait(800);
  const india = await fullCard();
  await closeCard();
  await F(() => window.atlas.app.setOption('sports-today', 'show', 'member'));
  await wait(400);
  const icc = await state('sports-today');
  check(/How popular\s*A national passion/.test(india) && /Indian Premier League|IPL/.test(india) && /Member of/.test(india) && icc?.legend.items.some((i) => /Associate member/.test(i.label)),
    `cricket: India ${india.slice(0, 200)}…; members (${icc?.legend.items.map((i) => i.label).join(', ')})`);
  await F(() => { window.atlas.app.setOption('sports-today', 'sport', 'icehockey'); window.atlas.app.setOption('sports-today', 'show', 'level'); });
  await wait(500);
  await goTo(-100, 56, 3);
  await tapAt(-100, 56);
  await wait(800);
  const canada = await fullCard();
  check(/How popular\s*A national passion/.test(canada) && /NHL|National Hockey League/.test(canada), `ice hockey: Canada ${canada.slice(0, 200)}…`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('sports-today'));

  // The Which sport? quiz knows all the sports.
  await F(() => window.atlas.learn.startQuiz('sport', 'world'));
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
  const sq = await F(() => ({ cats: window.atlas.learn.sportCats?.size ?? 0, opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  check(sq.cats >= 19 && sq.opts.length === 4, `Which sport? draws on ${sq.cats} sports (${sq.opts.join(' / ')})`);
  await F(() => window.atlas.learn.stopQuiz?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 85. Sports through time: court, combat, speed and water (v0.75.0), on a phone. The picker lists the new stories
// and the basketball story opens. Where sports were born, one sport at a time: Naismith's YMCA school for basketball,
// the Kodokan for judo. Sports today for each of the eighteen new sports (their legend, world body and date);
// Lithuania's basketball card, and sumo, a sport of competitions rather than leagues: Japan's card names its top
// competition, and the league view says "National competitions". The Which sport? quiz knows all the sports.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,30,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1000); };
  const tapAt = async (lon, lat) => { const xy = await F(([lon, lat]) => window.atlas.app.renderer.view.project(lon, lat), [lon, lat]); if (xy) await page.touchscreen.tap(xy[0], xy[1]); return !!xy; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const fullCard = async () => { await F(() => document.querySelector('.country-card:not([hidden]) .cc-title')?.click()); await wait(500); return card(); };
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Sports through time/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };
  const NEW = ['basketball', 'volleyball', 'handball', 'gymnastics', 'boxing', 'wrestling', 'sumo', 'martial-arts', 'fencing', 'athletics', 'swimming', 'surfing', 'cycling', 'motor-racing', 'horse-racing', 'skiing'];
  const SPORTS = ['basketball', 'volleyball', 'handball', 'boxing', 'wrestling', 'judo', 'karate', 'taekwondo', 'fencing', 'sumo', 'athletics', 'swimming', 'gymnastics', 'cycling', 'motorsport', 'horseracing', 'skiing', 'surfing'];

  // The picker and the basketball story.
  await openPicker();
  const idx = await F(() => fetch('data/sports/index.json').then((r) => r.json()));
  const list = idx.conflicts ?? idx.stories ?? [];
  const cards = await F(() => [...document.querySelectorAll('.war-card')].map((c) => c.dataset.war));
  const missing = NEW.filter((id) => !cards.includes(id));
  check(list.length >= 39 && !missing.length && cards.length === list.length, `the picker: ${cards.length} stories, the new ones all there${missing.length ? ` (missing ${missing.join(', ')})` : ''}`);
  await F(() => document.querySelector('.war-card[data-war="basketball"]')?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'sports' && bar.title.length > 3, `the basketball story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);

  // Where sports were born, one sport at a time.
  const items = await F(() => fetch('data/sports/items.json').then((r) => r.json()).then((j) => j.items));
  const cats = idx.categories ?? [];
  const per = Object.fromEntries(SPORTS.map((c) => [c, items.filter((x) => x.cat === c).length]));
  await F(() => window.atlas.app.activate('sports'));
  await ready('sports');
  for (const [sport, id, re] of [['basketball', 'springfield-ymca-training-school', /Springfield/], ['judo', 'kodokan', /K[oō]d[oō]kan/]]) {
    await F((s) => window.atlas.app.setOption('sports', 'sport', s), sport);
    await wait(400);
    const it = items.find((x) => x.id === id);
    await goTo(it?.at[0] ?? 0, it?.at[1] ?? 0, 40);
    await tapAt(it?.at[0] ?? 0, it?.at[1] ?? 0);
    await wait(800);
    const c = await card();
    const s = await state('sports');
    check(!!it && !s?.error && re.test(c) && /Open its story/.test(c), `Where sports were born, ${sport} only (${per[sport]} places): ${c.slice(0, 110)}…`);
    await closeCard();
  }
  check(cats.length >= 38 && Object.values(per).every((n) => n >= 5), `${cats.length} sports in the collection; places per new sport: ${Object.entries(per).map(([c, n]) => `${c} ${n}`).join(', ')}`);
  await F(() => window.atlas.app.deactivate('sports'));

  // Sports today for each new sport. Only basketball, volleyball and handball have leagues; the others hold competitions.
  await F(() => window.atlas.app.activate('sports-today'));
  await ready('sports-today');
  const today = [];
  for (const sport of SPORTS) {
    await F((s) => { window.atlas.app.setOption('sports-today', 'sport', s); window.atlas.app.setOption('sports-today', 'show', 'level'); }, sport);
    await page.waitForFunction((s) => { const l = window.atlas.app.instance('sports-today'); return l && (l.error || l.def.legend(l)?.title?.includes('How popular')) && l.options.sport === s; }, sport, { timeout: 15000 }).catch(() => {});
    await wait(300);
    const t = await state('sports-today');
    const name = cats.find((c) => c.id === sport)?.name.en ?? sport;
    // The legend lists only the levels some country has.
    today.push({ sport, ok: !t?.error && t?.legend.title.includes(`${name} · How popular it is`) && t?.legend.items.length >= 2 && t?.legend.items.length <= 4 && /World body|No world body/.test(t?.legend.note ?? '') && /As of 20\d\d-\d\d/.test(t?.legend.note ?? ''), title: t?.legend.title });
  }
  check(today.every((t) => t.ok), `Sports today for the eighteen new sports: ${today.map((t) => (t.ok ? t.sport : `${t.sport} ✗ (${t.title})`)).join(', ')}`);
  await F(() => window.atlas.app.setOption('sports-today', 'sport', 'basketball'));
  await wait(500);
  await goTo(23.9, 55.3, 5);
  await tapAt(23.9, 55.3);
  await wait(800);
  const lithuania = await fullCard();
  await closeCard();
  check(/How popular\s*A national passion/.test(lithuania) && /League/.test(lithuania), `basketball: Lithuania ${lithuania.slice(0, 200)}…`);
  await F(() => { window.atlas.app.setOption('sports-today', 'sport', 'sumo'); window.atlas.app.setOption('sports-today', 'show', 'level'); });
  await wait(500);
  await goTo(138.5, 36.5, 4);
  await tapAt(138.5, 36.5);
  await wait(800);
  const japan = await fullCard();
  await closeCard();
  await F(() => window.atlas.app.setOption('sports-today', 'show', 'league'));
  await wait(400);
  const comp = await state('sports-today');
  check(/How popular\s*(A national passion|A major sport)/.test(japan) && /Top competition/.test(japan) && /A professional competition/.test(japan)
    && /National competitions/.test(comp?.legend.title ?? '') && comp?.legend.items.some((i) => /competition/.test(i.label)),
    `sumo: Japan ${japan.slice(0, 200)}…; ${comp?.legend.title} (${comp?.legend.items.map((i) => i.label).join(', ')})`);
  await F(() => window.atlas.app.deactivate('sports-today'));

  // The Which sport? quiz knows all the sports.
  await F(() => window.atlas.learn.startQuiz('sport', 'world'));
  await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
  const sq = await F(() => ({ cats: window.atlas.learn.sportCats?.size ?? 0, opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
  check(sq.cats >= 37 && sq.opts.length === 4, `Which sport? draws on ${sq.cats} sports (${sq.opts.join(' / ')})`);
  await F(() => window.atlas.learn.stopQuiz?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 86. Island names, and Sardinia's own past (v0.76.0), on a phone. Over the western Mediterranean the map names
// Sardinia, Corsica and the Balearic Islands (an island group, in small capitals) in their own style; Islands in the
// labels takes them away, and so do the country names (games hide them with those). They stay at a past date. In 8000
// BC, Life in the past gives Sardinia its own foragers and Madagascar its own, though the border map draws both as
// one "Hunters-gatherers" shape.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=6,40,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const drawn = () => F(() => window.atlas.app.renderer.labels.drawn.map((d) => d.text));
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1200); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const cardText = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  await page.waitForFunction(() => window.atlas.app.renderer.islands?.length > 300, null, { timeout: 20000 }).catch(() => {});
  const info = await F(() => { const r = window.atlas.app.renderer; return { n: r.islands.length, groups: r.islands.filter((i) => i.group).length, sardinia: r.islands.find((i) => i.name === 'Sardinia'), iceland: r.islands.some((i) => i.name === 'Iceland') }; });
  check(info.n > 300 && info.groups > 50 && info.sardinia?.es === 'Cerdeña' && !info.iceland, `${info.n} island names (${info.groups} groups); Sardinia is "${info.sardinia?.es}" in Spanish; Iceland keeps its country name`);
  await goTo(7, 40.5, 5.2);
  const names = await drawn();
  check(['Sardinia', 'Corsica', 'Sicily'].every((n) => names.includes(n)) && ['ITALY', 'FRANCE'].every((n) => names.includes(n)), `the western Mediterranean names its islands: ${names.filter((n) => /Sardinia|Corsica|Balearic|Sicily|Mallorca/i.test(n)).join(', ')} (with ${names.filter((n) => /ITALY|FRANCE|SPAIN/.test(n)).join(', ')})`);
  const style = await F(() => { const r = window.atlas.app.renderer, th = r.theme ?? null; return { island: th?.island ?? null }; });
  await F(() => { const r = window.atlas.app.renderer; r.settings.labels.islands = false; r.requestRender(); });
  await wait(800);
  const off = await drawn();
  await F(() => { const r = window.atlas.app.renderer; r.settings.labels.islands = true; r.settings.labels.countries = false; r.requestRender(); });
  await wait(800);
  const noCountries = await drawn();
  await F(() => { const r = window.atlas.app.renderer; r.settings.labels.countries = true; r.requestRender(); });
  check(!off.includes('Sardinia') && !noCountries.includes('Sardinia'), `Islands off: ${off.includes('Sardinia') ? 'Sardinia still there' : 'gone'}; country names off: ${noCountries.includes('Sardinia') ? 'Sardinia still there' : 'gone'}${style.island ? ` (island colour ${style.island})` : ''}`);

  // 8000 BC: the names stay, and Life in the past tells Sardinia from Madagascar.
  await page.waitForFunction(() => window.atlas.then, null, { timeout: 20000 }).catch(() => {});
  await F(() => window.atlas.then.set(-8000));
  await page.waitForFunction(() => window.atlas.then.info?.loaded && window.atlas.then.polityAt(9, 40), null, { timeout: 20000 }).catch(() => {});
  const polities = await F(() => [window.atlas.then.polityAt(9, 40), window.atlas.then.polityAt(46.9, -19.5)]);
  // Closer in, with room for the Balearic Islands' name (a group, in capitals) beside Sardinia's.
  await goTo(6, 40, 6.5);
  await page.waitForFunction(() => window.atlas.app.renderer.labels.drawn.some((d) => d.text === 'Sardinia'), null, { timeout: 5000 }).catch(() => {});
  const past = await drawn();
  check(past.includes('Sardinia') && past.some((n) => n === 'BALEARIC ISLANDS' || n === 'Mallorca'), `in 8000 BC the map still names the islands: ${past.filter((n) => /Sardinia|Corsica|BALEARIC|Mallorca|Menorca|Sicily/.test(n)).join(', ')}`);
  await goTo(9, 40.1, 5.5);
  await F(() => window.atlas.app.activate('life-past'));
  await page.waitForFunction(() => window.atlas.app.instance('life-past')?.ready, null, { timeout: 20000 }).catch(() => {});
  await wait(1200);
  await tapAt(9.05, 40.0);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const sard = await cardText();
  await F(() => window.atlas.shell.card.hide());
  await goTo(46.9, -19.5, 4.5);
  await tapAt(46.9, -19.5);
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const mada = await cardText();
  await F(() => window.atlas.shell.card.hide());
  check(polities[0] && polities[0] === polities[1] && /Prehistoric Sardinia/.test(sard) && !/Island hunter-gatherers|Madagascar/.test(sard) && /Island hunter-gatherers/.test(mada) && !/Sardinia/.test(mada),
    `8000 BC, both "${polities[0]}": Sardinia ${sard.slice(0, 140)}… / Madagascar ${mada.slice(0, 120)}…`);
  await F(() => window.atlas.app.deactivate('life-past'));
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 87. Animals we tamed and bred and the Dog breeds map (v0.77.0), on a phone. Explore → Time travel → Animals we
// tamed and bred lists its stories with two buttons for its map filters, and a story opens with its bar. Dog breeds:
// the legend counts the breeds by group; a breed's card says where, since when and what it was bred for, how it
// changed and the breeds it came from (a tap on one opens its card); at 1800 the map has fewer breeds; the search
// finds a breed. Where animals were tamed: its legend, and a site's card opens its story. The quizzes Which breed is
// this?, Where is this breed from? and What was it bred for?, and Pin it's dog breeds pack.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,40,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1200); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  // A dot of a filter's crowd, wherever the crowd moved it.
  const tapDot = async (layer, id) => { const sp = await F(([layer, id]) => { const l = window.atlas.app.instance(layer), p = l?.state.crowd?.placed.find((d) => d.it.id === id), rect = window.atlas.app.renderer.canvasRect(); return p && { x: rect.left + p.x, y: rect.top + p.y }; }, [layer, id]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Animals we tamed and bred/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };

  // The picker: every story, and the two filters; a story opens.
  await openPicker();
  const idx = await F(() => fetch('data/breeds/index.json').then((r) => r.json()));
  const list = idx.conflicts ?? idx.stories ?? [];
  const pk = await F(() => ({ cards: [...document.querySelectorAll('.war-card')].map((c) => c.dataset.war), filters: [...document.querySelectorAll('[data-filter]')].map((b) => b.dataset.filter) }));
  check(list.length >= 12 && pk.cards.length === list.length && pk.filters.join() === 'dog-breeds,horse-breeds,pack-breeds,tamed', `the Animals we tamed and bred picker: ${pk.cards.length} stories (${list.length} in the index); filters ${pk.filters.join(', ')}`);
  const first = list.find((s) => s.id === 'wolf-to-dog') ?? list[0];
  await F((id) => document.querySelector(`.war-card[data-war="${id}"]`)?.click(), first?.id);
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'breeds' && bar.title.length > 3, `a story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);

  // Dog breeds, from the picker's button: the legend, a breed's card and the breed it came from.
  await openPicker();
  await F(() => document.querySelector('[data-filter="dog-breeds"]')?.click());
  await ready('dog-breeds');
  const d1 = await state('dog-breeds');
  const atlas = await F(() => fetch('data/breeds-atlas/dog.json').then((r) => r.json()));
  const n0 = Number(/^(\d+)/.exec(d1?.legend.title ?? '')?.[1] ?? 0);
  check(!d1?.error && /^\d+ dog breeds$/.test(d1?.legend.title ?? '') && n0 === atlas.breeds.length && n0 >= 350 && d1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= 10 && d1.legend.items.some((i) => /^Hollow: lost breeds/.test(i.label)),
    `Dog breeds: ${d1?.legend.title}; ${d1?.legend.items.map((i) => i.label).join(', ')}`);
  const byId = new Map(atlas.breeds.map((b) => [b.id, b]));
  const kid = atlas.breeds.find((b) => b.wp >= 30 && b.pa?.some((p) => byId.has(p)) && b.s !== 'lost');
  const parent = byId.get(kid?.pa.find((p) => byId.has(p)));
  await goTo(kid?.at[0] ?? 0, kid?.at[1] ?? 50, 9);
  await tapDot('dog-breeds', kid?.id);
  await wait(800);
  const c1 = await card();
  check(!!kid && c1.includes(kid.n[0]) && /Where/.test(c1) && /Since/.test(c1) && /Bred for/.test(c1) && /How it changed:/.test(c1) && /Wikipedia/.test(c1) && c1.includes(`← ${parent?.n[0]}`),
    `${kid?.n[0]}'s card: ${c1.slice(0, 200)}…`);
  await F((name) => [...document.querySelectorAll('.country-card:not([hidden]) button, .country-card:not([hidden]) a')].find((b) => b.textContent === `← ${name}`)?.click(), parent?.n[0]);
  await wait(600);
  const c2 = await card();
  const sel = await F(() => window.atlas.app.instance('dog-breeds')?.state.sel);
  check(c2.includes(parent?.n[0] ?? '?') && c2.includes(`→ ${kid?.n[0]}`) && sel === parent?.id, `the breed it came from: ${parent?.n[0]}'s card (${c2.slice(0, 120)}…), its lines drawn (${sel})`);
  await closeCard();
  // At 1800, fewer breeds; the search finds a breed.
  await F(() => window.atlas.then.set(1800));
  await wait(1200);
  const d2 = await state('dog-breeds');
  const n1 = Number(/^(\d+)/.exec(d2?.legend.title ?? '')?.[1] ?? 0);
  const then = atlas.breeds.filter((b) => b.y <= 1800 && (b.l == null || b.l >= 1800)).length;
  check(/^\d+ dog breeds by 1800$/.test(d2?.legend.title ?? '') && n1 > 20 && n1 < n0 && Math.abs(n1 - then) <= then * 0.1, `at 1800: ${d2?.legend.title} (${then} begun and not lost by then)`);
  await F(() => window.atlas.then.set(null));
  await wait(800);
  const hits = await F(() => { const l = window.atlas.app.instance('dog-breeds'); return l.def.search((s) => (s && /^akita/i.test(s) ? 90 : 0), l, 'en').map((h) => `${h.label} · ${h.sub}`); });
  check(hits.length >= 1 && /Japan/.test(hits.join()), `the search finds the Akita: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('dog-breeds'));

  // Where animals were tamed, from the picker's other button: a site's card opens its story.
  await openPicker();
  await F(() => document.querySelector('[data-filter="tamed"]')?.click());
  await ready('tamed');
  const t1 = await state('tamed');
  const items = await F(() => fetch('data/breeds/items.json').then((r) => r.json()).then((j) => j.items));
  const site = items.find((x) => x.id === 'bonn-oberkassel') ?? items.find((x) => x.type === 'site');
  await goTo(site.at[0], site.at[1], 40);
  await tapAt(site.at[0], site.at[1]);
  await wait(800);
  const c3 = await card();
  check(!t1?.error && /^\d+ places in the story of tamed animals$/.test(t1?.legend.title ?? '') && Number(/^\d+/.exec(t1?.legend.title ?? '')?.[0]) >= 300 && t1.legend.items.length >= 15
    && c3.includes(site.name.en) && /Open its story/.test(c3),
    `Where animals were tamed: ${t1?.legend.title}, ${t1?.legend.items.length} animals; ${site.name.en}: ${c3.slice(0, 120)}…`);
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /Open its story/.test(b.textContent))?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar2 = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar2.mode === 'breeds' && bar2.title.length > 3, `"Open its story" opens ${site.name.en}'s story (${bar2.title})`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);
  await closeCard();
  // A breed of the stories: "On the Dog breeds map" opens that map with the breed chosen.
  const br = items.find((x) => x.type === 'breed' && x.cat === 'dog' && byId.has(x.id));
  await goTo(br.at[0], br.at[1], 9);
  if (!(await tapDot('tamed', br.id))) await tapAt(br.at[0], br.at[1]);
  await wait(800);
  const c4 = await card();
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /On the Dog breeds map/.test(b.textContent))?.click());
  await ready('dog-breeds');
  await wait(1500);
  const sel2 = await F(() => window.atlas.app.instance('dog-breeds')?.state.sel);
  check(c4.includes(br.name.en) && /On the Dog breeds map/.test(c4) && sel2 === br.id, `${br.name.en}'s card in the stories: "On the Dog breeds map" opens that map with it chosen (${sel2})`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('dog-breeds'));
  await F(() => window.atlas.app.deactivate('tamed'));

  // The quizzes.
  for (const kind of ['breed', 'breedfrom', 'breedjob']) {
    await F((k) => window.atlas.learn.startQuiz(k, 'world'), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', img: !!document.querySelector('.learn-card .quiz-img'), opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(400);
    const fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && (kind === 'breed' ? !q.item && q.img : !!q.item) && /Bred for: /.test(fb), `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')}) → ${fb.slice(0, 90)}`);
    await F(() => window.atlas.learn.stopQuiz?.());
    await wait(300);
  }

  // Pin it's dog breeds pack.
  await F(() => window.atlas.play.pin.start({ pack: 'dogs' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return i && { pack: i.pack, place: i.place?.[0] }; });
  const pins = await F(() => fetch('data/play/pins.json').then((r) => r.json()).then((j) => (j.packs ?? j).dogs?.length ?? 0));
  check(pin?.pack === 'dogs' && !!pin.place && pins >= 150, `Pin it, dog breeds: ${pins} breeds; first "${pin?.place}"`);
  await F(() => window.atlas.play.pin.stop?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 88. Horses and pack animals (v0.78.0), on a phone. Horse breeds, from the picker's button: the legend counts the
// breeds by group, a breed's card says where, since when and what it was bred for and links the breed it came from,
// at 1000 BC there are fewer, the search finds the Akhal-Teke. Donkey, camel, llama and reindeer breeds: the legend
// counts its groups and a breed's card opens. A horse story opens with its bar; a horse breed of the stories has "On
// the Horse breeds map". The quizzes Which horse breed is this?, Where is this horse from? and What kind of horse is
// it?, and Pin it's horses pack.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,40,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1200); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const tapDot = async (layer, id) => { const sp = await F(([layer, id]) => { const l = window.atlas.app.instance(layer), p = l?.state.crowd?.placed.find((d) => d.it.id === id), rect = window.atlas.app.renderer.canvasRect(); return p && { x: rect.left + p.x, y: rect.top + p.y }; }, [layer, id]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Animals we tamed and bred/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };

  // Horse breeds: the legend, a breed's card and the breed it came from.
  await openPicker();
  await F(() => document.querySelector('[data-filter="horse-breeds"]')?.click());
  await ready('horse-breeds');
  const h1 = await state('horse-breeds');
  const atlas = await F(() => fetch('data/breeds-atlas/horse.json').then((r) => r.json()));
  const n0 = Number(/^(\d+)/.exec(h1?.legend.title ?? '')?.[1] ?? 0);
  check(!h1?.error && /^\d+ horse breeds$/.test(h1?.legend.title ?? '') && n0 === atlas.breeds.length && n0 >= 200 && h1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= 9,
    `Horse breeds: ${h1?.legend.title}; ${h1?.legend.items.map((i) => i.label).join(', ')}`);
  const byId = new Map(atlas.breeds.map((b) => [b.id, b]));
  const kid = atlas.breeds.filter((b) => b.pa?.some((p) => byId.has(p)) && b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
  const parent = byId.get(kid?.pa.find((p) => byId.has(p)));
  await goTo(kid?.at[0] ?? 0, kid?.at[1] ?? 50, 9);
  await tapDot('horse-breeds', kid?.id);
  await wait(800);
  const c1 = await card();
  check(!!kid && c1.includes(kid.n[0]) && /Where/.test(c1) && /Since/.test(c1) && /Bred for/.test(c1) && /How it changed:/.test(c1) && c1.includes(`← ${parent?.n[0]}`),
    `${kid?.n[0]}'s card: ${c1.slice(0, 200)}…`);
  await F((name) => [...document.querySelectorAll('.country-card:not([hidden]) button, .country-card:not([hidden]) a')].find((b) => b.textContent === `← ${name}`)?.click(), parent?.n[0]);
  await wait(600);
  const c2 = await card();
  const sel = await F(() => window.atlas.app.instance('horse-breeds')?.state.sel);
  check(c2.includes(parent?.n[0] ?? '?') && sel === parent?.id, `the breed it came from: ${parent?.n[0]}'s card (${c2.slice(0, 120)}…), chosen (${sel})`);
  await closeCard();
  await F(() => window.atlas.then.set(-1000));
  await wait(1200);
  const h2 = await state('horse-breeds');
  const n1 = Number(/^(\d+)/.exec(h2?.legend.title ?? '')?.[1] ?? 0);
  const then = atlas.breeds.filter((b) => b.y <= -1000 && (b.l == null || b.l >= -1000)).length;
  check(/^\d+ horse breeds by 1,?000 BC$/.test(h2?.legend.title ?? '') && n1 < n0 && Math.abs(n1 - then) <= Math.max(2, then * 0.1), `at 1000 BC: ${h2?.legend.title} (${then} begun by then)`);
  await F(() => window.atlas.then.set(null));
  await wait(800);
  const hits = await F(() => { const l = window.atlas.app.instance('horse-breeds'); return l.def.search((s) => (s && /^akhal/i.test(s) ? 90 : 0), l, 'en').map((h) => `${h.label} · ${h.sub}`); });
  check(hits.length >= 1 && /Turkmenistan/.test(hits.join()), `the search finds the Akhal-Teke: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('horse-breeds'));

  // Donkey, camel, llama and reindeer breeds.
  await openPicker();
  await F(() => document.querySelector('[data-filter="pack-breeds"]')?.click());
  await ready('pack-breeds');
  const p1 = await state('pack-breeds');
  const pack = await F(() => fetch('data/breeds-atlas/pack.json').then((r) => r.json()));
  const pb = pack.breeds.filter((b) => b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
  await goTo(pb.at[0], pb.at[1], 9);
  if (!(await tapDot('pack-breeds', pb.id))) await tapAt(pb.at[0], pb.at[1]);
  await wait(800);
  const c3 = await card();
  check(!p1?.error && /^\d+ breeds of pack animals$/.test(p1?.legend.title ?? '') && Number(/^\d+/.exec(p1?.legend.title ?? '')?.[0]) === pack.breeds.length && p1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= 6
    && c3.includes(pb.n[0]) && /Bred for/.test(c3),
    `Pack animals: ${p1?.legend.title}; ${p1?.legend.items.map((i) => i.label).join(', ')}; ${pb.n[0]}: ${c3.slice(0, 120)}…`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('pack-breeds'));

  // A horse story, and a horse breed of the stories on the Horse breeds map.
  await openPicker();
  await F(() => document.querySelector('.war-card[data-war="taming-the-horse"]')?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'breeds' && /horse/i.test(bar.title), `a horse story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);
  await openPicker();
  await F(() => document.querySelector('[data-filter="tamed"]')?.click());
  await ready('tamed');
  await wait(1500);
  const items = await F(() => fetch('data/breeds/items.json').then((r) => r.json()).then((j) => j.items));
  const br = items.find((x) => x.type === 'breed' && x.cat === 'horse' && byId.has(x.id) && x.id === 'akhal-teke') ?? items.find((x) => x.type === 'breed' && x.cat === 'horse' && byId.has(x.id));
  await goTo(br.at[0], br.at[1], 9);
  if (!(await tapDot('tamed', br.id))) await tapAt(br.at[0], br.at[1]);
  await wait(800);
  const c4 = await card();
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /On the Horse breeds map/.test(b.textContent))?.click());
  await ready('horse-breeds');
  await wait(1500);
  const sel2 = await F(() => window.atlas.app.instance('horse-breeds')?.state.sel);
  check(c4.includes(br.name.en) && /On the Horse breeds map/.test(c4) && sel2 === br.id, `${br.name.en}'s card in the stories: "On the Horse breeds map" opens that map with it chosen (${sel2})`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('horse-breeds'));
  await F(() => window.atlas.app.deactivate('tamed'));

  // The quizzes.
  for (const kind of ['horse', 'horsefrom', 'horsejob']) {
    await F((k) => window.atlas.learn.startQuiz(k, 'world'), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', img: !!document.querySelector('.learn-card .quiz-img'), opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(400);
    const fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && (kind === 'horse' ? !q.item && q.img : !!q.item) && /Bred for: /.test(fb), `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')}) → ${fb.slice(0, 90)}`);
    await F(() => window.atlas.learn.stopQuiz?.());
    await wait(300);
  }

  // Pin it's horses pack.
  await F(() => window.atlas.play.pin.start({ pack: 'horses' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return i && { pack: i.pack, place: i.place?.[0] }; });
  const pins = await F(() => fetch('data/play/pins.json').then((r) => r.json()).then((j) => (j.packs ?? j).horses?.length ?? 0));
  check(pin?.pack === 'horses' && !!pin.place && pins >= 100, `Pin it, horses and pack animals: ${pins} breeds; first "${pin?.place}"`);
  await F(() => window.atlas.play.pin.stop?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

// 89. Farm animals (v0.79.0), on a phone. Cattle breeds, from the picker's button: the legend counts the breeds by
// group, a breed's card says where, since when and what it was bred for and links the breed it came from, at 1000 BC
// there are fewer, the search finds the Hereford. Sheep and goat breeds, and pig and poultry breeds: the legend counts
// its groups and a breed's card opens. A farm story opens with its bar; a cattle breed of the stories has "On the
// Cattle breeds map". The quizzes Which farm breed is this?, Where is this farm breed from? and What kind of farm breed
// is it?, and Pin it's farm pack.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,40,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1200); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const tapDot = async (layer, id) => { const sp = await F(([layer, id]) => { const l = window.atlas.app.instance(layer), p = l?.state.crowd?.placed.find((d) => d.it.id === id), rect = window.atlas.app.renderer.canvasRect(); return p && { x: rect.left + p.x, y: rect.top + p.y }; }, [layer, id]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Animals we tamed and bred/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };

  // Cattle breeds: the legend, a breed's card and the breed it came from.
  await openPicker();
  await F(() => document.querySelector('[data-filter="cattle-breeds"]')?.click());
  await ready('cattle-breeds');
  const h1 = await state('cattle-breeds');
  const atlas = await F(() => fetch('data/breeds-atlas/cattle.json').then((r) => r.json()));
  const n0 = Number(/^(\d+)/.exec(h1?.legend.title ?? '')?.[1] ?? 0);
  check(!h1?.error && /^\d+ cattle breeds$/.test(h1?.legend.title ?? '') && n0 === atlas.breeds.length && n0 >= 180 && h1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= 9,
    `Cattle breeds: ${h1?.legend.title}; ${h1?.legend.items.map((i) => i.label).join(', ')}`);
  const byId = new Map(atlas.breeds.map((b) => [b.id, b]));
  const kid = atlas.breeds.filter((b) => b.pa?.some((p) => byId.has(p)) && b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
  const parent = byId.get(kid?.pa.find((p) => byId.has(p)));
  await goTo(kid?.at[0] ?? 0, kid?.at[1] ?? 50, 9);
  await tapDot('cattle-breeds', kid?.id);
  await wait(800);
  const c1 = await card();
  check(!!kid && c1.includes(kid.n[0]) && /Where/.test(c1) && /Since/.test(c1) && /Bred for/.test(c1) && /How it changed:/.test(c1) && c1.includes(`← ${parent?.n[0]}`),
    `${kid?.n[0]}'s card: ${c1.slice(0, 200)}…`);
  await F((name) => [...document.querySelectorAll('.country-card:not([hidden]) button, .country-card:not([hidden]) a')].find((b) => b.textContent === `← ${name}`)?.click(), parent?.n[0]);
  await wait(600);
  const c2 = await card();
  const sel = await F(() => window.atlas.app.instance('cattle-breeds')?.state.sel);
  check(c2.includes(parent?.n[0] ?? '?') && sel === parent?.id, `the breed it came from: ${parent?.n[0]}'s card (${c2.slice(0, 120)}…), chosen (${sel})`);
  await closeCard();
  // The political map's "At a past date" option is only in the legend at a past date (v0.79.0).
  // (On a phone the legend starts folded, and draws its body only when opened.)
  const legendOpen = (open) => F((open) => { const l = document.querySelector('.legend'); if (l && l.classList.contains('collapsed') === open) l.querySelector('.legend-toggle')?.click(); }, open);
  const pastOpt = () => F(() => [...document.querySelectorAll('.lg-opt-label')].some((e) => e.textContent === 'At a past date'));
  await legendOpen(true);
  await wait(500);
  const opt0 = await pastOpt();
  await F(() => window.atlas.then.set(-1000));
  await wait(1200);
  const opt1 = await pastOpt();
  await legendOpen(false);
  check(!opt0 && opt1, `the political map's "At a past date" option: today ${opt0 ? 'shown' : 'left out'}, at 1000 BC ${opt1 ? 'shown' : 'left out'}`);
  const h2 = await state('cattle-breeds');
  const n1 = Number(/^(\d+)/.exec(h2?.legend.title ?? '')?.[1] ?? 0);
  const then = atlas.breeds.filter((b) => b.y <= -1000 && (b.l == null || b.l >= -1000)).length;
  check(/^\d+ cattle breeds by 1,?000 BC$/.test(h2?.legend.title ?? '') && n1 < n0 && Math.abs(n1 - then) <= Math.max(2, then * 0.1), `at 1000 BC: ${h2?.legend.title} (${then} begun by then)`);
  await F(() => window.atlas.then.set(null));
  await wait(800);
  const hits = await F(() => { const l = window.atlas.app.instance('cattle-breeds'); return l.def.search((s) => (s && /^hereford/i.test(s) ? 90 : 0), l, 'en').map((h) => `${h.label} · ${h.sub}`); });
  check(hits.length >= 1 && /United Kingdom|England/.test(hits.join()), `the search finds the Hereford: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('cattle-breeds'));

  // Sheep and goat breeds, and pig and poultry breeds.
  for (const [id, file, title, groups] of [['sheep-breeds', 'sheep', /^\d+ sheep and goat breeds$/, 9], ['farmyard-breeds', 'farmyard', /^\d+ pig and poultry breeds$/, 8]]) {
    await openPicker();
    await F((id) => document.querySelector(`[data-filter="${id}"]`)?.click(), id);
    await ready(id);
    const p1 = await state(id);
    const doc = await F((f) => fetch(`data/breeds-atlas/${f}.json`).then((r) => r.json()), file);
    const pb = doc.breeds.filter((b) => b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
    await goTo(pb.at[0], pb.at[1], 9);
    if (!(await tapDot(id, pb.id))) await tapAt(pb.at[0], pb.at[1]);
    await wait(800);
    const c3 = await card();
    check(!p1?.error && title.test(p1?.legend.title ?? '') && Number(/^\d+/.exec(p1?.legend.title ?? '')?.[0]) === doc.breeds.length && doc.breeds.length >= 150 && p1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= groups
      && c3.includes(pb.n[0]) && /Bred for/.test(c3),
      `${id}: ${p1?.legend.title}; ${p1?.legend.items.map((i) => i.label).join(', ')}; ${pb.n[0]}: ${c3.slice(0, 120)}…`);
    await closeCard();
    await F((id) => window.atlas.app.deactivate(id), id);
  }

  // A farm story, and a cattle breed of the stories on the Cattle breeds map.
  await openPicker();
  await F(() => document.querySelector('.war-card[data-war="from-aurochs-to-cattle"]')?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'breeds' && /aurochs|cattle|bull/i.test(bar.title), `a farm story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);
  await openPicker();
  await F(() => document.querySelector('[data-filter="tamed"]')?.click());
  await ready('tamed');
  await wait(1500);
  const items = await F(() => fetch('data/breeds/items.json').then((r) => r.json()).then((j) => j.items));
  const br = items.find((x) => x.type === 'breed' && x.cat === 'cattle' && byId.has(x.id) && x.id === 'hereford') ?? items.find((x) => x.type === 'breed' && x.cat === 'cattle' && byId.has(x.id));
  await goTo(br.at[0], br.at[1], 9);
  if (!(await tapDot('tamed', br.id))) await tapAt(br.at[0], br.at[1]);
  await wait(800);
  const c4 = await card();
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /On the Cattle breeds map/.test(b.textContent))?.click());
  await ready('cattle-breeds');
  await wait(1500);
  const sel2 = await F(() => window.atlas.app.instance('cattle-breeds')?.state.sel);
  check(c4.includes(br.name.en) && /On the Cattle breeds map/.test(c4) && sel2 === br.id, `${br.name.en}'s card in the stories: "On the Cattle breeds map" opens that map with it chosen (${sel2})`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('cattle-breeds'));
  await F(() => window.atlas.app.deactivate('tamed'));

  // The quizzes.
  for (const kind of ['farm', 'farmfrom', 'farmjob']) {
    await F((k) => window.atlas.learn.startQuiz(k, 'world'), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', img: !!document.querySelector('.learn-card .quiz-img'), opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(400);
    const fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && (kind === 'farm' ? !q.item && q.img : !!q.item) && /Bred for: /.test(fb), `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')}) → ${fb.slice(0, 90)}`);
    await F(() => window.atlas.learn.stopQuiz?.());
    await wait(300);
  }

  // Pin it's farm pack.
  await F(() => window.atlas.play.pin.start({ pack: 'farm' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return i && { pack: i.pack, place: i.place?.[0] }; });
  const pins = await F(() => fetch('data/play/pins.json').then((r) => r.json()).then((j) => (j.packs ?? j).farm?.length ?? 0));
  check(pin?.pack === 'farm' && !!pin.place && pins >= 100, `Pin it, farm animals: ${pins} breeds; first "${pin?.place}"`);
  await F(() => window.atlas.play.pin.stop?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}
// 90. Pets and the science of breeding (v0.80.0), on a phone. Cat breeds, from the picker's button: the legend counts
// the breeds by group, a breed's card says where, since when and what it was bred for and links the breed it came from,
// at 1900 there are fewer, the search finds the Maine Coon. Rabbit and small-pet breeds, pigeon and cage-bird breeds,
// and goldfish, koi and bred fish: the legend counts its groups and a breed's card opens. A pet story opens with its
// bar; a cat breed of the stories has "On the Cat breeds map". The quizzes Which pet breed is this?, Where is this pet
// breed from? and What kind of pet breed is it?, and Pin it's pets pack.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,40,1.4&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const goTo = async (lon, lat, z) => { await F(([lon, lat, z]) => { const r = window.atlas.app.renderer; r.view.flyTo({ lon, lat, zoom: z }, 0); r.requestRender(); }, [lon, lat, z]); await wait(1200); };
  const tapAt = async (lon, lat) => { const sp = await F(([lon, lat]) => { const r = window.atlas.app.renderer, p = r.view.project(lon, lat), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; }, [lon, lat]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const tapDot = async (layer, id) => { const sp = await F(([layer, id]) => { const l = window.atlas.app.instance(layer), p = l?.state.crowd?.placed.find((d) => d.it.id === id), rect = window.atlas.app.renderer.canvasRect(); return p && { x: rect.left + p.x, y: rect.top + p.y }; }, [layer, id]); if (sp) await page.touchscreen.tap(sp.x, sp.y); return !!sp; };
  const card = () => F(() => document.querySelector('.country-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  const closeCard = () => F(() => { document.querySelector('.country-card:not([hidden]) .card-close')?.click(); window.atlas.shell.card.hide(); });
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});
  const state = (id) => F((id) => { const l = window.atlas.app.instance(id); return l ? { error: l.error ?? l.state.error ?? null, options: { ...l.options }, legend: l.def.legend(l) } : null; }, id);
  const openPicker = async () => {
    await page.tap('[data-dock="explore"]'); await wait(250); await page.tap('.menu [data-menu="time"]'); await wait(300);
    await F(() => [...document.querySelectorAll('.mode-card')].find((c) => /Animals we tamed and bred/.test(c.textContent))?.click());
    await page.waitForSelector('.war-card', { timeout: 15000 }).catch(() => {});
  };

  // Cat breeds: the legend, a breed's card and the breed it came from.
  await openPicker();
  await F(() => document.querySelector('[data-filter="cat-breeds"]')?.click());
  await ready('cat-breeds');
  const h1 = await state('cat-breeds');
  const atlas = await F(() => fetch('data/breeds-atlas/cat.json').then((r) => r.json()));
  const n0 = Number(/^(\d+)/.exec(h1?.legend.title ?? '')?.[1] ?? 0);
  check(!h1?.error && /^\d+ cat breeds$/.test(h1?.legend.title ?? '') && n0 === atlas.breeds.length && n0 >= 85 && h1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= 6,
    `Cat breeds: ${h1?.legend.title}; ${h1?.legend.items.map((i) => i.label).join(', ')}`);
  const byId = new Map(atlas.breeds.map((b) => [b.id, b]));
  const kid = atlas.breeds.filter((b) => b.pa?.some((p) => byId.has(p)) && b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
  const parent = byId.get(kid?.pa.find((p) => byId.has(p)));
  await goTo(kid?.at[0] ?? 0, kid?.at[1] ?? 50, 9);
  if (!(await tapDot('cat-breeds', kid?.id))) await tapAt(kid?.at[0] ?? 0, kid?.at[1] ?? 50);
  await wait(800);
  const c1 = await card();
  check(!!kid && c1.includes(kid.n[0]) && /Where/.test(c1) && /Since/.test(c1) && /Bred for/.test(c1) && /How it changed:/.test(c1) && c1.includes(`← ${parent?.n[0]}`),
    `${kid?.n[0]}'s card: ${c1.slice(0, 200)}…`);
  await F((name) => [...document.querySelectorAll('.country-card:not([hidden]) button, .country-card:not([hidden]) a')].find((b) => b.textContent === `← ${name}`)?.click(), parent?.n[0]);
  await wait(600);
  const c2 = await card();
  const sel = await F(() => window.atlas.app.instance('cat-breeds')?.state.sel);
  check(c2.includes(parent?.n[0] ?? '?') && sel === parent?.id, `the breed it came from: ${parent?.n[0]}'s card (${c2.slice(0, 120)}…), chosen (${sel})`);
  await closeCard();
  await F(() => window.atlas.then.set(1900));
  await wait(1200);
  const h2 = await state('cat-breeds');
  const n1 = Number(/^(\d+)/.exec(h2?.legend.title ?? '')?.[1] ?? 0);
  const then = atlas.breeds.filter((b) => b.y <= 1900 && (b.l == null || b.l >= 1900)).length;
  check(/^\d+ cat breeds by 1900$/.test(h2?.legend.title ?? '') && n1 < n0 && Math.abs(n1 - then) <= Math.max(2, then * 0.1), `at 1900: ${h2?.legend.title} (${then} begun by then)`);
  await F(() => window.atlas.then.set(null));
  await wait(800);
  const hits = await F(() => { const l = window.atlas.app.instance('cat-breeds'); return l.def.search((s) => (s && /^maine coon/i.test(s) ? 90 : 0), l, 'en').map((h) => `${h.label} · ${h.sub}`); });
  check(hits.length >= 1 && /United States|Maine/.test(hits.join()), `the search finds the Maine Coon: ${hits.join(' | ')}`);
  await F(() => window.atlas.app.deactivate('cat-breeds'));

  // Rabbit and small-pet breeds, pigeon and cage-bird breeds, and goldfish, koi and bred fish.
  for (const [id, file, title, groups, least] of [['smallpet-breeds', 'smallpet', /^\d+ rabbit and small-pet breeds$/, 5, 80], ['bird-breeds', 'bird', /^\d+ pigeon and cage-bird breeds$/, 6, 110], ['fish-breeds', 'fish', /^\d+ goldfish, koi and bred fish$/, 4, 60]]) {
    await openPicker();
    await F((id) => document.querySelector(`[data-filter="${id}"]`)?.click(), id);
    await ready(id);
    const p1 = await state(id);
    const doc = await F((f) => fetch(`data/breeds-atlas/${f}.json`).then((r) => r.json()), file);
    const pb = doc.breeds.filter((b) => b.s !== 'lost').sort((a, b) => b.wp - a.wp)[0];
    await goTo(pb.at[0], pb.at[1], 9);
    if (!(await tapDot(id, pb.id))) await tapAt(pb.at[0], pb.at[1]);
    await wait(800);
    const c3 = await card();
    check(!p1?.error && title.test(p1?.legend.title ?? '') && Number(/^\d+/.exec(p1?.legend.title ?? '')?.[0]) === doc.breeds.length && doc.breeds.length >= least && p1.legend.items.filter((i) => /\(\d+\)$/.test(i.label)).length >= groups
      && c3.includes(pb.n[0]) && /Bred for/.test(c3),
      `${id}: ${p1?.legend.title}; ${p1?.legend.items.map((i) => i.label).join(', ')}; ${pb.n[0]}: ${c3.slice(0, 120)}…`);
    await closeCard();
    await F((id) => window.atlas.app.deactivate(id), id);
  }

  // A pet story, and a cat breed of the stories on the Cat breeds map.
  await openPicker();
  await F(() => document.querySelector('.war-card[data-war="cats-who-tamed-themselves"]')?.click());
  await page.waitForSelector('.warbar', { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const bar = await F(() => ({ mode: window.atlas.app.mode, title: document.querySelector('.warbar .wb-title')?.textContent ?? '' }));
  check(bar.mode === 'breeds' && /wildcat|granary|cat/i.test(bar.title), `a pet story opens: ${bar.mode}, "${bar.title}"`);
  await F(() => document.querySelector('.warbar .wb-exit')?.click());
  await wait(1500);
  await openPicker();
  await F(() => document.querySelector('[data-filter="tamed"]')?.click());
  await ready('tamed');
  await wait(1500);
  const items = await F(() => fetch('data/breeds/items.json').then((r) => r.json()).then((j) => j.items));
  const br = items.find((x) => x.type === 'breed' && x.cat === 'cat' && x.id === 'maine-coon') ?? items.find((x) => x.type === 'breed' && x.cat === 'cat' && byId.has(x.id));
  await goTo(br.at[0], br.at[1], 9);
  if (!(await tapDot('tamed', br.id))) await tapAt(br.at[0], br.at[1]);
  await wait(800);
  const c4 = await card();
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) button')].find((b) => /On the Cat breeds map/.test(b.textContent))?.click());
  await ready('cat-breeds');
  await wait(1500);
  const sel2 = await F(() => window.atlas.app.instance('cat-breeds')?.state.sel);
  check(c4.includes(br.name.en) && /On the Cat breeds map/.test(c4) && sel2 === br.id, `${br.name.en}'s card in the stories: "On the Cat breeds map" opens that map with it chosen (${sel2})`);
  await closeCard();
  await F(() => window.atlas.app.deactivate('cat-breeds'));
  await F(() => window.atlas.app.deactivate('tamed'));

  // The quizzes.
  for (const kind of ['pet', 'petfrom', 'petjob']) {
    await F((k) => window.atlas.learn.startQuiz(k, 'world'), kind);
    await page.waitForSelector('.learn-card:not([hidden]) .quiz-opt', { timeout: 30000 }).catch(() => {});
    const q = await F(() => ({ head: document.querySelector('.learn-card .tool-head')?.textContent ?? '', q: document.querySelector('.learn-card .quiz-q')?.textContent ?? '', item: document.querySelector('.learn-card .quiz-item')?.textContent ?? '', img: !!document.querySelector('.learn-card .quiz-img'), opts: [...document.querySelectorAll('.learn-card .quiz-opt')].map((b) => b.textContent) }));
    await F(() => document.querySelector('.learn-card .quiz-opt')?.click());
    await wait(400);
    const fb = await F(() => document.querySelector('.learn-card .quiz-fb')?.textContent ?? '');
    check(/1\/10/.test(q.head) && q.opts.length === 4 && new Set(q.opts).size === 4 && (kind === 'pet' ? !q.item && q.img : !!q.item) && /Bred for: /.test(fb), `quiz "${kind}": ${q.q} ${q.item} (${q.opts.join(' / ')}) → ${fb.slice(0, 90)}`);
    await F(() => window.atlas.learn.stopQuiz?.());
    await wait(300);
  }

  // Pin it's pets pack.
  await F(() => window.atlas.play.pin.start({ pack: 'pets' }));
  await page.waitForFunction(() => !!window.atlas.play.pin.info, null, { timeout: 15000 }).catch(() => {});
  const pin = await F(() => { const i = window.atlas.play.pin.info; return i && { pack: i.pack, place: i.place?.[0] }; });
  const pins = await F(() => fetch('data/play/pins.json').then((r) => r.json()).then((j) => (j.packs ?? j).pets?.length ?? 0));
  check(pin?.pack === 'pets' && !!pin.place && pins >= 200, `Pin it, pets: ${pins} breeds; first "${pin?.place}"`);
  await F(() => window.atlas.play.pin.stop?.());
  check(!errors.length, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await ctx.close();
}
// 91. How the seasons work (v0.81.0), on a phone. From the Explore menu: the panel opens with the Seasons filter on
// (its legend a date with the year's player). Step by step: the tilt, June (north summer, the Sun over 23.4° N),
// December (the other way round), and in the tropics Singapore's day stays near 12 hours and its warmth within a few
// degrees (wet and dry seasons), inland Yakutsk swings by tens of degrees, Longyearbyen has no day in December, and
// with no tilt the Sun stays over the equator. A tap on the globe picks a place; the slider, the player and the tilt
// move things; closing puts the filter away. On its own the filter colours by temperature and its tap rows say so;
// the search finds it.
{
  const { page, errors } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=0,20,1&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const info = () => F(() => JSON.parse(JSON.stringify(window.atlas.seasons.info)));
  const chips = () => F(() => [...document.querySelectorAll('.seasons .ss-chip')].map((c) => c.textContent).join(' / '));
  const click = (sel) => F((sel) => document.querySelector(sel)?.click(), sel);
  const ready = (id, ms = 30000) => page.waitForFunction((id) => { const l = window.atlas.app.instance(id); return l?.ready || l?.error; }, id, { timeout: ms }).catch(() => {});

  await F(() => window.__menu('How the seasons work'));
  await page.waitForSelector('.seasons [data-seasons="orbit"]', { timeout: 15000 }).catch(() => {});
  await ready('seasons');
  const leg0 = await F(() => { const l = window.atlas.app.instance('seasons'); return l ? { title: l.def.legend(l).title, player: !!l.def.legend(l).player, error: l.error ?? null } : null; });
  const i0 = await info();
  check(i0.open && !leg0?.error && /\d/.test(leg0?.title ?? '') && leg0?.player && i0.orbit > 0 && i0.show === 'seasons', `the panel opens with the Seasons filter: legend "${leg0?.title}", player ${leg0?.player}, orbit drawn ${i0.orbit}×`);

  // Step by step.
  await click('.seasons [data-seasons="start"]'); await wait(400);
  const s1 = await info();
  await click('.seasons [data-seasons="next"]'); await wait(500);
  const s2 = await info(), c2 = await chips();
  check(s1.step === 'tilt' && s2.step === 'june' && /-06-2[01]$/.test(s2.day) && Math.abs(s2.dec - 23.44) < 0.05 && /North: summer/.test(c2) && /South: winter/.test(c2), `June: ${s2.day}, Sun over ${s2.dec}°, ${c2}`);
  await click('.seasons [data-seasons="next"]'); await wait(500);
  const s3 = await info(), c3 = await chips();
  check(s3.step === 'december' && /-12-2[12]$/.test(s3.day) && Math.abs(s3.dec + 23.44) < 0.05 && /North: winter/.test(c3), `December: ${s3.day}, Sun over ${s3.dec}°, ${c3}`);
  await F(() => window.atlas.seasons.go(5));
  await page.waitForFunction(() => window.atlas.seasons.info.place?.swing != null, null, { timeout: 20000 }).catch(() => {});
  const s6 = await info();
  check(s6.step === 'tropics' && s6.place?.band === 'tropics' && s6.place.day > 12 && s6.place.day < 12.3 && s6.place.swing != null && s6.place.swing < 4 && /wet and dry/.test(s6.place.note) && s6.show === 'temp',
    `the tropics: ${s6.place?.label}, ${s6.place?.day} h of day, a swing of ${s6.place?.swing} °C: "${s6.place?.note.slice(0, 80)}…"`);
  await click('.seasons [data-seasons="next"]'); await wait(600);
  const s7 = await info();
  check(s7.step === 'inland' && s7.place?.label === 'Yakutsk' && s7.place.swing > 40 && /Far from the sea/.test(s7.place.note), `far from the sea: ${s7.place?.label} swings ${s7.place?.swing} °C`);
  await click('.seasons [data-seasons="next"]'); await wait(600);
  const s8 = await info();
  check(s8.step === 'poles' && s8.place?.band === 'polar' && s8.place.day === 0 && s8.place.noon < 0, `the poles: ${s8.place?.label} in December, ${s8.place?.day} h of day, noon Sun ${s8.place?.noon}°`);
  await click('.seasons [data-seasons="next"]'); await wait(600);
  const s9 = await info();
  check(s9.step === 'notilt' && s9.tilt === 0 && Math.abs(s9.dec) < 0.01 && s9.place?.day >= 12 && s9.place.day < 12.7 && s9.show === 'sun', `no tilt: the Sun over ${s9.dec}°, ${s9.place?.day} h of day in ${s9.place?.label} (a little over 12: the air bends the light)`);
  await click('.seasons [data-seasons="next"]'); await wait(400);
  const s10 = await info();
  check(s10.step === null && s10.tilt === 23.44 && (await F(() => !!document.querySelector('.seasons [data-seasons="start"]'))), `done: back to the Earth's tilt (${s10.tilt}°)`);

  // A tap on the globe picks a place (Buenos Aires, near the top of the map).
  await F(() => { const r = window.atlas.app.renderer; r.view.flyTo({ lon: -58.4, lat: -42, zoom: 2.5 }, 0); r.requestRender(); });
  await wait(1200);
  const sp = await F(() => { const r = window.atlas.app.renderer, p = r.view.project(-58.4, -34.6), rect = r.canvasRect(); return p && { x: rect.left + p[0], y: rect.top + p[1] }; });
  if (sp) await page.touchscreen.tap(sp.x, sp.y);
  await wait(800);
  const t1 = await info();
  check(/Argentina|Uruguay/.test(t1.place?.label ?? '') && t1.place.band === 'middle' && t1.open, `a tap picks a place: ${t1.place?.label}, ${t1.place?.season}, the panel still open`);

  // The slider, the player and the tilt.
  await F(() => { const r = document.querySelector('.seasons [data-seasons="slider"]'); r.value = '354'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  const d1 = (await info()).day;
  await F(() => { document.querySelector('.seasons [data-seasons="chart"]').dataset.kept = '1'; });
  await click('.seasons [data-seasons="play"]'); await wait(1600);
  const d2 = (await info()).day;
  // v0.82.1: while the year plays the chart is the same one, drawn at once each time (a new one flashed blank).
  const kept = await F(() => { const c = document.querySelector('.seasons [data-seasons="chart"]'); const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) ink++; return { same: c.dataset.kept === '1', ink }; });
  await click('.seasons [data-seasons="play"]'); await wait(300);
  check(/-12-2[01]$/.test(d1) && d2 !== d1, `the slider goes to ${d1}; playing moves on to ${d2}`);
  check(kept.same && kept.ink > 500, `while it plays the year chart stays drawn, not made again (same: ${kept.same}, ${kept.ink} pixels drawn)`);
  // v0.82.1: "Use my location" says what went wrong, and falls back to the last place found.
  await F(() => { const geo = (ok, fail) => (o) => ({ getCurrentPosition: (a, b) => (ok ? a({ coords: { latitude: 19.43, longitude: -99.13 }, timestamp: Date.now() }) : b(fail)) }); window.__geo = geo;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: geo(false, { code: 2, message: 'Location services are not enabled.' })() }); localStorage.removeItem('atlas-globe:last-place'); });
  await click('.seasons [data-seasons="locate"]'); await wait(600);
  const off1 = await F(() => document.querySelector('.toast')?.textContent ?? '');
  await F(() => Object.defineProperty(navigator, 'geolocation', { configurable: true, value: window.__geo(true)() }));
  await click('.seasons [data-seasons="locate"]'); await wait(800);
  const got = (await info()).place?.label ?? '';
  await F(() => Object.defineProperty(navigator, 'geolocation', { configurable: true, value: window.__geo(false, { code: 3, message: 'Timeout expired' })() }));
  await click('.seasons [data-seasons="locate"]'); await wait(800);
  const off2 = await F(() => document.querySelector('.toast')?.textContent ?? ''), last = (await info()).place?.label ?? '';
  check(/location is turned off/.test(off1) && got === 'Your location' && /took too long/.test(off2) && /last found/.test(off2) && /Mexico/.test(last),
    `Use my location: "${off1}"; found: ${got}; slow: "${off2}" → ${last}`);
  await F(() => { const r = document.querySelector('.seasons [data-seasons="tilt"]'); r.value = '45'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  const k = await info(), note = await F(() => document.querySelector('.seasons .ss-tilt-note')?.textContent ?? '');
  check(k.tilt === 45 && /Tropics at 45/.test(note), `the tilt at ${k.tilt}°: "${note}"`);
  await F(() => window.atlas.seasons.close());
  await wait(500);
  const off = await F(() => ({ on: window.atlas.app.isActive('seasons'), open: window.atlas.seasons.info.open }));
  check(!off.on && !off.open, `closing puts the Seasons filter away (${JSON.stringify(off)})`);

  // On its own: by temperature, the tap's rows; and the search.
  await F(() => window.atlas.app.activate('seasons', { options: { show: 'temp' } }));
  await ready('seasons');
  await wait(1500);
  const solo = await F(() => { const l = window.atlas.app.instance('seasons'); const lg = l.def.legend(l); return { kind: lg.kind, note: lg.note, action: lg.actions?.[0]?.label ?? '', rows: (l.def.pick(129.7, 62, l, 'en') ?? []).map((r) => `${r.label}: ${r.value}`) }; });
  check(solo.kind === 'gradient' && /1991–2020/.test(solo.note ?? '') && /How the seasons work/.test(solo.action) && solo.rows.some((r) => /^This time of year: -?−?\d+\s°C/.test(r)) && solo.rows.some((r) => /^Daylight:/.test(r)),
    `the filter by temperature: ${solo.rows.join(' · ')}`);
  await F(() => window.atlas.app.deactivate('seasons'));
  const hits = await F(() => window.atlas.shell.search.extra.flatMap((f) => f('solstice', (s) => (/solstice/i.test(s) ? 80 : 0))).map((h) => h.label));
  check(hits.includes('How the seasons work'), `the search finds it from "solstice": ${hits.join(', ')}`);
  check(errors.length === 0, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await page.context().close();
}

// 92. Pompeii in 3D (v0.82.0, preview), on a phone. Pompeii's card in Cities of the past has "Walk through it in 3D":
// the crossroads of Via dell'Abbondanza and Via Stabiana loads (the plan and the gzipped meshes, three.js on demand)
// and draws AD 79 with its people and names. Today shows the ruins (title "Pompeii today"), Compare splits the screen
// with a line the arrow keys move, "How sure are we?" shows its four colours, the time slider gives the Roman hour, a
// tap on a house opens its card (what it was in AD 79 and what is left), Walk puts the eye on the street and a tap on
// the ground walks there; back closes it. The search finds "Pompeii in 3D". v0.83.0: the whole town round the crossroads
// (every block, the wall and its gates, the landmarks) loads with it; its Go to list flies to the forum, a tap there gives
// the forum's card, and the part never dug says it is still buried. v0.84.0: the street level across the town (public
// fountains, street shrines, painted notices, people in every street) and the first landmarks in detail: the forum's
// porticoes belong to its card. v0.85.0: houses to walk into, their rooms loaded once the town shows (the House of the
// Faun with its two atria; a room's card says what it was and whose), and more landmarks in detail (the Temple of
// Isis's card tells of its purgatorium). v0.87.0: the facade detail and street life: the crossroads' paving laid stone
// by stone, awnings over its shops and their goods out, and the town's woodwork (door leaves, shutters, the eaves).
// Look 1: three's renderer draws it, on WebGPU or else on WebGL 2, with the photoreal light (the phone's light tier).
{
  const { page, errors } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=14.485,40.749,8&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const info = () => F(() => JSON.parse(JSON.stringify(window.atlas.city3d.info ?? null)));
  const seg = (label) => F((label) => [...document.querySelectorAll('.c3d .seg-btn')].find((b) => b.textContent === label)?.click(), label);
  await F(() => window.atlas.app.activate('ancient-cities'));
  await page.waitForFunction(() => window.atlas.app.instance('ancient-cities')?.ready, null, { timeout: 20000 }).catch(() => {});
  // As a search result would: the filter's hit for Pompeii, flown to with its card.
  await F(() => { const l = window.atlas.app.instance('ancient-cities'); const h = l.def.search((s) => (/^pompeii$/i.test(s) ? 10 : 0)).find((x) => /Pompeii/.test(x.label)); window.atlas.shell.search.onLayerHit?.(l.def, l, h); });
  await page.waitForSelector('.country-card:not([hidden])', { timeout: 8000 }).catch(() => {});
  await wait(500);
  const btn = await F(() => [...document.querySelectorAll('.country-card:not([hidden]) a, .country-card:not([hidden]) button')].find((b) => /Walk through it in 3D/.test(b.textContent))?.textContent ?? '');
  check(/Walk through it in 3D \(preview\)/.test(btn), `Pompeii's card has "${btn.trim()}"`);
  await F(() => [...document.querySelectorAll('.country-card:not([hidden]) a, .country-card:not([hidden]) button')].find((b) => /Walk through it in 3D/.test(b.textContent))?.click());
  await page.waitForFunction(() => { const i = window.atlas.city3d.info; return i && i.state !== 'loading' && i.frames > 3; }, null, { timeout: 90000 }).catch(() => {});
  await wait(1500);
  const i0 = await info(), title = await F(() => document.querySelector('.c3d-title strong')?.textContent ?? '');
  check(i0?.state === 'ready' && i0.meshes >= 20 && i0.triangles > 100000 && i0.people > 50 && i0.labels > 0 && /Pompeii, AD 79/.test(title) && i0.bytes > 3e6,
    `the 3D view opens: "${title}", ${i0?.meshes} meshes, ${Math.round(i0?.triangles ?? 0)} triangles, ${i0?.people} people, ${i0?.labels} names, ${Math.round((i0?.bytes ?? 0) / 1e6 * 10) / 10} MB unzipped in ${i0?.loadMs} ms, ${i0?.fps} fps here ${i0?.error ?? ''}`);
  check(i0?.renderer === 'webgpu' || i0?.renderer === 'webgl2', `three's renderer draws it (on ${i0?.renderer || 'nothing'})`);
  const town = await F(() => { const v = window.atlas.city3d.view; return { places: v.town?.places.length ?? 0, spots: [...document.querySelectorAll('.c3d-goto option')].map((o) => o.textContent) }; });
  check(i0.meshes > 250 && i0.triangles > 500000 && town.places > 300 && town.spots.length >= 10 && town.spots.includes('Forum') && town.spots.includes('Amphitheatre'),
    `the whole town: ${town.places} places to tap; Go to: ${town.spots.slice(1, 6).join(', ')}…`);
  await F(() => { const s = document.querySelector('.c3d-goto'); s.value = [...s.options].find((o) => o.textContent === 'Forum').value; s.dispatchEvent(new Event('change')); });
  await wait(4500);
  const fl = await F(() => { const v = window.atlas.city3d.view; const t = v.controls.target; const f = v.town.places.find((p) => p.name.en === 'Forum'); return { d: Math.hypot(t.x - f.at[0], -t.z - f.at[1]), labels: [...document.querySelectorAll('.c3d-label')].filter((l) => l.style.display !== 'none').map((l) => l.textContent) }; });
  check(fl.d < 5 && fl.labels.includes('Forum'), `Go to Forum flies there (${fl.d.toFixed(1)} m off); names shown: ${fl.labels.slice(0, 5).join(', ')}`);
  const mid = await F(() => { const b = document.querySelector('.c3d-canvas').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await page.touchscreen.tap(mid.x, mid.y);
  await wait(800);
  const fc = await F(() => document.querySelector('.c3d-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/^Forum/.test(fc) && /travertine/.test(fc) && /Today: .*Temple of Jupiter/.test(fc), `a tap on the forum: ${fc.slice(0, 160)}`);
  const bur = await F(() => { window.atlas.city3d.view.showCard([300, 300], 'then'); return document.querySelector('.c3d-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? ''; });
  check(/^Still buried/.test(bur) && /never been dug/.test(bur), `the part never dug: ${bur.slice(0, 120)}`);
  await F(() => window.atlas.city3d.view.hideCard());
  const lv = await F(() => {
    const v = window.atlas.city3d.view, P = v.town.places;
    const fo = P.find((p) => p.kind === 'fountain'), sh = P.find((p) => p.kind === 'shrine');
    // Painted notices are on the town's walls, outside the crossroads' square (which keeps its own model).
    const ns = v.town.streets.flatMap((st) => st.lines.flat()).find((q) => !v.inCrossroads(q)) ?? [0, 0];
    const txt = (at, mat) => { v.showCard(at, 'then', mat); return document.querySelector('.c3d-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? ''; };
    const out = { fountains: P.filter((p) => p.kind === 'fountain').length, shrines: P.filter((p) => p.kind === 'shrine').length, walks: v.town.walks.length,
      fountain: fo ? txt(fo.at) : '', shrine: sh ? txt(sh.at) : '', notice: txt(ns, 'notice'), portico: txt([-292.3, -76.2]) };
    v.hideCard();
    return out;
  });
  check(lv.fountains >= 15 && lv.shrines >= 3 && lv.walks > 100 && /^Public fountain/.test(lv.fountain) && /^Shrine of the crossroads gods/.test(lv.shrine) && /^Painted notice/.test(lv.notice) && /^Forum/.test(lv.portico) && i0.triangles > 750000 && i0.people > 150,
    `the street level: ${lv.fountains} fountains, ${lv.shrines} shrines, ${lv.walks} streets to walk, ${i0.people} people; cards "${lv.fountain.slice(0, 40)}…", "${lv.shrine.slice(0, 40)}…", "${lv.notice.slice(0, 30)}…"; the forum's portico: "${lv.portico.slice(0, 20)}…"`);
  await page.waitForFunction(() => window.atlas.city3d.info?.inside !== 'loading', null, { timeout: 60000 }).catch(() => {});
  const hi = await F(() => {
    const v = window.atlas.city3d.view, T = v.town;
    const faun = T.places.find((p) => p.name.en === 'House of the Faun'), h = T.houses?.find((x) => x.h === faun?.id);
    const atria = h ? h.r.filter((r) => T.rooms[r[0]] === 'atrium') : [];
    const txt = (at, mat) => { v.showCard(at, 'then', mat); return document.querySelector('.c3d-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? ''; };
    const a = atria[0], d = a ? (a[1] + a[2]) / 2 : 0, q = a ? (a[3] + a[4]) / 2 : 0;
    const isis = T.places.find((p) => p.name.en === 'Temple of Isis');
    const out = { inside: v.info.inside, houses: T.houses?.length ?? 0, atria: atria.length, room: a ? txt([h.o[0] + h.f[0] * d + h.l[0] * q, h.o[1] + h.f[1] * d + h.l[1] * q], 'floor') : '', isis: isis ? txt(isis.at) : '' };
    v.hideCard();
    return out;
  });
  check(hi.inside === 'ready' && hi.houses >= 300 && hi.atria >= 2 && /^Atrium/.test(hi.room) && /Part of: House of the Faun/.test(hi.room) && /purgatorium/.test(hi.isis),
    `houses to walk into: ${hi.houses}, their insides ${hi.inside}; the House of the Faun has ${hi.atria} atria; a room's card: "${hi.room.slice(0, 60)}…"; Isis: "${(hi.isis.match(/[^.]*purgatorium[^.]*/) ?? [''])[0].trim().slice(0, 70)}…"`);
  const fd = await F(() => {
    // Triangles drawn in a material, in the crossroads' model (town false) or the whole town's (true).
    const tri = (mat, town) => window.atlas.city3d.view.meshes.filter((m) => m.userData.mat === mat && m.userData.town === town).reduce((s, m) => s + (m.geometry.index?.count ?? 0) / 3, 0);
    return { basalt: tri('basalt', false), cloth: tri('cloth', false), basket: tri('basket', false), produce: tri('produce', false), wood: tri('wood', true) };
  });
  check(fd.basalt > 100000 && fd.cloth > 1000 && fd.basket > 5000 && fd.produce > 5000 && fd.wood > 150000,
    `the facade detail and street life: the crossroads' paving stones ${fd.basalt} triangles, its awnings ${fd.cloth}, baskets ${fd.basket} and what they hold ${fd.produce}; the town's woodwork ${fd.wood}`);
  const tl = await F(() => { const t = window.atlas.city3d.view.townLight; return { found: !!t?.found, street: t?.at('then', 0, 0) ?? 0, room: t?.at('then', -294, -228) ?? 1 }; });
  check(tl.found && tl.street > 0.4 && tl.room < 0.1, `the town's light worked out ahead of time: the sky's share at the crossroads ${tl.street.toFixed(2)}, in the House of the Vettii ${tl.room.toFixed(3)}`);
  // Look 4: the grown plants stand in for the town's simple trees, the nearest whole; from the air the shops' pots are left out.
  await page.waitForFunction(() => window.atlas.city3d.view.plants, null, { timeout: 60000 }).catch(() => {});
  const pl = await F(async () => {
    const v = window.atlas.city3d.view, P = v.plants, was = [v.camera.position.clone(), v.controls.target.clone()];
    if (!P) return null;
    const next = () => new Promise((r) => { const n = v.info.frames; const t = setInterval(() => { if (v.info.frames > n + 2) { clearInterval(t); r(); } }, 50); });
    const pots = () => v.meshes.filter((m) => m.userData.mat === 'amphora' && m.visible).length;
    v.flight = null; v.controls.target.set(520, 3.4, -128); v.camera.position.set(486, 1.8, -130); await next();
    const T = P.times.then, sum = (l) => l.reduce((n, f) => n + f.n, 0), near = sum(T.near), mid = sum(T.mid), low = pots();
    v.controls.target.set(0, 0, 0); v.camera.position.set(900, 900, 900); await next();
    const out = { counts: P.counts, near, mid, up: sum(T.near) + sum(T.mid), old: v.meshes.filter((m) => m.userData.mat === 'tree' && m.layers.mask).length, low, high: pots() };
    v.camera.position.copy(was[0]); v.controls.target.copy(was[1]);
    return out;
  });
  check(pl && pl.counts.then > 25000 && pl.counts.now > 25000 && pl.near > 20 && pl.mid > 200 && pl.up === 0 && pl.old === 0 && pl.high < pl.low,
    `the grown plants: ${JSON.stringify(pl)}`);
  await seg('Today'); await wait(800);
  const i1 = await info(), t1 = await F(() => document.querySelector('.c3d-title strong')?.textContent ?? '');
  check(i1.epoch === 'now' && /Pompeii today/.test(t1), `Today: ${i1.epoch}, "${t1}"`);
  await seg('Compare'); await wait(500);
  await F(() => { const s = document.querySelector('.c3d-split'); s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); });
  await wait(500);
  const i2 = await info(), split = await F(() => ({ shown: !document.querySelector('.c3d-split').hidden, sides: [...document.querySelectorAll('.c3d-side')].map((x) => x.textContent).join(' | ') }));
  check(i2.epoch === 'compare' && split.shown && Math.abs(i2.split - 0.45) < 0.01 && /AD 79 \| Today/.test(split.sides), `Compare: the line at ${i2.split}, sides ${split.sides}`);
  await F(() => document.querySelector('.c3d .switch-input').click()); await wait(400);
  const keys = await F(() => [...document.querySelectorAll('.c3d-legend:not([hidden]) .c3d-key')].map((k) => k.textContent));
  check((await info()).sure && keys.length === 4 && /Survives today/.test(keys[0]) && /Imagined/.test(keys[3]), `How sure are we?: ${keys.join(', ')}`);
  await F(() => document.querySelector('.c3d .switch-input').click());
  await F(() => { const r = document.querySelector('.c3d-slider'); r.value = '15'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  await wait(300);
  const clock = await F(() => document.querySelector('.c3d-clock')?.textContent ?? '');
  check(/^15:00 · Roman hour (9|10) of 12$/.test(clock), `the time slider: "${clock}"`);
  // v0.82.1: past sunset the time says so, and the slider keeps its width (beside it, the shorter text made it jump).
  const dusk = await F(() => { const r = document.querySelector('.c3d-slider'); const w0 = r.getBoundingClientRect().width; r.value = r.max; r.dispatchEvent(new Event('input', { bubbles: true })); return { w0, w1: r.getBoundingClientRect().width, text: document.querySelector('.c3d-clock')?.textContent ?? '' }; });
  check(/after sunset$/.test(dusk.text) && Math.abs(dusk.w1 - dusk.w0) < 0.5, `at the end of the day: "${dusk.text}", the slider ${Math.round(dusk.w0)} → ${Math.round(dusk.w1)} px`);
  // The day (Phase 3, step 2): at night the shops are boarded up, a few people are at the bars and the stars are out; what
  // the town is doing is said under the time.
  await seg('AD 79'); await wait(600);
  const hourAt = (h) => F((h) => { const r = document.querySelector('.c3d-slider'); r.value = String(h); r.dispatchEvent(new Event('input', { bubbles: true })); }, h);
  await page.waitForFunction(() => window.atlas.city3d.view.folk.then && window.atlas.city3d.view.folk.now, null, { timeout: 60000 }).catch(() => {});
  const byHour = {};
  for (const h of [9.75, 19.5, 23.5]) {
    await hourAt(h); await wait(1200);
    byHour[h] = await F(() => { const v = window.atlas.city3d.view; return { out: v.folk.then.people.filter((w) => w.on).length, boards: v.shutters.mesh.count, lamps: v.night.flames.visible ? v.night.flames.geometry.instanceCount : 0, stars: !!v.night.stars?.visible, says: document.querySelector('.c3d-doing').textContent }; });
  }
  check(byHour[9.75].out > byHour[19.5].out * 1.5 && byHour[23.5].out < 12 && byHour[9.75].boards < 50 && byHour[19.5].boards > 600 && !byHour[9.75].lamps && byHour[19.5].lamps > 100 && byHour[23.5].lamps < byHour[19.5].lamps && byHour[19.5].stars && !byHour[9.75].stars && /bars/.test(byHour[19.5].says), `the town by the hour: ${JSON.stringify(byHour)}`);
  await hourAt(10); await wait(300);
  // A tap on the House of the Citharist's roof, the camera turned to look down on it.
  await F(() => { const v = window.atlas.city3d.view; const p = v.plan.places.find((x) => x.name.en === 'House of the Citharist'); v.controls.target.set(p.at[0], 0, -p.at[1]); v.camera.position.set(p.at[0] + 10, 70, -p.at[1] + 30); v.controls.update(); });
  await wait(600);
  const sp = await F(() => { const v = window.atlas.city3d.view; const p = v.plan.places.find((x) => x.name.en === 'House of the Citharist'); const q = v.camera.position.clone().set(p.at[0], 6.5, -p.at[1]).project(v.camera); const r = document.querySelector('.c3d-canvas').getBoundingClientRect(); return { x: r.left + ((q.x + 1) / 2) * r.width, y: r.top + ((1 - q.y) / 2) * r.height }; });
  await page.touchscreen.tap(sp.x, sp.y);
  await wait(800);
  const card = await F(() => document.querySelector('.c3d-card:not([hidden])')?.innerText.replace(/\s+/g, ' ') ?? '');
  check(/House of the Citharist/.test(card) && /AD 79: .*cithara/.test(card) && /Today: /.test(card), `a tap on a house: ${card.slice(0, 200)}`);
  await seg('Walk'); await wait(800);
  const w0 = await F(() => { const c = window.atlas.city3d.view.camera.position; return [c.x, c.y, c.z]; });
  const r = await F(() => { const b = document.querySelector('.c3d-canvas').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.66 }; });
  await page.touchscreen.tap(r.x, r.y);
  await wait(2500);
  const w1 = await F(() => { const c = window.atlas.city3d.view.camera.position; return [c.x, c.y, c.z]; });
  const moved = Math.hypot(w1[0] - w0[0], w1[2] - w0[2]);
  check((await info()).view === 'walk' && w0[1] > 1.4 && w0[1] < 2.2 && moved > 1, `Walk: the eye at ${w0[1].toFixed(2)} m; a tap on the street walks ${moved.toFixed(1)} m`);
  // Out of a house: into a room of the House of the Citharist, and back by the button.
  await page.waitForFunction(() => window.atlas.city3d.view.walkMap, null, { timeout: 20000 }).catch(() => {});
  const inn = await F(() => { const v = window.atlas.city3d.view, q = v.walkMap?.near('then', [-303, -228], 6); if (!q) return false; v.walk.pos.set(q[0], 0.3, q[1]); v.walk.way = []; return true; });
  await wait(900);
  const outShown = await F(() => !document.querySelector('.c3d-out').hidden);
  if (outShown) await page.click('.c3d-out');
  await page.waitForFunction(() => document.querySelector('.c3d-out').hidden && !window.atlas.city3d.view.walk.way.length, null, { timeout: 30000 }).catch(() => {});
  const outside = await F(() => document.querySelector('.c3d-out').hidden);
  check(inn && outShown && outside, `Walk: inside a house the way back is offered (${outShown}), and leads to the street (${outside})`);
  // The people of both times: they come after the town, are drawn near and far, and go about their day.
  const folk = await F(async () => {
    const v = window.atlas.city3d.view, nap = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 80 && !(v.folk.then && v.folk.now); i++) await nap(250);
    const f = v.folk.then; if (!f || !v.folk.now) return null;
    v.walk.pos.set(2.5, 0.3, 6); await nap(900);
    const at = f.people.map((w) => [w.x, w.z]), drawn = f.drawn.reduce((a, b) => a + b, 0);
    await nap(900);
    return { then: f.people.length, now: v.folk.now.people.length, drawn, moved: f.people.filter((w, i) => Math.hypot(w.x - at[i][0], w.z - at[i][1]) > 0.1).length,
      doing: [...new Set(f.people.map((w) => w.clip))].length };
  });
  check(folk && folk.then > 200 && folk.now > 60 && folk.drawn > 5 && folk.moved > 40 && folk.doing > 4, `the people of AD 79 and today are there and move (${JSON.stringify(folk)})`);
  // The animals (Phase 3, step 3): carts and pack animals on the roads in the morning, a mill turning, dogs; a cart
  // drives on, and stops before whoever stands in its way; a tap on it tells what it is.
  await page.waitForFunction(() => window.atlas.city3d.view.animals, null, { timeout: 60000 }).catch(() => {});
  await hourAt(9.25); await wait(800);
  const farm = await F(async () => {
    const v = window.atlas.city3d.view, A = v.animals;
    // (So many frames, however long they take here: time in the town goes on by a tenth of a second a frame at most.)
    const frames = async (n) => { const till = v.info.frames + n; for (let k = 0; k < 400 && v.info.frames < till; k++) await new Promise((r) => setTimeout(r, 50)); };
    if (!A) return null;
    v.setView('walk'); v.walk.pos.set(2.5, v.footing(2.5, 6), 6); await frames(6);
    const carts = () => A.traffic.boxes.filter((b) => b.ahead > 3), all = A.beasts.beasts, mill = all.find((b) => b.on && A.beasts.names[b.kind] === 'mill'), turned = mill?.yaw, kinds = [...new Set(all.filter((b) => b.on).map((b) => A.beasts.names[b.kind]))].sort().join(' ');
    const at = carts().map((b) => [b.x, b.z]); await frames(12);
    const moved = carts().some((b, i) => at[i] && Math.hypot(b.x - at[i][0], b.z - at[i][1]) > 0.02), turns = !!mill && Math.abs(mill.yaw - turned) > 0.01;
    // In the road, two metres before one that is driving.
    const c = carts().find((b) => b.v > 0.8); let stopped = false;
    if (c) { v.walk.pos.set(c.x + c.dx * 5, 0.02, c.z + c.dz * 5); const you = [v.walk.pos.x, v.walk.pos.z]; await frames(12); stopped = carts().some((b) => b.late && b.v === 0 && Math.hypot(b.x - you[0], b.z - you[1]) < 8); }
    return { trips: A.road.trips.length, dogs: A.dogs.length, onRoad: A.traffic.boxes.length, moved, turns, stopped, kinds };
  });
  check(farm && farm.trips > 400 && farm.dogs > 40 && farm.onRoad > 0 && farm.moved && farm.turns && farm.stopped && /cart/.test(farm.kinds) && /mill/.test(farm.kinds), `the animals and carts of AD 79 are about (${JSON.stringify(farm)})`);
  // Following someone (Phase 3, step 4): one of the four from the list, their next stop by the arrow, their story told; then
  // whoever is tapped in the street, with their card; and on one's own again.
  const led = await F(async () => {
    const v = window.atlas.city3d.view, sel = document.querySelectorAll('.c3d-goto')[1], nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const names = [...sel.options].slice(1).map((o) => o.textContent), title = () => document.querySelector('.c3d-life-title')?.textContent ?? '';
    sel.value = 'water'; sel.dispatchEvent(new Event('change')); await nap(900);
    const first = title(), at = v.clock;
    document.querySelector('.c3d-life-nav .icon-btn:last-child').click(); await nap(1500);
    const w = v.crowd.body(v.following.soul), near = w ? Math.hypot(w.x - v.camera.position.x, w.z - v.camera.position.z) : 99, jug = w?.clip, next = title(), later = v.clock > at;
    document.querySelector('.c3d-life .c3d-card-x').click(); await nap(300);
    const free = !v.following && !document.querySelector('.c3d-life') && v.info.view === 'walk';
    const other = v.folk.then.people.find((p) => p.on && p.here > 0.9 && v.crowd.soul(p) && !v.crowd.soul(p).life);
    if (other) v.personCard(other);
    const card = document.querySelector('.c3d-card')?.textContent ?? '';
    document.querySelector('.c3d-follow')?.click(); await nap(500);
    const them = v.info.following; v.unfollow();
    return { names: names.length, first, next, later, near: +near.toFixed(1), jug, free, card: /nslaved|orn free/.test(card), them };
  });
  check(led.names === 4 && /First light/.test(led.first) && /first jug/.test(led.next) && led.later && led.near < 6 && led.free && led.card && !!led.them, `someone's day can be followed (${JSON.stringify(led)})`);
  // Through the door of the House of the Tragic Poet and into its hall: the camera keeps its eye on her, whatever is in the way.
  const door = await F(async () => {
    const v = window.atlas.city3d.view, soul = v.day.lives.find((s) => s.life.id === 'water');
    v.followPerson(soul);
    const f = v.following, dt = 1 / 15;
    f.to(soul.stays.findIndex((t) => t.stop === 'jars'));
    let lost = 0, jumps = 0, was = null;
    for (let k = 0; k < 30 / dt; k++) {
      f.step(dt, v.camera); v.tick(dt); for (const g of v.tickers) g(dt, k * dt);
      const c = v.camera.position, way = f.head.clone().sub(c), far = way.length() - 0.03, yaw = f.yaw + f.turned;
      v.ray.set(c.clone(), way.normalize()); v.ray.layers.set(1); v.ray.far = far;
      if (v.ray.intersectObjects(v.meshes, false).length) lost += dt;
      if (was !== null && Math.abs(Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was))) > 0.4) jumps++;
      was = yaw;
      if (k % 45 === 44) await new Promise((r) => setTimeout(r, 0));
    }
    const at = soul.stays[f.at].stop; v.unfollow();
    return { at, lost: +lost.toFixed(2), jumps };
  });
  check(door.at === 'jars' && door.lost < 0.5 && door.jumps < 4, `whoever is followed stays in sight through a door (${JSON.stringify(door)})`);
  await hourAt(10); await wait(300);
  // Go to while walking: set down there on foot, though no street leads in; and from low over a place, Walk starts there.
  const stood = await F(async () => {
    const v = window.atlas.city3d.view, sel = document.querySelector('.c3d-goto'), nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const go = async (en) => { sel.value = v.town.spots.find((s) => s.name.en === en).id; sel.dispatchEvent(new Event('change')); await nap(700); return [v.info.view, Math.round(v.walk.pos.x), Math.round(-v.walk.pos.z), +v.camera.position.y.toFixed(1)]; };
    const seg = async (t) => { [...document.querySelectorAll('.c3d .seg-btn')].find((b) => b.textContent === t).click(); await nap(700); };
    const isis = await go('Temple of Isis'), arena = await go('Amphitheatre');
    await seg('Fly');
    const over = [Math.round(v.controls.target.x), Math.round(-v.controls.target.z)];
    v.flight = null; v.controls.target.set(-42, 0, 6); v.camera.position.set(-30, 16, 18); v.controls.update();
    await seg('Walk');
    return { isis, arena, over, baths: Math.round(Math.hypot(v.walk.pos.x + 42, v.walk.pos.z - 6)) };
  });
  check(/^walk,2[0-3],-8[0-3],/.test(stood.isis.join()) && /^walk,597,146,/.test(stood.arena.join()) && /^597,146$/.test(stood.over.join()) && stood.baths < 12,
    `Go to on foot, and Walk where the camera is: ${JSON.stringify(stood)}`);
  // Outside the walls (Phase 4): on foot at the harbour, whose quay is there to stand on; from there back into the town by a
  // gate; the lagoon's card says how we know; today there is dry land.
  const country = await F(async () => {
    const v = window.atlas.city3d.view, w = v.walk, nap = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let k = 0; k < 100 && !v.info.port; k++) await nap(200);
    await nap(500);
    const at = () => [Math.round(w.pos.x), Math.round(-w.pos.z), +w.pos.y.toFixed(1)], walk = () => { for (let k = 0; k < 4000 && (w.way.length || w.goal || w.after); k++) v.stepWalk(0.05); return at(); };
    v.standAt(v.town.spots.find((s) => s.id === 'port'));
    v.stepWalk(0.05);
    const quay = at();
    v.walkTo(2.5, 6);
    const town = walk();
    v.walkTo(-905, 712);
    const beach = walk();
    v.showCard([-100, -560], 'then', 'water');
    const card = v.info.card, note = document.querySelector('.c3d-card').textContent.includes('Imagined');
    v.hideCard();
    return { port: v.info.port, quay, town, beach, card, note, lagoon: [v.land.then, v.land.now].map((l) => +(l.at(-100, 560) - l.sea).toFixed(1)) };
  });
  check(country.port && country.quay.join() === '-118,-480,-12.5' && country.town.slice(0, 2).join() === '3,-6' && country.beach.slice(0, 2).join() === '-905,-712' && country.card === 'The harbour' && country.note && country.lagoon[0] < -1.5 && country.lagoon[1] > 3,
    `the harbour, the way there and back, and the shore (${JSON.stringify(country)})`);
  // What is grown (Phase 4, step 2): vines stand round a walker sent to the vineyards; a field's card and a plot's say how we
  // know; today's vines are only the replanted ones; and the names outside the walls are AD 79's alone.
  const grown = await F(async () => {
    const v = window.atlas.city3d.view, nap = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let k = 0; k < 100 && !v.crops; k++) await nap(200);
    if (!v.crops) return {};
    const spot = v.town.spots.find((s) => s.id === 'vineyards'), eye = v.camera.position.clone().set(spot.stand.at[0], 2.4, -spot.stand.at[1]);
    v.crops.pick('then', eye, 1);
    const vines = v.crops.near[0].vine.n + v.crops.mid[0].vine.n;
    const card = (p, mat) => { v.showCard(p, 'then', mat); const r = [v.info.card, /Imagined/.test(document.querySelector('.c3d-card').textContent)]; v.hideCard(); return r.join(); };
    const at = [spot.stand.look[0], spot.stand.look[1]];
    const out = { vines, crop: v.crops.at(at[0], -at[1]), field: card(at, 'land'), plot: card([520, 250], 'garden'), today: v.crops.counts.now, names: v.labels.filter((l) => l.epoch === 'then').length };
    v.crops.pick('then', v.camera.position, 1);
    return out;
  });
  check(grown.vines > 500 && grown.crop === 'vines' && grown.field === 'Vineyard,true' && grown.plot === 'The vineyard by the amphitheatre,false' && grown.today > 2000 && grown.names === 6,
    `vines round the walker, the fields' cards and the plots' (${JSON.stringify(grown)})`);
  await F(() => window.atlas.shell.back());
  await wait(500);
  const closed = await F(() => ({ open: window.atlas.city3d.isOpen, el: !!document.querySelector('.c3d'), cls: document.documentElement.classList.contains('c3d-open') }));
  check(!closed.open && !closed.el && !closed.cls, `back closes the 3D view (${JSON.stringify(closed)})`);
  const hits = await F(() => window.atlas.shell.search.extra.flatMap((f) => f('pompeii 3d', (s) => (/Pompeii in 3D/i.test(s) ? 80 : 0))).map((h) => h.label));
  check(hits.includes('Pompeii in 3D'), `the search finds it: ${hits.join(', ')}`);
  check(errors.length === 0, `no console errors (${errors.slice(0, 3).join(' | ')})`);
  await page.context().close();
}

// 93. Where is it from? (v0.86.0), on a phone. The Map games list has it as a game of its own: it opens Fill the map at
// its nine categories, A bit of everything in Easy. Each category's map holds only the countries that have one. Animal
// breeds in Central America: Mexico's best known is the Chihuahua, with its picture and its kind; a miss gives the
// neighbours, the right answer its stars (kept in the map of its own), what the breed is for and the picture's credit.
// Famous people in Hard: someone less known than Germany's best known; the years after a miss, where they were born once
// answered. The pictures (Wikimedia Commons, and Wikidata for the portraits) are stand-ins here. In Spanish.
{
  const { page, errors, ctx } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,30,1.4&lang=en');
  const pic = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
  await ctx.route(/^https:\/\/commons\.wikimedia\.org\/w\/api\.php/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await ctx.route(/^https:\/\/(upload|commons)\.wikimedia\.org\/(?!w\/api)/, (r) => r.fulfill({ status: 200, body: pic, contentType: 'image/jpeg' }));
  await ctx.route(/^https:\/\/www\.wikidata\.org\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ claims: { P18: [{ mainsnak: { datavalue: { value: 'Stand-in.jpg' } } }] } }) }));
  const F = (fn, arg) => page.evaluate(fn, arg);
  const info = () => F(() => window.atlas.fill.info);
  const text = (sel) => F((sel) => document.querySelector(sel)?.textContent ?? '', sel);
  await F(() => window.atlas.play.openMenu());
  await page.waitForTimeout(1200);
  const tile = await text('[data-game-open="where"]');
  await page.tap('[data-game-open="where"]');
  await page.waitForTimeout(1800);
  const panel = await F(() => ({ chips: [...document.querySelectorAll('[data-fill="where"] [data-where]')].map((b) => b.dataset.where).join(), on: document.querySelector('[data-fill="where"] .chip.on')?.dataset.where, level: [...document.querySelectorAll('[data-fill="level"] .seg-btn')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join('/'), desc: document.querySelector('[data-fill="level-desc"]')?.textContent ?? '' }));
  check(/Where is it from\?/.test(tile) && panel.chips === 'breeds,art,books,music,people,inventions,buildings,dishes,mixed' && panel.on === 'mixed' && panel.level === 'Easy*/Hard' && /best-known/.test(panel.desc),
    `Where is it from? from the Map games list: ${panel.chips}, ${panel.on} on, ${panel.level} ("${panel.desc}")`);
  // Each category's map counts its own countries, and Hard only those with something less known.
  const counts = {};
  for (const c of ['breeds', 'art', 'books', 'music', 'people', 'inventions', 'buildings', 'dishes', 'mixed']) {
    await page.tap(`[data-where="${c}"]`);
    await page.waitForTimeout(700);
    counts[c] = +((await text('[data-fill="world"]')).match(/of (\d+)/)?.[1] ?? 0);
  }
  await page.tap('[data-fill="level"] .seg-btn:nth-child(2)');
  await page.waitForTimeout(500);
  counts.hard = +((await text('[data-fill="world"]')).match(/of (\d+)/)?.[1] ?? 0);
  const hardDesc = await text('[data-fill="level-desc"]');
  const lists = ['art', 'books', 'music', 'inventions', 'buildings', 'dishes'];
  const WHERE_MIN = { art: 55, books: 110, music: 120, inventions: 50, buildings: 170, dishes: 130 };
  check(counts.breeds >= 90 && counts.people >= 180 && lists.every((c) => counts[c] >= WHERE_MIN[c]) && counts.mixed >= Math.max(...Object.values(counts).slice(0, 8)) && counts.hard > 100 && counts.hard < counts.mixed && /less known/.test(hardDesc),
    `countries in each map: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')} ("${hardDesc}")`);
  // Animal breeds in Central America, Easy: Mexico's is the Chihuahua.
  await F(() => window.atlas.fill.start({ cat: 'breeds:easy', scope: 'r:Central America' }));
  await page.waitForTimeout(2600);
  let i = await info();
  for (let k = 0; k < 12 && i.cur?.id !== 'MEX'; k++) { await F(() => { const f = window.atlas.fill; f.answer(f.info.cur.id); f.next(); }); await page.waitForTimeout(150); i = await info(); }
  const card = await F(() => ({ prompt: document.querySelector('[data-fill="prompt"]')?.textContent ?? '', item: document.querySelector('[data-fill="item"]')?.textContent ?? '', photo: document.querySelector('[data-fill="photo"]')?.getAttribute('src') ?? '', credit: !!document.querySelector('.mw-credit') }));
  await F((id) => window.atlas.fill.answer(id), i.ids.find((x) => x !== 'MEX'));
  const miss = await text('[data-fill="hint"]');
  await F(() => window.atlas.fill.answer('MEX'));
  await page.waitForTimeout(400);
  const after = await F(() => ({ fb: document.querySelector('[data-fill="feedback"]')?.textContent ?? '', all: document.querySelector('[data-fill="item"]')?.parentElement?.textContent ?? '', credit: document.querySelector('.mw-credit')?.textContent ?? '', map: JSON.parse(localStorage.getItem('atlas-globe:fill')).maps['breeds:easy'] }));
  check(i.cur?.id === 'MEX' && i.item?.name === 'Chihuahua' && i.item.r === 1 && card.prompt === 'Where does this breed come from?' && /Chihuahua/.test(card.item) && /Dog breed/.test(card.item) && /Special:FilePath/.test(card.photo) && !card.credit
    && /borders/.test(miss) && /Mexico ★★/.test(after.fb) && /Wikimedia Commons/.test(after.credit) && after.map?.MEX === 2,
    `breeds: "${card.prompt}" ${card.item} (a picture, its credit once answered: "${after.credit}"); a miss: "${miss}"; then "${after.fb}", kept (${after.map?.MEX} stars)`);
  // Famous people in Western Europe, Hard: Germany's is someone less known than Albert Einstein.
  await F(() => window.atlas.fill.start({ cat: 'people:hard', scope: 'r:Western Europe' }));
  await page.waitForTimeout(2600);
  i = await info();
  for (let k = 0; k < 12 && i.cur?.id !== 'DEU'; k++) { await F(() => { const f = window.atlas.fill; f.answer(f.info.cur.id); f.next(); }); await page.waitForTimeout(150); i = await info(); }
  const pPrompt = await text('[data-fill="prompt"]');
  const c0 = await F(() => document.querySelectorAll('[data-fill="clues"] li').length);
  await F(() => window.atlas.fill.answer('POL'));
  const years = await text('[data-fill="clues"]');
  await F(() => window.atlas.fill.answer('DEU'));
  await page.waitForTimeout(300);
  const born = await F(() => document.querySelector('[data-fill="item"]')?.parentElement?.textContent ?? '');
  check(i.cur?.id === 'DEU' && i.item?.cat === 'people' && i.item.r >= 2 && i.item.name !== 'Albert Einstein' && pPrompt === 'Where was this person born?' && c0 === 0 && /\d{3,4}/.test(years) && /Born in /.test(born),
    `people, Hard: ${i.item?.name} (rank ${i.item?.r}) for Germany; "${pPrompt}", the years after a miss ("${years}"), then where they were born`);
  // In Spanish.
  await F(() => { window.atlas.fill.stop(); window.atlas.app.setLang('es'); });
  await F(() => window.atlas.fill.openWhere());
  await page.waitForTimeout(1500);
  const es = await F(() => ({ chips: [...document.querySelectorAll('[data-fill="where"] [data-where]')].map((b) => b.textContent).join(' / '), level: [...document.querySelectorAll('[data-fill="level"] .seg-btn')].map((b) => b.textContent).join('/') }));
  await F(() => window.atlas.fill.start({ cat: 'breeds:easy', scope: 'r:South America' }));
  await page.waitForTimeout(1500);
  const esQ = await text('[data-fill="prompt"]');
  check(/Razas de animales/.test(es.chips) && /Un poco de todo/.test(es.chips) && es.level === 'Fácil/Difícil' && esQ === '¿De dónde es esta raza?', `en español: ${es.chips}; ${es.level}; "${esQ}"`);
  await F(() => { window.atlas.fill.stop(); window.atlas.app.setLang('en'); });
  check(!errors.length, `no page errors in Where is it from?${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

// 94. Religions through history (v0.88.0), on a phone. From the Explore menu: the panel with the filter on, today's
// largest religion Christianity with about 2.3 billion. At 750 it is Hinduism, and 1600 is too close or Chinese religion;
// dragging, stepping and playing move the Time machine's date. A tap on Egypt gives what its people followed then and
// when that changed, by religion and by branch on the map. A page (Islam): how it began twice told, the books with who
// wrote them, the people (no picture of Muhammad), the branches, the steps that take the map to their date and place, and
// a tie that opens another page. Closed, a tap on land opens the place's card, which follows the date (v0.88.2): moved in
// the Time machine, and dragging a finger along its chart, as along the panel's own. The filter alone, with one religion's
// part of the people, before 3000 BC and where nobody lived; the link and the search; in Spanish.
{
  const { page, errors } = await open({ ...devices['Pixel 7'] }, '#p=globe&l=political&c=20,25,1.2&lang=en');
  const F = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const info = () => F(() => JSON.parse(JSON.stringify(window.atlas.religions.info)));
  const text = (sel) => F((sel) => document.querySelector(sel)?.textContent ?? '', sel);
  const click = (sel) => F((sel) => document.querySelector(sel)?.click(), sel);
  const when = (y) => F((y) => window.atlas.app.setWhen(y), y);
  // A place's figures as they stand: the date and the text over the chart, its white line (per cent of the way) and the
  // line of text under it.
  const place = (sel) => F((sel) => { const b = document.querySelector(sel), x = b?.querySelector('.rel-cross')?.getAttribute('x1'); return b && { when: window.atlas.app.when, sub: b.closest('.country-card')?.querySelector('.card-sub')?.textContent ?? '', rows: [...b.querySelectorAll('.rel-row')].map((r) => r.querySelector('.rel-row-n').textContent + ' ' + r.querySelector('.rel-row-v').textContent), line: Math.round((x / 340) * 100), read: b.querySelector('.rel-read').textContent, y: Math.round(b.querySelector('.rel-areas').getBoundingClientRect().top), links: [...(b.closest('.country-card')?.querySelectorAll('.card-actions .pill') ?? [])].map((l) => l.textContent) }; }, sel);
  // A finger along a chart, from one part of its width to another; what it showed at each stop.
  const cdp = await page.context().newCDPSession(page);
  const drag = async (sel, from, to, stops = 6) => {
    await F((sel) => document.querySelector(sel).querySelector('.rel-areas').scrollIntoView({ block: 'center' }), sel); await wait(400);
    const r = await F((sel) => { const b = document.querySelector(sel).querySelector('.rel-areas').getBoundingClientRect(); return { x: b.x, y: b.y + b.height / 2, w: b.width }; }, sel), seen = [];
    const at = (k) => [{ x: r.x + r.w * (from + (to - from) * k), y: r.y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let k = 0; k <= stops; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k / stops) }); await wait(120); seen.push(await place(sel)); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(200);
    return seen;
  };
  /** The figures are of the date the map shows, at every stop: the text under the chart, and its line where the finger is. */
  const follows = (seen, from, to) => new Set(seen.map((s) => s.when)).size > 4 && seen.every((s, k) => Math.abs(s.line - 100 * (from + ((to - from) * k) / (seen.length - 1))) <= 3 && s.read.startsWith(s.when == null ? 'Today' : s.when < 0 ? `${-s.when} BC` : s.when < 100 ? `AD ${s.when}` : String(s.when)));
  const cells = (ids) => F((ids) => { const i = window.atlas.app.instance('religions'), l = i.def.legend(i); return { title: l.title, items: (l.items ?? []).map((x) => x.label), note: l.note, ids }; }, ids);

  await F(() => window.__menu('Religions through history'));
  await page.waitForFunction(() => window.atlas.religions.info.top.length, null, { timeout: 30000 }).catch(() => {});
  await wait(800);
  const t0 = await info(), lead0 = await text('.religions [data-rel="lead"]');
  check(t0.open && t0.year === 2020 && t0.top[0]?.c === 'chr' && t0.top[0].millions > 2200 && t0.top[0].millions < 2350 && t0.top[1]?.c === 'isl' && /Christianity/.test(lead0) && /2\.3 billion people, 29% of everyone/.test(lead0),
    `today: "${lead0}"`);
  const rows = await F(() => [...document.querySelectorAll('.religions [data-rel="rank"] [data-rel-row]')].map((r) => r.dataset.relRow));
  const spans = await F(() => document.querySelectorAll('.religions [data-rel="spans"] > *').length);
  check(rows.slice(0, 4).join() === 'chr,isl,hin,bud' && rows.includes('non') && rows.length > 15 && spans > 10, `the ranking (${rows.length}: ${rows.slice(0, 6).join(', ')}…) and the largest age by age (${spans} spans)`);

  await click('[data-rel-year="750"]'); await wait(700);
  const t1 = await info(), lead1 = await text('.religions [data-rel="lead"]');
  check(t1.year === 750 && t1.top[0].c === 'hin' && /^The largest in 750: Hinduism/.test(lead1) && (await F(() => window.atlas.app.when)) === 750, `750: "${lead1}"`);
  await when(-3000); await wait(400);
  await click('.religions [data-rel="play"]'); await wait(2500);
  const p1 = await info();
  await click('.religions [data-rel="play"]'); await wait(300);
  const p2 = await info(); await wait(900);
  const p3 = await info();
  check(p1.playing && p1.year > -3000 && !p2.playing && p3.year === p2.year, `Play goes through the dates (${p1.year} after 2.5 s) and pauses at ${p3.year}`);

  // A tap on Egypt.
  await when(750); await wait(500);
  const spot = await F(() => { const p = window.atlas.app.renderer.view.project(29.5, 26.5); return p && [p[0], p[1]]; });
  await page.touchscreen.tap(spot[0], spot[1]); await wait(900);
  const eg = await info(), box = await text('.religions [data-rel="place"]');
  check(eg.place === 'EGY' && eg.mix?.[0]?.[0] === 'chr' && eg.mix.some(([c]) => c === 'isl') && /Egypt/.test(box) && /Oriental Orthodox/.test(box) && /at first: Gods of ancient Egypt/.test(box) && /from \d+: Islam/.test(box), `a tap on Egypt in 750: ${(eg.mix ?? []).map(([c, v]) => `${c} ${Math.round(v)}`).join(', ')}`);
  const pd = await drag('.religions [data-rel="place"]', 0.15, 0.85);
  check(follows(pd, 0.15, 0.85) && /Gods of ancient Egypt/.test(pd[0].rows[0]) && /Islam/.test(pd.at(-1).rows[0]), `a finger along Egypt's chart in the panel: ${pd.map((s) => `${s.when} (${s.rows[0]})`).join(', ')}`);
  await when(1600); await wait(300);
  await F(() => document.querySelectorAll('.religions [data-rel="by"] .seg-btn')[1].click()); await wait(700);
  const br = await cells();
  check(/Main branch of religion, 1600/.test(br.title) && br.items.some((x) => /Catholic/.test(x)) && br.items.some((x) => /Sunni/.test(x)) && br.items.some((x) => /Protestant/.test(x)), `by branch: ${br.items.slice(0, 6).join(' / ')}`);

  // A page.
  await F(() => window.atlas.religions.open('islam'));
  await page.waitForSelector('[data-rel-page="islam"]', { timeout: 15000 }).catch(() => {});
  await wait(800);
  const pg = await F(() => {
    const el = document.querySelector('[data-rel-page="islam"]'), sec = (id) => el.querySelector(`[data-rel-sec="${id}"]`);
    return { secs: [...el.querySelectorAll('[data-rel-sec]')].map((s) => s.dataset.relSec), began: sec('began').textContent, books: sec('books').textContent, people: sec('people').textContent, muhammad: !!sec('people').querySelector('.rel-item img'), branches: sec('branches').querySelectorAll('[data-branch]').length, steps: el.querySelectorAll('[data-step]').length, ties: el.querySelectorAll('[data-rel-tie]').length, src: sec('sources').textContent.length };
  });
  check(['began', 'beliefs', 'life', 'books', 'people', 'branches', 'grew', 'places', 'today', 'ties', 'sources'].every((s) => pg.secs.includes(s)) && /As its followers tell it/.test(pg.began) && /What historians say/.test(pg.began) && /Who wrote it/.test(pg.books) && /its followers say/.test(pg.books) && /Muhammad/.test(pg.people) && !pg.muhammad && pg.branches > 5 && pg.steps > 6 && pg.ties > 2,
    `Islam's page: ${pg.secs.length} sections, ${pg.branches} branches, ${pg.steps} steps, ${pg.ties} ties`);
  await click('[data-step="1"]'); await wait(1900);
  const st = await F(() => { const v = window.atlas.app.renderer.view, c = v.center(); return { step: window.atlas.religions.info.step, when: window.atlas.app.when, show: window.atlas.app.instance('religions').options.show, lon: Math.round(c[0]), lat: Math.round(c[1]) }; });
  check(st.step === 1 && st.when === 622 && st.show === 'of:isl' && Math.abs(st.lon - 40) < 8 && Math.abs(st.lat - 23) < 8, `a step takes the map to its date and place: ${st.when} at ${st.lon}, ${st.lat}`);
  const tie = await F(() => { const b = document.querySelector('[data-rel-tie]'); b.click(); return b.dataset.relTie; });
  await page.waitForSelector(`[data-rel-page="${tie}"]`, { timeout: 15000 }).catch(() => {});
  await wait(300);
  const tied = (await info()).page;
  await click('.religions [data-rel="back"]'); await wait(500);
  const list = await F(() => [...document.querySelectorAll('.religions [data-rel-open]')].map((b) => b.dataset.relOpen));
  check(tied === tie && list.length === 53 && new Set(list).size === 53 && list[0] === 'christianity', `a tie opens ${tie}; All religions lists ${list.length}`);
  // Every page opens and says how its religion began.
  const bad = await F(async (ids) => {
    const out = [];
    for (const id of ids) {
      await window.atlas.religions.open(id);
      for (let k = 0; k < 40 && !document.querySelector(`[data-rel-page="${id}"]`); k++) await new Promise((r) => setTimeout(r, 25));
      const el = document.querySelector(`[data-rel-page="${id}"]`);
      if (!el || !el.querySelector('[data-rel-sec="began"]') || /undefined|NaN|\[object/.test(el.textContent)) out.push(id);
    }
    return out;
  }, list);
  check(!bad.length, `all 53 pages open${bad.length ? ': not ' + bad.join(', ') : ''}`);

  // Closed: the card of a place.
  await F(() => window.atlas.religions.close()); await wait(500);
  await when(1500); await F(() => { window.atlas.app.setOption('religions', 'show', 'main'); window.atlas.then.close(); window.atlas.app.renderer.view.flyTo({ lon: 45, lat: 24, zoom: 1.6 }, 1); }); await wait(1200);
  const at = await F(() => { const p = window.atlas.app.renderer.view.project(47, 21); return [p[0], p[1]]; });
  await page.touchscreen.tap(at[0], at[1]); await wait(900);
  const card = await text('[data-rel="card"]'), sub = await F(() => document.querySelector('[data-rel="card"]')?.closest('.country-card')?.textContent ?? '');
  check(!(await info()).open && /Islam/.test(card) && /Sunni/.test(card) && /Religion, 1500/.test(sub), `a tap on Arabia in 1500: "${sub.slice(0, 90)}"`);
  // The card follows the date: the Time machine's, and its own chart's.
  await when(500); await wait(300);
  const c5 = await place('[data-rel="card"]');
  await when(-5000); await wait(300);
  const c0 = await F(() => { const c = document.querySelector('[data-rel="card"]'); return `${c.closest('.country-card').querySelector('.card-sub').textContent} / ${c.firstElementChild.textContent}`; });
  await when(1234); await wait(300);
  const c12 = await place('[data-rel="card"]');
  check(/^Religion, 500 · about/.test(c5.sub) && !c5.rows.some((r) => /Islam/.test(r)) && c5.read.startsWith('500: ') && !c5.links.some((l) => /Islam/.test(l)) && c0 === 'Religion, 5000 BC / These maps start in 3000 BC.'
    && /^Religion, 1234 · about/.test(c12.sub) && /Islam/.test(c12.rows[0]) && c12.read.startsWith('1234: Islam') && c12.links.some((l) => /About: Islam/.test(l)) && c12.line > c5.line,
    `the card follows the Time machine: "${c5.sub}" (${c5.rows[0]}, line at ${c5.line}%), "${c0}", "${c12.sub}" (${c12.rows[0]}, line at ${c12.line}%)`);
  const cd = await drag('[data-rel="card"]', 0.3, 0.9), back = await drag('[data-rel="card"]', 0.9, 0.3);
  check(follows(cd, 0.3, 0.9) && follows(back, 0.9, 0.3) && new Set(back.map((s) => s.y)).size === 1 && cd.every((s) => s.sub.startsWith(`Religion, ${s.read.split(':')[0].replace('Today', 'today')}`)) && !/Islam/.test(cd[0].rows[0]) && /Islam/.test(cd.at(-1).rows[0]), `a finger along the card's chart, and back with the chart staying at its height: ${cd.map((s) => `${s.when} (${s.rows[0]})`).join(', ')}`);
  await when(1500);
  await F(() => window.atlas.app.setOption('religions', 'show', 'of:bud')); await wait(300);
  const only = await cells();
  await F(() => window.atlas.app.setOption('religions', 'show', 'main')); await when(-1000); await wait(300);
  const old = await cells();
  await when(-5000); await wait(300);
  const early = await cells();
  check(/Buddhism: part of the people, 1500/.test(only.title) && /million people/.test(only.note) && old.items.some((x) => /Nobody lived there yet/.test(x)) && /starts in 3000 BC/.test(early.note), `one religion: "${only.title}", ${only.note}; before 3000 BC: "${early.note.slice(0, 40)}…"`);
  await when(null);
  const hits = await F(() => window.atlas.shell.search.extra.flatMap((f) => f('sikhism', (s) => (/sikhism/i.test(s) ? 80 : 0))).map((h) => h.label));
  check(hits.includes('Sikhism'), `the search finds a religion: ${hits.join(', ')}`);
  // In Spanish, from a link.
  await F(() => { window.atlas.app.setLang('es'); location.hash = '#religion=judaism'; }); await wait(300);
  await F(() => window.atlas.religions.open('judaism')); await wait(900);
  const es = await text('[data-rel-page="judaism"]');
  await click('.religions [data-rel="back"]'); await F(() => document.querySelector('.religions .seg-btn').click()); await wait(700);
  await when(1000); await wait(300);
  const esLead = await text('.religions [data-rel="lead"]');
  check(/Cómo empezó/.test(es) && /Quién lo escribió/.test(es) && /millones de personas/.test(esLead), `en español: "${esLead}"`);
  await F(() => window.atlas.app.setLang('en'));
  check(!errors.length, `no page errors in Religions through history${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await page.context().close();
}

await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exit(failures.length ? 1 : 0);
