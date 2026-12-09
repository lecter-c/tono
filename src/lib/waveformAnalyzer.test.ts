import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { extractWaveformPeaks, __resetWaveformCache } from './waveformAnalyzer';

const decodeAudioData = vi.fn();
class FakeCtx {
  decodeAudioData = decodeAudioData;
  close = () => Promise.resolve();
}

function okResponse(bytes = 16, headers: Record<string, string> = {}) {
  return {
    ok: true,
    headers: { get: (k: string) => headers[k.toLowerCase()] ?? null },
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(bytes)),
  };
}

describe('waveformAnalyzer', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    __resetWaveformCache();
    fetchMock.mockReset();
    decodeAudioData.mockReset();
    decodeAudioData.mockResolvedValue({ getChannelData: () => new Float32Array([0.1, 0.5, 0.2, 1]) });
    vi.stubGlobal('fetch', fetchMock);
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeCtx;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('coalesces concurrent requests and caches the success', async () => {
    fetchMock.mockResolvedValue(okResponse());
    const [a, b] = await Promise.all([
      extractWaveformPeaks('t1', 'blob:x', 4),
      extractWaveformPeaks('t1', 'blob:x', 4),
    ]);
    expect(a).toBe(b);
    expect(a).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await extractWaveformPeaks('t1', 'blob:x', 4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns empty and negative-caches non-ok responses', async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue({ ok: false, headers: { get: () => null }, arrayBuffer: vi.fn() });
    expect(await extractWaveformPeaks('t2', 'blob:y')).toEqual([]);
    expect(await extractWaveformPeaks('t2', 'blob:y')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(decodeAudioData).not.toHaveBeenCalled();

    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    fetchMock.mockResolvedValue(okResponse());
    expect((await extractWaveformPeaks('t2', 'blob:y', 4)).length).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('skips decode when Content-Length exceeds 80 MB', async () => {
    const arrayBuffer = vi.fn();
    fetchMock.mockResolvedValue({
      ok: true,
      headers: { get: () => String(81 * 1024 * 1024) },
      arrayBuffer,
    });
    expect(await extractWaveformPeaks('t3', 'blob:z')).toEqual([]);
    expect(arrayBuffer).not.toHaveBeenCalled();
    expect(decodeAudioData).not.toHaveBeenCalled();
  });

  it('4xx is cached for 5 min, 5xx only for 15 s', async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue({ ok: false, status: 503, headers: { get: () => null }, arrayBuffer: vi.fn() });
    expect(await extractWaveformPeaks('t5', 'blob:a')).toEqual([]);
    expect(await extractWaveformPeaks('t5', 'blob:a')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(15 * 1000 + 1);
    expect(await extractWaveformPeaks('t5', 'blob:a')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockResolvedValue({ ok: false, status: 403, headers: { get: () => null }, arrayBuffer: vi.fn() });
    expect(await extractWaveformPeaks('t6', 'blob:b')).toEqual([]);
    vi.advanceTimersByTime(60 * 1000);
    expect(await extractWaveformPeaks('t6', 'blob:b')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('404, 408 and 429 are cached only for 15 s', async () => {
    vi.useFakeTimers();
    let n = 0;
    for (const status of [404, 408, 429]) {
      const id = `tt${status}`;
      fetchMock.mockResolvedValue({ ok: false, status, headers: { get: () => null }, arrayBuffer: vi.fn() });
      const before = fetchMock.mock.calls.length;
      await extractWaveformPeaks(id, 'blob:q');
      await extractWaveformPeaks(id, 'blob:q');
      expect(fetchMock).toHaveBeenCalledTimes(before + 1);
      vi.advanceTimersByTime(15 * 1000 + 1);
      await extractWaveformPeaks(id, 'blob:q');
      expect(fetchMock).toHaveBeenCalledTimes(before + 2);
      n += 1;
    }
    expect(n).toBe(3);
  });

  it('fetch rejection is cached only for 15 s', async () => {
    vi.useFakeTimers();
    fetchMock.mockRejectedValue(new Error('net'));
    expect(await extractWaveformPeaks('t7', 'blob:c')).toEqual([]);
    expect(await extractWaveformPeaks('t7', 'blob:c')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(15 * 1000 + 1);
    fetchMock.mockResolvedValue(okResponse());
    expect((await extractWaveformPeaks('t7', 'blob:c', 4)).length).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('negative cache is keyed by url too', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404, headers: { get: () => null }, arrayBuffer: vi.fn() });
    expect(await extractWaveformPeaks('t8', 'blob:old')).toEqual([]);
    fetchMock.mockResolvedValue(okResponse());
    expect((await extractWaveformPeaks('t8', 'blob:new', 4)).length).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('negative-caches decode failures', async () => {
    fetchMock.mockResolvedValue(okResponse());
    decodeAudioData.mockRejectedValue(new Error('bad'));
    expect(await extractWaveformPeaks('t4', 'blob:w')).toEqual([]);
    expect(await extractWaveformPeaks('t4', 'blob:w')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
