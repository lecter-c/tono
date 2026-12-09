import { useEffect, useRef, useState } from 'react';
import { getAutostart, setAutostart, useShellInfo } from '../../lib/nativeShell';
import { usePlayerStore } from '../../store/playerStore';
import { useUiPreferencesStore } from '../../store/uiPreferencesStore';
import { OptionGrid, ToggleRow } from './StudioPrimitives';

export function DisplayComfortControls() {
  const renderQuality = useUiPreferencesStore((s) => s.renderQuality);
  const setRenderQuality = useUiPreferencesStore((s) => s.setRenderQuality);
  const motionPreference = useUiPreferencesStore((s) => s.motionPreference);
  const setMotionPreference = useUiPreferencesStore((s) => s.setMotionPreference);
  const performanceGuardEnabled = useUiPreferencesStore((s) => s.performanceGuardEnabled);
  const setPerformanceGuardEnabled = useUiPreferencesStore((s) => s.setPerformanceGuardEnabled);
  const performanceGuardActive = useUiPreferencesStore((s) => s.performanceGuardActive);
  const performanceGuardReason = useUiPreferencesStore((s) => s.performanceGuardReason);
  const clearPerformanceGuard = useUiPreferencesStore((s) => s.clearPerformanceGuard);

  const trackNotifications = useUiPreferencesStore((s) => s.trackNotifications);
  const setTrackNotifications = useUiPreferencesStore((s) => s.setTrackNotifications);

  const shellInfo = useShellInfo();
  const autostartAvailable = shellInfo?.shell === 'tauri' && shellInfo.features.includes('autostart');
  const [autostart, setAutostartState] = useState(false);
  const [autostartPending, setAutostartPending] = useState(false);
  const autostartBusyRef = useRef(false);

  useEffect(() => {
    if (!autostartAvailable) return;
    let alive = true;
    void getAutostart().then((enabled) => {
      if (alive && enabled !== null) setAutostartState(enabled);
    });
    return () => {
      alive = false;
    };
  }, [autostartAvailable]);

  const onToggleAutostart = async (next: boolean) => {
    if (autostartBusyRef.current) return;
    autostartBusyRef.current = true;
    setAutostartPending(true);
    try {
      const ok = await setAutostart(next);
      if (ok) {
        setAutostartState(next);
      } else {
        usePlayerStore.getState().pushToast('Başlangıç ayarı değiştirilemedi.', 'error');
      }
    } finally {
      autostartBusyRef.current = false;
      setAutostartPending(false);
    }
  };

  const onToggleNotifications = async (next: boolean) => {
    if (!next) {
      setTrackNotifications(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setTrackNotifications(false);
      usePlayerStore.getState().pushToast('Bu ortamda bildirimler desteklenmiyor.', 'error');
      return;
    }
    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = 'denied';
      }
    }
    if (permission === 'granted') {
      setTrackNotifications(true);
    } else {
      setTrackNotifications(false);
      usePlayerStore
        .getState()
        .pushToast('Bildirim izni verilmedi; tarayıcı ayarlarından açabilirsin.', 'info');
    }
  };

  return (
    <>
      <div className="mt-3 mb-2 text-[11px] text-[var(--color-muted)]">Çizim Kalitesi</div>
      <OptionGrid cols={3} options={[{ value: 'auto' as const, label: 'Otomatik' }, { value: 'sharp' as const, label: 'Net' }, { value: 'performance' as const, label: 'Performans' }]} value={renderQuality} onChange={setRenderQuality} />
      <div className="mt-3 mb-2 text-[11px] text-[var(--color-muted)]">Hareket</div>
      <OptionGrid cols={3} options={[{ value: 'system' as const, label: 'Sistem' }, { value: 'reduced' as const, label: 'Azaltılmış' }, { value: 'full' as const, label: 'Tam' }]} value={motionPreference} onChange={setMotionPreference} />
      <div className="mt-3">
        <ToggleRow label="Otomatik performans koruması" checked={performanceGuardEnabled} onChange={setPerformanceGuardEnabled} />
        <p className="mt-1 text-[11px] text-[var(--color-muted)]">Akıcılık düşerse veya pil azalırsa efektleri kendiliğinden azaltır.</p>
      </div>
      {typeof Notification !== 'undefined' && (
        <div className="mt-3">
          <ToggleRow label="Şimdi çalıyor bildirimi" checked={trackNotifications} onChange={onToggleNotifications} />
          <p className="mt-1 text-[11px] text-[var(--color-muted)]">Tono arka plandayken parça değişince Windows bildirimi gösterir.</p>
        </div>
      )}
      {autostartAvailable && (
        <div className="mt-3">
          <ToggleRow label="Windows ile başlat" checked={autostart} onChange={onToggleAutostart} busy={autostartPending} />
          <p className="mt-1 text-[11px] text-[var(--color-muted)]">Tono oturum açınca tepside sessizce başlar.</p>
        </div>
      )}
      {performanceGuardActive && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--color-muted)]">
          <span>{`Koruma şu an etkin (${performanceGuardReason === 'battery' ? 'düşük pil' : 'takılma'})`}</span>
          <button
            type="button"
            onClick={clearPerformanceGuard}
            className="rounded-md border border-[var(--color-border)] px-2 py-1 text-[var(--color-text)] hover:border-[var(--color-accent)]"
          >
            Efektleri geri aç
          </button>
        </div>
      )}
    </>
  );
}
