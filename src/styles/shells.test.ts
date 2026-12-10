import { describe, it, expect } from 'vitest';

type Fs = { readFileSync: (p: string, enc: string) => string };
const nodeFs = 'node:fs';
const fs = (await import(/* @vite-ignore */ nodeFs)) as Fs;

// ?raw CSS içe aktarımı bu projede boş döndüğü için fs ile okunur.
const css = fs.readFileSync('src/styles/shells.css', 'utf-8');

/** `[data-shell=...]` seçicili blokların (seçici, gövde) çiftleri. */
function shellBlocks(text: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (/\[data-shell=/.test(m[1])) out.push({ selector: m[1].trim(), body: m[2] });
  }
  return out;
}

describe('shells.css: kabuklar tema renklerini ezmez', () => {
  const blocks = shellBlocks(css);

  it('dosya okundu ve kabuk blokları bulundu', () => {
    expect(css.length).toBeGreaterThan(1000);
    expect(blocks.length).toBeGreaterThan(10);
  });

  it('hiçbir [data-shell] bloğu --color-*, --line, --ink, --paper*, --c-* tanımlamaz', () => {
    const hits: string[] = [];
    for (const b of blocks) {
      for (const m of b.body.matchAll(/(^|[;\s])(--(?:color-[\w-]+|line|ink|paper[\w-]*|c-[\w-]+))\s*:/g)) {
        hits.push(`${b.selector} -> ${m[2]}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('özellikle --color-bg/surface/text/accent tanımı yok', () => {
    for (const name of ['--color-bg', '--color-surface', '--color-text', '--color-accent']) {
      expect(new RegExp(`${name}\s*:`).test(blocks.map((b) => b.body).join('\n')), name).toBe(false);
    }
  });
});
