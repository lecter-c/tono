import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpatialPlaylistBar } from './SpatialPlaylistBar';
import { usePlayerStore } from '../../store/playerStore';
import { useThemeStore } from '../../store/themeStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';

let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;
const advance = (time: number) => act(() => {
  const queue = [...frames.values()]; frames.clear(); queue.forEach(cb => cb(time));
});
beforeEach(() => {
  usePlayerStore.getState().resetToDemo();
  useThemeStore.getState().resetTheme();
  useUiPreferencesStore.getState().resetUiPreferences();
  useThemeStore.getState().setControls3D({ tactileSound: false });
  frames = new Map(); nextFrame = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(++nextFrame, cb); return nextFrame; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});
afterEach(() => vi.unstubAllGlobals());
describe('continuous carousel motion', () => {
  it('keeps the new focus moving along the orbit and cancels pending frames on unmount', () => {
    const { unmount } = render(<SpatialPlaylistBar layout="ring" />);
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki çalma listesi' }));
    const card = screen.getByTestId('carousel-card-center');
    const start = card.style.transform;
    expect(card.dataset.motion).toBe('moving');
    advance(performance.now() + 30);
    expect(card.style.transform).not.toBe(start);
    for (let i = 0; i < 55; i++) advance(performance.now() + 80 + i * 30);
    expect(card.dataset.motion).toBe('idle');
    expect(card.style.transform).toContain('translate3d(0.00px');
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki çalma listesi' }));
    expect(frames.size).toBeGreaterThan(0);
    unmount();
    expect(frames.size).toBe(0);
  });
  it('settles on the latest card after rapid direction changes and source switching', () => {
    render(<SpatialPlaylistBar layout="ring" />);
    for (let i = 0; i < 16; i++) fireEvent.click(screen.getByRole('button', { name: 'Sonraki çalma listesi' }));
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Önceki çalma listesi' }));
    const focused = screen.getByTestId('spatial-playlist-carousel').dataset.focusedId;
    for (let i = 0; i < 75; i++) advance(performance.now() + 40 + i * 30);
    expect(screen.getByTestId('carousel-card-center').dataset.motion).toBe('idle');
    expect(screen.getByTestId('carousel-card-center').style.transform).toContain('translate3d(0.00px');
    act(() => usePlayerStore.getState().setActiveView('local'));
    expect(screen.getByTestId('carousel-card-center')).toHaveAttribute('aria-label', expect.stringMatching(/^Tüm Parçalar, /));
    act(() => usePlayerStore.getState().setActiveView('liked'));
    expect(screen.getByTestId('spatial-playlist-carousel').dataset.focusedId).toBe(focused);
    expect(screen.getByTestId('carousel-card-center').dataset.motion).toBe('idle');
  });
  it('respects reduced motion and never leaves an animation loop running', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<SpatialPlaylistBar layout="ring" />);
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki çalma listesi' }));
    expect(screen.getByTestId('carousel-card-center').dataset.motion).toBe('idle');
    expect(frames.size).toBe(0);
  });
});
