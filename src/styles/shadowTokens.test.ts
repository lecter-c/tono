import { describe, it, expect } from 'vitest';

const files = import.meta.glob('../**/*.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

// Sert ofset: "Npx Mpx 0" (blur 0), var(/calc( içinde değil.
const HARD = /(?<![\w(*-])-?[1-9]\d*px\s+-?[1-9]\d*px\s+0(?![\w.])/;

describe('gölge token\'ları', () => {
  it('css dosyaları bulundu', () => {
    expect(Object.keys(files).length).toBeGreaterThan(3);
  });

  it('sert px ofsetli box-shadow/text-shadow kalmadı (--sh-N kullanılmalı)', () => {
    const hits: string[] = [];
    for (const [file, text] of Object.entries(files)) {
      text.split('\n').forEach((line: string, i: number) => {
        const m = line.match(/(box-shadow|text-shadow)\s*:\s*([^;]*)/);
        if (!m) return;
        // var(...) fallback değerlerini (ör. var(--x, 3px 3px 0 ...)) yok say
        const stripped = m[2].replace(/var\([^()]*(\([^()]*\)[^()]*)*\)/g, 'VAR');
        if (HARD.test(stripped)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
