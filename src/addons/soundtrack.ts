// Add-ons (v0.59.0): a pack's background music under its quizzes, daily challenges, Fill the map sets and Master
// decks (`music`, like a tour's): one sound looped, or a list played in turn and round again, at the set's `volume`.
// It fades out and waits while a question's, a target's or a card's own sound plays (two pieces at once would hide
// the one asked about), and, in a quiz, until a question with sounds is answered; then it comes back. Readers turn it off with its switch, which
// stays off for every pack until turned on again. It has its own switch, apart from the tours' music.
import type { Live } from './addons';
import type { MediaRef } from './format';
import { onClip, clipPlaying } from '../ui/audio';

/** The tours' music switch (the ♫ button of a tour, and Settings → Add-ons). */
export const MUSIC_KEY = 'atlas-addons:music';
export const musicWanted = () => { try { return localStorage.getItem(MUSIC_KEY) !== '0'; } catch { return true; } };
export const setMusicWanted = (on: boolean) => { try { localStorage.setItem(MUSIC_KEY, on ? '1' : '0'); } catch { /* not kept */ } };
/** The background music of quizzes, sets and decks: its own switch (a quiz's ♫ button, and Settings → Add-ons). */
export const BG_KEY = 'atlas-addons:bg-music';
export const bgWanted = () => { try { return localStorage.getItem(BG_KEY) !== '0'; } catch { return true; } };
const setBgWanted = (on: boolean) => { try { localStorage.setItem(BG_KEY, on ? '1' : '0'); } catch { /* not kept */ } };

class Soundtrack {
  private el: HTMLAudioElement | null = null;
  private list: string[] = [];
  private track = 0;
  private volume = 0.4;
  private fade = 0;
  /** A clip of the app's player (the question's sound) is playing, or a question with sounds waits for its answer: the music waits. */
  private held = false;
  private pinned = false;
  private off: (() => void) | null = null;

  /** Plays a playlist (null or empty: stops). The same list playing goes on. */
  play(live: Live, m: MediaRef | MediaRef[] | null | undefined, volume = 0.4) {
    const list = (m == null ? [] : Array.isArray(m) ? m : [m]).map((x) => live.media.clip(x)?.src).filter((x): x is string => !!x);
    this.volume = Math.max(0, Math.min(1, volume));
    if (list.length && list.join('|') === this.list.join('|')) { this.resume(); return; }
    this.stop();
    if (!list.length) return;
    this.list = list;
    this.track = 0;
    const a = (this.el ??= this.make());
    a.loop = list.length === 1;
    a.src = list[0];
    this.off ??= onClip(() => this.follow());
    this.held = clipPlaying() || this.pinned;
    if (!this.held) this.resume();
  }

  /** Stops the music and forgets the playlist. */
  stop() {
    clearInterval(this.fade); this.fade = 0;
    this.list = [];
    this.pinned = false; this.held = false;
    this.off?.(); this.off = null;
    if (this.el) { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); }
  }

  /** Is there music to play (for a music button)? */
  get has() { return this.list.length > 0; }

  /** The reader's switch: on plays it (unless a sound is playing), off pauses it. */
  setWanted(on: boolean) {
    setBgWanted(on);
    if (on) this.resume(); else this.fadeTo(0, 300, () => this.el?.pause());
  }

  private make() {
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('ended', () => {
      if (!this.list.length) return;
      this.track = (this.track + 1) % this.list.length;
      a.src = this.list[this.track];
      if (bgWanted() && !this.held) void a.play().catch(() => {});
    });
    // A track that cannot be played (gone from its site): the next one.
    a.addEventListener('error', () => {
      if (this.list.length < 2 || !a.getAttribute('src')) return;
      this.list.splice(this.track % this.list.length, 1);
      this.track %= this.list.length;
      a.src = this.list[this.track];
      if (bgWanted() && !this.held) void a.play().catch(() => {});
    });
    return a;
  }

  /**
   * Keeps the music quiet while a question that has its own sounds waits for its answer (a listening question: the
   * reader plays the sounds in any order), and lets it come back once answered.
   */
  hold(on: boolean) {
    if (this.pinned === on) return;
    this.pinned = on;
    this.follow();
  }

  /** The app's clip player changed: hold the music while a clip plays, bring it back after. */
  private follow() {
    const now = clipPlaying() || this.pinned;
    if (now === this.held) return;
    this.held = now;
    if (now) this.fadeTo(0, 400, () => this.el?.pause());
    else window.setTimeout(() => { if (!this.held) this.resume(); }, 900);
  }

  private resume() {
    const a = this.el;
    if (!a || !this.list.length || !bgWanted() || this.held) return;
    if (a.paused) { a.volume = 0; void a.play().catch(() => {}); }
    this.fadeTo(this.volume, 900);
  }

  private fadeTo(v: number, ms: number, then?: () => void) {
    const a = this.el;
    clearInterval(this.fade); this.fade = 0;
    if (!a) return;
    const from = a.volume, t0 = performance.now();
    this.fade = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (v - from) * p));
      if (p >= 1) { clearInterval(this.fade); this.fade = 0; then?.(); }
    }, 40);
  }
}

/** The one soundtrack of the packs' quizzes, dailies, Fill the map sets and decks (a tour has its own). */
export const soundtrack = new Soundtrack();
