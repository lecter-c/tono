// Dependency-free audio tag reader (ID3v2/ID3v1/FLAC/OGG). Cover art is never read.

export interface AudioTagInfo {
  title?: string;
  artist?: string;
  album?: string;
}

const MAX_ID3_BYTES = 4 * 1024 * 1024;
const MAX_FLAC_BYTES = 16 * 1024 * 1024;
const MAX_FLAC_BLOCKS = 64;
const OGG_SCAN_BYTES = 256 * 1024;

export function parseFileNameFallback(fileNameNoExt: string): { title: string; artist?: string } {
  let base = fileNameNoExt.trim();
  // Strip a leading track number only when punctuation follows it ("01 - ", "01. ", "01_"),
  // so names that start with digits ("50 Cent - …") keep them.
  const stripped = base.replace(/^\d{1,3}\s*[._-]\s*/, '');
  if (stripped.trim().length > 0) base = stripped.trim();
  const idx = base.indexOf(' - ');
  if (idx >= 0) {
    const left = base.slice(0, idx).trim();
    const right = base.slice(idx + 3).trim();
    if (left && right) return { title: right, artist: left };
  }
  return { title: base };
}

async function readBytes(blob: Blob, start: number, end: number): Promise<Uint8Array> {
  const part = blob.slice(start, Math.min(end, blob.size));
  let buf: ArrayBuffer;
  if (typeof part.arrayBuffer === 'function') {
    buf = await part.arrayBuffer();
  } else if (typeof FileReader !== 'undefined') {
    buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as ArrayBuffer);
      fr.onerror = () => reject(fr.error);
      fr.readAsArrayBuffer(part);
    });
  } else {
    buf = await new Response(part).arrayBuffer();
  }
  return new Uint8Array(buf);
}

function decode(label: string, bytes: Uint8Array): string {
  try {
    return new TextDecoder(label).decode(bytes);
  } catch {
    return '';
  }
}

function cleanText(s: string): string {
  return s.replace(/\0+$/g, '').replace(/^﻿/, '').replace(/[\0\s]+$/g, '').trim();
}

function syncsafe(b: Uint8Array, o: number): number {
  return ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
}

function be32(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function decodeId3Text(data: Uint8Array): string {
  if (data.length < 1) return '';
  const enc = data[0];
  const body = data.subarray(1);
  let text: string;
  if (enc === 1) {
    if (body.length >= 2 && body[0] === 0xff && body[1] === 0xfe) text = decode('utf-16le', body.subarray(2));
    else if (body.length >= 2 && body[0] === 0xfe && body[1] === 0xff) text = decode('utf-16be', body.subarray(2));
    else text = decode('utf-16le', body);
  } else if (enc === 2) {
    text = decode('utf-16be', body);
  } else if (enc === 3) {
    text = decode('utf-8', body);
  } else {
    text = decode('windows-1252', body);
    // Turkish tags are often stored as windows-1254; Ð Ý Þ ð ý þ are the telltale 1252 renderings.
    if (/[ÐÝÞðýþ]/.test(text)) {
      const tr = decode('windows-1254', body);
      if (tr) text = tr;
    }
  }
  const z = text.indexOf('\0');
  if (z >= 0) text = text.slice(0, z);
  return cleanText(text);
}

function unsync(b: Uint8Array): Uint8Array {
  const out = new Uint8Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    out[n++] = b[i];
    if (b[i] === 0xff && b[i + 1] === 0x00) i++;
  }
  return out.subarray(0, n);
}

async function readId3v2(blob: Blob, head: Uint8Array): Promise<AudioTagInfo> {
  const version = head[3];
  if (version < 2 || version > 4) return {};
  const flags = head[5];
  const size = Math.min(syncsafe(head, 6), MAX_ID3_BYTES);
  let tag = await readBytes(blob, 10, 10 + size);
  if (flags & 0x80) tag = unsync(tag);
  let pos = 0;
  if (flags & 0x40 && version >= 3 && tag.length >= 4) {
    pos = version === 4 ? syncsafe(tag, 0) : be32(tag, 0) + 4;
  }
  const idLen = version === 2 ? 3 : 4;
  const hdrLen = version === 2 ? 6 : 10;
  const found: Record<string, string> = {};
  while (pos + hdrLen <= tag.length) {
    if (tag[pos] === 0) break;
    const id = decode('latin1', tag.subarray(pos, pos + idLen));
    let fsize: number;
    if (version === 2) fsize = (tag[pos + 3] << 16) | (tag[pos + 4] << 8) | tag[pos + 5];
    else if (version === 3) fsize = be32(tag, pos + 4);
    else fsize = syncsafe(tag, pos + 4);
    const dataStart = pos + hdrLen;
    if (fsize < 0 || dataStart + fsize > tag.length) break;
    if (['TIT2', 'TT2', 'TPE1', 'TP1', 'TPE2', 'TP2', 'TALB', 'TAL'].includes(id)) {
      found[id] = decodeId3Text(tag.subarray(dataStart, dataStart + fsize));
    }
    pos = dataStart + fsize;
  }
  const out: AudioTagInfo = {};
  const title = found.TIT2 || found.TT2;
  const artist = found.TPE1 || found.TP1 || found.TPE2 || found.TP2;
  const album = found.TALB || found.TAL;
  if (title) out.title = title;
  if (artist) out.artist = artist;
  if (album) out.album = album;
  return out;
}

function readId3v1(tail: Uint8Array): AudioTagInfo {
  const field = (a: number, b: number) => cleanText(decode('windows-1252', tail.subarray(a, b)));
  const out: AudioTagInfo = {};
  const title = field(3, 33);
  const artist = field(33, 63);
  const album = field(63, 93);
  if (title) out.title = title;
  if (artist) out.artist = artist;
  if (album) out.album = album;
  return out;
}

function parseVorbisComments(b: Uint8Array, start: number): AudioTagInfo {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let pos = start;
  if (pos + 4 > b.length) return {};
  const vendorLen = dv.getUint32(pos, true);
  pos += 4 + vendorLen;
  if (pos + 4 > b.length) return {};
  const count = dv.getUint32(pos, true);
  pos += 4;
  const kv: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    if (pos + 4 > b.length) break;
    const len = dv.getUint32(pos, true);
    pos += 4;
    if (pos + len > b.length) break;
    const entry = decode('utf-8', b.subarray(pos, pos + len));
    pos += len;
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const key = entry.slice(0, eq).toUpperCase();
    if (!(key in kv)) kv[key] = cleanText(entry.slice(eq + 1));
  }
  const out: AudioTagInfo = {};
  const title = kv.TITLE;
  const artist = kv.ARTIST || kv.ALBUMARTIST;
  const album = kv.ALBUM;
  if (title) out.title = title;
  if (artist) out.artist = artist;
  if (album) out.album = album;
  return out;
}

async function readFlac(blob: Blob, startPos = 0): Promise<AudioTagInfo> {
  let pos = startPos + 4;
  for (let i = 0; i < MAX_FLAC_BLOCKS && pos < MAX_FLAC_BYTES; i++) {
    const h = await readBytes(blob, pos, pos + 4);
    if (h.length < 4) return {};
    const last = (h[0] & 0x80) !== 0;
    const type = h[0] & 0x7f;
    const len = (h[1] << 16) | (h[2] << 8) | h[3];
    pos += 4;
    if (type === 4) {
      if (len > MAX_FLAC_BYTES) return {};
      const body = await readBytes(blob, pos, pos + len);
      return parseVorbisComments(body, 0);
    }
    pos += len;
    if (last) break;
  }
  return {};
}

function indexOfSeq(hay: Uint8Array, needle: number[]): number {
  outer: for (let i = 0; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

async function readOgg(blob: Blob): Promise<AudioTagInfo> {
  const b = await readBytes(blob, 0, OGG_SCAN_BYTES);
  const vorbis = [0x03, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73];
  const opus = [0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73];
  let i = indexOfSeq(b, vorbis);
  let after = -1;
  if (i >= 0) after = i + vorbis.length;
  else {
    i = indexOfSeq(b, opus);
    if (i >= 0) after = i + opus.length;
  }
  if (after < 0) return {};
  return parseVorbisComments(b, after);
}

export async function readAudioTags(blob: Blob, _fileName: string): Promise<AudioTagInfo> {
  try {
    if (!blob || blob.size < 4) return {};
    const head = await readBytes(blob, 0, 10);
    if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33 && head.length >= 10) {
      // An ID3v2 tag in front of a FLAC stream: skip it and use the FLAC parser.
      const id3End = 10 + syncsafe(head, 6) + (head[5] & 0x10 ? 10 : 0);
      const sig = await readBytes(blob, id3End, id3End + 4);
      if (sig.length === 4 && sig[0] === 0x66 && sig[1] === 0x4c && sig[2] === 0x61 && sig[3] === 0x43) {
        return await readFlac(blob, id3End);
      }
      return await readId3v2(blob, head);
    }
    if (head[0] === 0x66 && head[1] === 0x4c && head[2] === 0x61 && head[3] === 0x43) {
      return await readFlac(blob);
    }
    if (head[0] === 0x4f && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53) {
      return await readOgg(blob);
    }
    if (blob.size >= 128) {
      const tail = await readBytes(blob, blob.size - 128, blob.size);
      if (tail.length === 128 && tail[0] === 0x54 && tail[1] === 0x41 && tail[2] === 0x47) {
        return readId3v1(tail);
      }
    }
    return {};
  } catch {
    return {};
  }
}

export function probeDurationMs(url: string, timeoutMs = 8000): Promise<number> {
  return new Promise((resolve) => {
    if (typeof Audio === 'undefined') {
      resolve(0);
      return;
    }
    const audio = new Audio();
    let done = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (value: number) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('error', onError);
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // ignore
      }
      resolve(value);
    };
    const onMeta = () => finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0);
    const onError = () => finish(0);
    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('error', onError);
    timer = setTimeout(() => finish(0), timeoutMs);
    audio.src = url;
  });
}
