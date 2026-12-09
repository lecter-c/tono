export type MidiTargetAction =
  | 'togglePlay'
  | 'nextTrack'
  | 'prevTrack'
  | 'volume'
  | 'seek'
  | 'toggleZen'
  | 'eqBand0'
  | 'eqBand4'
  | 'eqBand9';

const MIDI_TARGET_ACTIONS: readonly MidiTargetAction[] = [
  'togglePlay',
  'nextTrack',
  'prevTrack',
  'volume',
  'seek',
  'toggleZen',
  'eqBand0',
  'eqBand4',
  'eqBand9',
];

export interface MidiMapping {
  codeKey: string; // e.g. "cc:7" or "note:36"
  action: MidiTargetAction;
}

const STORAGE_KEY = 'muzik.midi.mappings.v1';

export function isWebMidiSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
}

export function loadMidiMappings(): MidiMapping[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is MidiMapping =>
        !!m &&
        typeof m === 'object' &&
        typeof (m as MidiMapping).codeKey === 'string' &&
        MIDI_TARGET_ACTIONS.includes((m as MidiMapping).action)
    );
  } catch {
    return [];
  }
}

export function saveMidiMappings(mappings: MidiMapping[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings));
  } catch {
    // Ignore storage quota errors
  }
}

export function parseMidiMessage(data: Uint8Array): { codeKey: string; value: number; isTrigger: boolean } | null {
  if (data.length < 2) return null;
  const status = data[0] & 0xf0;
  const num = data[1];
  const val = data.length > 2 ? data[2] : 127;

  if (status === 0xb0) {
    // Control Change (knob / fader)
    return { codeKey: `cc:${num}`, value: val / 127, isTrigger: val >= 64 };
  }
  if (status === 0x90 && val > 0) {
    // Note On (pad / button)
    return { codeKey: `note:${num}`, value: val / 127, isTrigger: true };
  }
  if (status === 0x80 || status === 0x90) {
    // Note Off (or Note On with velocity 0): release
    return { codeKey: `note:${num}`, value: 0, isTrigger: false };
  }
  return null;
}
