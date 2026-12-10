import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { BUILT_IN_PRESETS } from '../../data/presets';
import { ThemeGalleryCard } from './ThemeGalleryCard';

const noop = () => {};

function previewBg(id: string, size: 'big' | 'small') {
  const preset = BUILT_IN_PRESETS.find((p) => p.id === id)!;
  render(
    <ThemeGalleryCard preset={preset} active={false} isFav={false} size={size} onPick={noop} onToggleFavorite={noop} />
  );
  const el = screen.getByTestId('theme-deck-preview');
  return { preset, bg: (el as HTMLElement).style.backgroundColor };
}

function toRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

describe('ThemeGalleryCard önizleme', () => {
  it('koyu temada önizleme zemini temanın gerçek bg rengidir', () => {
    const { preset, bg } = previewBg('hyprland-void', 'small');
    expect(bg).toBe(toRgb(preset.theme.colors.bg));
  });

  it('açık temada önizleme zemini temanın gerçek bg rengidir', () => {
    const { preset, bg } = previewBg('alabaster-clean', 'small');
    expect(bg).toBe(toRgb(preset.theme.colors.bg));
  });
});
