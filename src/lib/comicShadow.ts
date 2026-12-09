import { create } from 'zustand';

/** Çizgi roman sert gölge kalınlığı tercihi (tema şemasından bağımsız, yalnızca bu cihazda). */
export const COMIC_SHADOW_STORAGE_KEY = 'tono.comic.shadow';

export type ComicShadow = 'none' | 'hard' | 'bold';

export const COMIC_SHADOW_SCALE: Record<ComicShadow, number> = { none: 0, hard: 1, bold: 1.6 };
export const COMIC_SHADOW_OPTIONS: Array<{ value: ComicShadow; label: string }> = [
  { value: 'none', label: 'Yok' },
  { value: 'hard', label: 'Sert' },
  { value: 'bold', label: 'Kalın' },
];

export function sanitizeComicShadow(raw: unknown): ComicShadow {
  return raw === 'none' || raw === 'bold' || raw === 'hard' ? raw : 'hard';
}

function load(): ComicShadow {
  try {
    if (typeof localStorage === 'undefined') return 'hard';
    return sanitizeComicShadow(localStorage.getItem(COMIC_SHADOW_STORAGE_KEY));
  } catch {
    return 'hard';
  }
}

function applyToRoot(value: ComicShadow): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--shadow-scale', String(COMIC_SHADOW_SCALE[value]));
}

export const useComicShadowStore = create<{ shadow: ComicShadow; setShadow: (v: ComicShadow) => void }>((set) => ({
  shadow: load(),
  setShadow: (value) => {
    const shadow = sanitizeComicShadow(value);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(COMIC_SHADOW_STORAGE_KEY, shadow);
    } catch {
      // Depolama kotası hatası yoksayılır
    }
    applyToRoot(shadow);
    set({ shadow });
  },
}));

// Açılışta kayıtlı tercihi uygula (modül yüklenince).
applyToRoot(useComicShadowStore.getState().shadow);
