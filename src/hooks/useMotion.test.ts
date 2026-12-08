import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useUiPreferencesStore } from '../store/uiPreferencesStore';
import { useEffectiveRenderQuality, useReducedMotion, useStaticBackground } from './useMotion';

describe('useMotion', () => {
  beforeEach(() => {
    localStorage.clear();
    useUiPreferencesStore.getState().resetUiPreferences();
    useUiPreferencesStore.setState({
      performanceGuardActive: false,
      performanceGuardReason: null,
      performanceGuardDismissed: false,
    });
  });

  it('respects explicit motion preference', () => {
    useUiPreferencesStore.getState().setMotionPreference('reduced');
    expect(renderHook(() => useReducedMotion()).result.current).toBe(true);
    useUiPreferencesStore.getState().setMotionPreference('full');
    expect(renderHook(() => useReducedMotion()).result.current).toBe(false);
  });

  it('treats an active guard as a static background', () => {
    useUiPreferencesStore.getState().setMotionPreference('full');
    expect(renderHook(() => useStaticBackground()).result.current).toBe(false);
    useUiPreferencesStore.getState().activatePerformanceGuard('fps');
    expect(renderHook(() => useStaticBackground()).result.current).toBe(true);
  });

  it('downgrades auto quality only while the guard is active', () => {
    useUiPreferencesStore.getState().activatePerformanceGuard('fps');
    expect(renderHook(() => useEffectiveRenderQuality()).result.current).toBe('performance');
    useUiPreferencesStore.getState().setRenderQuality('sharp');
    expect(renderHook(() => useEffectiveRenderQuality()).result.current).toBe('sharp');
  });
});
