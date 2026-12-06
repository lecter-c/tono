import { describe, expect, it, vi, afterEach } from 'vitest';
import { clampVolume, volumeToGain } from './volume';
import { localAudioEngine } from './localAudioEngine';

afterEach(() => vi.unstubAllGlobals());
describe('perceptual volume', () => {
  it('keeps exact endpoints, a monotonic curve and safe invalid inputs', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(1)).toBe(1);
    expect(volumeToGain(0.01)).toBeCloseTo(0.0001, 8);
    expect(volumeToGain(0.1)).toBeCloseTo(0.01, 8);
    expect(clampVolume(NaN)).toBe(0);
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    for (let i = 1; i <= 100; i++) expect(volumeToGain(i / 100)).toBeGreaterThan(volumeToGain((i - 1) / 100));
  });
  it('uses the same quiet curve when starting and adjusting local audio', async () => {
    const audio = { volume: 1, src: '', duration: 1, addEventListener: vi.fn(), play: async () => {}, pause: vi.fn() };
    vi.stubGlobal('Audio', class { constructor() { return audio; } });
    await localAudioEngine.play({ id: 'quiet', uri: 'local:quiet', name: 'Sessiz', artist: 'Yerel', durationMs: 1000, localUrl: 'blob:quiet' }, 0.01);
    expect(audio.volume).toBeCloseTo(0.0001, 8);
    localAudioEngine.setVolume(0.1);
    expect(audio.volume).toBeCloseTo(0.01, 8);
    localAudioEngine.setVolume(0);
    expect(audio.volume).toBe(0);
  });
});
