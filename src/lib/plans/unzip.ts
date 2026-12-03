import { inflateRawSync } from "node:zlib";

// A small zip reader for Google's exports (Takeout and the Data
// Portability API both send .zip archives): the files' names and bytes,
// stored or deflated. No zip64, no encryption; too big or unusual, it
// throws and the caller says the file couldn't be read.

export type ZipEntry = { name: string; data: Buffer };

const MAX_FILE = 25 * 1024 * 1024;

export function unzip(buf: Buffer, want: (name: string) => boolean = () => true): ZipEntry[] {
  // The end of central directory record: within the last 64 kB + 22 bytes.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not_a_zip");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("bad_zip");
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/") || !want(name)) continue;
    if (usize > MAX_FILE || csize > MAX_FILE) continue;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error("bad_zip");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    if (method === 0) out.push({ name, data: Buffer.from(raw) });
    else if (method === 8) out.push({ name, data: inflateRawSync(raw) });
  }
  return out;
}
