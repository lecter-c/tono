import { describe, it, expect } from 'vitest';
import { parseFileNameFallback, readAudioTags } from './audioTags';

const enc = new TextEncoder();

function concat(...parts: number[][]): Uint8Array {
  return new Uint8Array(parts.flat());
}

function bytes(s: string): number[] {
  return Array.from(enc.encode(s));
}

function be32(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function ss32(n: number): number[] {
  return [(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f];
}

function le32(n: number): number[] {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
}

function utf16bom(s: string): number[] {
  const out = [1, 0xff, 0xfe];
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    out.push(c & 0xff, c >> 8);
  }
  return out;
}

function frame23(id: string, data: number[]): number[] {
  return [...bytes(id), ...be32(data.length), 0, 0, ...data];
}

function frame24(id: string, data: number[]): number[] {
  return [...bytes(id), ...ss32(data.length), 0, 0, ...data];
}

function id3(version: number, frames: number[]): number[] {
  return [...bytes('ID3'), version, 0, 0, ...ss32(frames.length), ...frames];
}

function blobOf(b: Uint8Array | number[]): Blob {
  return new Blob([new Uint8Array(b)]);
}

describe('parseFileNameFallback', () => {
  it('splits track number, artist and title', () => {
    expect(parseFileNameFallback('01 - Sezen Aksu - Gidiyorum')).toEqual({
      artist: 'Sezen Aksu',
      title: 'Gidiyorum',
    });
  });
  it('keeps plain names', () => {
    expect(parseFileNameFallback('Gidiyorum')).toEqual({ title: 'Gidiyorum' });
  });
  it('keeps digits that are part of an artist name', () => {
    expect(parseFileNameFallback('50 Cent - In Da Club')).toEqual({
      artist: '50 Cent',
      title: 'In Da Club',
    });
    expect(parseFileNameFallback('03. Gidiyorum')).toEqual({ title: 'Gidiyorum' });
  });
  it('does not strip a purely numeric name', () => {
    expect(parseFileNameFallback('2024')).toEqual({ title: '2024' });
  });
});

describe('readAudioTags', () => {
  it('reads ID3v2.3 text frames (latin1 + UTF-16) and skips APIC', async () => {
    const frames = [
      ...frame23('TIT2', [1, 0xff, 0xfe, ...utf16bom('Şarkı').slice(3)]),
      ...frame23('APIC', new Array(50).fill(7)),
      ...frame23('TPE1', [0, 0xc7, 0x61, 0x67, 0x6c, 0x61, 0]), // "Çagla" latin1
      ...frame23('TALB', utf16bom('Albüm')),
    ];
    const tags = await readAudioTags(blobOf(id3(3, frames)), 'a.mp3');
    expect(tags).toEqual({ title: 'Şarkı', artist: 'Çagla', album: 'Albüm' });
  });

  it('reads ID3v2.4 UTF-8 with syncsafe sizes', async () => {
    const long = 'x'.repeat(200);
    const frames = [
      ...frame24('TIT2', [3, ...bytes('Gidiyorum')]),
      ...frame24('TPE1', [3, ...bytes('Sezen Aksu\0Diğer')]),
      ...frame24('TALB', [3, ...bytes(long)]),
    ];
    const tags = await readAudioTags(blobOf(id3(4, frames)), 'a.mp3');
    expect(tags.title).toBe('Gidiyorum');
    expect(tags.artist).toBe('Sezen Aksu');
    expect(tags.album).toBe(long);
  });

  it('reads FLAC vorbis comments after a PICTURE block', async () => {
    const pic = new Array(40).fill(1);
    const vendor = bytes('tono');
    const comments = ['title=Parça', 'ARTIST=Sanatçı', 'Album=Albüm'].map(bytes);
    const vc = [
      ...le32(vendor.length),
      ...vendor,
      ...le32(comments.length),
      ...comments.flatMap((c) => [...le32(c.length), ...c]),
    ];
    const flac = concat(
      bytes('fLaC'),
      [6, 0, 0, pic.length],
      pic,
      [0x84, (vc.length >> 16) & 0xff, (vc.length >> 8) & 0xff, vc.length & 0xff],
      vc
    );
    const tags = await readAudioTags(blobOf(flac), 'a.flac');
    expect(tags).toEqual({ title: 'Parça', artist: 'Sanatçı', album: 'Albüm' });
  });

  it('keeps tags collected before an oversized vorbis entry', async () => {
    const vendor = bytes('tono');
    const comments = ['TITLE=Parça', 'ARTIST=Sanatçı'].map(bytes);
    const vc = [
      ...le32(vendor.length),
      ...vendor,
      ...le32(comments.length + 1),
      ...comments.flatMap((c) => [...le32(c.length), ...c]),
      ...le32(5_000_000), // METADATA_BLOCK_PICTURE length that overflows the block
      ...bytes('METADATA_BLOCK_PICTURE=AAAA'),
    ];
    const flac = concat(
      bytes('fLaC'),
      [0x84, (vc.length >> 16) & 0xff, (vc.length >> 8) & 0xff, vc.length & 0xff],
      vc
    );
    const tags = await readAudioTags(blobOf(flac), 'a.flac');
    expect(tags).toEqual({ title: 'Parça', artist: 'Sanatçı' });
  });

  it('reads FLAC that is prefixed with an ID3v2 tag', async () => {
    const vendor = bytes('tono');
    const comments = ['TITLE=Parça', 'ARTIST=Sanatçı'].map(bytes);
    const vc = [
      ...le32(vendor.length),
      ...vendor,
      ...le32(comments.length),
      ...comments.flatMap((c) => [...le32(c.length), ...c]),
    ];
    const flac = [
      ...bytes('fLaC'),
      0x84,
      (vc.length >> 16) & 0xff,
      (vc.length >> 8) & 0xff,
      vc.length & 0xff,
      ...vc,
    ];
    const prefix = id3(3, frame23('TIT2', [3, ...bytes('Yanlış')]));
    const tags = await readAudioTags(blobOf([...prefix, ...flac]), 'a.flac');
    expect(tags).toEqual({ title: 'Parça', artist: 'Sanatçı' });
  });

  it('decodes ISO-8859-1 frames as windows-1254 when Turkish letters are present', async () => {
    // 0xD0 = Ğ, 0xFD = ı in windows-1254 (Ð, ý in windows-1252)
    const frames = frame23('TIT2', [0, 0xd0, 0xfd, 0x61]);
    const tags = await readAudioTags(blobOf(id3(3, frames)), 'a.mp3');
    expect(tags.title).toBe('Ğıa');
  });

  it('reads ID3v1-only files', async () => {
    const buf = new Array(300).fill(0x55);
    const tag = new Array(128).fill(0);
    tag.splice(0, 3, ...bytes('TAG'));
    tag.splice(3, 5, ...bytes('Title'));
    tag.splice(33, 6, ...bytes('Artist'));
    tag.splice(63, 5, ...bytes('Album'));
    const tags = await readAudioTags(blobOf([...buf, ...tag]), 'a.mp3');
    expect(tags).toEqual({ title: 'Title', artist: 'Artist', album: 'Album' });
  });

  it('returns {} for random bytes without throwing', async () => {
    const rnd = new Uint8Array(500);
    for (let i = 0; i < rnd.length; i++) rnd[i] = (i * 37 + 11) % 251;
    await expect(readAudioTags(blobOf(rnd), 'x.bin')).resolves.toEqual({});
  });
});
