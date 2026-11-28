// Add-ons (v0.58.0): where a pack's picture or sound is. A file of its zip becomes a blob: address (made when first
// asked for); a Commons file name becomes Commons' address (audio: its MP3 copy, which every phone plays); web
// addresses and data: files are used as they are.
import type { Media, MediaRef, Pack } from './format';
import type { Clip } from '../ui/audio';

/** MD5 of a string's UTF-8 bytes, as hex (Commons keeps a file in folders named after its name's MD5). */
export function md5(s: string): string {
  const b = new TextEncoder().encode(s);
  const n = (((b.length + 8) >>> 6) + 1) * 16;
  const w = new Uint32Array(n);
  for (let i = 0; i < b.length; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
  w[b.length >> 2] |= 0x80 << ((b.length % 4) * 8);
  w[n - 2] = b.length * 8;
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < n; o += 16) {
    let a = a0, bb = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (bb & c) | (~bb & d); g = i; }
      else if (i < 32) { f = (d & bb) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = bb ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (bb | ~d); g = (7 * i) % 16; }
      const tmp = d; d = c; c = bb;
      const x = (a + f + K[i] + w[o + g]) >>> 0;
      const r = R[(i >> 4) * 4 + (i % 4)];
      bb = (bb + ((x << r) | (x >>> (32 - r)))) >>> 0;
      a = tmp;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + bb) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0].map((v) => Array.from({ length: 4 }, (_, i) => ((v >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')).join('')).join('');
}

/** A Commons file's addresses: the original, its MP3 copy (sounds) or a picture of a width, and its page. */
export function commonsFile(file: string, width = 640) {
  const name = (file.charAt(0).toUpperCase() + file.slice(1)).replace(/ /g, '_');
  const h = md5(name);
  const dir = `${h[0]}/${h.slice(0, 2)}`, enc = encodeURIComponent(name);
  const orig = `https://upload.wikimedia.org/wikipedia/commons/${dir}/${enc}`;
  return {
    orig,
    mp3: /\.mp3$/i.test(name) ? orig : `https://upload.wikimedia.org/wikipedia/commons/transcoded/${dir}/${enc}/${enc}.mp3`,
    img: /\.svg$/i.test(name) || width <= 0 ? orig : `https://commons.wikimedia.org/wiki/Special:FilePath/${enc}?width=${width}`,
    page: `https://commons.wikimedia.org/wiki/File:${enc}`,
  };
}

/** The media types of a pack's files, by their extension. */
const TYPES: Record<string, string> = {
  svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac',
  json: 'application/json', geojson: 'application/geo+json',
};

/** The media of one installed pack: its zip's files and its table of named media. */
export class PackMedia {
  private urls = new Map<string, string>();
  constructor(private pack: Pack, private files: Map<string, Blob>) {}

  /** The media object a reference stands for (a name of the media table, with what the reference adds). */
  resolve(ref: MediaRef | null | undefined): Media | null {
    if (ref == null) return null;
    let m: Media = typeof ref === 'string' ? { src: ref } : { ...ref };
    if (m.src.startsWith('@')) {
      const named = this.pack.media?.[m.src.slice(1)];
      if (named == null) return null;
      const base: Media = typeof named === 'string' ? { src: named } : named;
      m = { ...base, ...m, src: base.src };
    }
    return m;
  }

  /** The address to load a file from, or null. Pictures from Commons come at `width` pixels. */
  url(ref: MediaRef | null | undefined, width = 640): string | null {
    const m = this.resolve(ref);
    if (!m) return null;
    return this.srcUrl(m.src, width, false);
  }

  private srcUrl(src: string, width: number, audio: boolean): string | null {
    if (src.startsWith('https://') || src.startsWith('data:')) return src;
    if (src.startsWith('commons:')) { const c = commonsFile(src.slice(8).trim(), width); return audio ? c.mp3 : c.img; }
    const known = this.urls.get(src);
    if (known) return known;
    const blob = this.files.get(src);
    if (!blob) return null;
    // A zip's files come without a type; an SVG picture shows only with its own (other files are known by their bytes).
    const type = blob.type || TYPES[src.slice(src.lastIndexOf('.') + 1).toLowerCase()] || '';
    const u = URL.createObjectURL(type && type !== blob.type ? new Blob([blob], { type }) : blob);
    this.urls.set(src, u);
    return u;
  }

  /** A sound as the app's player takes it (credit, seconds to play). */
  clip(ref: MediaRef | null | undefined): Clip | null {
    const m = this.resolve(ref);
    if (!m) return null;
    const src = this.srcUrl(m.src, 0, true);
    if (!src) return null;
    const commons = m.src.startsWith('commons:') ? commonsFile(m.src.slice(8).trim()) : null;
    const by = m.by ?? '';
    return { src, orig: commons?.orig ?? src, page: m.page ?? commons?.page ?? '', start: m.start ?? 0, end: m.end ?? 0, by: { en: by, es: by }, license: m.license ?? '' };
  }

  /** The credit line of a file: "Name · CC BY 4.0". */
  credit(ref: MediaRef | null | undefined): string {
    const m = this.resolve(ref);
    return m ? [m.by, m.license].filter(Boolean).join(' · ') : '';
  }

  /** Lets go of the blob addresses (the pack was turned off or removed). */
  free() { for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear(); }
}
