import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useEqAndMacroStore } from './eqAndMacroStore';
import { parseMidiMessage } from '../lib/midiBridge';

describe('eqAndMacroStore & midiBridge', () => {
  beforeEach(() => {
    useEqAndMacroStore.getState().applyEqPreset('flat');
    useEqAndMacroStore.getState().setEqEnabled(true);
  });

  it('applies built-in EQ presets and clamps band gains to [-12, 12]', () => {
    useEqAndMacroStore.getState().applyEqPreset('bass');
    expect(useEqAndMacroStore.getState().gains[0]).toBe(6);

    useEqAndMacroStore.getState().setBandGain(0, 42);
    expect(useEqAndMacroStore.getState().gains[0]).toBe(12);

    useEqAndMacroStore.getState().setBandGain(1, -25);
    expect(useEqAndMacroStore.getState().gains[1]).toBe(-12);
  });

  it('applies saved EQ and crossfade to the engine on load, sanitizing bad values', async () => {
    localStorage.setItem(
      'muzik.eq.v1',
      JSON.stringify({
        eqEnabled: true,
        preampDb: 99,
        gains: [6, 0, 0, 0, 0, 0, 0, 0, 0, null],
        crossfadeSec: 50,
      })
    );
    vi.resetModules();
    const engineMod = await import('../lib/localAudioEngine');
    const eqSpy = vi.spyOn(engineMod.localAudioEngine, 'setEqConfig');
    const xfSpy = vi.spyOn(engineMod.localAudioEngine, 'setCrossfadeSeconds');
    const { useEqAndMacroStore: fresh } = await import('./eqAndMacroStore');
    expect(eqSpy).toHaveBeenCalledWith(true, 12, [6, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(xfSpy).toHaveBeenCalledWith(8);
    expect(fresh.getState().crossfadeSec).toBe(8);
    localStorage.removeItem('muzik.eq.v1');
  });

  it('parses MIDI CC and Note On messages cleanly', () => {
    const cc = parseMidiMessage(new Uint8Array([0xb0, 7, 127]));
    expect(cc).toEqual({ codeKey: 'cc:7', value: 1, isTrigger: true });

    const note = parseMidiMessage(new Uint8Array([0x90, 36, 100]));
    expect(note?.codeKey).toBe('note:36');
    expect(note?.isTrigger).toBe(true);
  });
});

describe('sanitizeCustomEqPresets', () => {
  it('bozuk öğeleri süzer ve değerleri sınırlar', async () => {
    const { sanitizeCustomEqPresets, sanitizeMacros } = await import('./eqAndMacroStore');
    const ten = [0, 0, 0, 0, 0, 0, 0, 0, 0, 20];
    const r = sanitizeCustomEqPresets([
      { id: 'a', name: 'A', gains: ten, preampDb: 3 },
      { id: 'b', name: 'B', gains: [1, 2], preampDb: 0 },
      { id: 3, name: 'C', gains: ten, preampDb: 0 },
      { id: 'd', name: 'D', gains: ten, preampDb: Number.NaN },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].gains[9]).toBe(12);
    expect(sanitizeMacros([{ id: 'm', name: 'M' }, { id: 1 }])).toHaveLength(1);
    const [nan] = sanitizeMacros([{ id: 'm', name: 'M', volume: NaN, sleepMinutes: Infinity }]);
    expect(nan).toEqual({ id: 'm', name: 'M' });
    expect(sanitizeMacros([{ id: 'm', name: 'M', volume: 0.5, sleepMinutes: null }])[0]).toMatchObject({ volume: 0.5, sleepMinutes: null });
  });
});

describe('sanitizeMacros zenScale / sleepMinutes', () => {
  it('geçersiz zenScale adımdan atılır, sleepMinutes 1..1440 kırpılır', async () => {
    const { sanitizeMacros } = await import('./eqAndMacroStore');
    const r = sanitizeMacros([
      { id: 'a', name: 'A', zenScale: 'huge', sleepMinutes: 99999 },
      { id: 'b', name: 'B', zenScale: 'stage', sleepMinutes: 0 },
    ]);
    expect(r[0]).not.toHaveProperty('zenScale');
    expect(r[0].sleepMinutes).toBe(1440);
    expect(r[1].zenScale).toBe('stage');
    expect(r[1].sleepMinutes).toBe(1);
  });
});

describe('eqAndMacroStore storage olayı', () => {
  it('başka pencerenin değişikliğini yükler ve geri yazmaz', () => {
    const key = 'muzik.eq.v1';
    const next = JSON.stringify({ eqEnabled: false, preampDb: 4, gains: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], crossfadeSec: 3 });
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: next }));
    const s = useEqAndMacroStore.getState();
    expect(s.eqEnabled).toBe(false);
    expect(s.preampDb).toBe(4);
    expect(s.gains[9]).toBe(10);
    expect(s.crossfadeSec).toBe(3);
    expect(spy).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '{}' }));
    expect(useEqAndMacroStore.getState().preampDb).toBe(4);
    spy.mockRestore();
  });

  it('bozuk/geçersiz veri durumu ve makroları sıfırlamaz', () => {
    const before = useEqAndMacroStore.getState();
    const { preampDb, gains, macros } = before;
    useEqAndMacroStore.getState().reloadFromStorage('{bozuk json');
    useEqAndMacroStore.getState().reloadFromStorage('null');
    useEqAndMacroStore.getState().reloadFromStorage('[1,2]');
    const after = useEqAndMacroStore.getState();
    expect(after.preampDb).toBe(preampDb);
    expect(after.gains).toEqual(gains);
    expect(after.macros).toEqual(macros);
  });
});
