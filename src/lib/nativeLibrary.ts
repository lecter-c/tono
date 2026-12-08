import { parseFileNameFallback, readAudioTags, type AudioTagInfo } from './audioTags';
import type { Track } from '../types/spotify';

/** The Tauri window loads this fixed origin; file URLs are absolute so `<audio>` and probes share it. */
export const NATIVE_BASE = 'http://127.0.0.1:5173';
export const NATIVE_PREFIX = 'native:';
const HEAD_BYTES = 256 * 1024;

export interface NativeFolderInfo {
  id: string;
  name: string;
  path?: string;
  exists?: boolean;
}

export interface NativeScanEntry {
  relativePath: string;
  size: number;
  mtimeMs: number;
}

export const nativeFolderKey = (id: string) => `${NATIVE_PREFIX}${id}`;
export const nativeTrackId = (folderId: string, relativePath: string) => `${NATIVE_PREFIX}${folderId}:${relativePath}`;
export const isNativeFolderKey = (key: string | null | undefined): key is string => Boolean(key && key.startsWith(NATIVE_PREFIX));
export const isNativeTrack = (t: Pick<Track, 'id'>) => t.id.startsWith(NATIVE_PREFIX);

export function nativeFileUrl(folderId: string, relativePath: string): string {
  const encoded = relativePath.split('/').map(encodeURIComponent).join('/');
  return `${NATIVE_BASE}/api/library/file/${folderId}/${encoded}`;
}

/** Folder picked in the native dialog; null when the user cancelled. */
export async function pickNativeFolder(): Promise<{ id: string; name: string } | null> {
  const res = await fetch('/api/library/pick', { method: 'POST' });
  if (res.status === 204) return null;
  if (!res.ok) throw new Error('Klasör seçilemedi.');
  const body = (await res.json()) as { id?: unknown; name?: unknown };
  if (typeof body.id !== 'string') throw new Error('Klasör seçilemedi.');
  return { id: body.id, name: typeof body.name === 'string' ? body.name : body.id };
}

export async function listNativeFolders(): Promise<NativeFolderInfo[]> {
  const res = await fetch('/api/library/folders');
  if (!res.ok) throw new Error('Klasör listesi alınamadı.');
  const body = (await res.json()) as NativeFolderInfo[];
  return Array.isArray(body) ? body : [];
}

export async function scanNativeFolder(id: string): Promise<NativeScanEntry[]> {
  const res = await fetch(`/api/library/scan/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Klasör taranamadı.');
  const body = (await res.json()) as NativeScanEntry[];
  return Array.isArray(body) ? body : [];
}

export async function removeNativeFolder(id: string): Promise<void> {
  try {
    await fetch(`/api/library/folders/${encodeURIComponent(id)}`, { method: 'DELETE' });
  } catch {
    // Non-fatal: the folder simply stays registered on disk.
  }
}

/** Track skeleton from a scan entry: file-name fallback for title/artist, no blob. */
export function buildNativeTrack(folderId: string, entry: NativeScanEntry): Track {
  const key = nativeFolderKey(folderId);
  const fileName = entry.relativePath.split('/').pop() ?? entry.relativePath;
  const fallback = parseFileNameFallback(fileName.replace(/\.[^.]+$/, ''));
  return {
    id: nativeTrackId(folderId, entry.relativePath),
    uri: `local:track:${key}:${entry.relativePath}`,
    name: fallback.title,
    artist: fallback.artist ?? 'Yerel Ses Dosyası',
    durationMs: 0,
    localUrl: nativeFileUrl(folderId, entry.relativePath),
    isLocal: true,
    folderId: key,
    relativePath: entry.relativePath,
  };
}

export function diffNativeTracks(
  existing: Track[],
  scanned: Track[]
): { added: Track[]; removed: Track[]; kept: Track[] } {
  const existingIds = new Set(existing.map((t) => t.id));
  const scannedIds = new Set(scanned.map((t) => t.id));
  return {
    added: scanned.filter((t) => !existingIds.has(t.id)),
    removed: existing.filter((t) => !scannedIds.has(t.id)),
    kept: existing.filter((t) => scannedIds.has(t.id)),
  };
}

function totalFromResponse(res: Response, fallback: number): number {
  const range = res.headers.get('Content-Range');
  const m = range ? /\/(\d+)\s*$/.exec(range) : null;
  if (m) return Number(m[1]);
  const len = Number(res.headers.get('Content-Length'));
  return Number.isFinite(len) && len > 0 ? len : fallback;
}

/**
 * Blob look-alike backed by HTTP Range requests: the first 256 KB are fetched once (ID3v2/FLAC/OGG
 * headers); anything beyond (e.g. the ID3v1 tail, big embedded covers) is read on demand.
 */
export async function openRemoteBlob(url: string): Promise<Blob> {
  const res = await fetch(url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } });
  if (!res.ok) throw new Error('Dosya okunamadı.');
  const head = new Uint8Array(await res.arrayBuffer());
  const size = res.status === 206 ? totalFromResponse(res, head.length) : head.length;

  const read = async (start: number, end: number): Promise<ArrayBuffer> => {
    const to = Math.min(end, size);
    if (to <= start) return new ArrayBuffer(0);
    if (to <= head.length) return head.slice(start, to).buffer as ArrayBuffer;
    const r = await fetch(url, { headers: { Range: `bytes=${start}-${to - 1}` } });
    if (!r.ok) throw new Error('Dosya okunamadı.');
    return r.arrayBuffer();
  };

  const fake = {
    size,
    slice(start = 0, end = size) {
      return { arrayBuffer: () => read(start, end) };
    },
  };
  return fake as unknown as Blob;
}

export async function readNativeTags(url: string, fileName: string): Promise<AudioTagInfo> {
  return readAudioTags(await openRemoteBlob(url), fileName);
}
