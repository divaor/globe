// Checks that nothing of one hour's light is shown with another's brightness in the 3D cities (docs/pompeii-3d-plan.md), with
// Node and a renderer that only notes what it is asked for: that from the first frame of a new hour on the clouds are as bright
// as its light makes them (src/city3d/clouds.ts), that no picture of the Sun's light stands in for the lamps' nor theirs for the
// Sun's while it is on its way (townlight.ts), and that the shadows are never left as those of the few things that are being made
// ready (ahead.ts). Each of the three made the view flash white, or the town blink.
// Usage: node scripts/test/flash.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DATA = path.join(ROOT, 'public/data/city3d');
const { rolldown } = await import('rolldown');
async function load(name) {
  // (The app's data address is of no use here: files are asked for by their own names.)
  const stubs = { name: 'stubs', resolveId: (id) => (/app\/i18n$/.test(id) ? '\0i18n' : /data\/store$/.test(id) ? '\0store' : /^\.\/files$/.test(id) ? '\0files' : null), load: (id) => (id === '\0i18n' ? 'export const L = (en) => en; export const t5 = (x) => x;' : id === '\0store' ? 'export const dataUrl = (p) => p;' : id === '\0files' ? 'export const cityFile = async (p) => (await fetch(p)).blob();' : null) };
  const bundle = await rolldown({ input: path.join(ROOT, `src/city3d/${name}.ts`), platform: 'neutral', logLevel: 'silent', external: ['astronomy-engine', /^three/], plugins: [stubs] });
  const { output } = await bundle.generate({ format: 'esm' }), out = path.join(ROOT, '.cache', `test-flash-${name}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, output[0].code);
  return import(`file://${out.replace(/\\/g, '/')}?${Date.now()}`);
}
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failed++; };
/** A renderer that draws nothing; `on`: told of each picture asked for. */
const renderer = (on = () => {}) => ({ autoClear: true, target: null, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; }, render(scene, camera) { on(scene, camera, this.target); } });
const { PhotoLight } = await load('look'), { Clouds, cloudsIn } = await load('clouds'), { TownLight } = await load('townlight'), { Ahead } = await load('ahead');

// --- the clouds --------------------------------------------------------------------------------------------------------------
const light = new PhotoLight(), sunAt = (alt) => { const a = THREE.MathUtils.degToRad(alt); light.update(new THREE.Vector3(Math.cos(a), Math.sin(a), 0), alt); };
const now = () => cloudsIn(light.hazeColour.value, light.sunHaze.value, new THREE.Vector3());
for (const [moving, tier] of [[true, 'full'], [false, 'light']]) {
  const clouds = new Clouds(renderer(), light, !moving);
  /** By how much the clouds shown are too bright or too dark for the hour, at most, in the next `n` frames. */
  const off = (n) => {
    let worst = 1, late = 0;
    for (let i = 0; i < n; i++) {
      clouds.update(1 / 60, moving);
      const want = now(), shown = clouds.lit[0].clone().multiply(clouds.since.value);
      for (const k of ['x', 'y', 'z']) { const r = shown[k] / want[k]; worst = Math.max(worst, r, 1 / r); }
      if (clouds.lit[0].distanceTo(want) > want.length() * 0.01) late++;
    }
    return { worst, late };
  };
  sunAt(40); clouds.hour(); off(61); // (in the middle of a round)
  const day = now(); sunAt(-20); clouds.hour();
  const night = off(60), times = day.length() / now().length();
  check(times > 500, `${tier} tier: the clouds of a day are ${Math.round(times)} times as bright as a night's`);
  check(night.worst < 1.001 && night.late >= 7 && night.late <= 16, `${tier} tier: at nightfall they are as bright as the night has them from the first frame on, though the picture is the day's for ${night.late} more`);
  sunAt(40); clouds.hour();
  const back = off(60);
  check(back.worst < 1.001, `${tier} tier: and by day again as bright as the day has them`);
  // The clock dragged from the afternoon into the night, a little every frame.
  let worst = 1;
  for (let alt = 30; alt > -20; alt -= 0.25) { sunAt(alt); clouds.hour(); worst = Math.max(worst, off(1).worst); }
  check(worst < 1.001, `${tier} tier: and all the while the clock is dragged through dusk`);
  clouds.dispose();
}

// --- the lamps' picture on its way ---------------------------------------------------------------------------------------------
{
  const info = JSON.parse(fs.readFileSync(path.join(DATA, 'pompeii/light.json'), 'utf8')), [w, h] = info.size, sent = [];
  const hold = new Map();
  globalThis.fetch = async (u) => {
    const name = String(u).split('/').pop();
    if (name === 'light.json') return { ok: true, json: async () => info };
    sent.push(name);
    if (hold.has(name[0])) await new Promise((r) => hold.get(name[0]).push(r));
    return { ok: true, blob: async () => name, arrayBuffer: async () => new ArrayBuffer(0) };
  };
  globalThis.createImageBitmap = async () => ({ width: w, height: h * 3, close() {} });
  globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: (x, y, a, b) => ({ width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }) }) }) };
  const town = await TownLight.load('pompeii/', renderer(), async () => new ArrayBuffer(8), 12, false), of = town.times.then, tick = () => new Promise((r) => setTimeout(r, 20));
  /** What the town's light was last drawn from. */
  let last = null;
  const quad = of.quad.render.bind(of.quad);
  of.quad.render = (r) => { last = of.gain.value ? (of.lamps ? 'lamps' : 'sun') : 'none'; quad(r); };
  town.hour(15); await tick(); await tick();
  check(last === 'sun', `by day the town has the Sun's light back from its walls (${last})`);
  hold.set('l', []); town.hour(19.4, true); await tick();
  check(last === 'none' && sent.some((n) => n.startsWith('lamps')), `at nightfall none, until the lamps' picture is there (${last})`);
  hold.get('l').forEach((r) => r()); hold.delete('l'); await tick(); await tick();
  check(last === 'lamps', `then the lamps' (${last})`);
  hold.set('s', []); town.hour(9); await tick();
  check(last === 'none', `in the morning none, until the Sun's is there (${last})`);
  hold.get('s').forEach((r) => r()); hold.delete('s'); await tick(); await tick();
  check(last === 'sun', `then the Sun's (${last})`);
  town.hour(19.4, true); town.hour(9); town.hour(19.4, true);
  check(last === 'lamps', `and pictures that are here already are shown at once (${last})`);
}

// --- the shadows while the other pictures are made ready -------------------------------------------------------------------------
{
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), sun = new THREE.DirectionalLight(), THEN = 1, NOW = 2, drawn = [];
  for (let i = 0; i < 150; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.castShadow = i % 3 === 0; m.layers.set(i % 2 ? THEN : NOW); scene.add(m); }
  sun.shadow.autoUpdate = false; camera.layers.set(THEN);
  // As three does: a light's shadows when they are due, once a frame for each camera, of what that camera's layers show.
  let frame = 0, holds = 0; const done = new WeakMap();
  const r = renderer((_, cam) => {
    drawn.push(cam);
    if (!sun.shadow.needsUpdate || done.get(cam) === frame) return;
    done.set(cam, frame); sun.shadow.needsUpdate = false; holds = cam.layers.mask;
  });
  const ahead = new Ahead(r, scene, camera, [{ layers: 1 << THEN, passes: false }, { layers: 1 << NOW, passes: false }]);
  // (A clock of its own, 60 frames to the second: the steps are paced by how long they take.)
  Object.defineProperty(globalThis, 'performance', { value: { now: () => frame * 16.7 }, configurable: true });
  let wrong = 0, steps = 0; sun.shadow.needsUpdate = true;
  while (!ahead.done && ++frame < 5000) {
    sun.shadow.needsUpdate = true; // (people walking)
    const n = drawn.length, { shadows } = ahead.step(null, sun);
    steps += drawn.length - n;
    if (shadows) sun.shadow.needsUpdate = true;
    r.render(scene, camera);
    if (holds !== 1 << THEN) wrong++;
  }
  check(ahead.done && steps > 10, `the two pictures are made ready in ${steps} steps`);
  check(!wrong, `and no frame has the shadows of what is made ready in place of the town's (${wrong} of ${frame})`);
}
console.log(failed ? `\n${failed} failed` : '\nall well');
process.exit(failed ? 1 : 0);
