import { beforeEach, describe, expect, it } from 'vitest';
import { loadMidiMappings, parseMidiMessage } from './midiBridge';

const KEY = 'muzik.midi.mappings.v1';

describe('loadMidiMappings', () => {
  beforeEach(() => localStorage.clear());
  it('returns [] for non-array JSON', () => {
    localStorage.setItem(KEY, '{"a":1}');
    expect(loadMidiMappings()).toEqual([]);
  });
  it('filters invalid entries', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([
        { codeKey: 'cc:7', action: 'volume' },
        { codeKey: 5, action: 'volume' },
        { codeKey: 'cc:8', action: 'bogus' },
        null,
        'x',
      ])
    );
    expect(loadMidiMappings()).toEqual([{ codeKey: 'cc:7', action: 'volume' }]);
  });
});

describe('parseMidiMessage', () => {
  it('reports note-off as release', () => {
    expect(parseMidiMessage(new Uint8Array([0x80, 60, 0]))).toEqual({ codeKey: 'note:60', value: 0, isTrigger: false });
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 0]))?.isTrigger).toBe(false);
  });
});
