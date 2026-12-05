import { describe, it, expect, beforeEach } from 'vitest';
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

  it('parses MIDI CC and Note On messages cleanly', () => {
    const cc = parseMidiMessage(new Uint8Array([0xb0, 7, 127]));
    expect(cc).toEqual({ codeKey: 'cc:7', value: 1, isTrigger: true });

    const note = parseMidiMessage(new Uint8Array([0x90, 36, 100]));
    expect(note?.codeKey).toBe('note:36');
    expect(note?.isTrigger).toBe(true);
  });
});
