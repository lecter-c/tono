import { create } from 'zustand';
import { BUILT_IN_EQ_PRESETS, type EqPreset } from '../lib/eqPresets';
import { localAudioEngine } from '../lib/localAudioEngine';
import type { ZenScale } from '../types/theme';

export interface MacroWorkflow {
  id: string;
  name: string;
  presetId?: string;
  zenScale?: ZenScale;
  volume?: number;
  sleepMinutes?: number | null;
  startFocusTimer?: boolean;
}

export const DEFAULT_MACROS: MacroWorkflow[] = [
  {
    id: 'macro-night',
    name: 'Gece Dinleme',
    zenScale: 'panoramic',
    volume: 0.45,
    sleepMinutes: 45,
  },
  {
    id: 'macro-focus',
    name: 'Çalışmaya Başla',
    zenScale: 'compact',
    volume: 0.6,
    startFocusTimer: true,
  },
];

interface EqAndMacroState {
  eqEnabled: boolean;
  preampDb: number;
  gains: number[];
  activeEqPresetId: string | null;
  customEqPresets: EqPreset[];
  crossfadeSec: number;
  selectedSinkId: string;
  abLoop: { startMs: number | null; endMs: number | null; enabled: boolean };
  macros: MacroWorkflow[];

  setEqEnabled: (enabled: boolean) => void;
  setPreampDb: (db: number) => void;
  setBandGain: (idx: number, db: number) => void;
  applyEqPreset: (presetId: string) => void;
  saveCustomEqPreset: (name: string) => void;
  setCrossfadeSec: (sec: number) => void;
  setSelectedSinkId: (sinkId: string) => void;
  setAbLoop: (patch: Partial<{ startMs: number | null; endMs: number | null; enabled: boolean }>) => void;
  addMacro: (macro: MacroWorkflow) => void;
  removeMacro: (id: string) => void;
}

const EQ_STORAGE_KEY = 'muzik.eq.v1';

function loadEqState() {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<EqAndMacroState>;
  } catch {
    return null;
  }
}

const saved = typeof localStorage !== 'undefined' ? loadEqState() : null;

export const useEqAndMacroStore = create<EqAndMacroState>((set, get) => {
  const persist = () => {
    const s = get();
    try {
      localStorage.setItem(
        EQ_STORAGE_KEY,
        JSON.stringify({
          eqEnabled: s.eqEnabled,
          preampDb: s.preampDb,
          gains: s.gains,
          activeEqPresetId: s.activeEqPresetId,
          customEqPresets: s.customEqPresets,
          crossfadeSec: s.crossfadeSec,
          macros: s.macros,
        })
      );
    } catch {
      // Ignore
    }
  };

  return {
    eqEnabled: saved?.eqEnabled ?? true,
    preampDb: saved?.preampDb ?? 0,
    gains: Array.isArray(saved?.gains) && saved.gains.length === 10 ? saved.gains : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    activeEqPresetId: saved?.activeEqPresetId ?? 'flat',
    customEqPresets: Array.isArray(saved?.customEqPresets) ? saved.customEqPresets : [],
    crossfadeSec: saved?.crossfadeSec ?? 0,
    selectedSinkId: '',
    abLoop: { startMs: null, endMs: null, enabled: false },
    macros: Array.isArray(saved?.macros) && saved.macros.length > 0 ? saved.macros : DEFAULT_MACROS,

    setEqEnabled: (eqEnabled) => {
      set({ eqEnabled });
      localAudioEngine.setEqConfig(eqEnabled, get().preampDb, get().gains);
      persist();
    },
    setPreampDb: (preampDb) => {
      set({ preampDb, activeEqPresetId: null });
      localAudioEngine.setEqConfig(get().eqEnabled, preampDb, get().gains);
      persist();
    },
    setBandGain: (idx, db) => {
      const next = [...get().gains];
      next[idx] = Math.max(-12, Math.min(12, db));
      set({ gains: next, activeEqPresetId: null });
      localAudioEngine.setEqConfig(get().eqEnabled, get().preampDb, next);
      persist();
    },
    applyEqPreset: (presetId) => {
      const all = [...BUILT_IN_EQ_PRESETS, ...get().customEqPresets];
      const found = all.find((p) => p.id === presetId);
      if (!found) return;
      set({ preampDb: found.preampDb, gains: [...found.gains], activeEqPresetId: found.id });
      localAudioEngine.setEqConfig(get().eqEnabled, found.preampDb, found.gains);
      persist();
    },
    saveCustomEqPreset: (name) => {
      const clean = name.trim();
      if (!clean) return;
      const preset: EqPreset = {
        id: `eq-${Date.now()}`,
        name: clean,
        preampDb: get().preampDb,
        gains: [...get().gains],
      };
      set((s) => ({ customEqPresets: [...s.customEqPresets, preset], activeEqPresetId: preset.id }));
      persist();
    },
    setCrossfadeSec: (crossfadeSec) => {
      const clamped = Math.max(0, Math.min(8, crossfadeSec));
      set({ crossfadeSec: clamped });
      localAudioEngine.setCrossfadeSeconds(clamped);
      persist();
    },
    setSelectedSinkId: (selectedSinkId) => set({ selectedSinkId }),
    setAbLoop: (patch) => {
      const next = { ...get().abLoop, ...patch };
      set({ abLoop: next });
      localAudioEngine.setAbLoop(next.startMs, next.endMs, next.enabled);
    },
    addMacro: (macro) => {
      set((s) => ({ macros: [...s.macros, macro] }));
      persist();
    },
    removeMacro: (id) => {
      set((s) => ({ macros: s.macros.filter((m) => m.id !== id) }));
      persist();
    },
  };
});
