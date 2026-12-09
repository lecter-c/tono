import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../lib/nativeLibrary', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/nativeLibrary')>();
  return {
    ...actual,
    pickNativeFolder: vi.fn(),
    scanNativeFolder: vi.fn(),
  };
});

import { usePlayerStore } from './playerStore';
import { pickNativeFolder, scanNativeFolder } from '../lib/nativeLibrary';
import { UI_PREFS_STORAGE_KEY } from './uiPreferencesStore';

const idle = { active: false, found: 0, label: null };

describe('klasör tarama durumu', () => {
  beforeEach(() => {
    vi.mocked(pickNativeFolder).mockReset();
    vi.mocked(scanNativeFolder).mockReset();
    usePlayerStore.setState({ localTracks: [], localFolders: [], toasts: [], scanState: idle });
  });

  it('tarama sürerken ikinci istek yok sayılır', async () => {
    vi.mocked(pickNativeFolder).mockResolvedValue({ id: 'f1', name: 'Müzik' });
    let release!: (v: never[]) => void;
    vi.mocked(scanNativeFolder).mockReturnValue(new Promise<never[]>((r) => (release = r)));

    const first = usePlayerStore.getState().connectNativeFolder();
    await vi.waitFor(() => expect(scanNativeFolder).toHaveBeenCalledTimes(1));
    expect(usePlayerStore.getState().scanState.active).toBe(true);

    await usePlayerStore.getState().connectNativeFolder();
    expect(pickNativeFolder).toHaveBeenCalledTimes(1);
    expect(usePlayerStore.getState().toasts.some((t) => t.message.includes('Tarama sürüyor'))).toBe(true);

    release([]);
    await first;
    expect(usePlayerStore.getState().scanState).toEqual(idle);
  });

  it('tarama hatasında active false olur ve neden toast olarak gösterilir', async () => {
    vi.mocked(pickNativeFolder).mockResolvedValue({ id: 'f1', name: 'Müzik' });
    vi.mocked(scanNativeFolder).mockRejectedValue(new Error('erişim reddedildi'));
    await usePlayerStore.getState().connectNativeFolder();
    expect(usePlayerStore.getState().scanState.active).toBe(false);
    expect(
      usePlayerStore.getState().toasts.some((t) => t.message.includes('Klasör taranamadı: erişim reddedildi'))
    ).toBe(true);
  });

  it('syncNativeFolder hatasında neden gösterilir ve active sıfırlanır', async () => {
    usePlayerStore.setState({
      localFolders: [
        { id: 'native:f1', name: 'Müzik', parentId: null, kind: 'disk', needsReconnect: false, createdAt: 1 },
      ],
    });
    vi.mocked(scanNativeFolder).mockRejectedValue(new Error('yok'));
    await usePlayerStore.getState().syncNativeFolder('f1');
    expect(usePlayerStore.getState().scanState.active).toBe(false);
    expect(usePlayerStore.getState().toasts.some((t) => t.message === 'Klasör eşitlenemedi: yok')).toBe(true);
  });
});

describe('sıralama tercihi kalıcılığı', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('yeniden yüklenince korunur', async () => {
    const m1 = await import('./uiPreferencesStore');
    m1.useUiPreferencesStore.getState().setLocalSortBy('duration');
    m1.useUiPreferencesStore.getState().setLibrarySort('artist', 'desc');
    vi.resetModules();
    const m2 = await import('./uiPreferencesStore');
    const s = m2.useUiPreferencesStore.getState();
    expect([s.localSortBy, s.librarySortBy, s.librarySortDir]).toEqual(['duration', 'artist', 'desc']);
  });

  it('bozuk değer varsayılana döner', async () => {
    localStorage.setItem(
      UI_PREFS_STORAGE_KEY,
      JSON.stringify({ localSortBy: 'zzz', librarySortBy: 42, librarySortDir: 'sideways' })
    );
    const m = await import('./uiPreferencesStore');
    const s = m.useUiPreferencesStore.getState();
    expect([s.localSortBy, s.librarySortBy, s.librarySortDir]).toEqual(['default', 'default', 'asc']);
  });
});
