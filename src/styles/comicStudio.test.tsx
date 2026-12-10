import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ToggleRow } from '../components/studio/StudioPrimitives';
import { LayoutPresetsCard } from '../components/studio/LayoutPresetsCard';
import { LAYOUT_PRESETS } from '../lib/layoutPresets';

const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (u: string, enc: string) => string };
const css = readFileSync('src/styles/comic-studio.css', 'utf-8');


describe('comic-studio.css', () => {
  it('anahtar AÇIK/KAPALI yazar, açıkken yeşil, kapalıyken kâğıt', () => {
    expect(css).toMatch(/content: 'KAPALI'/);
    expect(css).toMatch(/content: 'AÇIK'/);
    expect(css).toMatch(/\.tm-switch\[data-state='checked'\]\s*\{[^}]*--c-green/);
  });
  it('komut paleti halftone <= 0.25 opaklık', () => {
    const m = /tm-overlay--pal::before\s*\{[^}]*opacity:\s*([\d.]+)/s.exec(css);
    expect(Number(m![1])).toBeLessThanOrEqual(0.25);
  });
  it('EQ cihaz seçici ok arka planı alır', () => {
    expect(css).toMatch(/\.cp-select\s*\{[^}]*appearance: none/s);
  });
});

describe('ToggleRow aria', () => {
  it('aria-checked durumu yansıtır', () => {
    const { rerender } = render(<ToggleRow label="Tuş sesi" checked={false} onChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Tuş sesi' })).toHaveAttribute('aria-checked', 'false');
    rerender(<ToggleRow label="Tuş sesi" checked onChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Tuş sesi' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Düzen şablonları', () => {
  it('5 şablon çizimi çizilir', () => {
    render(<LayoutPresetsCard />);
    for (const p of LAYOUT_PRESETS) expect(screen.getByTestId(`layout-sketch-${p.id}`)).toBeInTheDocument();
  });
});
