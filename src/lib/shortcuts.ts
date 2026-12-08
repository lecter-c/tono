// Single source for keyboard shortcut labels: ShortcutGuide renders it and
// src/lib/shortcuts.test.ts checks that README.md lists every entry.
export interface ShortcutDef {
  keys: string;
  label: string;
}

export const SHORTCUTS: ShortcutDef[] = [
  { keys: 'Space', label: 'Oynat / Duraklat' },
  { keys: '← / →', label: 'Önceki / Sonraki' },
  { keys: 'Shift + ←/→', label: '10 sn Sar' },
  { keys: '↑ / ↓', label: 'Ses ±%5' },
  { keys: 'M', label: 'Sessiz' },
  { keys: 'S', label: 'Karıştır' },
  { keys: 'R', label: 'Tekrarla' },
  { keys: 'L', label: 'Beğen' },
  { keys: 'C', label: 'Özelleştirme Stüdyosu' },
  { keys: 'Z', label: 'Zen Sahne Modu' },
  { keys: 'Q', label: 'Çalma Sırası' },
  { keys: 'V', label: 'Görselleştirici Değiştir' },
  { keys: '/', label: 'Aramaya Odaklan' },
  { keys: 'Ctrl + K', label: 'Komut Paleti' },
  { keys: '?', label: 'Bu Rehberi Aç / Kapat' },
  { keys: 'Esc', label: 'Zen / Panel Kapat' },
];

/** The first N entries are playback shortcuts; the rest are panel shortcuts. */
export const PLAYBACK_SHORTCUT_COUNT = 8;
