import { describe, it, expect, beforeEach, vi } from 'vitest';
import { clearLyricsCache, fetchLyrics, findLineIndex, parseLrc } from './lyrics';

function jsonRes(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

const track = { name: 'Şarkı & Ad', artist: 'Sanatçı/X', album: 'Alb um', durationMs: 215_400 };

describe('parseLrc', () => {
  it('parses multiple time tags, sorts, and keeps blank lines', () => {
    const lines = parseLrc('[00:20.00]b\n[00:10.50][00:30.00]a\n[00:15.00]\n');
    expect(lines).toEqual([
      { timeMs: 10_500, text: 'a' },
      { timeMs: 15_000, text: '' },
      { timeMs: 20_000, text: 'b' },
      { timeMs: 30_000, text: 'a' },
    ]);
  });

  it('skips meta tags and applies offset', () => {
    const lines = parseLrc('[ar:X]\n[ti:Y]\n[offset:+500]\n[00:01.00]hi\n[00:02.00]yo');
    expect(lines).toEqual([
      { timeMs: 500, text: 'hi' },
      { timeMs: 1500, text: 'yo' },
    ]);
    expect(parseLrc('[offset:+2000]\n[00:01.00]hi')[0].timeMs).toBe(0);
    expect(parseLrc('[offset:-2000]\n[00:01.00]hi')[0].timeMs).toBe(3000);
  });

  it('supports mm:ss, mm:ss.x, mm:ss.xx, mm:ss.xxx', () => {
    const lines = parseLrc('[00:01]a\n[00:02.5]b\n[00:03.25]c\n[00:04.125]d\n[01:05.07]e');
    expect(lines.map((l) => l.timeMs)).toEqual([1000, 2500, 3250, 4125, 65_070]);
  });

  it('handles CRLF and empty input', () => {
    expect(parseLrc('')).toEqual([]);
    expect(parseLrc('[00:01.00]a\r\n[00:02.00]b')).toHaveLength(2);
  });
});

describe('findLineIndex', () => {
  const lines = [
    { timeMs: 1000, text: 'a' },
    { timeMs: 2000, text: 'b' },
    { timeMs: 4000, text: 'c' },
  ];
  it('returns -1 before first line and for empty list', () => {
    expect(findLineIndex(lines, 999)).toBe(-1);
    expect(findLineIndex([], 5000)).toBe(-1);
  });
  it('handles exact, between and after the end', () => {
    expect(findLineIndex(lines, 1000)).toBe(0);
    expect(findLineIndex(lines, 3000)).toBe(1);
    expect(findLineIndex(lines, 4000)).toBe(2);
    expect(findLineIndex(lines, 99_999)).toBe(2);
  });
});

describe('fetchLyrics', () => {
  beforeEach(() => clearLyricsCache());

  it('builds an encoded URL with rounded duration', async () => {
    const fetchImpl = vi.fn(async () => jsonRes(404));
    await fetchLyrics(track, { fetchImpl: fetchImpl as unknown as typeof fetch });
    const url = (fetchImpl.mock.calls[0] as unknown[])[0] as string;
    expect(url).toBe(
      `https://lrclib.net/api/get?track_name=${encodeURIComponent('Şarkı & Ad')}` +
        `&artist_name=${encodeURIComponent('Sanatçı/X')}` +
        `&album_name=${encodeURIComponent('Alb um')}&duration=215`,
    );
  });

  it('omits duration when 0 and album when missing', async () => {
    const fetchImpl = vi.fn(async () => jsonRes(404));
    await fetchLyrics(
      { name: 'n', artist: 'a', durationMs: 0 },
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect((fetchImpl.mock.calls[0] as unknown[])[0]).toBe(
      'https://lrclib.net/api/get?track_name=n&artist_name=a',
    );
  });

  it('maps 404, network error, instrumental, synced and plain', async () => {
    const run = (impl: () => Promise<Response>, name: string) =>
      fetchLyrics({ ...track, name }, { fetchImpl: impl as unknown as typeof fetch });
    expect(await run(async () => jsonRes(404), 'a')).toEqual({ kind: 'none' });
    expect(
      await run(async () => {
        throw new TypeError('network');
      }, 'b'),
    ).toEqual({ kind: 'none' });
    expect(await run(async () => jsonRes(200, { instrumental: true }), 'c')).toEqual({
      kind: 'instrumental',
    });
    expect(
      await run(
        async () => jsonRes(200, { syncedLyrics: '[00:01.00]x', plainLyrics: 'x' }),
        'd',
      ),
    ).toEqual({ kind: 'synced', lines: [{ timeMs: 1000, text: 'x' }] });
    expect(await run(async () => jsonRes(200, { syncedLyrics: null, plainLyrics: 'p' }), 'e')).toEqual({
      kind: 'plain',
      text: 'p',
    });
  });

  it('does not request anything for unknown local artist', async () => {
    const fetchImpl = vi.fn();
    const res = await fetchLyrics(
      { ...track, artist: 'Yerel Ses Dosyası' },
      { fetchImpl: fetchImpl as unknown as typeof fetch },
    );
    expect(res).toEqual({ kind: 'none' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('serves the second call from cache', async () => {
    const fetchImpl = vi.fn(async () => jsonRes(200, { plainLyrics: 'p' }));
    const f = fetchImpl as unknown as typeof fetch;
    await fetchLyrics(track, { fetchImpl: f });
    await fetchLyrics(track, { fetchImpl: f });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rethrows aborts', async () => {
    const ctrl = new AbortController();
    const fetchImpl = vi.fn(async (_u: string, init?: RequestInit) => {
      ctrl.abort();
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return jsonRes(404);
    });
    await expect(
      fetchLyrics(track, { signal: ctrl.signal, fetchImpl: fetchImpl as unknown as typeof fetch }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
