import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LyricsPanel } from './LyricsPanel';

const LONG = 'Supercalifragilisticexpialidocious_Pneumonoultramicroscopicsilicovolcanoconiosis_x'.repeat(1);

const lyrics = vi.hoisted(() => ({
  state: { status: 'ready', result: null } as { status: string; result: unknown },
}));
vi.mock('../../hooks/useLyrics', () => ({ useLyrics: () => lyrics.state }));

describe('LyricsPanel', () => {
  beforeEach(() => {
    lyrics.state = {
      status: 'ready',
      result: {
        kind: 'synced',
        lines: [
          { timeMs: 0, text: 'Önceki satır' },
          { timeMs: 1, text: LONG },
          { timeMs: 99_999_000, text: 'Sonraki satır ' + LONG },
        ],
      },
    };
  });

  it('uzun satırı balonun içinde, kırılabilir sınıflarla çizer', () => {
    render(<LyricsPanel />);
    const panel = screen.getByTestId('lyrics-panel');
    expect(panel.className).toContain('zl-panel');
    const cur = panel.querySelector('.zl-current');
    expect(cur?.textContent).toBe(LONG);
    expect(LONG.length).toBeGreaterThanOrEqual(80);
    expect(panel.querySelector('.zl-bubble')).not.toBeNull();
    expect(panel.querySelectorAll('.zl-cap').length).toBeGreaterThan(0);
  });

  it('CSS: taşmayı önleyen kurallar yerinde', async () => {
    const fs = (await vi.importActual('node:fs')) as { readFileSync: (p: string, enc: string) => string };
    const css = fs.readFileSync('src/styles/comic-zen.css', 'utf8');
    const block = (sel: string) => css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)));
    expect(block('.zl-panel')).toContain('container-type: inline-size');
    expect(block('.zl-current')).toContain('overflow-wrap: anywhere');
    expect(block('.zl-current')).toContain('-webkit-line-clamp: 3');
    expect(css).toContain('5.5cqi');
    expect(block('.zl-bubble')).toContain('width: calc(100% - 24px)');
    expect(block('.zl-cap')).toContain('-webkit-line-clamp: 2');
    expect(block('.zl-cap')).not.toContain('nowrap');
  });
});
