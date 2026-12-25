// The sound of AD 79's streets (Phase 3, step 4, docs/pompeii-3d-plan.md): recordings played as loud, and from the side, as
// hear.ts works out from what is really going on round the listener. Off until the sound button is tapped: only then is
// anything fetched, and a phone lets sound begin only from a tap. Each recording goes round without a seam; steps, barks and
// the cock at dawn sound once each, now one take and now another. The recordings and where they are from: sounds.ts.
import { dataUrl } from '../data/store';
import { LOOPS, hear, type Around, type Heard, type Loop, type Once, type Source } from './hear';
import { SOUNDS } from './sounds';
import type { City3DView } from './viewer';

/** How long a recording's end runs into its beginning (s); how often it is worked out what is heard (s). */
const SEAM = 1.2, EVERY = 0.12;
/** How loud all of it is: a busy street about as loud as speech in a video, a quiet night still to be heard on a phone. */
const LEVEL = 1.5;
/** Peaks are held at about this (dB), so that a mill or children close by are never cut off. */
const TOP = -4;
/** One step, on foot (m); how near a chained dog has to be to bark at you (m). */
const STRIDE = 0.74, BARKS = 5;

/** Whether there is anything to hear yet. */
export const hasSound = () => Object.keys(SOUNDS).length > 0;

export class Sound {
  on = false;
  /** 'loading' until the recordings are here. */
  state: 'off' | 'loading' | 'on' | 'error' = 'off';
  /** What was worked out last, for tests. */
  heard: Record<Loop, Heard> | null = null;
  readonly played: Partial<Record<Once, number>> = {};
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private readonly loops = new Map<Loop, { gain: GainNode; pan: StereoPannerNode; level: number }>();
  private readonly once = new Map<Once, AudioBuffer>();
  private due = 0;
  private was = { x: NaN, z: NaN }; private gone = 0; private foot = 0;
  private barked = new Map<object, number>();
  private next: Record<'cock' | 'bray' | 'bark', number> = { cock: 6, bray: 14, bark: 20 };
  private readonly hidden = () => { if (document.hidden) void this.ac?.suspend(); else if (this.on) void this.ac?.resume(); };

  constructor(private readonly view: City3DView, private readonly told: () => void) { document.addEventListener('visibilitychange', this.hidden); }

  /** From a tap on the button. */
  toggle() { if (this.on) this.stop(); else this.start(); }

  private start() {
    this.on = true;
    try {
      if (!this.ac) {
        this.ac = new AudioContext();
        // Nothing gets louder than it should when many sounds meet.
        const press = this.ac.createDynamicsCompressor();
        press.threshold.value = -16; press.ratio.value = 5; press.attack.value = 0.01; press.release.value = 0.3;
        this.out = this.ac.createGain();
        this.out.gain.value = 0;
        // (A compressor makes all of it louder by 0.6 of what it takes off at full level: taken back after the second one.)
        const hold = this.ac.createDynamicsCompressor(), back = this.ac.createGain();
        hold.threshold.value = TOP; hold.knee.value = 0; hold.ratio.value = 20; hold.attack.value = 0.001; hold.release.value = 0.12;
        back.gain.value = 10 ** ((TOP * (1 - 1 / 20) * 0.6) / 20);
        this.out.connect(press).connect(hold).connect(back).connect(this.ac.destination);
        this.state = 'loading';
        void this.load();
      }
      void this.ac.resume();
      this.out!.gain.setTargetAtTime(LEVEL, this.ac.currentTime, 0.4);
      if (this.state === 'off') this.state = 'on';
    } catch { this.on = false; this.state = 'error'; }
    this.told();
  }
  private stop() {
    this.on = false;
    if (this.state === 'on') this.state = 'off';
    const { ac, out } = this;
    if (ac && out) { out.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => { if (!this.on) void ac.suspend(); }, 500); }
    this.told();
  }

  private async load() {
    const ac = this.ac!;
    let got = 0;
    await Promise.all(Object.entries(SOUNDS).map(async ([id, s]) => {
      try {
        const r = await fetch(dataUrl(`city3d/sounds/${s.file}`));
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const b = await ac.decodeAudioData(await r.arrayBuffer());
        if (this.view.closed) return;
        got++;
        if ((LOOPS as string[]).includes(id)) this.loop(id as Loop, b, s.gain); else this.once.set(id as Once, b);
      } catch (e) { console.warn('no sound:', id, e); }
    }));
    if (this.view.closed) return;
    this.state = got ? (this.on ? 'on' : 'off') : 'error';
    if (!got) this.on = false;
    this.told();
  }

  /** A recording that goes round: its end faded into its beginning, so that no seam is heard. */
  private loop(id: Loop, b: AudioBuffer, level: number) {
    const ac = this.ac!, seam = Math.floor(Math.min(SEAM, b.duration / 4) * b.sampleRate), n = b.length - seam, round = ac.createBuffer(1, n, b.sampleRate), to = round.getChannelData(0);
    for (let c = 0; c < b.numberOfChannels; c++) { const from = b.getChannelData(c); for (let i = 0; i < n; i++) to[i] += from[i] / b.numberOfChannels; for (let i = 0; i < seam; i++) { const k = i / seam; to[i] += (from[n + i] * Math.cos((k * Math.PI) / 2) + from[i] * (Math.sin((k * Math.PI) / 2) - 1)) / b.numberOfChannels; } }
    const src = ac.createBufferSource(), gain = ac.createGain(), pan = ac.createStereoPanner();
    src.buffer = round; src.loop = true;
    gain.gain.value = 0;
    src.connect(gain).connect(pan).connect(this.out!);
    src.start(0, Math.random() * round.duration);
    this.loops.set(id, { gain, pan, level });
  }

  /** One of the takes of a sound that sounds once. */
  private play(id: Once, gain: number, pan = 0) {
    const b = this.once.get(id), s = SOUNDS[id], { ac, out } = this;
    this.played[id] = (this.played[id] ?? 0) + 1;
    if (!b || !s || !ac || !out || gain < 0.01) return;
    const takes = s.takes ?? [[0, b.duration]], [from, long] = takes[Math.floor(Math.random() * takes.length)], src = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner();
    src.buffer = b; src.playbackRate.value = 0.95 + Math.random() * 0.1;
    g.gain.value = gain * s.gain; p.pan.value = pan;
    src.connect(g).connect(p).connect(out);
    src.start(0, from, long);
  }

  /** What is round the listener just now. */
  private around(): Around {
    const { view } = this, cam = view.camera, f = view.focus(), now = view.info.epoch === 'now', x = f.dist ? cam.position.x : f.x, z = f.dist ? cam.position.z : f.z, hour = view.clock;
    const folk = view.folk[now ? 'now' : 'then'], near = (l: Source[]) => l.filter((s) => Math.abs(s.x - x) < 80 && Math.abs(s.z - z) < 80), A = now ? null : view.animals, town = view.town, plan = view.plan!;
    const people: Source[] = [], beasts: Source[] = [], games = new Map<number, Source>();
    for (const w of folk?.people ?? []) if (w.on && w.here > 0.5 && !w.part) people.push({ x: w.x, z: w.z, much: w.clip === 'talk' ? 1 : w.clip === 'listen' || w.clip === 'counter' ? 0.45 : 0.16 });
    if (!now) view.day?.games.forEach((g, i) => { if (Math.abs(g.p[0] - x) < 70 && Math.abs(g.p[1] - z) < 70) games.set(i, { x: g.p[0], z: g.p[1], much: 0 }); });
    if (games.size && view.crowd) for (const w of folk?.people ?? []) { if (!w.on || (w.clip !== 'nuts' && w.clip !== 'ball' && w.clip !== 'run')) continue; const s = view.crowd.soul(w), g = s?.stays.find((t) => t.game !== undefined && t.from <= hour && t.till > hour)?.game, q = g === undefined ? undefined : games.get(g); if (q) q.much! += w.clip === 'run' ? 0.4 : w.clip === 'ball' ? 0.25 : 0.12; }
    for (const b of A?.beasts.beasts ?? []) if (b.on && b.here > 0.4 && b.clip === 'walk' && b.card !== 'dog') beasts.push({ x: b.x, z: b.z, much: 0.6 });
    const spot = ([a, b]: [number, number]): Source => ({ x: a, z: -b }), open = (h?: [number, number]) => !!h && hour > h[0] + 0.2 && hour < h[1] - 0.2;
    return {
      x, z, up: f.dist ? Math.max(0, cam.position.y - 1.6) : 0, yaw: Math.atan2(-this.ahead().x, -this.ahead().z), hour: view.hourNow, rise: view.sun.rise, set: view.sun.set, chirp: { january: 0, april: 0.25, july: 1.5, september: 1.25, october: 1 }[view.info.date], people,
      fountains: now ? [] : near((town?.places ?? []).filter((p) => p.kind === 'fountain' || p.kind === 'basin').map((p) => spot(p.at))),
      carts: (A?.traffic.boxes ?? []).filter((b) => b.half > 0.8 && b.v > 0.1).map((b) => ({ x: b.x, z: b.z, much: b.v })), beasts,
      mills: (A?.mills ?? []).filter((m) => open(m.hours)).map((m) => spot(m.at)),
      hammers: now ? [] : near([...plan.shops, ...(town?.shops ?? [])].filter((s) => s.kind === 'workshop' && open(s.hours)).map((s) => spot(s.at))),
      games: [...games.values()].filter((g) => g.much! > 0),
    };
  }
  /** The way the camera looks, along the ground. */
  private ahead() { const e = this.view.camera.matrixWorld.elements; return { x: -e[8], z: -e[10] }; }

  frame(dt: number) {
    if (!this.on || !this.ac || this.state !== 'on') return;
    this.steps();
    this.due -= dt;
    if (this.due > 0) return;
    const passed = EVERY - this.due, t = this.ac.currentTime, at = this.around();
    this.due = EVERY;
    const heard = (this.heard = hear(at));
    for (const [id, l] of this.loops) { l.gain.gain.setTargetAtTime(heard[id].gain * l.level, t, 0.18); l.pan.pan.setTargetAtTime(heard[id].pan, t, 0.18); }
    if (this.view.info.epoch !== 'now') this.calls(at, passed);
  }

  /** One's own steps, or theirs whom one follows. */
  private steps() {
    const { view } = this, f = view.following && view.crowd?.body(view.following.soul), p = view.focus();
    if (p.dist) { this.was.x = NaN; return; }
    if (f) {
      if (f.clip !== 'walk' && f.clip !== 'carry' && f.clip !== 'hold') return;
      const k = Math.floor(f.at * 2);
      if (k !== this.foot) { this.foot = k; this.play('step', 0.3); }
      return;
    }
    const d = Math.hypot(p.x - this.was.x, p.z - this.was.z);
    this.was.x = p.x; this.was.z = p.z;
    // (Set down somewhere else: no steps.)
    if (!(d < 1.5)) { this.gone = 0; return; }
    this.gone += d;
    if (this.gone > STRIDE) { this.gone %= STRIDE; this.play('step', 0.42); }
  }

  /** Those that sound now and then: a chained dog at whoever comes to its door, dogs far off by night, a donkey, the cocks. */
  private calls(at: Around, passed: number) {
    const A = this.view.animals, n = this.next, side = (x: number, z: number) => { const d = Math.hypot(x - at.x, z - at.z) || 1; return Math.max(-0.7, Math.min(0.7, ((x - at.x) * Math.cos(at.yaw) - (z - at.z) * Math.sin(at.yaw)) / Math.max(d, 2.5))); };
    if (!this.view.focus().dist) for (const d of A?.dogs ?? []) {
      if (!d.chain) continue;
      const far = Math.hypot(d.stays[0].p[0] - at.x, d.stays[0].p[1] - at.z), last = this.barked.get(d) ?? -99;
      if (far < BARKS && this.ac!.currentTime - last > 14) { this.barked.set(d, this.ac!.currentTime); this.play('bark', 0.85 / (1 + far / 4), side(d.stays[0].p[0], d.stays[0].p[1])); }
    }
    for (const k of ['cock', 'bray', 'bark'] as const) n[k] -= passed;
    const soft = 1 / (1 + at.up / 40), r = Math.random;
    if (n.cock <= 0) { n.cock = 14 + r() * 40; if (at.hour > at.rise - 1.4 && at.hour < at.rise + 1.2) this.play('cock', (0.12 + r() * 0.2) * soft, r() * 1.4 - 0.7); }
    if (n.bark <= 0) { n.bark = 25 + r() * 60; if (at.hour > at.set + 0.8 || at.hour < at.rise - 0.6) this.play('bark', (0.05 + r() * 0.08) * soft, r() * 1.4 - 0.7); }
    if (n.bray <= 0) {
      n.bray = 40 + r() * 80;
      const ass = (A?.beasts.beasts ?? []).filter((b) => b.on && A!.beasts.names[b.kind] === 'ass' && Math.hypot(b.x - at.x, b.z - at.z) < 60)[0];
      if (ass) this.play('bray', 0.6 / (1 + Math.hypot(ass.x - at.x, ass.z - at.z) / 9), side(ass.x, ass.z));
    }
  }

  close() { document.removeEventListener('visibilitychange', this.hidden); this.on = false; void this.ac?.close().catch(() => { /* closed already */ }); this.ac = null; }
}
