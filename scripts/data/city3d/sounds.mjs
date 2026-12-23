// Cuts the recordings AD 79's streets are heard with (src/city3d/sound.ts; Phase 3, step 4, docs/pompeii-3d-plan.md) out of
// the originals: the steady part of each, without beeps, dropouts and rumble, evened out and made equally loud, one channel
// (the app puts each on the side it is on), as MP3s every browser reads. The app itself fades the end of what goes round into
// its beginning. Needs ffmpeg, and the originals in one folder under the names below (they are not in the repository).
// Usage: node scripts/data/city3d/sounds.mjs <folder with the originals> [<where to write them>]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const [from, to = path.join(ROOT, 'public/data/city3d/sounds')] = process.argv.slice(2);
if (!from) { console.error('Usage: node scripts/data/city3d/sounds.mjs <folder with the originals> [<where to write them>]'); process.exit(1); }

/** How loud what goes round is made (LUFS), and the highest peak of all (dB). */
const LOUD = -20, PEAK = -3;
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons', AR = 'https://archive.org/download';
/** `cuts`: the parts kept (s, from and to), each faded into the next; `clean`: what is done to them; `rate`: kbit/s. */
const SOUNDS = [
  // (A beep at 38 s.)
  { name: 'crowd', of: 'crowd.wav', url: `${COMMONS}/a/a9/360703_eguobyte_large-crowd-medium-distance-stereo.wav`, cuts: [[1, 37]], clean: 'highpass=f=100', rate: 80 },
  // (The steadiest stretch, without the traffic's rumble.)
  { name: 'fountain', of: 'fountain.mp3', url: `${AR}/aporee_35922_41204/Rians0569.mp3`, cuts: [[27.5, 50]], clean: 'highpass=f=140', rate: 96 },
  // (Where only the children are heard, and not the music school behind them.)
  { name: 'children', of: 'children.mp3', url: `${AR}/aporee_58307_66882/CampielloPisani.mp3`, cuts: [[39.6, 55], [68.6, 82.5]], clean: 'highpass=f=180,dynaudnorm=f=500:g=7:m=9', rate: 80 },
  { name: 'crickets', of: 'night.mp3', url: `${AR}/aporee_68870_79894/20250714portlaNelleBADgrillons0h15.mp3`, cuts: [[41, 82]], clean: 'highpass=f=500:p=2,treble=g=-4:f=7000', rate: 96 },
  // (Between two dropouts of the phone it was recorded with, which heard nothing above 3.4 kHz.)
  { name: 'mill', of: 'mill.ogg', url: `${COMMONS}/7/71/Roman_mill.ogg`, cuts: [[9, 38]], clean: 'highpass=f=120,lowpass=f=3600', rate: 56 },
  // (It drives past once: made as loud all along.)
  { name: 'cart', of: 'wagon.mp3', url: 'https://www.nps.gov/nps-audiovideo/legacy/mp3/imr/avElement/yell-YELLhorsebackriders20150616T06.mp3', cuts: [[2.8, 15.3]], clean: 'highpass=f=110,volume=20dB,dynaudnorm=f=400:g=5:m=12,acompressor=threshold=-18dB:ratio=4:attack=2:release=80', rate: 96 },
  // What sounds once: as loud as its highest peak allows.
  { name: 'bray', of: 'donkey.wav', url: `${COMMONS}/2/25/157763_felix-blume_a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav`, once: true, cuts: [[0.12, 12.1]], clean: 'highpass=f=90', rate: 80 },
  { name: 'cock', of: 'cock.ogg', url: `${COMMONS}/0/0d/Medium_rooster_crowing.ogg`, once: true, cuts: [[2.78, 5.6]], clean: 'highpass=f=300', rate: 80 },
];

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.error?.message ?? r.stderr.split('\n').slice(-6).join('\n')}`);
  return r.stderr;
}
/** Its loudness (LUFS) and highest peak (dB). */
function measure(file) {
  const said = ffmpeg(['-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']), end = said.slice(said.lastIndexOf('Summary:'));
  return { loud: +/I:\s+(-?[\d.]+) LUFS/.exec(end)[1], peak: +/Peak:\s+(-?[\d.]+) dBFS/.exec(end)[1] };
}

fs.mkdirSync(to, { recursive: true });
const tmp = fs.mkdtempSync(path.join(ROOT, '.cache', 'sounds-'));
let all = 0;
try {
  for (const s of SOUNDS) {
    const src = path.join(from, s.of), wav = path.join(tmp, `${s.name}.wav`), out = path.join(to, `${s.name}.mp3`);
    if (!fs.existsSync(src)) throw new Error(`${s.of} is not in ${from}; it is from ${s.url}`);
    const parts = s.cuts.map(([a, b], i) => `[0:a:0]atrim=${a}:${b},asetpts=PTS-STARTPTS,aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono[p${i}]`);
    let last = 'p0';
    for (let i = 1; i < s.cuts.length; i++) { parts.push(`[${last}][p${i}]acrossfade=d=1.2:c1=qsin:c2=qsin[x${i}]`); last = `x${i}`; }
    const long = s.cuts.reduce((a, [f, t]) => a + t - f, 0) - 1.2 * (s.cuts.length - 1);
    const fade = s.once ? `,afade=t=in:d=0.04,afade=t=out:st=${(long - 0.35).toFixed(2)}:d=0.35` : '';
    ffmpeg(['-y', '-i', src, '-filter_complex', `${parts.join(';')};[${last}]${s.clean}${fade}[o]`, '-map', '[o]', '-c:a', 'pcm_f32le', wav]);
    const was = measure(wav), gain = s.once ? PEAK - was.peak : LOUD - was.loud;
    ffmpeg(['-y', '-i', wav, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=${(10 ** (PEAK / 20)).toFixed(3)}:level=false:attack=3:release=60`, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', `${s.rate}k`, '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', out]);
    const now = measure(out), size = fs.statSync(out).size;
    all += size;
    console.log(`${s.name.padEnd(9)} ${long.toFixed(1).padStart(5)} s  ${(size / 1024).toFixed(0).padStart(4)} KB  ${now.loud.toFixed(1)} LUFS, peak ${now.peak.toFixed(1)} dB  (${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB)`);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${SOUNDS.length} recordings, ${(all / 1e6).toFixed(2)} MB, in ${path.relative(ROOT, to) || to}`);
