#!/usr/bin/env node
// Leaves out of the phone apps what they fetch from the website when it is asked for (Phase 5, docs/pompeii-3d-plan.md): the
// Sun's light in Pompeii in 3D on the four other dates of the farming year, 34 MB that few open and that would bring the
// Android app close to the store's limit; and all of Ostia and Tenochtitlan in 3D (Phases 6 and 7). src/native/urls.ts has the same rule for the app's side (native.mjs checks that they
// agree), src/native/sitefile.ts fetches them, and without a connection the usual date's light stands in (townlight.ts).
//
// Capacitor runs this by itself after it has copied dist/ into a native project ("capacitor:copy:after" in package.json), so
// that dist/, which is the website, keeps them. By hand: node scripts/app/lean.mjs android|ios
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The files left out, by their path under data/. */
export const LEFT_OUT = /^city3d\/((ostia|tenochtitlan)\/.+|[a-z]+\/sun-(then|now)-(january|april|july|september)-\d{4}\.jpg)$/;
/** Where each platform keeps its copy of the website. */
export const COPY = { android: 'android/app/src/main/assets/public', ios: 'ios/App/App/public' };

/** Every file under a folder, as paths with forward slashes. */
export function files(dir, at = '') {
  return fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(dir, `${at}${e.name}/`) : [`${at}${e.name}`]));
}

/** Takes them out of a copy of the website: how many files, and their bytes. */
export function lean(copy) {
  const data = path.join(copy, 'data');
  let n = 0, bytes = 0;
  for (const f of files(data, 'city3d/')) {
    if (!LEFT_OUT.test(f)) continue;
    const p = path.join(data, f);
    bytes += fs.statSync(p).size; n++;
    fs.unlinkSync(p);
  }
  return { n, bytes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const platform = process.argv[2] ?? process.env.CAPACITOR_PLATFORM_NAME;
  if (!COPY[platform]) { console.error(`lean: which app? android or ios (not ${platform})`); process.exit(process.argv[2] ? 1 : 0); }
  const { n, bytes } = lean(path.join(ROOT, COPY[platform]));
  // None at all means the files have been renamed, and that the app would carry them again without anyone noticing.
  if (!n) { console.error('lean: found none of the files to leave out'); process.exit(1); }
  console.log(`lean: ${n} files (${(bytes / 1e6).toFixed(1)} MB) left to the website`);
}
