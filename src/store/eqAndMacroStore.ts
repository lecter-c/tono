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
  /** Başka pencerenin yazdığı durumu yeniden yükler (geri yazmaz). */
  reloadFromStorage: (raw?: string | null) => void;
}

const EQ_STORAGE_KEY = 'muzik.eq.v1';

function loadEqState(rawOverride?: string | null) {
  try {
    const raw = rawOverride ?? localStorage.getItem(EQ_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<EqAndMacroState>;
  } catch {
    return null;
  }
}

const clampFinite = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function sanitizeCustomEqPresets(v: unknown): EqPreset[] {
  if (!Array.isArray(v)) return [];
  const out: EqPreset[] = [];
  for (const p of v) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string') continue;
    if (!Array.isArray(p.gains) || p.gains.length !== 10) continue;
    if (!p.gains.every((g) => typeof g === 'number' && Number.isFinite(g))) continue;
    if (typeof p.preampDb !== 'number' || !Number.isFinite(p.preampDb)) continue;
    out.push({
      ...(p as unknown as EqPreset),
      gains: (p.gains as number[]).map((g) => Math.max(-12, Math.min(12, g))),
      preampDb: Math.max(-12, Math.min(12, p.preampDb)),
    });
  }
  return out;
}

const VALID_ZEN_SCALES: readonly ZenScale[] = ['compact', 'stage', 'panoramic'];

export function sanitizeMacros(v: unknown): MacroWorkflow[] {
  if (!Array.isArray(v)) return [];
  const out: MacroWorkflow[] = [];
  for (const m of v) {
    if (!isObj(m) || typeof m.id !== 'string' || typeof m.name !== 'string') continue;
    const macro = { ...m } as Record<string, unknown>;
    if ('volume' in macro) {
      if (typeof macro.volume === 'number' && Number.isFinite(macro.volume)) macro.volume = Math.max(0, Math.min(1, macro.volume));
      else delete macro.volume;
    }
    if ('sleepMinutes' in macro && macro.sleepMinutes !== null) {
      if (typeof macro.sleepMinutes === 'number' && Number.isFinite(macro.sleepMinutes)) macro.sleepMinutes = Math.max(1, Math.min(1440, macro.sleepMinutes));
      else delete macro.sleepMinutes;
    }
    if ('zenScale' in macro && !VALID_ZEN_SCALES.includes(macro.zenScale as ZenScale)) {
      delete macro.zenScale;
    }
    out.push(macro as unknown as MacroWorkflow);
  }
  return out;
}

function parseEqData(rawOverride?: string | null) {
  const savedRaw = typeof localStorage !== 'undefined' ? loadEqState(rawOverride) : null;
  return buildEqData(savedRaw && typeof savedRaw === 'object' && !Array.isArray(savedRaw) ? savedRaw : null);
}

function buildEqData(saved: Partial<EqAndMacroState> | null) {
  const gains: number[] =
    Array.isArray(saved?.gains) && saved.gains.length === 10
      ? saved.gains.map((g) => clampFinite(g, -12, 12, 0))
      : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const macros = sanitizeMacros(saved?.macros);
  return {
    eqEnabled: typeof saved?.eqEnabled === 'boolean' ? saved.eqEnabled : true,
    preampDb: clampFinite(saved?.preampDb, -12, 12, 0),
    gains,
    activeEqPresetId: typeof saved?.activeEqPresetId === 'string' ? saved.activeEqPresetId : 'flat',
    customEqPresets: sanitizeCustomEqPresets(saved?.customEqPresets),
    crossfadeSec: clampFinite(saved?.crossfadeSec, 0, 8, 0),
    macros: macros.length > 0 ? macros : DEFAULT_MACROS,
  };
}

const initialData = parseEqData();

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
    ...initialData,
    selectedSinkId: '',
    abLoop: { startMs: null, endMs: null, enabled: false },

    reloadFromStorage: (raw) => {
      // Yalnızca set + motora uygula; persist çağrılmaz (yazma döngüsü olmaz).
      // Ayrıştırılamayan/geçersiz veri varsayılanlara sıfırlamaz; hiçbir şey yapılmaz.
      const parsed = typeof localStorage !== 'undefined' ? loadEqState(raw) : null;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      const data = buildEqData(parsed);
      set(data);
      localAudioEngine.setEqConfig(data.eqEnabled, data.preampDb, data.gains);
      localAudioEngine.setCrossfadeSeconds(data.crossfadeSec);
    },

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

// Kayıtlı EQ ve çapraz geçiş ayarlarını açılışta motora uygula.
{
  const s = useEqAndMacroStore.getState();
  localAudioEngine.setEqConfig(s.eqEnabled, s.preampDb, s.gains);
  localAudioEngine.setCrossfadeSeconds(s.crossfadeSec);
}

// Başka pencere aynı anahtara yazınca durumu yeniden yükle (yazma döngüsü yok).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key !== EQ_STORAGE_KEY || !e.newValue) return;
    useEqAndMacroStore.getState().reloadFromStorage(e.newValue);
  });
}
