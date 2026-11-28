// Add-ons (v0.58.0): reads a .zip without a library: the central directory gives each file's place, size and method;
// stored files (method 0) are sliced out, deflated ones (method 8) go through the browser's DecompressionStream.
// Files are Blobs (read only when used), so a pack with long recordings costs no memory until they play.

export interface ZipFile { path: string; blob: Blob; size: number }

const EOCD = 0x06054b50, CEN = 0x02014b50, LOC = 0x04034b50;

/** The files of a zip (folders left out). Throws on a file that is not a zip, or a method it can't read. */
export async function readZip(file: Blob): Promise<ZipFile[]> {
  // The end record is in the last 64 KB + 22 bytes (after a comment of at most 64 KB).
  const tailLen = Math.min(file.size, 65557);
  const tail = new DataView(await file.slice(file.size - tailLen).arrayBuffer());
  let end = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === EOCD) { end = i; break; }
  if (end < 0) throw new Error('not a zip');
  let count = tail.getUint16(end + 10, true);
  let cenSize = tail.getUint32(end + 12, true);
  let cenAt = tail.getUint32(end + 16, true);
  // ZIP64: the sizes are in the ZIP64 end record.
  if (cenAt === 0xffffffff || count === 0xffff) {
    const locAt = file.size - tailLen + end - 20;
    const loc = new DataView(await file.slice(locAt, locAt + 20).arrayBuffer());
    if (loc.getUint32(0, true) !== 0x07064b50) throw new Error('bad zip64');
    const z64At = Number(loc.getBigUint64(8, true));
    const z64 = new DataView(await file.slice(z64At, z64At + 56).arrayBuffer());
    count = Number(z64.getBigUint64(32, true));
    cenSize = Number(z64.getBigUint64(40, true));
    cenAt = Number(z64.getBigUint64(48, true));
  }
  const cen = new DataView(await file.slice(cenAt, cenAt + cenSize).arrayBuffer());
  const names = new TextDecoder();
  const out: ZipFile[] = [];
  let p = 0;
  for (let n = 0; n < count && p + 46 <= cen.byteLength; n++) {
    if (cen.getUint32(p, true) !== CEN) throw new Error('bad zip directory');
    const flags = cen.getUint16(p + 8, true);
    const method = cen.getUint16(p + 10, true);
    let csize = cen.getUint32(p + 20, true), usize = cen.getUint32(p + 24, true);
    const nlen = cen.getUint16(p + 28, true), xlen = cen.getUint16(p + 30, true), clen = cen.getUint16(p + 32, true);
    let lho = cen.getUint32(p + 42, true);
    const name = names.decode(new Uint8Array(cen.buffer, cen.byteOffset + p + 46, nlen));
    // ZIP64 sizes and offset in the extra field.
    if (csize === 0xffffffff || usize === 0xffffffff || lho === 0xffffffff) {
      let x = p + 46 + nlen;
      const xEnd = x + xlen;
      while (x + 4 <= xEnd) {
        const id = cen.getUint16(x, true), len = cen.getUint16(x + 2, true);
        if (id === 1) {
          let q = x + 4;
          if (usize === 0xffffffff) { usize = Number(cen.getBigUint64(q, true)); q += 8; }
          if (csize === 0xffffffff) { csize = Number(cen.getBigUint64(q, true)); q += 8; }
          if (lho === 0xffffffff) lho = Number(cen.getBigUint64(q, true));
          break;
        }
        x += 4 + len;
      }
    }
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw new Error(`encrypted file in zip: ${name}`);
    // The data starts after the local header, whose name and extra lengths may differ from the directory's.
    const lh = new DataView(await file.slice(lho, lho + 30).arrayBuffer());
    if (lh.getUint32(0, true) !== LOC) throw new Error('bad zip entry');
    const start = lho + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    const raw = file.slice(start, start + csize);
    let blob: Blob;
    if (method === 0) blob = raw;
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot unzip');
      blob = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    } else throw new Error(`zip method ${method} not supported (use Deflate or Store): ${name}`);
    out.push({ path: name, blob, size: usize });
  }
  return out;
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** A zip of the files given, stored without compression (media files are compressed already). */
export async function writeZip(files: { path: string; blob: Blob }[]): Promise<Blob> {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [], dir: BlobPart[] = [];
  let off = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const name = enc.encode(f.path), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, LOC, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x800, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
    parts.push(lh.buffer, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, CEN, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x800, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    dir.push(ch.buffer, name);
    off += 30 + name.length + data.length;
  }
  const dirSize = dir.reduce((n, x) => n + (x instanceof ArrayBuffer ? x.byteLength : (x as Uint8Array).length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, EOCD, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, dirSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
}
