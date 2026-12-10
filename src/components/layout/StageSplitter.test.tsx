import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { useUiPreferencesStore, UI_PREFS_STORAGE_KEY } from '../../store/uiPreferencesStore';
import { StageSplitter } from './StageSplitter';

// jsdom'da PointerEvent yok; clientY taşımak için MouseEvent gönderilir.
const movePointer = (clientY: number) =>
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientY, bubbles: true }));
  });

const store = () => useUiPreferencesStore.getState();

function setup(listPlacement: 'top' | 'bottom' = 'top') {
  const root = document.createElement('div');
  const lib = document.createElement('div');
  lib.className = 'tono-workspace-library';
  const car = document.createElement('div');
  car.className = 'tono-workspace-carousel';
  root.append(lib, car);
  const rect = (top: number, height: number) =>
    ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
  if (listPlacement === 'top') {
    lib.getBoundingClientRect = () => rect(100, 300);
    car.getBoundingClientRect = () => rect(420, 300);
  } else {
    car.getBoundingClientRect = () => rect(100, 300);
    lib.getBoundingClientRect = () => rect(420, 300);
  }
  const ref = createRef<HTMLElement>();
  (ref as { current: HTMLElement | null }).current = root;
  render(<StageSplitter workspaceRef={ref} listPlacement={listPlacement} />);
  return screen.getByTestId('stage-resizer');
}

describe('StageSplitter', () => {
  beforeEach(() => {
    localStorage.clear();
    store().resetUiPreferences();
  });

  it('renders a labelled separator with aria-valuenow', () => {
    const el = setup();
    expect(el.getAttribute('role')).toBe('separator');
    expect(el.getAttribute('aria-orientation')).toBe('horizontal');
    expect(el.getAttribute('aria-valuenow')).toBe('44');
    expect(el.getAttribute('aria-valuemin')).toBe('20');
    expect(el.getAttribute('aria-valuemax')).toBe('80');
    expect(el.tabIndex).toBe(0);
  });

  it('ArrowUp shrinks and ArrowDown grows the list in ring (top) mode, clamped', () => {
    const el = setup('top');
    fireEvent.keyDown(el, { key: 'ArrowDown' });
    expect(store().stageSplitRatio).toBe(0.49);
    expect(el.getAttribute('aria-valuenow')).toBe('49');
    fireEvent.keyDown(el, { key: 'ArrowUp' });
    fireEvent.keyDown(el, { key: 'ArrowUp' });
    expect(store().stageSplitRatio).toBe(0.39);
    for (let i = 0; i < 10; i++) fireEvent.keyDown(el, { key: 'ArrowUp' });
    expect(store().stageSplitRatio).toBe(0.2);
    for (let i = 0; i < 20; i++) fireEvent.keyDown(el, { key: 'ArrowDown' });
    expect(store().stageSplitRatio).toBe(0.8);
  });

  it('ArrowUp grows the list in shelf (bottom) mode', () => {
    const el = setup('bottom');
    fireEvent.keyDown(el, { key: 'ArrowUp' });
    expect(store().stageSplitRatio).toBe(0.49);
  });

  it('Home, End and Enter jump to min, max and default; persists', () => {
    const el = setup();
    fireEvent.keyDown(el, { key: 'Home' });
    expect(store().stageSplitRatio).toBe(0.2);
    fireEvent.keyDown(el, { key: 'End' });
    expect(store().stageSplitRatio).toBe(0.8);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).stageSplitRatio).toBe(0.8);
    fireEvent.keyDown(el, { key: 'Enter' });
    expect(store().stageSplitRatio).toBe(0.44);
    fireEvent.doubleClick(el);
    expect(store().stageSplitRatio).toBe(0.44);
  });

  it('drag updates the store live and persists only on release', () => {
    const el = setup('top');
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientY: 200 });
    expect(document.body.style.cursor).toBe('row-resize');
    movePointer(100 + 0.6 * 600);
    expect(store().stageSplitRatio).toBe(0.6);
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).stageSplitRatio).toBe(0.44);
    fireEvent.pointerUp(window);
    expect(document.body.style.cursor).toBe('');
    expect(JSON.parse(localStorage.getItem(UI_PREFS_STORAGE_KEY)!).stageSplitRatio).toBe(0.6);
    movePointer(150);
    expect(store().stageSplitRatio).toBe(0.6);
  });

  it('shelf drag maps pointer position from the top shelf', () => {
    const el = setup('bottom');
    fireEvent.pointerDown(el, { button: 0, pointerId: 1 });
    movePointer(100 + 0.7 * 600);
    expect(store().stageSplitRatio).toBe(0.3);
    fireEvent.pointerCancel(window);
    expect(document.body.style.userSelect).toBe('');
  });
});
