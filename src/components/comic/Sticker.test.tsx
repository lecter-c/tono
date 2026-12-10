import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Sticker } from './Sticker';

const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (u: string, enc: string) => string };
const kitCss = readFileSync('src/components/comic/comic-kit.css', 'utf-8');


describe('Sticker', () => {
  it('sağ iç boşluk kıvrım genişliği + 6px veya fazlası', () => {
    const { container } = render(<Sticker>Şimdi Çalıyor</Sticker>);
    expect(container.querySelector('.comic-sticker')).not.toBeNull();
    const fold = Number(/--fold:\s*(\d+)px/.exec(kitCss)?.[1]);
    const pad = /\.comic-sticker\s*\{[^}]*padding:\s*4px calc\(var\(--fold\) \+ (\d+)px\)/s.exec(kitCss);
    expect(fold).toBeGreaterThan(0);
    expect(pad).not.toBeNull();
    expect(Number(pad![1])).toBeGreaterThanOrEqual(6);
  });
});
