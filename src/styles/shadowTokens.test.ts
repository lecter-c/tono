import { describe, it, expect } from 'vitest';

type Fs = {
  readdirSync: (p: string, o: { withFileTypes: true }) => { name: string; isDirectory: () => boolean }[];
  readFileSync: (p: string, enc: string) => string;
};
const nodeFs = 'node:fs';
const fs = (await import(/* @vite-ignore */ nodeFs)) as Fs;

// ?raw CSS içe aktarımı bu projede (Tailwind eklentisi) boş döndüğü için fs ile okunur.
function walk(dir: string, out: Record<string, string>) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.css')) out[p] = fs.readFileSync(p, 'utf-8');
  }
}
const files: Record<string, string> = {};
walk('src', files);

// Sert ofset: "Npx Mpx 0" (blur 0), var(/calc( içinde değil.
const HARD = /(?<![\w(*-])-?[1-9]\d*px\s+-?[1-9]\d*px\s+0(?![\w.])/;

describe('gölge token\'ları', () => {
  it('css dosyaları gerçekten okundu (boş değil)', () => {
    expect(Object.keys(files).length).toBeGreaterThan(3);
    const total = Object.values(files).reduce((n, t) => n + t.length, 0);
    expect(total).toBeGreaterThan(10000);
    const comic = Object.entries(files).find(([f]) => f.endsWith('/comic.css'));
    expect(comic).toBeDefined();
    expect(comic![1].length).toBeGreaterThan(0);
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
